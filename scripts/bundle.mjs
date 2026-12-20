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

await build({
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
console.log(`bundled → ${outfile}`);
