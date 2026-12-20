# Contributing · 기여 안내

Thank you for helping. 함께해 주셔서 감사합니다.

## The one rule · 꼭 지킬 한 가지

**Never commit, attach or paste real official documents or personal data** — not in code, tests, issues or pull requests. Use synthetic documents with invented organisations and people (see `test/fixtures/`). Every push is scanned for secrets and Korean personal data across the full history.

**실제 공문이나 개인정보를 커밋·첨부·붙여넣기 하지 마십시오.** 코드, 테스트, 이슈, PR 모두 해당합니다. 가상의 기관과 인물로 만든 합성 공문을 쓰십시오(`test/fixtures/` 참조). 모든 push는 전체 기록에 대해 비밀정보와 개인정보 검사를 거칩니다.

## Reporting a missed expression · 놓친 표현 알리기

Open an issue with **only the wording that was missed**, rewritten with invented details, for example: `"…2027. 3. 2.(화)까지 도착분에 한함"`. Say what result you expected.

이슈에는 **놓친 표현만**, 세부 내용을 바꾸어 적어 주십시오. 기대한 결과도 함께 적어 주십시오.

## Development · 개발

```
npm ci
npm run check     # typecheck + tests
npm run build
node scripts/pii-scan.mjs --head
```

- Add a test for every rule you add or change. A new rule without a test will not be merged.
- Keep extraction deterministic: no network, no models, no randomness.
- When a result is uncertain, flag it; do not guess.
- English text uses British spelling.

## Contributor Licence Agreement · 기여자 라이선스 동의

Pull requests can be merged only if the author agrees to the following. Tick the box in the pull request template to agree.

By submitting a contribution to this project, you agree that:

1. You keep the copyright in your contribution.
2. You grant Aiden Kim, the maintainer, a perpetual, worldwide, non-exclusive, royalty-free, irrevocable licence to use, reproduce, modify, distribute, sublicense and relicense your contribution, including under licences other than the AGPL-3.0, such as proprietary licences.
3. The contribution is your own original work, or you have the right to submit it under these terms, and it contains no real official documents or personal data.
4. Your contribution is also made available to everyone under the project's licence, AGPL-3.0-only.

PR은 작성자가 아래에 동의해야 병합됩니다. PR 양식의 확인란에 표시하면 동의한 것으로 봅니다.

1. 기여물의 저작권은 기여자에게 남습니다.
2. 기여자는 관리자 Aiden Kim에게 기여물을 사용·복제·수정·배포하고, 재허락하고, AGPL-3.0이 아닌 라이선스(상용 라이선스 포함)로 다시 허락할 수 있는 영구적·전 세계적·비독점적·무상·철회 불가능한 권리를 부여합니다.
3. 기여물은 기여자 본인의 창작물이거나 이 조건으로 제출할 권리가 있는 것이며, 실제 공문이나 개인정보를 담고 있지 않습니다.
4. 기여물은 프로젝트 라이선스인 AGPL-3.0-only로 모두에게도 제공됩니다.
