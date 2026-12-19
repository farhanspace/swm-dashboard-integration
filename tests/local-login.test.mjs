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
  assert.doesNotMatch(await dashboard.text(), /href="\/(?:company|admin)\/api-keys"/);
});

test("company accounts cannot manage keys via direct links or the API", async () => {
  const request = await signIn("agus");
  assert.equal((await request("/company/api-keys")).status, 404);
  const denied = await request("/admin/api-keys");
  assert.equal(denied.status, 307);
  assert.equal(denied.headers.get("location"), "/company");
  for (const method of ["GET", "POST", "DELETE"]) {
    assert.equal((await request("/api/api-keys", method)).status, 403, method);
  }
});

test("admins retain the key manager and can list keys", async () => {
  const request = await signIn("maya");
  const dashboard = await request("/admin");
  assert.match(await dashboard.text(), /href="\/admin\/api-keys"/);
  assert.equal((await request("/admin/api-keys")).status, 200);
  assert.equal((await request("/api/api-keys")).status, 200);
});
