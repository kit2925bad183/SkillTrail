import { assert, audit, email, hash } from "./campus.mjs";

// Delete the current college's records only. Scope comes from the session.
export function removeFromCollege(college, actor, target, request) {
  assert(actor.active && actor.role === "Administrator" && target);
  const cancel = request.op === "cancelInvite";
  assert(
    cancel ? !target.account : !!target.account,
    "This account has changed. Reopen People.",
  );
  assert(
    target.email
      ? email(request.confirmEmail) === target.email
      : cancel &&
          String(request.confirmEmail).trim().toUpperCase() ===
            target.roll.toUpperCase(),
    "Confirm with the exact email or pending register number.",
  );
  const affected = cancel
    ? [target]
    : college.members.filter((x) => x.email === target.email);
  const ids = new Set(affected.map((x) => x.id));
  assert(
    !ids.has(actor.id) && (cancel || target.account !== actor.account),
    "You cannot delete your own account.",
  );
  assert(
    Array.isArray(request.memberIds) &&
      request.memberIds.length === ids.size &&
      new Set(request.memberIds).size === ids.size &&
      request.memberIds.every((id) => ids.has(id)),
    "The list of roles changed. Reopen People and review the account.",
  );
  assert(
    college.members.some(
      (x) =>
        !ids.has(x.id) && x.active && x.account && x.role === "Administrator",
    ),
    "Keep at least one active administrator.",
  );
  const files = new Set();
  const keep = (row) => !ids.has(row.member);
  const mentoring = new Set(
    college.mentors.filter((x) => !keep(x)).map((x) => x.id),
  );
  const notices = new Set(
    college.inbox
      .filter((n) => !keep(n) || mentoring.has(n.key))
      .map((n) => n.id),
  );
  for (const c of college.classes)
    if (c.staff)
      for (const role of ["adviser", "mentor"])
        if (ids.has(c.staff[role])) c.staff[role] = "";
  college.members = college.members.filter((x) => !ids.has(x.id));
  for (const key of ["items", "mentors", "history"])
    college[key] = college[key].filter(keep);
  if (college.waLog) college.waLog = college.waLog.filter(keep);
  college.jobs = college.jobs.filter((j) => keep(j) && !notices.has(j.notice));
  college.inbox = college.inbox.filter((n) => !notices.has(n.id));
  for (const id of ids) {
    if (college.study) delete college.study[id];
    if (college.learning) delete college.learning[id];
    for (const assignment of college.assignments || [])
      delete assignment.done[id];
  }
  for (const event of college.events) {
    // Retain college events. Remove the departing user's results and attachments.
    for (const response of event.responses.filter((r) => !keep(r))) {
      for (const record of [response, ...(response.history || [])])
        if (record.file) files.add(record.file);
    }
    event.responses = event.responses.filter(keep);
    if (event.frozen) event.frozen = event.frozen.filter(keep);
    if (ids.has(event.author)) event.author = actor.id;
  }
  // Transfer a team to an accepted teammate. Never promote an unaccepted invite.
  college.teams = college.teams.filter((team) => {
    team.users = team.users.filter((u) => !ids.has(u.id));
    if (ids.has(team.owner))
      team.owner = team.users.find((u) => u.status === "Joined")?.id;
    return !!team.owner;
  });
  audit(
    college,
    actor,
    (cancel ? "Cancelled invitation for " : "Deleted account for ") +
      target.name +
      " · " +
      affected.map((x) => x.role).join(", "),
    target.id,
  );
  return {
    message: cancel
      ? "Invitation cancelled"
      : "Account deleted from this college",
    removal: { ids: [...ids], account: target.account, files: [...files] },
  };
}

// Run before committing the state. Leave credentials for any other college intact.
export function detachAccount(state, removal, originalOwner) {
  const account = state.accounts.find((x) => x.id === removal.account);
  const unused =
    account &&
    !state.campuses.some((d) =>
      d.members.some((x) => x.account === account.id),
    );
  const cleanup = { files: removal.files };
  if (unused) {
    state.accounts = state.accounts.filter((x) => x !== account);
    if (account.uid) cleanup.uid = account.uid;
    // A new college still requires the original private setup link and owner email.
    if (account.id === originalOwner) {
      state.ownerEmailHash = hash(account.email);
      delete state.owner;
    }
  }
  if (cleanup.files.length || cleanup.uid) (state.cleanup ??= []).push(cleanup);
}

// Persist the queue alongside the deletion. A failed external cleanup cannot restore access.
export async function flushCleanup(state, db, removeAuth) {
  if (!state.cleanup?.length) return;
  const pending = [];
  for (const job of state.cleanup) {
    if (job.uid) {
      if (state.accounts.some((a) => a.uid === job.uid)) delete job.uid;
      else if (removeAuth)
        try {
          await removeAuth(job.uid);
          delete job.uid;
        } catch {}
    }
    const files = [];
    for (const file of job.files)
      try {
        await db.deleteEvidence(file);
      } catch {
        files.push(file);
      }
    if (job.uid || files.length) pending.push({ ...job, files });
  }
  state.cleanup = pending;
}
