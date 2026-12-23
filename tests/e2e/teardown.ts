import { existsSync, readdirSync, rmSync } from "node:fs";

export default function teardown() {
  const run = `e2e-${process.env.E2E_RUN}`;
  if (!process.env.E2E_RUN || !existsSync(".data")) return;
  for (const name of readdirSync(".data")) if (name === run || name.startsWith(`${run}.lock-`)) rmSync(`.data/${name}`, { recursive: true, force: true });
}
