import { useState } from "react";
import Papa from "papaparse";
import { Download, FileUp } from "lucide-react";
import { useApp, Modal, Field, Form, csv, local, type Obj } from "./core";

const columns = ["Title", "Date", "Solved", "Rank", "Rating"];
export function ResultEntry({
  profiles,
  selected,
  close,
}: {
  profiles: Obj[];
  selected: string;
  close: (saved?: string) => void;
}) {
  const { act, busy } = useApp();
  const [mode, setMode] = useState("single"),
    upload = mode === "csv",
    prior = mode === "prior",
    [rows, setRows] = useState<Obj[]>([]),
    [message, warn] = useState(""),
    [site, choose] = useState(selected || profiles[0].name);
  const profile = profiles.find((a) => a.name === site);
  const [handles] = useState(
    () => new Map(profiles.map((a) => [a.id, a.detail])),
  );
  async function read(file: File) {
    warn("");
    setRows([]);
    try {
      if (file.size > 100000) throw Error("Use a CSV smaller than 100 KB.");
      const input = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (v) => v.trim(),
        transform: (v) => v.trim(),
      });
      if (
        input.errors.length ||
        !columns.every((h) => input.meta.fields?.includes(h))
      )
        throw Error("Use the headings from the CSV template.");
      if (!input.data.length || input.data.length > 100)
        throw Error("Select a file with 1 to 100 results.");
      setRows(
        input.data.map(({ Title, Date, Solved, Rank, Rating }) => ({
          title: Title,
          date: Date,
          solved: Solved,
          rank: Rank,
          rating: Rating,
        })),
      );
    } catch (e: any) {
      warn(e.message);
    }
  }
  async function save(values: Obj, remove = false) {
    if (!profile || handles.get(profile.id) !== profile.detail)
      throw Error("The profile changed. Reopen this form.");
    const r = await act("recordResults", {
      id: profile.id,
      name: profile.name,
      handle: profile.detail,
      ...(prior
        ? { priorTotals: remove ? null : values }
        : { rows: upload ? rows : [values] }),
    });
    if (r.error) throw Error(r.error);
    close(site);
  }
  return (
    <Modal title="Add past results" close={() => close()}>
      <div className="stack">
        <p>
          Add past contests or record earlier totals for a linked profile.
          Teachers can see these self-reported results. They earn no KIT points.
        </p>
        <label>
          Linked profile
          <select
            value={site}
            onChange={(e) => {
              choose(e.target.value);
              setRows([]);
              warn("");
            }}
          >
            {profiles.map((a) => (
              <option key={a.id} value={a.name}>
                {a.name} · @{a.detail}
              </option>
            ))}
          </select>
        </label>
        <div className="hubTabs">
          <button
            aria-pressed={mode === "single"}
            onClick={() => setMode("single")}
          >
            One result
          </button>
          <button aria-pressed={upload} onClick={() => setMode("csv")}>
            <FileUp size={16} />
            Import CSV
          </button>
          <button aria-pressed={prior} onClick={() => setMode("prior")}>
            Earlier totals
          </button>
        </div>
        <Form
          key={mode + site}
          submit={
            prior
              ? "Save earlier totals"
              : upload
                ? "Import results"
                : "Save result"
          }
          blocked={busy || (upload && !rows.length)}
          onSave={save}
        >
          {prior ? (
            <>
              <small>
                Enter the totals shown on {site} before you linked this profile.
                Leave unknown values blank. These stay separate from public
                results to avoid counting the same activity twice.
              </small>
              <Field
                label="As of date (IST)"
                type="date"
                name="date"
                min="1970-01-02"
                max={local(
                  profile?.linkedAt || profile?.at || Date.now(),
                ).slice(0, 10)}
                value={
                  profile?.priorTotals?.date ||
                  local(profile?.linkedAt || profile?.at || Date.now()).slice(
                    0,
                    10,
                  )
                }
              />
              <div className="resultNumbers">
                {Object.entries({
                  attempted: "Attempted",
                  solved: "Solved",
                  submissions: "Submissions",
                  contests: "Contests attended",
                }).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    name={key}
                    type="number"
                    value={profile?.priorTotals?.[key]}
                    min={0}
                    max={9999999}
                    optional
                  />
                ))}
              </div>
              {profile?.priorTotals && (
                <button
                  type="button"
                  className="text"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Remove these self-reported totals?"))
                      void save({}, true).catch((e) => warn(e.message));
                  }}
                >
                  Remove earlier totals
                </button>
              )}
              {message && <p role="alert">{message}</p>}
            </>
          ) : upload ? (
            <>
              <button
                type="button"
                className="linebtn"
                onClick={() => csv("SkillTrail-results-template", [columns])}
              >
                <Download size={16} />
                Download CSV template
              </button>
              <small>
                Use one platform per file. Enter dates as YYYY-MM-DD. Leave
                unknown numbers blank. Up to 100 rows.
              </small>
              <label>
                Results CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void read(f);
                    else setRows([]);
                  }}
                />
              </label>
              {message && (
                <p role="alert" className="alert">
                  {message}
                </p>
              )}
              {!!rows.length && (
                <div className="resultPreview">
                  <strong>
                    {rows.length} for {site}
                  </strong>
                  {rows.map((r, i) => (
                    <small key={i}>
                      {r.date} · {r.title}
                    </small>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <Field
                label="Contest name"
                name="title"
                maxLength={140}
                placeholder="Enter the contest title"
              />
              <Field
                label="Contest date"
                name="date"
                type="date"
                min="1970-01-02"
                max={local(Date.now()).slice(0, 10)}
              />
              <small>Optional details · Leave unknown values blank.</small>
              <div className="resultNumbers">
                <Field
                  label="Solved"
                  name="solved"
                  type="number"
                  min={0}
                  max={10000}
                  optional
                />
                <Field
                  label="Rank"
                  name="rank"
                  type="number"
                  min={1}
                  max={100000000}
                  optional
                />
                <Field
                  label="Rating"
                  name="rating"
                  type="number"
                  min={0}
                  max={100000}
                  optional
                />
              </div>
            </>
          )}
        </Form>
      </div>
    </Modal>
  );
}
