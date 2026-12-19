// Keep the route used in email, the owner's directory and invitations identical.
// Keys select a role. Password and membership checks still run on the server.
export function portalPath(role, keys) {
  if (role === "Student") return "/student.platform";
  const token = keys?.[role];
  if (typeof token !== "string" || !/^[a-zA-Z0-9_-]+$/.test(token))
    throw Error("No portal for that role.");
  return "/s/" + token;
}
export function activationPath(invitation, keys) {
  const path = portalPath(invitation.role, keys);
  // With no preassigned email the first screen must collect the register number.
  return invitation.email
    ? path + "#join=" + encodeURIComponent(invitation.code)
    : path;
}
