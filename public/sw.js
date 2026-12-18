self.addEventListener("push", (e) => {
  let data = e.data?.json() || {};
  e.waitUntil(
    self.registration.showNotification(data.title || "SkillTrail", {
      body: "Open your inbox for details.",
      tag: data.tag,
      icon: "/brand/skilltrail-mark.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/#Inbox"));
});
