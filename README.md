# edu-gongmun-kit

[English](#english) · [한국어](#한국어)

---

## 한국어

교육청과 그 산하 기관(학교·도서관·교육지원청 등)의 공문을 다루는 로컬 도구입니다. 받은 공문에서 **기한과 할 일**을 뽑아 엑셀용 CSV와 달력용 ICS로 정리합니다. 모든 처리는 사용자의 컴퓨터 안에서만 이루어집니다.

### 무엇을 하나

- 받은 공문(HWP, HWPX, PDF, TXT)에서 제목, 시행일, 문서번호, 수신, 기한, 시각, 할 일(제출·회신·보고 등)을 뽑습니다.
- 모든 기한에 **근거 문장**을 함께 보여 줍니다.
- 사람이 다시 봐야 할 항목은 **"확인 필요"**로 표시합니다.
  - 연도가 적혀 있지 않아 시행일 기준으로 추정한 경우
  - 문서에 적힌 요일이 달력과 다른 경우 (예: 2027. 3. 5.(목) — 실제로는 금요일)
  - 기한이 시행일보다 이른 경우
  - "전까지", "익일까지"처럼 해석이 필요한 표현
  - "기한 내", "즉시"처럼 날짜 없는 기한 표현
- 기한을 찾지 못하면 **지어내지 않고** 빈칸으로 둡니다.
- 관련 공문 번호의 날짜와 시행·접수 줄의 날짜는 기한으로 보지 않습니다.

### 사용법 (Windows)

1. [릴리스](../../releases)에서 `edu-gongmun-windows-x64.zip`을 내려받아 한 폴더에 풉니다.
2. 공문 파일들을 `edu-gongmun.exe` 아이콘 위로 끌어다 놓습니다.
3. 첫 번째 공문이 있는 폴더에 `기한정리-날짜-시각.csv`와 `.ics`가 만들어집니다.

서명되지 않은 프로그램이라 처음 실행할 때 SmartScreen 경고가 뜰 수 있습니다. "추가 정보" → "실행"을 누르십시오. 함께 배포되는 SHA256 값으로 파일이 바뀌지 않았는지 확인할 수 있습니다.

### 명령어로 쓰기

```
edu-gongmun deadlines 공문1.hwpx 공문2.pdf --csv 기한.csv --ics 기한.ics
```

`--json`을 붙이면 결과를 JSON으로 출력합니다. 소스에서 실행하려면 Node.js 20 이상이 필요합니다.

```
npm ci && npm run build
node dist/cli.js deadlines test/fixtures/submit-request.txt
```

### 개인정보와 보안

- 공문 내용은 어디로도 보내지 않습니다. 네트워크 통신 기능이 없습니다.
- 스캔 PDF용 OCR은 꺼져 있습니다. 모델을 내려받지 않습니다.
- 내부 시스템(업무관리시스템·K-에듀파인 등)에 접속하지 않습니다. 접수·기안·상신을 하지 않습니다.
- 저장소의 테스트 자료는 모두 가상의 기관·인물로 만든 합성 공문입니다.

### 알려진 한계

- 글자층이 없는 스캔 PDF는 읽지 못합니다.
- HWP 5.0 바이너리 파일은 아직 실제 파일로 충분히 검증하지 못했습니다.
- 규칙 기반이라 처음 보는 표현은 놓칠 수 있습니다. 놓친 표현은 [이슈](../../issues)로 알려 주십시오. **공문 원본은 올리지 말고 문제가 된 표현만** 적어 주십시오.

### 기반

문서 읽기는 [kordoc](https://github.com/chrisryugj/kordoc)(MIT)을 사용합니다. 이 프로젝트는 HWP·HWPX 엔진을 새로 만들지 않고, kordoc과 [rhwp](https://github.com/edwardkim/rhwp) 생태계 위에서 교육 분야 공문 업무 층을 맡습니다.

---

## English

A local toolkit for official documents (*gongmun*) in Korean education-sector public bodies: offices of education and the schools, libraries and district offices under them. It reads received documents, extracts **deadlines and tasks**, and writes them to CSV (for Excel) and iCalendar (for any calendar). Everything runs on the user's own computer.

### What it does

- Extracts title, issue date, document number, addressee, deadline, time and action (submit, reply, report …) from HWP, HWPX, PDF and plain-text documents.
- Shows the **source sentence** for every deadline.
- Marks items a person should check: years inferred from the issue date, written weekdays that contradict the calendar, deadlines earlier than the issue date, wording that needs interpretation, and deadline wording with no date.
- **Never invents a deadline.** If none is found, the field is left empty and flagged.

### Why it is built this way

School and office staff receive many documents a day, each with its own deadline buried in the text. Existing tools in this space either draft documents or need a developer setup. This toolkit focuses on the receiving side, keeps all document content on the user's machine, and favours transparent, testable rules over guesswork: every result can be traced to a sentence, and every uncertainty is labelled.

### Usage

Windows: download `edu-gongmun-windows-x64.zip` from [Releases](../../releases), unzip it, and drop documents onto `edu-gongmun.exe`. A dated CSV and ICS appear next to the first document.

Command line (Node.js 20+):

```
npm ci && npm run build
node dist/cli.js deadlines a.hwpx b.pdf --csv deadlines.csv --ics deadlines.ics
```

### Privacy and safety

No network access, no telemetry, no external AI. OCR is disabled so no models are downloaded. The tool never logs in to internal systems and never submits, files or approves anything. All test documents in this repository are synthetic.

### Built on

Document parsing by [kordoc](https://github.com/chrisryugj/kordoc) (MIT). This project adds the education-sector workflow layer on top of the kordoc and [rhwp](https://github.com/edwardkim/rhwp) ecosystem rather than building another HWP engine.

---

## 라이선스 · Licence

Copyright (C) 2026 Aiden Kim

GNU Affero General Public License v3.0 (AGPL-3.0-only). 기관 내부에서 자유롭게 쓸 수 있습니다. 고쳐서 배포하거나 네트워크 서비스로 제공할 때는 같은 라이선스로 소스를 공개해야 합니다. 전문은 [LICENSE](LICENSE)를 보십시오.

Free to use within any organisation. If you distribute a modified version or offer it as a network service, you must release its source under the same licence. See [LICENSE](LICENSE) for the full text. Third-party notices for the Windows build are in `THIRD_PARTY_NOTICES.txt` inside the release zip.
