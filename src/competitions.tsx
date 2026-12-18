import { useState } from "react";
import Papa from "papaparse";
import { FileUp, Download } from "lucide-react";
import {
  useApp,
  Modal,
  instant,
  local,
  className,
  when,
  csv,
  type Obj,
} from "./core";

const columns = [
  "Title",
  "Platform",
  "Category",
  "Link",
  "Deadline",
  "Start",
  "End",
  "Team size",
  "Organizer",
  "Description",
];
function toTime(s: string) {
  const value = (s || "").trim().replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw Error("Use YYYY-MM-DD HH:mm for each date and time in IST.");
  const ms = instant(value);
  if (!Number.isFinite(ms) || local(ms) !== value)
    throw Error("Enter a valid date and time.");
  return ms;
}
export function CompetitionUpload({
  done,
}: {
  done: (saved?: boolean) => void;
}) {
  const { d, act, busy } = useApp();
  const [rows, set] = useState<Obj[]>([]),
    [error, warn] = useState(""),
    [cid, choose] = useState(d.classes[0]?.id || "");
  async function read(f: File) {
    set([]);
    warn("");
    try {
      if (f.size > 500000) throw Error("Keep the CSV file below 500 KB.");
      const input = Papa.parse<Record<string, string>>(await f.text(), {
        skipEmptyLines: "greedy",
        header: true,
        transformHeader: (v) => v.trim(),
      });
      if (
        input.errors.length ||
        columns.slice(0, 7).some((h) => !input.meta.fields?.includes(h))
      )
        throw Error("Check the column headings against the CSV template.");
      if (!input.data.length || input.data.length > 50)
        throw Error("Include between 1 and 50 competitions.");
      set(
        input.data.map((r, i) => {
          try {
            const type = r.Category.trim(),
              max = Number(r["Team size"] || 1),
              deadline = toTime(r.Deadline),
              starts = toTime(r.Start),
              ends = toTime(r.End);
            if (
              !r.Title.trim() ||
              !r.Platform.trim() ||
              !["Coding contest", "Hackathon", "Project competition"].includes(
                type,
              )
            )
              throw Error("Check the title, platform and category.");
            if (!Number.isInteger(max) || max < 1 || max > 50)
              throw Error("Team size must be between 1 and 50.");
            if (deadline <= Date.now() || deadline > starts || starts >= ends)
              throw Error(
                "Check the deadline and event times. Registration must still be open.",
              );
            const u = new URL(r.Link);
            if (u.protocol !== "https:" || u.username || u.password)
              throw Error("Use an HTTPS registration link.");
            return {
              title: r.Title,
              platform: r.Platform,
              type,
              link: u.href,
              deadline,
              starts,
              ends,
              max,
              organizer: r.Organizer,
              body: r.Description,
            };
          } catch (x: any) {
            throw Error("Row " + (i + 2) + " · " + x.message);
          }
        }),
      );
    } catch (e: any) {
      warn(e.message);
    }
  }
  return (
    <Modal title="Upload competitions" close={done} wide>
      <div className="stack">
        <p>
          Collect listings from Unstop, HireToday or another organizer. Use the
          registration page link for each entry. Only staff can see drafts until
          you publish them.
        </p>
        <button
          className="linebtn"
          onClick={() => csv("Competition-template", [columns])}
        >
          <Download size={17} />
          Download CSV template
        </button>
        <small>
          Use Hackathon, Project competition or Coding contest. Enter deadline,
          start and end in IST using YYYY-MM-DD HH:mm. Team size, organizer and
          description are optional.
        </small>
        <label>
          Destination class
          <select value={cid} onChange={(e) => choose(e.target.value)}>
            {!d.classes.length && (
              <option value="">Create a class first</option>
            )}
            {d.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {className(c)} · {c.term}
              </option>
            ))}
          </select>
        </label>
        <label className="dropzone">
          <FileUp />
          <strong>Choose a CSV file</strong>
          <small>Up to 50 opportunities</small>
          <input
            type="file"
            aria-label="Competitions CSV"
            accept=".csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) read(f);
            }}
          />
        </label>
        {rows.length > 0 && (
          <div className="scrollbox">
            {rows.map((r, i) => (
              <div className="listrow" key={i}>
                <div>
                  <strong>{r.title}</strong>
                  <small>
                    {r.type} · {r.platform} · {when(r.starts, true)} IST
                  </small>
                  <a href={r.link} target="_blank" rel="noreferrer">
                    {new URL(r.link).hostname}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div className="row end">
          <button className="linebtn" onClick={() => done()}>
            Close
          </button>
          <button
            disabled={busy || !rows.length || !cid}
            className="primary"
            onClick={async () => {
              const result = await act("competitions", { classId: cid, rows });
              if (result.error) warn(result.error);
              else done(true);
            }}
          >
            Save as drafts
          </button>
        </div>
      </div>
    </Modal>
  );
}
