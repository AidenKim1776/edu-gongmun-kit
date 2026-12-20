# Changelog

All notable changes are recorded here. Dates are in KST.

## [0.1.0] — 2026-12-20

First release.

### Added
- Deadline and task extraction from received gongmun (HWP, HWPX, PDF, TXT) through kordoc, with the source sentence for every item.
- Header fields: title, issue date, document number, addressee.
- Date forms: `2027. 1. 15.(금)`, `2027년 1월 15일`, `2027-01-15`, and month–day forms with the year inferred from the issue date.
- Times: `18:00`, `오후 6시`, `오전 10시 30분`, `오후 2시 반`.
- Deadline wording: `까지`, `…한`, `마감`, deadline labels, ranges (`~`), `전까지`, `익일까지`.
- Review flags for inferred years, weekday mismatches, deadlines before the issue date, wording needing interpretation, and undated deadline wording (`기한 내`, `즉시`, `조속히`).
- CSV output (UTF-8 with BOM for Excel) and iCalendar output (Asia/Seoul; timed or all-day events).
- Command-line interface and drag-and-drop use of the Windows executable.
- Standalone Windows x64 build with SHA256 checksum and third-party notices.
- CI on Windows and Linux; full-history scans for secrets and Korean personal data.

### Known limitations
- Scanned PDFs without a text layer are not read (OCR disabled by design).
- HWP 5.0 binary files are not yet verified against real documents.
