// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
//
// Scan every version of every text file in the git history for Korean
// personal data and real-looking contact details. Test documents must be
// synthetic; this check keeps it that way.
//
//   node scripts/pii-scan.mjs          # whole history
//   node scripts/pii-scan.mjs --head   # current commit only
//   node scripts/pii-scan.mjs --files a.txt b.txt   # given working files
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });

const RULES = [
  // 주민등록번호 / 외국인등록번호: YYMMDD-[1-8]XXXXXX
  { name: "resident registration number", re: /(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\s?-\s?[1-8]\d{6}(?!\d)/g },
  // Mobile and landline numbers. 000-000-0000 style placeholders are allowed.
  { name: "phone number", re: /(?<!\d)0(?:1[016789]|2|[3-6][1-5]|70)[-. ]?(?!0{3,4}\b)\d{3,4}[-. ]?(?!0000\b)\d{4}(?!\d)/g },
  { name: "email address", re: /[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com|example\.(?:com|org|invalid))[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  // Real Korean education-office domains and internal hosts.
  { name: "education-office domain", re: /\b[\w.-]+\.(?:go\.kr|sen\.go\.kr|pen\.go\.kr|neis\.go\.kr|klef\.[a-z.]+)\b/gi },
  { name: "bank account-like number", re: /(?<![\d-])(?!0+-0+-0+(?![\d-]))\d{3,6}-\d{2,6}-\d{4,8}(?![\d-])/g },
];

// Files whose content is generated or copied from elsewhere.
const SKIP = /(^|\/)(package-lock\.json|LICENSE[^/]*|NOTICE[^/]*|THIRD_PARTY[^/]*)$/;

function scanText(label, text, out) {
  for (const rule of RULES) {
    for (const hit of text.matchAll(rule.re)) {
      const lineNo = text.slice(0, hit.index).split("\n").length;
      out.push(`${label}:${lineNo} ${rule.name}: ${hit[0].slice(0, 4)}…`);
    }
  }
}

const filesAt = process.argv.indexOf("--files");
if (filesAt !== -1) {
  const out = [];
  for (const f of process.argv.slice(filesAt + 1)) scanText(f, readFileSync(f, "utf8"), out);
  if (out.length) {
    console.error(out.join("\n"));
    process.exit(1);
  }
  console.log("No personal data found.");
  process.exit(0);
}

const headOnly = process.argv.includes("--head");
const commits = headOnly ? ["HEAD"] : git("rev-list", "--all").trim().split("\n").filter(Boolean);

const seenBlobs = new Set();
const findings = [];
for (const commit of commits) {
  for (const line of git("ls-tree", "-r", commit).trim().split("\n")) {
    const m = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/);
    if (!m) continue;
    const [, blob, path] = m;
    if (seenBlobs.has(blob) || SKIP.test(path)) continue;
    seenBlobs.add(blob);
    const buf = execFileSync("git", ["cat-file", "-p", blob], { maxBuffer: 1 << 28 });
    if (buf.includes(0)) continue; // binary
    scanText(`${commit.slice(0, 7)} ${path}`, buf.toString("utf8"), findings);
  }
}

if (findings.length) {
  console.error(`Possible personal data found (${findings.length}):`);
  for (const f of findings) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`No personal data found in ${seenBlobs.size} file versions across ${commits.length} commit(s).`);
