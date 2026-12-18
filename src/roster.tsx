import { emptyRoster } from "./emptyRoster";
import { useState } from "react";
import Papa from "papaparse";
import { unzipSync, strFromU8 } from "fflate";
import { Download, FileUp, FileSpreadsheet, ArrowRight } from "lucide-react";
import {
  useApp,
  Title,
  Card,
  Chip,
  Field,
  Form,
  className,
  csv,
  saveFile,
  type Obj,
} from "./core";
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function parse(rows: string[][]) {
  const map: Record<string, string[]> = {
    name: [
      "name",
      "fullname",
      "studentname",
      "nameofstudent",
      "studentfullname",
      "nameofthestudent",
    ],
    roll: [
      "roll",
      "rollnumber",
      "rollno",
      "registerno",
      "regno",
      "registrationnumber",
      "registernumber",
      "regnumber",
      "register",
      "registerid",
    ],
    email: [
      "email",
      "mail",
      "mailid",
      "emailid",
      "collegeemail",
      "studentemail",
      "collegeemailid",
      "emailaddress",
      "institutionalemail",
    ],
    role: ["role", "userrole"],
    phone: ["phone", "mobile", "mobilenumber", "phonenumber", "whatsappnumber"],
  };
  const key = (s: string) =>
    Object.keys(map).find((k) => map[k].includes(clean(s)));
  const first = rows.findIndex(
    (r) =>
      r.some((t) => key(t) === "name") &&
      r.some((t) => key(t) === "email" || key(t) === "roll"),
  );
  if (first < 0)
    throw Error(
      "Use a header row with Name, Register number and optional Email and Role. Word files need a table.",
    );
  const headers = rows[first].map(key);
  if (headers.filter(Boolean).length !== new Set(headers.filter(Boolean)).size)
    throw Error("Keep only one column per field.");
  const list = rows
    .slice(first + 1)
    .map((r) => {
      const row: Obj = {};
      headers.forEach((k, i) => {
        if (k) row[k] = (r[i] || "").trim();
      });
      return row;
    })
    .filter((r) => Object.values(r).some(Boolean))
    .map((r) => ({
      ...r,
      role:
        (
          {
            student: "Student",
            teacher: "Teacher",
            classrep: "Class Rep",
            classrepresentative: "Class Rep",
          } as Obj
        )[clean(r.role || "Student")] || r.role,
    }));
  if (!list.length || list.length > 500)
    throw Error("Supply 1–500 completed rows, excluding the header.");
  return list;
}
async function read(file: File) {
  if (file.size > 3000000)
    throw Error("The roster file must be smaller than 3 MB.");
  if (/\.csv$/i.test(file.name)) {
    const data = Papa.parse<string[]>(await file.text(), {
      skipEmptyLines: "greedy",
    });
    if (data.errors.some((x) => x.type === "Quotes"))
      throw Error("Check quotation marks in your CSV.");
    return parse(data.data);
  }
  if (!/\.(xlsx|docx)$/i.test(file.name))
    throw Error("Use a .docx, .xlsx or .csv file.");
  let total = 0;
  const raw = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => {
      if (
        ![
          "word/document.xml",
          "xl/sharedStrings.xml",
          "xl/worksheets/sheet1.xml",
        ].includes(e.name)
      )
        return false;
      total += e.originalSize;
      if (total > 10000000)
        throw Error(
          "Document is too large. Export just the student table to CSV.",
        );
      return true;
    },
  });
  function load(path: string) {
    const source = strFromU8(raw[path]);
    if (/<!DOCTYPE|<!ENTITY/i.test(source))
      throw Error("Unsupported document format.");
    const xml = new DOMParser().parseFromString(source, "application/xml");
    if (xml.getElementsByTagName("parsererror").length)
      throw Error("Could not read the office document.");
    return xml;
  }
  const all = (x: Element | Document, n: string) =>
    Array.from(x.getElementsByTagNameNS("*", n));
  const value = (el: Element, n = "t") =>
    all(el, n)
      .map((x) => x.textContent || "")
      .join("");
  if (raw["word/document.xml"]) {
    const t = all(load("word/document.xml"), "tbl")[0];
    if (!t)
      throw Error(
        "Place the class details in a Word table using the template.",
      );
    return parse(all(t, "tr").map((r) => all(r, "tc").map((c) => value(c))));
  }
  if (!raw["xl/worksheets/sheet1.xml"])
    throw Error("Use the first worksheet of an Excel workbook.");
  const ss = raw["xl/sharedStrings.xml"]
    ? all(load("xl/sharedStrings.xml"), "si").map((si) => value(si))
    : [];
  return parse(
    all(load("xl/worksheets/sheet1.xml"), "row").map((r) => {
      const row: string[] = [];
      for (const c of all(r, "c")) {
        const col = (c.getAttribute("r") || "").replace(/[0-9]/g, "");
        const idx =
          Array.from(col).reduce((n, k) => 26 * n + k.charCodeAt(0) - 64, 0) -
          1;
        if (idx < 0 || idx > 150) continue;
        if (all(c, "f").length)
          throw Error("Paste formulas as plain values before importing.");
        const v = value(c, "v");
        row[idx] =
          c.getAttribute("t") === "s"
            ? ss[Number(v)] || ""
            : c.getAttribute("t") === "inlineStr"
              ? value(c)
              : v;
      }
      return row;
    }),
  );
}
export function Roster() {
  const { d, act, open, go, busy } = useApp();
  const [chosen, setId] = useState(""),
    [reading, readBusy] = useState(false),
    [rows, setRows] = useState<Obj[]>([]),
    [checked, review] = useState<Obj[]>([]),
    [error, err] = useState(""),
    [filename, file] = useState(""),
    [done, saved] = useState(0),
    [packed, pack] = useState(""),
    [unlock, key] = useState("");
  const ok = checked.filter((r) => r.ok).length;
  const cid =
    chosen ||
    d.classes.find((c) => c.department === "AIDS" && c.name === "AIDS-A")?.id ||
    d.classes[0]?.id ||
    "";
  const selected = d.classes.find((c) => c.id === cid);
  async function preview(f?: File) {
    if (f) {
      file(f.name);
      pack("");
      key("");
    }
    readBusy(true);
    saved(0);
    setRows([]);
    review([]);
    err("");
    try {
      if (f && /\.json$/i.test(f.name)) {
        if (f.size > 500000)
          throw Error("This file is too large for a sealed roster.");
        pack(await f.text());
        return;
      }
      const data = f ? await read(f) : undefined;
      const r = await act("import", {
        ...(f ? { rows: data } : { packed, unlock }),
        preview: true,
        classId: cid,
      });
      if (r.error) throw Error(r.error);
      setRows(data || r.roster);
      review(r.rows);
    } catch (e: any) {
      err(e.message);
    } finally {
      readBusy(false);
    }
  }
  return (
    <>
      <Title
        title="Register a class"
        sub="Select an assigned class to register members."
      >
        <button
          className="linebtn"
          onClick={() =>
            saveFile(
              "Class-roster.docx",
              new Blob([new Uint8Array(emptyRoster())], {
                type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              }),
            )
          }
        >
          <Download />
          Word template
        </button>
        <button
          className="linebtn"
          onClick={() =>
            csv("Class-roster", [
              ["Name", "Register number", "Email", "Mobile", "Role"],
            ])
          }
        >
          <FileSpreadsheet />
          CSV template
        </button>
      </Title>
      {!d.classes.length ? (
        <Card title="Create your first class">
          <p>Set the department, year and section before adding students.</p>
          <button className="primary" onClick={() => open("Class")}>
            Create class
          </button>
        </Card>
      ) : (
        <>
          <div className="stepbar">
            {["Choose a class", "Review records", "Issue invitations"].map(
              (s, i) => (
                <span
                  className={i <= (done ? 2 : rows.length ? 1 : 0) ? "go" : ""}
                  key={s}
                >
                  <b>{i + 1}</b>
                  {s}
                </span>
              ),
            )}
          </div>
          <div className="dashboard">
            <Card title="Class details">
              <div className="stack">
                <label>
                  Destination class
                  <select
                    disabled={busy || reading}
                    value={cid}
                    onChange={(e) => {
                      setId(e.target.value);
                      pack("");
                      key("");
                      file("");
                      setRows([]);
                      review([]);
                      err("");
                      saved(0);
                    }}
                  >
                    {d.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {className(c)} · {c.term}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="dropzone">
                  <FileUp size={32} />
                  <strong>
                    {reading
                      ? "Reviewing the roster…"
                      : filename || "Select a roster document"}
                  </strong>
                  <small>
                    Word, Excel, CSV or encrypted KIT JSON · Up to 500 records
                  </small>
                  <input
                    disabled={busy || reading}
                    type="file"
                    aria-label="Roster document"
                    accept=".csv,.docx,.xlsx,.json"
                    key={cid}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) preview(f);
                    }}
                  />
                </label>
                {packed && !rows.length && (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      preview();
                    }}
                  >
                    <label>
                      Private roster key
                      <input
                        required
                        type="password"
                        autoComplete="off"
                        value={unlock}
                        onChange={(e) => key(e.target.value)}
                        placeholder="Paste the owner key here"
                      />
                    </label>
                    <button className="primary" disabled={busy || reading}>
                      Unlock and review
                    </button>
                  </form>
                )}
                {error && (
                  <p role="alert" className="alert">
                    {error}
                  </p>
                )}
              </div>
            </Card>
            <Card title="Before you import">
              <div className="stack">
                <p>
                  Give each student a full name and a register number. Email can
                  be supplied at first sign-in. For the AIDS-A encrypted file,
                  choose AIDS-A in AIDS and paste the owner key when prompted.
                </p>
                <p>
                  Use Student or Class Rep in the optional Role column. Leave it
                  blank for Student. Include an optional Mobile column for
                  consented SMS alerts.
                </p>
                <div className="notice">
                  Passwords stay outside the document. Preview and fix
                  duplicates before registration.
                </div>
              </div>
            </Card>
          </div>
          {!!done && (
            <Card
              title={
                done +
                (done === 1 ? " membership created" : " memberships created")
              }
            >
              <p>
                {rows.length - done} skipped. Save the private codes. Students
                without an assigned email start with their register number and
                temporary password, then verify their email.
              </p>
              <button className="text" onClick={() => go("People")}>
                Manage members <ArrowRight />
              </button>
            </Card>
          )}
          {!!rows.length && !done && (
            <>
              <Card
                title="Check the roster"
                action={
                  <div className="row">
                    <Chip>{ok} ready</Chip>
                    <Chip i={3}>{rows.length - ok} skipped</Chip>
                    {rows.length > ok && (
                      <button
                        className="text"
                        onClick={() =>
                          csv("Roster-errors", [
                            ["Row", "Name", "Issue"],
                            ...checked
                              .filter((r) => !r.ok)
                              .map((r) => [
                                r.row,
                                rows[r.row - 2].name,
                                r.issue,
                              ]),
                          ])
                        }
                      >
                        Save errors
                      </button>
                    )}
                  </div>
                }
              >
                <div className="scrollbox">
                  {checked.map((r, i) => (
                    <div className="listrow" key={r.row}>
                      <span>{r.row}</span>
                      <div className="grow">
                        <strong>
                          {rows[i].name}
                          {rows[i].roll && " · " + rows[i].roll}
                        </strong>
                        <small>
                          {rows[i].email || "Collect email at sign-in"} ·{" "}
                          {rows[i].role}
                        </small>
                      </div>
                      <Chip i={r.ok ? 0 : 3}>{r.ok ? "Ready" : r.issue}</Chip>
                    </div>
                  ))}
                </div>
              </Card>
              {!!ok && (
                <Card
                  title={
                    packed
                      ? "Confirm class registration"
                      : "Set a temporary class password"
                  }
                >
                  <Form
                    submit={
                      "Register " + ok + (ok === 1 ? " member" : " members")
                    }
                    onSave={async (v) => {
                      if (v.starter !== v.confirm)
                        throw Error("The temporary passwords must match.");
                      if (
                        !confirm(
                          "Register " +
                            ok +
                            " member(s) in " +
                            selected?.name +
                            "? Other rows will be skipped.",
                        )
                      )
                        return;
                      const r = await act("import", {
                        classId: cid,
                        expected: ok,
                        ...(packed
                          ? { packed, unlock }
                          : { starter: v.starter, rows }),
                        preview: false,
                      });
                      if (r.error) throw Error(r.error);
                      saved(ok);
                      key("");
                      pack("");
                      open("Private invitations", { list: r.invites });
                    }}
                  >
                    {packed ? (
                      <p className="notice">
                        The encrypted class file includes the temporary password
                        setting. Give each student a separate private invitation
                        code after registration.
                      </p>
                    ) : (
                      <div className="pair">
                        <Field
                          type="password"
                          name="starter"
                          label="Temporary password"
                          minLength={10}
                          maxLength={128}
                          autoComplete="new-password"
                        />
                        <Field
                          type="password"
                          name="confirm"
                          label="Repeat temporary password"
                          minLength={10}
                          maxLength={128}
                          autoComplete="new-password"
                        />
                      </div>
                    )}
                    <p>
                      Share the temporary password separately. Everyone needs
                      their own verification code and must choose a different
                      personal password. Activation expires after seven days.
                    </p>
                  </Form>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
