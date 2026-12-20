// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { parse } from "kordoc";
import { extractFromText } from "./extract.js";
import type { SourcedDocument } from "./output.js";

export { extractFromText, NEEDS_CHECK } from "./extract.js";
export type { DeadlineItem, DocumentInfo } from "./extract.js";
export { toCsv, toIcs } from "./output.js";
export type { SourcedDocument } from "./output.js";
export { findDates, findTimes } from "./dates.js";

export class ReadError extends Error {
  constructor(
    public readonly source: string,
    message: string,
  ) {
    super(`${source}: ${message}`);
  }
}

/**
 * Read one document (HWP, HWPX, PDF and the other formats kordoc reads)
 * and extract its deadlines. Everything happens on this machine:
 * OCR is switched off so that nothing is downloaded.
 */
export async function extractFromFile(path: string): Promise<SourcedDocument> {
  const source = basename(path);
  const buffer = await readFile(path);
  if (/\.(txt|md)$/i.test(path)) {
    return { source, ...extractFromText(buffer.toString("utf8")) };
  }
  const result = await parse(buffer, { ocr: false });
  if (!result.success) {
    throw new ReadError(source, result.error);
  }
  if (result.isImageBased && !result.markdown.trim()) {
    throw new ReadError(source, "글자층이 없는 스캔 문서입니다. 텍스트를 읽을 수 없습니다.");
  }
  return { source, ...extractFromText(result.markdown) };
}
