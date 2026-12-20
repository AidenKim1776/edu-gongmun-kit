#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
import { writeFile } from "node:fs/promises";
import { extractFromFile, toCsv, toIcs, type SourcedDocument } from "./index.js";

const USAGE = `edu-gongmun deadlines <파일...> [--csv 결과.csv] [--ics 결과.ics]

받은 공문(HWP, HWPX, PDF, TXT)에서 기한과 할 일을 뽑습니다.
모든 처리는 이 컴퓨터 안에서 이루어지며 외부로 아무것도 보내지 않습니다.

  --csv <경로>   기한 목록을 CSV로 저장 (엑셀에서 열림)
  --ics <경로>   기한을 달력 파일(ICS)로 저장
  --json         결과를 JSON으로 출력
  -h, --help     이 도움말
`;

interface Args {
  files: string[];
  csv: string | null;
  ics: string | null;
  json: boolean;
}

function parseArgs(argv: string[]): Args | null {
  const [command, ...rest] = argv;
  if (command !== "deadlines") return null;
  const args: Args = { files: [], csv: null, ics: null, json: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a === "--csv" || a === "--ics") {
      const v = rest[++i];
      if (!v) return null;
      if (a === "--csv") args.csv = v;
      else args.ics = v;
    } else if (a === "--json") args.json = true;
    else if (a === "-h" || a === "--help") return null;
    else args.files.push(a);
  }
  return args.files.length ? args : null;
}

function printSummary(docs: SourcedDocument[]): void {
  for (const d of docs) {
    console.log(`■ ${d.source}${d.title ? ` — ${d.title}` : ""}`);
    for (const it of d.items) {
      const when = it.date ? `${it.date}${it.time ? ` ${it.time}` : ""}` : "기한 없음";
      const mark = it.status === "ok" ? "" : ` [${it.status}: ${it.flags.join("; ")}]`;
      console.log(`  - ${when} ${it.actions.join("·")}${mark}`);
      if (it.evidence) console.log(`    근거: ${it.evidence}`);
    }
  }
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    process.stdout.write(USAGE);
    return process.argv.length > 2 && !process.argv.includes("-h") && !process.argv.includes("--help") ? 2 : 0;
  }
  const docs: SourcedDocument[] = [];
  let failed = 0;
  for (const f of args.files) {
    try {
      docs.push(await extractFromFile(f));
    } catch (e) {
      failed++;
      console.error(`읽기 실패: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (args.json) console.log(JSON.stringify(docs, null, 2));
  else printSummary(docs);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  if (args.csv) await writeFile(args.csv, toCsv(docs), "utf8");
  if (args.ics) await writeFile(args.ics, toIcs(docs, stamp), "utf8");
  return failed && !docs.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
