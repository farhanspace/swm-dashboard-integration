import assert from "node:assert/strict";
import test from "node:test";

const base = "http://localhost:3000";

async function signIn(username) {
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

test("local demo login opens the company dashboard with a valid session", async () => {
  const request = await signIn("agus");
  const me = await request("/api/auth/me");
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.role, "company");
  const dashboard = await request("/company");
  assert.equal(dashboard.status, 200);
});
