self.addEventListener("push", (e) => {
  let data = e.data?.json() || {};
  e.waitUntil(
    self.registration.showNotification(data.title || "SkillTrail", {
      body: "Open your inbox for details.",
      tag: data.tag,
      data: { inbox: data.inbox },
      icon: "/brand/skilltrail-mark.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const path = e.notification.data?.inbox;
  const valid =
    typeof path === "string" &&
    /^\/(student\.platform|s\/[A-Za-z0-9_-]+)#Inbox$/.test(path);
  e.waitUntil(
    self.clients.openWindow(valid ? path : "/student.platform#Inbox"),
  );
});
