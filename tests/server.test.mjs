const defaultOwnerEmail = "owner@local.invalid";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
const port = 19000 + Math.floor(Math.random() * 9000),
  url = "http://127.0.0.1:" + port;
const path = mkdtempSync(join(tmpdir(), "skilltrail-"));
let links = {};
function client(role = "Student") {
  let cookie = "";
  return async (op, args = {}, failure = false) => {
    const r = await fetch(url + "/api", {
      method: "POST",
      headers: {
        cookie,
        "Content-Type": "application/json",
        "X-SkillTrail": "web",
      },
      body: JSON.stringify({ op, portal: links[role], ...args }),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const body = await r.json();
    assert.equal(r.ok, !failure, op + " " + body.error);
    return body;
  };
}
test("Single KIT setup, account isolation, private role links, session revocation and restart", async (t) => {
  let proc;
  async function start() {
    proc = spawn(
      process.execPath,
      ["--import", "./tests/mock-feeds.mjs", "server.mjs"],
      {
        env: {
          ...process.env,
          PORT: String(port),
          SKILLTRAIL_DB: "local",
          OWNER_EMAIL: defaultOwnerEmail,
          SKILLTRAIL_DATA: path,
          SUPABASE_URL: "",
          PUBLIC_ORIGIN: "",
          DISABLE_DEMO: "no",
        },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    const [chunk] = await once(proc.stdout, "data");
    return String(chunk).match(/owner=([\w-]+)/)[1];
  }
  async function stop() {
    if (proc.exitCode == null) {
      let p = once(proc, "exit");
      proc.kill();
      await p;
    }
  }
  t.after(async () => {
    await stop();
    rmSync(path, { recursive: true, force: true });
  });
  const setupKey = await start(),
    owner = client("Administrator"),
    teacher = client("Teacher"),
    student = client(),
    other = client(),
    outsider = client();
  assert.equal((await outsider("contestSchedule")).expired, true);
  const password = "This is for isolated tests only.";
  const setup = {
    setupKey,
    label: "Campus A",
    name: "Owner A",
    email: defaultOwnerEmail,
    password,
  };
  await outsider("setup", { ...setup, setupKey: "wrong" }, true);

  assert.equal((await outsider("config")).ownerEmail, undefined);
  assert.equal(
    (await outsider("config", { setupKey: "bad" }, true)).ownerEmail,
    undefined,
  );
  assert.equal(
    (await owner("config", { setupKey })).ownerEmail,
    defaultOwnerEmail,
  );
  const mismatch = { ...setup, email: "wrong@a.invalid" };
  await outsider("setup", mismatch, true);
  await outsider("emailCode", { ...mismatch, flow: "setup" }, true);
  const ownerSetup = await owner("setup", setup);
  assert.equal(ownerSetup.data.me.email, defaultOwnerEmail);
  assert.equal((await owner("config", { setupKey })).ownerEmail, undefined);
  links = ownerSetup.data.roleLinks;
  assert.equal((await client("Administrator")("config")).ownerEmail, undefined);
  await owner("contestSchedule", {}, true);
  assert.equal(Object.keys(links).length, 7);
  assert.equal(new Set(Object.values(links)).size, 7);
  for (const [role, token] of Object.entries(links)) {
    const c = await outsider("config", { portal: token });
    assert.equal(c.role, role);
    assert.equal(c.signedIn, false);
    assert(!c.roleLinks && !c.ownerEmail && !c.setup);
    assert(!Object.values(links).some((k) => JSON.stringify(c).includes(k)));
    assert.equal(
      (await outsider("config", { portal: token, resume: true })).data,
      undefined,
    );
    const start = await owner("config", { portal: token, resume: true });
    if (role === "Administrator") {
      assert.equal(start.data.me.id, ownerSetup.data.me.id);
      assert.deepEqual(start.data.roleLinks, links);
    } else {
      assert.equal(start.signedIn, false);
      assert.equal(start.data, undefined);
    }
    if (role !== "Administrator") {
      const otherPortal = await owner("config", { portal: token });
      assert(!otherPortal.signedIn);
      const response = await owner("load", {
        portal: token,
        actor: ownerSetup.data.me.id,
        rev: (await owner("load")).data.rev,
      });
      assert.equal(response.expired, true);
      assert(!response.data);
    }
  }
  assert.equal((await outsider("config", { portal: "" })).role, "Student");
  assert.equal((await outsider("config")).demo, false);
  await outsider("login", { email: setup.email, password }, true);
  await outsider("config", { portal: "invalid" }, true);
  await outsider("demo", {}, true);
  await other(
    "setup",
    {
      ...setup,
      label: "Campus B",
      email: "owner@b.invalid",
    },
    true,
  );
  await other("setup", { ...setup, label: "Campus B" }, true);
  await owner("department", { department: "Data Science" });
  const first = await owner("invite", {
    role: "Teacher",
    name: "Teacher",
    email: "teacher@a.invalid",
    department: "Data Science",
  });
  const second = await owner("invite", {
    role: "Teacher",
    name: "Mentor",
    email: "mentor@a.invalid",
    department: "Data Science",
  });
  let { data } = await owner("class", {
    adviser: first.data.members.at(-1).id,
    mentor: second.data.members.at(-1).id,
    name: "A",
    department: "Data Science",
    term: "2026",
  });
  const classId = data.classes[0].id;
  let userId = "",
    recovery = "";
  for (const [role, c] of [
    ["Teacher", teacher],
    ["Student", student],
  ]) {
    const email = role + "@a.invalid",
      r =
        role === "Teacher"
          ? first
          : await owner("invite", { role, name: role, email, classId });
    const args = {
      invite: r.invites[0].code,
      email,
      password,
      ...(role === "Student" ? { phone: "+12025550123", whatsapp: "on" } : {}),
    };
    const a = await c("join", args);
    assert.equal(a.data.me.role, role);
    if (role === "Student") {
      userId = a.data.me.id;
      recovery = a.recovery;
    }
    await outsider("join", args, true);
  }
  for (const send of [owner, teacher, student])
    await send("whatsapp", { action: "list" }, true);
  assert(!(await student("load")).data.me.prefs.whatsapp);

  assert.equal((await other("load")).expired, true);
  assert.equal((await student("load")).data.roleLinks, undefined);
  await student("access", { id: userId }, true);
  await other(
    "login",
    { email: "student@a.invalid", password, portal: links.Teacher },
    true,
  );
  await student(
    "invite",
    { name: "Hacker", email: "h@a.invalid", role: "Principal" },
    true,
  );
  const group = Array.from({ length: 8 }, (_, i) => ({
    send: client(),
    name: "Learner " + i,
    email: "test" + i + "@example.invalid",
  }));
  await Promise.all(
    group.map(async ({ send, name, email }) => {
      const created = await teacher("invite", {
        role: "Student",
        name,
        email,
        classId,
      });
      assert(!created.data.roleLinks);
      assert.equal(created.invites[0].signInPath, "/student.platform");
      assert(!JSON.stringify(created).includes(links.Administrator));
      await send("join", { email, password, invite: created.invites[0].code });
      await send("logout");
    }),
  );
  await Promise.all(
    group.map(async ({ send, name, email }, i) => {
      const signed = await send("login", { email, password });
      assert.equal(signed.data.me.name, name);
      const calendar = await send("contestSchedule", {
        actor: signed.data.me.id,
      });
      assert.equal(calendar.events[0].platform, "CodeChef");
      assert.equal(calendar.events[0].title, "Public round");
      assert(!calendar.data && !calendar.events[0].mine);
      await send("lesson", { id: "c-1", answer: "3" });
      await send("item", {
        kind: "Account",
        name: "GitHub",
        detail: "learner" + i,
      });
      const created = await send("item", {
        kind: "Account",
        name: "LeetCode",
        detail: "student" + i,
      });
      const item = created.data.items.find((x) => x.name === "LeetCode");
      const github = created.data.items.find((x) => x.name === "GitHub");
      const synced = await send("sync", { id: github.id });
      assert.equal(
        synced.data.streaks.rows.find((x) => x.id === github.id).current,
        i + 1,
      );
      assert.equal(
        synced.data.items.find((x) => x.id === github.id).sync.repositories,
        2,
      );
      const day = created.data.streaks.today;
      const check = {
        id: item.id,
        name: item.name,
        handle: item.detail,
        day,
        active: true,
      };
      const result = { title: "Challenge " + i, date: "2025-01-01", solved: i };
      await send("recordResults", {
        id: item.id,
        name: item.name,
        handle: item.detail,
        rows: [result],
      });
      await send("practiceDay", check);
      if (i % 2) await send("practiceDay", { ...check, day: day - 1 });
      const loaded = (await send("load")).data;
      assert.equal(loaded.me.name, name);
      const entries = loaded.items.find((x) => x.id === item.id).entries;
      assert.equal(entries.length, 1);
      assert.equal(entries[0].solved, i);
      assert.equal(entries[0].title, result.title);
      assert.equal(
        loaded.streaks.rows.find((x) => x.id === item.id).current,
        1 + (i % 2),
      );
      const rollover = await send("load", {
        actor: loaded.me.id,
        rev: loaded.rev,
        streakDay: day - 1,
      });
      assert.equal(rollover.data.streaks.today, day);
    }),
  );
  const report = (await teacher("load")).data.platformReport;
  assert.equal(
    report.filter(
      (x) => x.lessons === 1 && x.profiles.some((a) => a.name === "GitHub"),
    ).length,
    8,
  );
  const connected = report.filter((x) =>
    x.profiles.some((a) => a.personalCount),
  );
  assert.equal(connected.length, 8);
  const sample = connected[0];
  await group[0].send("studentResults", { id: sample.id }, true);
  const detail = await teacher("studentResults", { id: sample.id });
  assert(!detail.data);
  assert.equal(
    detail.profiles.find((x) => x.name === "LeetCode").entries.length,
    1,
  );
  const row = {
    email: "person@test.invalid",
    name: "Test Person",
    roll: "0004",
  };
  const batch = {
    classId,
    rows: [
      row,
      { ...row, roll: "0005" },
      { ...row, email: "rep@test.invalid", role: "Class Rep" },
    ],
    expected: 1,
  };
  const adminInvite = {
    email: "another@test.invalid",
    role: "Administrator",
    name: "Second administrator",
  };
  await teacher("invite", adminInvite, true);
  await student("invite", adminInvite, true);
  const offered = await owner("invite", adminInvite);
  const pending = offered.data.members.find(
    (x) => x.email === adminInvite.email,
  );
  const cancel = {
    id: pending.id,
    memberIds: [pending.id],
    confirmEmail: adminInvite.email,
  };
  await teacher("cancelInvite", cancel, true);
  await owner("cancelInvite", cancel);
  await outsider(
    "join",
    { email: adminInvite.email, password, invite: offered.invites[0].code },
    true,
  );
  const permitted = await teacher("import", { ...batch, preview: true });
  assert.equal(permitted.rows.filter((x) => x.ok).length, 1);
  await teacher("import", { ...batch, classId: "wrong", preview: true }, true);
  const preview = await owner("import", { ...batch, preview: true });
  assert.equal(preview.rows.filter((x) => x.ok).length, 1);
  assert(!preview.invites);
  assert.equal((await owner("load")).data.members.length, 4 + group.length);
  await owner("import", batch, true);
  const starter = "First shared temporary password";
  const registered = await owner("import", { ...batch, starter });
  assert.equal(registered.invites.length, 1);
  assert(!JSON.stringify(registered).includes(starter));
  assert(!JSON.stringify(registered).includes("starterHash"));
  const invite = registered.invites[0].code;
  const args = { email: row.email, password, starter, invite };
  await outsider("login", { email: row.email, password: starter }, true);
  await outsider("join", { ...args, invite: "" }, true);
  await outsider("join", { ...args, starter: "incorrect" }, true);
  await outsider("join", { ...args, password: starter }, true);
  const activated = await outsider("join", args);
  assert.equal(activated.data.me.roll, "0004");
  await outsider("join", args, true);
  await outsider("login", { email: row.email, password: starter }, true);
  await outsider("login", { email: row.email, password });
  await outsider("changePassword", {
    old: password,
    next: "A changed personal passphrase",
  });
  await outsider("login", { email: row.email, password }, true);
  await outsider("login", {
    email: row.email,
    password: "A changed personal passphrase",
  });
  await teacher("post", { classId, title: "Course", body: "Notice" });
  assert.equal((await student("load")).data.inbox[0].title, "Course");
  await student("quizStart", { course: "python", level: "Medium", count: 5 });
  await student("item", { kind: "Project", name: "Trail", progress: 40 });
  const sandbox = client();
  assert.equal((await sandbox("demo", { setupKey })).data.demo, true);
  await sandbox("switch", { id: userId }, true);
  const deputy = client("Administrator");
  const created = await owner("invite", adminInvite);
  const adminId = created.data.members.find(
    (x) => x.email === adminInvite.email,
  ).id;
  const renewed = await owner("renew", { id: adminId });
  const credentials = { email: adminInvite.email, password };
  await deputy(
    "join",
    { ...credentials, invite: created.invites[0].code },
    true,
  );
  const accepted = await deputy("join", {
    ...credentials,
    invite: renewed.invites[0].code,
  });
  assert.equal(accepted.data.me.role, "Administrator");
  await deputy("whatsapp", { action: "list" }, true);
  assert.equal(accepted.data.roleLinks, undefined);
  assert.equal((await deputy("load")).data.roleLinks, undefined);
  await deputy("access", { id: ownerSetup.data.me.id }, true);
  await deputy(
    "deleteAccount",
    {
      id: ownerSetup.data.me.id,
      confirmEmail: setup.email,
      memberIds: [ownerSetup.data.me.id],
    },
    true,
  );
  const own = {
    id: adminId,
    memberIds: [adminId],
    confirmEmail: adminInvite.email,
  };
  await deputy("deleteAccount", own, true);
  await deputy("access", { id: adminId }, true);
  await teacher("deleteAccount", own, true);
  await owner(
    "deleteAccount",
    { ...own, confirmEmail: "wrong@test.invalid" },
    true,
  );
  await teacher("deleteAccount", own, true);
  await owner("access", { id: adminId });
  assert.equal((await deputy("load")).expired, true);
  await owner("access", { id: adminId });
  await deputy("login", credentials);
  const extra = await deputy("invite", {
    ...adminInvite,
    email: "extra@test.invalid",
  });
  assert.equal(extra.invites[0].role, "Administrator");
  const deleteImported = {
    id: activated.data.me.id,
    memberIds: [activated.data.me.id],
    confirmEmail: row.email,
  };
  await deputy("deleteAccount", deleteImported);
  assert.equal((await outsider("load")).expired, true);
  await outsider(
    "login",
    { email: row.email, password: "A changed personal passphrase" },
    true,
  );
  await deputy("invite", { ...row, role: "Student", classId });
  await stop();
  await start();
  await Promise.all(
    group.map(async ({ send, name }, i) => {
      const restored = (await send("load")).data;
      assert.equal(restored.me.name, name);
      assert.equal(
        restored.streaks.rows.find((x) => x.name === "GitHub").current,
        i + 1,
      );
      assert.equal(
        restored.streaks.rows.find((x) => x.name === "LeetCode").current,
        1 + (i % 2),
      );
      assert.equal(
        restored.items.find((x) => x.kind === "Account").detail,
        "learner" + i,
      );
    }),
  );
  const restored = await Promise.all([
    student("load"),
    teacher("load"),
    owner("load"),
  ]);
  assert.deepEqual(
    restored.map((r) => r.data.me.role),
    ["Student", "Teacher", "Administrator"],
  );
  assert.equal(
    (await student("load", { portal: links.Teacher })).expired,
    true,
  );
  assert.equal((await teacher("load", { actor: userId })).expired, true);
  await teacher("logout");
  await stop();
  await start();
  assert.equal((await teacher("config")).signedIn, false);
  assert.equal((await teacher("config", { resume: true })).data, undefined);
  assert.equal((await student("config")).signedIn, true);
  const returning = await student("config", { portal: "", resume: true });
  assert.equal(returning.data.me.role, "Student");
  assert.equal(returning.data.roleLinks, undefined);
  const creds = { email: "student@a.invalid", password };
  let fresh = await student("login", creds);
  assert.equal(fresh.data.studio.run.course, "python");
  assert.equal(fresh.data.items[0].progress, 40);
  await student("reset", {
    ...creds,
    pin: recovery,
    password: "New test passphrase",
  });
  await outsider("login", creds, true);
  await owner("login", setup);
  assert.equal(
    (await deputy("login", credentials)).data.me.role,
    "Administrator",
  );
  const removed = await owner("deleteAccount", own);
  assert(!removed.data.members.some((x) => x.id === adminId));
  assert(!removed.removal);
  assert.equal((await deputy("load")).expired, true);
  await deputy("login", credentials, true);
  await owner("access", { id: userId });
  const blocked = await student("config", { portal: "", resume: true });
  assert.equal(blocked.signedIn, false);
  assert.equal(blocked.data, undefined);
  assert.equal((await student("load")).expired, true);
});
