import { Validation } from "./campus.mjs";
export async function snapshot(name, handle, request = fetch) {
  if (
    !/^[\w.-]{1,64}$/.test(handle) ||
    /^\.{1,2}$/.test(handle) ||
    !["Codeforces", "GitHub"].includes(name)
  )
    throw new Validation("Check the platform and username.");
  const options = {
    signal: AbortSignal.timeout(6500),
    redirect: "error",
    headers: { "User-Agent": "SkillTrail-KIT", Accept: "application/json" },
  };
  try {
    if (name === "GitHub") {
      const response = await request(
        "https://api.github.com/users/" + encodeURIComponent(handle),
        options,
      );
      if (!response.ok) throw Error();
      const info = await response.json();
      if (
        info.login?.toLowerCase() !== handle.toLowerCase() ||
        !Number.isSafeInteger(info.public_repos) ||
        info.public_repos < 0
      )
        throw Error();
      return { at: Date.now(), repositories: info.public_repos };
    }
    const response = await request(
      "https://codeforces.com/api/user.status?" +
        new URLSearchParams({ handle, from: "1", count: "1000" }),
      options,
    );
    const { status, result } = await response.json();
    if (!response.ok || status !== "OK" || !Array.isArray(result))
      throw Error();
    return {
      at: Date.now(),
      window: result.length,
      solved: new Set(
        result
          .filter((x) => x.verdict === "OK")
          .map(
            (x) =>
              (x.problem.contestId ?? x.problem.name) + "-" + x.problem.index,
          ),
      ).size,
    };
  } catch {
    throw new Validation(
      name +
        " did not return public activity for that handle. Check the username or try later. Your previous snapshot is unchanged.",
    );
  }
}
