process.env.DATA_ENCRYPTION_KEY = "9".repeat(64);
import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, view, hash } from "../server/campus.mjs";
import { detachAccount, flushCleanup } from "../server/removal.mjs";
import { cloud, identify, ownerId } from "../server/identity.mjs";
import { storage } from "../server/storage.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function request(m, ...other) {
  return {
    op: "deleteAccount",
    id: m.id,
    memberIds: [m.id, ...other],
    confirmEmail: m.email,
  };
}

test("An admin can remove another admin. All six non-admin roles, self-deletion and stale confirmations are blocked", () => {
  const d = demo(),
    admin = d.members[6],
    student = d.members[0];
  for (const viewer of d.members.slice(0, 6)) {
    assert.throws(() => act(d, viewer, request(admin)));
    assert.throws(() =>
      act(d, viewer, {
        op: "invite",
        name: "Additional",
        role: "Administrator",
        email: "more@example.invalid",
      }),
    );
  }
  assert.throws(() => act(d, admin, request(admin)));
  assert.throws(() => act(d, admin, { op: "access", id: admin.id }));
  assert.throws(() =>
    act(d, admin, {
      ...request(student),
      confirmEmail: "wrong@example.invalid",
    }),
  );
  act(d, admin, {
    op: "invite",
    name: "New admin",
    email: student.email,
    role: "Administrator",
  });
  const other = d.members.at(-1);
  assert.throws(() => act(d, admin, request(student)));
  assert.throws(() => act(d, admin, request(student, student.id)));
  assert.throws(() =>
    act(d, admin, {
      op: "deleteAccount",
      id: other.id,
      confirmEmail: other.email,
      memberIds: [other.id],
    }),
  );
  other.account = student.account;
  assert.throws(() => act(d, other, request(student, other.id)));
  act(d, other, request(admin));
  assert(!d.members.includes(admin));
  assert(d.members.includes(other));
  assert.equal(view(d, other).me.role, "Administrator");
});
test("Removing a college account clears roles, files, quiz progress, mentoring and team associations", () => {
  const d = demo(),
    admin = d.members[6],
    student = d.members[0],
    next = d.members[1],
    id = student.id;
  act(d, admin, {
    op: "invite",
    name: "Same person",
    email: student.email,
    role: "Teacher",
    department: d.classes[0].department,
  });
  const pending = d.members.at(-1);
  act(d, student, { op: "quizStart", course: "java", level: "Easy", count: 5 });
  act(d, student, { op: "mentor", topic: "Question" });
  const mentor = d.mentors[0].id;
  d.assignments = [{ done: { [id]: { score: 4 }, [next.id]: { score: 2 } } }];
  d.teams = [
    {
      owner: id,
      users: [
        { id, status: "Joined" },
        { id: next.id, status: "Joined" },
      ],
    },
    { owner: id, users: [{ id, status: "Joined" }] },
  ];
  d.events[0].responses.push({
    member: id,
    file: "one",
    history: [{ file: "two" }, { file: "one" }],
  });
  d.events[0].frozen = [{ member: id }, { member: next.id }];
  d.jobs.push({ member: id });
  const r = act(d, admin, request(student, pending.id));
  assert.deepEqual(new Set(r.removal.files), new Set(["one", "two"]));
  assert(!d.members.some((m) => m.email === student.email));
  for (const k of ["mentors", "items", "jobs", "inbox", "history"])
    assert(!d[k].some((x) => x.member === id));
  assert(!d.inbox.some((n) => n.key === mentor));
  assert(
    !d.events.some(
      (e) =>
        e.responses.some((r) => r.member === id) ||
        e.frozen?.some((r) => r.member === id),
    ),
  );
  assert.equal(d.teams.length, 1);
  assert.equal(d.teams[0].owner, next.id);
  assert(!d.learning[id]);
  assert(!d.assignments[0].done[id]);
  assert.equal(d.assignments[0].done[next.id].score, 2);
  assert.match(d.audit.at(-1).action, /Deleted account/);
});
test("Credentials remain until the final college removes a person. Original setup stays private.", async () => {
  const user = { email: "owner@example.invalid", id: "same", uid: "linked" };
  const state = {
    owner: user.id,
    accounts: [user],
    campuses: [
      { members: [] },
      { members: [{ account: user.id, active: false }] },
    ],
  };
  const removal = { account: user.id, files: [] };
  detachAccount(state, removal, ownerId(state));
  assert.equal(state.accounts.length, 1);
  assert(!state.cleanup);
  state.campuses[1].members = [];
  detachAccount(state, removal, ownerId(state));
  assert.equal(state.accounts.length, 0);
  assert.equal(state.ownerEmailHash, hash(user.email));
  assert.equal(state.cleanup[0].uid, user.uid);
  await assert.rejects(
    identify({
      state,
      b: { op: "setup", email: "unrelated@example.invalid", setupKey: "test" },
      ownerKey: "test",
    }),
  );
});
test("Failed cleanup is retried, never deletes a newly linked identity, and evidence is removed from SQLite", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "st-files-"));
  const db = storage(dir, null);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await db.save("file-abc", { data: "example" });
  const state = {
    accounts: [{ uid: "kept" }],
    cleanup: [
      { files: ["abc"], uid: "dropped" },
      { uid: "kept", files: [] },
    ],
  };
  const attempts = [];
  await flushCleanup(state, db, async (uid) => {
    attempts.push(uid);
    throw Error("offline");
  });
  assert.deepEqual(attempts, ["dropped"]);
  assert.equal(await db.get("file-abc"), null);
  assert.deepEqual(state.cleanup, [{ files: [], uid: "dropped" }]);
  await flushCleanup(state, db, async (uid) => {
    attempts.push(uid);
  });
  assert.equal(state.cleanup.length, 0);
  assert.deepEqual(attempts, ["dropped", "dropped"]);
});
test("Mock Supabase cleanup sends only the unlinked UID and evidence ID to the admin and storage APIs", async (t) => {
  const uid = "fefe0fce-48bc-4daa-b198-ed910986b497";
  const url = "https://skilltrail.invalid";
  const secret = (process.env.SUPABASE_SECRET_KEY = "sb_secret_mock");
  const db = storage("", { url });
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const u = new URL(url);
    assert(["GET", "DELETE"].includes(options.method));
    assert.equal(new Headers(options.headers).get("apikey"), secret);
    paths.push(options.method + " " + u.pathname + u.search);
    return Response.json(u.pathname.startsWith("/rest/") ? [] : { id: uid });
  });
  const state = { accounts: [], cleanup: [{ uid, files: ["demo"] }] };
  await flushCleanup(state, db, (id) => cloud.removeUser(url, id));
  assert.deepEqual(paths, [
    "GET /auth/v1/admin/users/" + uid,
    "DELETE /auth/v1/admin/users/" + uid,
    "DELETE /rest/v1/skilltrail_records?key=eq.file-demo",
  ]);
  assert(!state.cleanup.length);
});
