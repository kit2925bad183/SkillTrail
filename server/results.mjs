// Only keep fields needed for the personal record. Never persist raw feeds.
export const resultLimit = 100;
const int = Number.isSafeInteger;
const validDate = (time, now) => int(time) && time > 0 && time <= now;
const title = (value) =>
  typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, 140)
    : "";
const rated = (old, next) =>
  int(next) ? { rating: next, ...(int(old) ? { delta: next - old } : {}) } : {};

export function ratedRounds(name, handle, response, now) {
  const cf = name === "Codeforces";
  const rows = cf ? response?.status === "OK" && response.result : response;
  if (!Array.isArray(rows)) throw Error("Unavailable history");
  const results = [];
  for (const r of rows) {
    if (cf && r.handle?.toLowerCase() !== handle.toLowerCase())
      throw Error("Unexpected profile");
    const id = cf
      ? String(r.contestId)
      : String(r.ContestScreenName || "").split(".")[0];
    const at = cf ? r.ratingUpdateTimeSeconds * 1000 : Date.parse(r.EndTime);
    const label = title(cf ? r.contestName : r.ContestNameEn || r.ContestName);
    const rank = cf ? r.rank : r.Place;
    if (
      !(cf ? /^[1-9]\d{0,9}$/ : /^[\w-]{1,80}$/).test(id) ||
      !validDate(at, now) ||
      !label ||
      !int(rank) ||
      rank < 1
    )
      continue;
    results.push({
      id,
      at,
      title: label,
      rank,
      ...(cf ? { dateKind: "Rated" } : { dateKind: "Ended" }),
      ...(cf || r.IsRated === true
        ? rated(r.OldRating ?? r.oldRating, r.NewRating ?? r.newRating)
        : {}),
    });
  }
  if (rows.length && !results.length) throw Error("Invalid history");
  return results;
}

// Only real contest participation belongs here. Practice, upsolves and
// virtual submissions still count in the separate practice statistics.
export function codeforcesRounds(rows, handle, now) {
  const groups = new Map();
  for (const row of rows) {
    const id = row.contestId,
      time = row.creationTimeSeconds * 1000;
    if (
      !int(id) ||
      id <= 0 ||
      !validDate(time, now) ||
      row.author?.participantType !== "CONTESTANT" ||
      !row.author.members?.some(
        (m) => m.handle?.toLowerCase() === handle.toLowerCase(),
      )
    )
      continue;
    if (!groups.has(id))
      groups.set(id, {
        at: time,
        problems: new Set(),
        attempted: new Set(),
        submissions: 0,
      });
    const g = groups.get(id);
    g.at = Math.min(g.at, time);
    g.submissions++;
    if (row.problem?.index) g.attempted.add(row.problem.index);
    if (row.verdict === "OK" && row.problem?.index)
      g.problems.add(row.problem.index);
  }
  return [...groups].map(([id, g]) => ({
    id: String(id),
    title: "Codeforces contest " + id,
    at: g.at,
    dateKind: "Submitted",
    solved: g.problems.size,
    attempted: g.attempted.size,
    submissions: g.submissions,
  }));
}

// Preserve the title/rank if only the submissions feed succeeded this time.
export function mergeRounds(previous = [], recent = []) {
  const byId = new Map(previous.map((r) => [r.id, r]));
  for (const r of recent) {
    const old = byId.get(r.id);
    if (!old) byId.set(r.id, r);
    else if (r.dateKind === "Submitted")
      byId.set(r.id, {
        ...old,
        at: old.dateKind === "Submitted" ? Math.min(old.at, r.at) : r.at,
        dateKind: r.dateKind,
        // A rolling feed may now contain only the tail of a contest.
        ...(old.dateKind === "Submitted" && old.at < r.at
          ? {}
          : {
              solved: r.solved,
              attempted: r.attempted,
              submissions: r.submissions,
            }),
      });
    else
      byId.set(r.id, {
        ...old,
        ...r,
        ...(old.dateKind === "Submitted"
          ? { at: old.at, dateKind: old.dateKind }
          : {}),
      });
  }
  return [...byId.values()].sort((a, b) => b.at - a.at).slice(0, resultLimit);
}

export function manualResults(profile, body, now, check, makeId) {
  check(
    profile && profile.name === body.name && profile.detail === body.handle,
    "Reopen the linked account and try again.",
  );
  const current = profile.entries || [];
  if (body.remove) {
    check(
      current.some((x) => x.id === body.remove),
      "This entry has changed.",
    );
    profile.entries = current.filter((x) => x.id !== body.remove);
    return;
  }
  check(
    Array.isArray(body.rows) &&
      body.rows.length >= 1 &&
      body.rows.length <= 100,
    "Choose between 1 and 100 results.",
  );
  const next = [...current];
  for (const [index, r] of body.rows.entries()) {
    const prefix = "Row " + (index + 1) + " · ";
    const label = title(r?.title);
    check(
      label && r.title.length <= 140 && /^\d{4}-\d{2}-\d{2}$/.test(r.date),
      prefix + "Enter a title and a date in YYYY-MM-DD format.",
    );
    const at = Date.parse(r.date + "T00:00:00+05:30");
    check(
      validDate(at, now) &&
        new Date(at + 19800000).toISOString().slice(0, 10) === r.date,
      prefix + "Choose a valid date up to today in India.",
    );
    const row = { id: makeId(), title: label, at };
    for (const [field, max] of [
      ["solved", 10000],
      ["rank", 100000000],
      ["rating", 100000],
    ]) {
      if (r[field] == null || r[field] === "") continue;
      check(
        ["number", "string"].includes(typeof r[field]) &&
          /^\d+$/.test(String(r[field])) &&
          Number(r[field]) >= (field === "rank" ? 1 : 0) &&
          Number(r[field]) <= max,
        prefix + "Check the " + field + " value.",
      );
      row[field] = Number(r[field]);
    }
    const matches = next.find(
      (x) => x.at === at && x.title.toLowerCase() === label.toLowerCase(),
    );
    if (matches) {
      check(
        ["rank", "rating", "solved"].every((k) => matches[k] === row[k]),
        prefix +
          "This result already exists with different details. Remove it before replacing it.",
      );
    } else next.push(row);
  }
  check(
    next.length <= resultLimit,
    "Keep up to 100 personal results per profile.",
  );
  profile.entries = next.sort((a, b) => b.at - a.at);
  return next.length - current.length;
}
