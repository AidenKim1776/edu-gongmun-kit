# Security policy · 보안 정책

## Reporting a vulnerability · 취약점 제보

Please do not open a public issue for security problems. Use GitHub's **private vulnerability reporting** on this repository (Security → Report a vulnerability). You will get a reply within seven days.

보안 문제는 공개 이슈로 올리지 마십시오. 이 저장소의 Security 탭에서 **Report a vulnerability**(비공개 제보)를 이용해 주십시오. 7일 안에 답하겠습니다.

**Never attach real official documents or personal data to a report.** Describe the problem, or build a synthetic example that reproduces it.

**제보에 실제 공문이나 개인정보를 첨부하지 마십시오.** 문제를 설명하거나, 같은 문제가 재현되는 가상의 예시를 만들어 주십시오.

## Scope · 범위

The toolkit processes documents locally and makes no network requests. Reports of particular interest:

- any path by which document content could leave the user's machine;
- malformed HWP, HWPX or PDF files that cause crashes, hangs or excessive memory use;
- issues in the release build or its checksums.

Parsing vulnerabilities inside kordoc should also be reported to [kordoc](https://github.com/chrisryugj/kordoc).

## Supported versions · 지원 버전

Only the latest release receives fixes.
