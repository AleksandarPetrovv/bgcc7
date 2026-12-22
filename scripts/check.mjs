// everything that must pass before a push; the type check, lint and checks run side by side
// run: pnpm check
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
// schema-drift needs the live database
const checks = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".check.mjs") && f !== "schema-drift.check.mjs");
const jobs = [
  ["types", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  ["lint", ["node_modules/eslint/bin/eslint.js"]],
  ...checks.map((f) => [f.replace(".check.mjs", ""), ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", `scripts/${f}`]]),
];

const run = ([name, args]) =>
  new Promise((done) => {
    let out = "";
    const child = spawn(process.execPath, args, { cwd: root });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => done({ name, ok: false, out: String(e) }));
    child.on("close", (code) => done({ name, ok: code === 0, out }));
  });

const results = await Promise.all(jobs.map(run));
for (const { name, ok, out } of results) console.log(ok ? `ok ${name}` : `FAILED ${name}\n${out.trim()}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
