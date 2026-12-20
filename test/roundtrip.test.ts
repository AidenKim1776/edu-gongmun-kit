/**
 * End-to-end check through kordoc: build a synthetic HWPX, read it back
 * with the same code path users run, and compare the extracted values.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { markdownToHwpx } from "kordoc";
import { describe, expect, it } from "vitest";
import { extractFromFile } from "../src/index.js";

const MD = `# 2027학년도 도서관 운영 실적 보고

1. 관련: 가상교육지원청 교육지원과-11(2026. 12. 1.)

2. 각 기관에서는 운영 실적을 작성하여 **2027. 1. 22.(금) 오후 6시까지** 업무관리시스템으로 보고하여 주시기 바랍니다.

붙임 실적 보고 서식 1부. 끝.

시행 교육지원과-99 (2026. 12. 18.)
`;

describe("HWPX round trip via kordoc", () => {
  it("extracts the same deadline from a generated HWPX file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "egk-"));
    const file = join(dir, "synthetic.hwpx");
    writeFileSync(file, Buffer.from(await markdownToHwpx(MD)));
    const doc = await extractFromFile(file);
    expect(doc.source).toBe("synthetic.hwpx");
    expect(doc.title).toBe("2027학년도 도서관 운영 실적 보고");
    expect(doc.issuedOn).toBe("2026-12-18");
    expect(doc.items).toHaveLength(1);
    expect(doc.items[0]).toMatchObject({ date: "2027-01-22", time: "18:00", status: "ok" });
    expect(doc.items[0]?.actions).toContain("보고");
  }, 30_000);
});
