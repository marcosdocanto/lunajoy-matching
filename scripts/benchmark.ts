import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { once } from "node:events";
import { cpus, platform, arch } from "node:os";
import { stats } from "./stats";
import { seed } from "../src/server/simulator";
import { directory, intake } from "../docs/examples/reference.json";

const origin = "http://127.0.0.1:3473";
async function measure() {
  const start = performance.now();
  try {
    const res = await fetch(origin + "/match", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(intake),
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    if (
      res.ok &&
      data.results?.length === 100 &&
      data.results[0]?.clinician_id.startsWith("bench-")
    )
      return performance.now() - start;
  } catch {}
  return null;
}
async function main() {
  mkdirSync(".local", { recursive: true });
  const dir = mkdtempSync(".local/bench-");
  try {
    process.env.LUNA_DIRECTORY = dir + "/directory.json";
    process.env.LUNA_DB = dir + "/bench.sqlite";
    process.env.LUNA_ORIGIN = origin;
    writeFileSync(
      process.env.LUNA_DIRECTORY,
      JSON.stringify(
        Array.from({ length: 100 }, (_, i) => ({
          ...directory[i % 2],
          active: true,
          clinician_id: "bench-" + i,
          full_name: "Demo Clinician " + i,
        })),
      ),
    );
    await seed();
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "3473",
      ],
      { stdio: "inherit" },
    );
    const closed = once(server, "close");
    try {
      let ready = false;
      for (let i = 0; i < 80; i++) {
        await delay(200);
        if (server.exitCode !== null) break;
        const profiles = await fetch(origin + "/clinicians", {
          signal: AbortSignal.timeout(2000),
        })
          .then((r) => r.json())
          .catch(() => []);
        if (profiles.length === 100 && profiles[0].clinician_id === "bench-0") {
          ready = true;
          break;
        }
      }
      if (!ready)
        throw Error(
          "Benchmark server unavailable. Build the app first and leave port 3473 free.",
        );
      for (let i = 0; i < 3; i++) await measure();
      const samples = [];
      for (let i = 0; i < 50; i++) samples.push(await measure());
      const summary = stats(samples);
      console.log(
        JSON.stringify(
          {
            date: new Date().toISOString(),
            host: [platform(), arch(), cpus()[0].model],
            node: process.version,
            profiles: 100,
            ...summary,
            below_one_second: summary.p95_ms !== null && summary.p95_ms < 1000,
          },
          null,
          2,
        ),
      );
      if (summary.failed) process.exitCode = 1;
    } finally {
      server.kill();
      await closed;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
