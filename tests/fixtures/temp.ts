import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { vi, onTestFinished } from "vitest";
export function temp() {
  mkdirSync(".local", { recursive: true });
  const dir = mkdtempSync(".local/test-");
  vi.stubEnv("LUNA_DB", dir + "/luna.sqlite");
  onTestFinished(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}
