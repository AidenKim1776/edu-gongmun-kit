#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { extractFromFile, toCsv, toIcs, type SourcedDocument } from "./index.js";

const USAGE = `edu-gongmun deadlines <파일...> [--csv 결과.csv] [--ics 결과.ics]

받은 공문(HWP, HWPX, PDF, TXT)에서 기한과 할 일을 뽑습니다.
모든 처리는 이 컴퓨터 안에서 이루어지며 외부로 아무것도 보내지 않습니다.

  --csv <경로>   기한 목록을 CSV로 저장 (엑셀에서 열림)
  --ics <경로>   기한을 달력 파일(ICS)로 저장
  --json         결과를 JSON으로 출력
  -h, --help     이 도움말

간단한 사용법: 공문 파일들을 이 프로그램 아이콘 위로 끌어다 놓으면
첫 번째 파일이 있는 폴더에 기한정리 CSV와 ICS 파일이 만들어집니다.
`;

interface Args {
  files: string[];
  csv: string | null;
  ics: string | null;
  json: boolean;
  /** Started by dropping files on the program, or by double-clicking it. */
  dropped: boolean;
}

function parseArgs(argv: string[]): Args | "help" | "error" {
  if (argv.length === 0) return "help";
  const dropped = argv[0] !== "deadlines" && argv.every((a) => existsSync(a));
  if (!dropped && argv[0] !== "deadlines") return argv.some((a) => a === "-h" || a === "--help") ? "help" : "error";
  const rest = dropped ? argv : argv.slice(1);
  const args: Args = { files: [], csv: null, ics: null, json: false, dropped };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a === "--csv" || a === "--ics") {
      const v = rest[++i];
      if (!v) return "error";
      if (a === "--csv") args.csv = v;
      else args.ics = v;
    } else if (a === "--json") args.json = true;
    else if (a === "-h" || a === "--help") return "help";
    else args.files.push(a);
  }
  if (!args.files.length) return "error";
  if (dropped) {
    const now = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    const tag = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
    const base = join(dirname(args.files[0]!), `기한정리-${tag}`);
    args.csv = `${base}.csv`;
    args.ics = `${base}.ics`;
  }
  return args;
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

/** Keep the console window open when the program was started from Explorer. */
async function pauseIfInteractive(interactive: boolean): Promise<void> {
  if (!interactive || !process.stdin.isTTY || process.env.CI) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  await new Promise<void>((resolve) => rl.question("\nEnter 키를 누르면 창이 닫힙니다.", () => resolve()));
  rl.close();
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  if (args === "help" || args === "error") {
    process.stdout.write(USAGE);
    await pauseIfInteractive(argv.length === 0);
    return args === "error" ? 2 : 0;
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
  if (args.csv && docs.length) await writeFile(args.csv, toCsv(docs), "utf8");
  if (args.ics && docs.length) await writeFile(args.ics, toIcs(docs, stamp), "utf8");
  if (args.dropped && docs.length) console.log(`\n저장했습니다:\n  ${args.csv}\n  ${args.ics}`);
  await pauseIfInteractive(args.dropped);
  return failed && !docs.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
