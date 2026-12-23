// Deletes the embedded development database in .data/pg. Never touches a database set through DATABASE_URL.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(import.meta.dirname, "..", ".data", "pg");
if (!existsSync(dir)) {
  console.log("Nothing to clear.");
  process.exit(0);
}
const parent = path.dirname(dir);
const markers = readdirSync(parent).filter((f) => /^pg\.lock-[1-9]\d*$/.test(f));
const running = markers.map((f) => Number(f.slice("pg.lock-".length))).filter((pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code !== "ESRCH";
  }
});
if (running.length) {
  console.error(`The app is still running (process ${running.join(", ")}). Stop it first.`);
  process.exit(1);
}
for (const f of ["pg", ...markers]) rmSync(path.join(parent, f), { recursive: true, force: true });
console.log("Cleared. The demos come back the next time you open them.");
