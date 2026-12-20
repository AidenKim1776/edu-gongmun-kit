// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
//
// Build a standalone executable with Node's single executable application
// feature. Run on the target platform (Windows for the .exe).
// Output: release/edu-gongmun[.exe] plus the WebAssembly file kordoc needs
// for PDF, to be shipped together in one folder.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const win = process.platform === "win32";
const out = "release";
const exe = join(out, win ? "edu-gongmun.exe" : "edu-gongmun");
mkdirSync("build", { recursive: true });
mkdirSync(out, { recursive: true });

execFileSync(process.execPath, ["scripts/bundle.mjs", "build/edu-gongmun.cjs"], { stdio: "inherit" });

writeFileSync(
  "build/sea-config.json",
  JSON.stringify({ main: "build/edu-gongmun.cjs", output: "build/sea-prep.blob", disableExperimentalSEAWarning: true }),
);
execFileSync(process.execPath, ["--experimental-sea-config", "build/sea-config.json"], { stdio: "inherit" });

copyFileSync(process.execPath, exe);
if (win) {
  // Remove the Node.js signature before injecting; the result is unsigned.
  try {
    execFileSync("signtool", ["remove", "/s", exe], { stdio: "ignore" });
  } catch {
    // signtool is not always on PATH; postject still works on an unsigned copy.
  }
}
const postject = join("node_modules", "postject", "dist", "cli.js");
const args = [postject, exe, "NODE_SEA_BLOB", "build/sea-prep.blob", "--sentinel-fuse", "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"];
if (process.platform === "darwin") args.push("--macho-segment-name", "NODE_SEA");
execFileSync(process.execPath, args, { stdio: "inherit" });

copyFileSync(join("node_modules", "kordoc", "dist", "hayro-pdf.wasm"), join(out, "hayro-pdf.wasm"));
console.log(`built → ${exe}`);
