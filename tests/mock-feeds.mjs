// Preloaded exclusively by the child server in server.test.mjs. No outgoing
// network traffic is permitted in this integration test.
globalThis.fetch = async (address, options) => {
  const url = new URL(address);
  if (url.href === "https://contest-hive.vercel.app/api/all") {
    const now = Date.now();
    return Response.json({
      ok: true,
      lastUpdated: new Date(now).toISOString(),
      data: {
        codechef: [
          {
            title: "Public round",
            url: "https://www.codechef.com/START100",
            startTime: new Date(now + 60000).toISOString(),
            endTime: new Date(now + 120000).toISOString(),
          },
        ],
      },
    });
  }
  const match = /^\/users\/(learner[0-7])(\/events\/public)?$/.exec(
    url.pathname,
  );
  if (
    url.origin !== "https://api.github.com" ||
    !match ||
    options.redirect !== "error"
  )
    throw Error("Unexpected external request in server test");
  const login = match[1];
  if (!match[2]) return Response.json({ login, public_repos: 2 });
  const length = Number(login.at(-1)) + 1;
  return Response.json(
    Array.from({ length }, (_, i) => ({
      type: "PushEvent",
      public: true,
      actor: { login },
      created_at: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
    })),
  );
};
