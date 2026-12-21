// Parse the direct confirmation URL without navigating to it. Never follow
// redirect_to or pass the URL to fetch, even when email templates use localhost.
export function readVerificationLink(value, project) {
  if (typeof value !== "string" || value.length > 4096) return null;
  const raw = value.trim();
  const endpoint = project + "/auth/v1/verify";
  if (!raw.startsWith(endpoint + "?") || /[\s#\\]/.test(raw)) return null;
  const params = new URLSearchParams(raw.slice(endpoint.length + 1));
  const hashes = params.getAll("token");
  const types = params.getAll("type");
  if (
    hashes.length !== 1 ||
    types.length !== 1 ||
    !/^[A-Za-z0-9_-]{32,256}$/.test(hashes[0]) ||
    !["invite", "magiclink", "email", "recovery"].includes(types[0]) ||
    [...params.keys()].some(
      (key) => !["token", "type", "redirect_to"].includes(key),
    )
  )
    return null;
  return {
    type: types[0] === "magiclink" ? "email" : types[0],
    tokenHash: hashes[0],
    clean: endpoint + "?type=" + types[0] + "&token=" + hashes[0],
  };
}
