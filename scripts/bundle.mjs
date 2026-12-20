// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
//
// Bundle the CLI and its dependencies into one CommonJS file, ready to be
// embedded in a Node single executable (see scripts/build-exe.mjs).
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const outfile = process.argv[2] ?? "build/edu-gongmun.cjs";

// kordoc loads `cfb` through createRequire(import.meta.url), which a bundler
// cannot follow. Rewrite those calls to plain require() so it is bundled.
const staticCfb = {
  name: "static-cfb",
  setup(b) {
    b.onLoad({ filter: /[\\/]kordoc[\\/]dist[\\/].*\.js$/ }, async (args) => {
      const src = await readFile(args.path, "utf8");
      return { contents: src.replace(/\brequire\d*\("cfb"\)/g, 'require("cfb")'), loader: "js" };
    });
  },
};

const result = await build({
  metafile: true,
  entryPoints: ["dist/cli.js"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  outfile,
  logLevel: "error",
  legalComments: "eof",
  // OCR is switched off; its native engines are never loaded.
  external: ["onnxruntime-node", "onnxruntime-web", "sharp", "canvas", "*.node"],
  define: { "import.meta.url": "__importMetaUrl" },
  banner: {
    js: 'const __importMetaUrl = require("url").pathToFileURL(typeof __filename !== "undefined" ? __filename : process.execPath).href;',
  },
  plugins: [staticCfb],
});
await writeNotices(result.metafile, outfile.replace(/[^/\\]+$/, "THIRD_PARTY_NOTICES.txt"));
console.log(`bundled → ${outfile}`);

/** Collect the licence text of every npm package that ended up in the bundle. */
async function writeNotices(metafile, path) {
  const { readdir, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const roots = new Set();
  for (const input of Object.keys(metafile.inputs)) {
    const m = input.match(/^(.*node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)/);
    if (m) roots.add(m[1]);
  }
  const parts = [
    "edu-gongmun — third-party software notices",
    "The executable includes the following packages, each under its own licence.",
    "",
  ];
  for (const root of [...roots].sort()) {
    const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
    const files = (await readdir(root)).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f));
    parts.push("=".repeat(72), `${pkg.name} ${pkg.version} — ${pkg.license ?? "see below"}`, "=".repeat(72));
    for (const f of files) parts.push((await readFile(join(root, f), "utf8")).trim(), "");
    // Some packages keep the notices of code they include in a THIRD_PARTY folder.
    const thirdParty = join(root, "THIRD_PARTY");
    const extra = await readdir(thirdParty).catch(() => []);
    for (const f of extra.sort()) parts.push(`--- ${pkg.name}/THIRD_PARTY/${f} ---`, (await readFile(join(thirdParty, f), "utf8")).trim(), "");
    if (!files.length) parts.push(`(No licence file shipped. Declared licence: ${pkg.license ?? "unknown"}.)`, "");
  }
  await writeFile(path, parts.join("\n"), "utf8");
}
