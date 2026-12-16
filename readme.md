<!--
Copyright (C) 2024–2026 Aiko Hanasaki
SPDX-License-Identifier: AGPL-3.0-only
-->

# Memory Books (Sloth) · 메모리북

Based on [Memory Books by Aiko Hanasaki](https://github.com/aikohanasaki/SillyTavern-MemoryBooks). Collect RP memories, maintain story context and manage memory lorebooks. Includes Sloth and Original modes.

**[English guide](https://ambasas2.github.io/en/memory-books.html) | [한국어 사용 설명서](https://ambasas2.github.io/ko/memory-books.html)**

[Four-extension guide](https://ambasas2.github.io/en/sloth-guide.html) | [기억 확장 4종 연동](https://ambasas2.github.io/ko/sloth-guide.html)

Select the question mark in Memory Books to start the guide at the open settings section or Memory Workshop.

메모리북에서 물음표를 누르면 열어 둔 설정이나 기억 정비소부터 안내합니다.

## Installation / 설치

Back up your chats, lorebooks and settings. In SillyTavern, open Install extension, paste the URL, install and reload.

    https://github.com/AmbasaS2/SillyTavern-MemoryBooks

> [!IMPORTANT]
> This fork uses the same internal identifier as Original Memory Books. Replace the original extension; do not run both together.
> 원본 메모리북과 내부 식별자가 같습니다. 대화, 로어북, 설정을 백업한 뒤 원본과 교체하고 동시에 실행하지 마세요.

Open Memory Books from the Extensions menu. Choose your collection mode and connection profile. Other Sloth extensions are optional.

확장 메뉴에서 메모리북을 열어 수집 모드와 연결 프로필을 설정합니다. 다른 게으름뱅이 확장은 필수가 아닙니다.

In Memory Workshop, merge/split reviews offer **Remove original entries (keep undo)**. **Remove replaced originals** cleans up previously replaced Scenes; it does not delete manually disabled or protected entries. Collected source ranges are retained separately, and removal requires a saved undo record.

기억 정비소의 병합·분할 검토에서 **원본 엔트리 삭제 (되돌리기 유지)**를 선택할 수 있습니다. **정비소 원본 정리**는 이미 쌓인 교체 원본을 정리하며, 직접 비활성화한 엔트리와 보호된 엔트리는 삭제하지 않습니다. 수집 범위는 별도로 보존하고 복구 기록을 저장한 경우에만 삭제합니다.

Report bugs with the Debug logs button in advanced settings. 오류 제보 시 고급 설정의 디버그 로그를 복사해 주세요.

## Original documentation / 원본 기능 안내

- [Original quickstart](Start_Here.md)
- [Original AI reference manual](userguides/1%20Memory_Books_AI_Reference_Manual.md)
- [How Memory Works in SillyTavern](https://www.hanasaki.ai/ref/stmemory.html)
- [Previous detailed fork README](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/5ac6993c7f54cfcf85222658ef24788dfbb97915/readme.md)

## Copyright and license

SillyTavern Memory Books is Copyright © 2024–2026 Aiko Hanasaki.
Fork modifications and documentation: AmbasaS2.
[Original repository](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) · [GNU Affero General Public License v3.0](LICENSE).
Preserve applicable copyright and license notices, identify modifications and comply with AGPL source-availability requirements.

<!-- Maintain detailed guide on the website; do not replace the website source snapshot with this abbreviated README. -->
