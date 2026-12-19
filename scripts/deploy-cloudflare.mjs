import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const demoLogin = config.vars?.NEXT_PUBLIC_DEMO_LOGIN === "true" ? "true" : "false";
const env = { ...process.env, NEXT_PUBLIC_DEMO_LOGIN: demoLogin };

function run(args) {
  const result = spawnSync("npx", args, { stdio: "inherit", env, shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["opennextjs-cloudflare", "build"]);
run(["opennextjs-cloudflare", "deploy"]);
