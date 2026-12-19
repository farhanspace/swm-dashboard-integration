import assert from "node:assert/strict";

const base = "http://localhost:3000";

export async function signIn(username) {
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "1234" }),
    redirect: "error",
  });
  assert.equal(login.status, 200, `Login failed for ${username}`);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie, "Missing session cookie");
  return (path, method = "GET") =>
    fetch(base + path, { method, headers: { cookie }, redirect: "manual" });
}
