// Builds the app when the code changed since the last build, then starts it on this computer only.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const newest = (target) => {
  const stat = fs.statSync(target, { throwIfNoEntry: false });
  if (!stat) return 0;
  if (!stat.isDirectory()) return stat.mtimeMs;
  return Math.max(stat.mtimeMs, ...fs.readdirSync(target).map((name) => newest(path.join(target, name))));
};

const next = (...args) => {
  const { status } = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", ...args], { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
};

const built = fs.statSync(".next/BUILD_ID", { throwIfNoEntry: false })?.mtimeMs ?? 0;
const changed = Math.max(...["src", "package-lock.json", "next.config.ts"].map(newest));
if (changed > built) next("build");
next("start", "-H", "127.0.0.1", "-p", process.env.PORT ?? "3000");
