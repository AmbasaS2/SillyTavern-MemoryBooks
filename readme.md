<!--
Copyright (C) 2024–2026 Aiko Hanasaki
SPDX-License-Identifier: AGPL-3.0-only
-->

# 📕 Memory Books (Sloth)

Based on [Memory Books by Aiko Hanasaki](https://github.com/aikohanasaki/SillyTavern-MemoryBooks). Save the scenes you love instead of repeatedly compressing your entire history.

[한국어 안내 ↓](#-메모리북) · [Four-extension guide / 4종 연동 설명서](docs/four-extensions-guide.md) · [Original guide](./Start_Here.md)

## 📥 Installation

```text
https://github.com/AmbasaS2/SillyTavern-MemoryBooks
```

**Install extension → paste the URL → install → reload.**

> Back up chats, lorebooks and settings. Don't run the upstream extension and fork together.

**Side Prompt library and trackers:** Compatible Original prompts appear in the Sloth selector without adopting Original targets or triggers. Use Share existing custom prompts to publish your old custom definitions; the Original manager remains the editor for Original definitions. Summary contracts and prompts requiring custom command macros remain mode-specific. Set a linked Side Prompt's tracker interval to a positive number to review visible messages on completed replies even when automatic memory collection is off; 0 disables it. Trackers do not advance collection receipts or Hide messages.

**Chat-specific books / branches:** A branch uses the character's linked books by default, just like any other chat. Chats using the same pair share memories. Expand **Advanced settings → Chat and memory management → Chat-specific books / branches** to explicitly choose **Copy parent lorebooks** (only at an identical saved parent tip) or **Start with empty lorebooks** for separate memories. No automatic copying or prerequisite choice. Previously created independent books remain linked.

**선택형 트래커 / 분기:** 사이드 프롬프트에서 기존 사용자 정의 프롬프트 공유 및 실행 주기(0=끄기)를 설정할 수 있습니다. 트래커는 별도 검토·저장 기록을 사용하며 메시지를 숨기지 않습니다. 분기 채팅은 별도 설정 없이 캐릭터의 연결된 로어북을 사용합니다. 기억을 분리하려면 **고급 설정 → 채팅 및 기억 관리 → 채팅별 로어북 / 분기**에서 원본 로어북 복사(마지막 저장 시점) 또는 빈 로어북으로 시작을 선택하세요. 자동 복사나 강제 선택 절차는 없습니다.

**Summary review AI (optional):** Under Advanced settings → AI settings, enable Review and retry summaries and select Summary review AI. Use collection AI inherits the current collection profile; selecting a different Memory Books or SillyTavern connection profile affects only the optional second review request. Disabled review and retained-response reuse do not trigger an extra request. A missing or failed review profile does not silently switch to another provider; original draft validation remains in place.

**요약 검증 AI (선택):** 고급 설정 → AI 설정에서 요약 검증 및 재시도를 켜고, 바로 아래에서 요약 검증 AI를 선택합니다. 수집 AI 사용이 기본값이며 메모리북 또는 실리태번 연결 프로필을 별도로 지정할 수 있습니다. 첫 수집 AI에는 영향을 주지 않습니다. 검증을 끄거나 보류 응답을 재사용하면 추가 요청을 하지 않습니다.

**Draft translation:** Side Prompt drafts and Memory Workshop review groups use View translation / View original. One Workshop button translates the related reason, evidence and before/after texts together in the current SillyTavern UI language. Exact translations can be reused during the same operation; oversized groups may be divided before sending. Advanced settings → Draft translation AI selects a separate profile or inherits collection AI. The preview is never saved. Reminder and mini-menu options appear only when enabled.

**초안 번역:** 사이드 프롬프트와 기억 정비소의 검토 화면에서 번역문 보기 / 원문 보기를 누르세요. 정비소는 제안 단위로 변경 이유, 근거, 수정 전후 내용을 함께 번역하며 실리태번 UI 언어를 따릅니다. 같은 작업에서 동일한 원문은 번역을 재사용하고, 한도를 초과하는 묶음만 전송 전에 나눕니다. 고급 설정의 초안 번역 AI에서 별도 모델 또는 수집 AI 사용을 선택합니다. 번역은 열람용이며 저장하지 않습니다. 알림 및 미니 메뉴의 세부 설정은 활성화했을 때만 표시됩니다.

**Memory revision:** Describe the desired change in Memory Workshop → Memory revision. Expand the suggested memories, translate if needed, and apply only the checked records directly. The latest revision of the linked story can be undone without downloading a backup, provided the affected books still match. Original chat stays unchanged.

**기억 조작:** 기억 정비소에서 원하는 설정을 입력한 뒤 관련 기억의 수정안을 펼쳐 확인하고 체크한 기억만 바로 수정합니다. 정비 변경 되돌리기에서 검증된 변경 기록을 복원할 수 있습니다. 이후 로어북이 달라졌다면 복원이 제한되며 채팅 원문은 그대로 유지됩니다.

**Collection undo:** Memory Workshop can undo the latest verified collection with existing Nexus, Memory and Side Prompt books. It also restores messages hidden by that collection. Automatic rollback after verified tail deletion is a separate setting under Advanced settings → Chat and memory management. First setup, partial saves, externally edited books and new links can prevent undo. Resume interrupted undo in Memory Workshop.

**NPC records (optional):** Nexus and Memory are the only required books. Open **NPC management (optional)** below Side Prompts to connect an existing NPC book or choose Not used. **Memory Workshop → Organize NPCs** creates a named book or reviews individual NPC copies and optional AI-assisted split/update proposals; AI analysis requires separate consent. Original records are preserved, and verified active individual copies replace matching Nexus sources only in that story. Enable **NPC records** under Side Prompts only if you want to update a connected book. Normal collection does not create an NPC book. Restore shared built-in Side Prompts in the Original manager.

**NPC 관리 (선택):** 필수 로어북은 넥서스와 메모리 두 개입니다. 사이드 프롬프트 아래 **NPC 관리 (선택)**에서 기존 NPC 로어북을 연결하거나 사용하지 않음을 선택할 수 있습니다. **기억 정비소 → NPC 정리**에서 직접 이름을 지정해 책을 만들거나 기존 NPC를 복사·정리합니다. AI 분석은 별도 동의가 필요하며 원본은 보존합니다. 기존 책을 갱신하려면 **사이드 프롬프트 → NPC 기록**을 선택적으로 켭니다. 일반 기억 수집은 NPC 책을 만들지 않습니다. 공용 내장 프롬프트 복원은 Original 관리자에서 진행합니다.

## ⚡ Quick start

**Once:** choose Nexus and Memory → collection AI → older-scene recall mode.

**Everyday:** RP as usual → Collect memories whenever you want to save memories → check the result → go back to RP!

<img src="assets/readme/mobile/memory-books-workflow-mobile.svg" width="440" alt="memory books workflow mobile" />

## 📖 Set up once

### ① Choose the usage mode

Individual chat → Extensions → Memory Books → **For 게으름뱅이 🦥**.

<img src="assets/readme/mobile/ui-sloth-mode.svg" width="440" alt="sloth mode" />

Switching tabs does not switch usage mode. Group chats use Original Memory Books.

### ② Choose two books

<img src="assets/readme/mobile/ui-lorebook-roles.svg" width="440" alt="lorebook roles" />

> **🧭 Nexus — Who are we now?** Relationships, key facts, ongoing state and individual lasting memories.
>
> **📕 Memory — How did we get here?** First meeting, argument, reconciliation. Each completed event has its own record.

Assign two different linked books. No books yet? Create them on the first successful collection. One missing? Create the missing book. Use chat-only assignments for different AUs.

<details>
<summary>Already have manual memories?</summary>

Back up first and check linked books. Register verified previously summarized source ranges in Memory Workshop. Old STMB_start/end metadata alone is not a collection receipt or proof of automatic rotation eligibility. Changing books after collecting may require a separate migration.

</details>

### ③ Choose the collection AI

**Collection settings → Memory collection AI.** Use a saved Chat Completion or Memory Books profile. Your RP model stays unchanged. To override it for this chat only, enable Remember collection AI for this chat under Advanced settings → AI settings and choose the profile in the selector below. The selector stays visible and is disabled when unchecked.

<img src="assets/readme/mobile/ui-collection-settings.svg" width="440" alt="collection settings" />

Review and retry summaries is off by default; it can add one request. Start with the default Sloth summary prompt. The prompt library supports viewing, copying, editing, saving, renaming and compatible JSON import/export.

### ④ Choose how memories return

**Lorebook setup → Injection settings.**

<img src="assets/readme/mobile/ui-injection-settings.svg" width="440" alt="injection settings" />

| Nexus role | What it remembers | Default |
| --- | --- | --- |
| Core Memory | Lasting facts and relationships | Always on |
| Current Continuity | Ongoing state | Always on |
| Anchor (legacy LT) | Individual lasting memories | Existing detail mode |
| NPC | Character-specific memories | Existing detail mode |

The detail mode is normally Vector. Each Nexus role can use Always on, Keywords, Vector or No injection.

| Memory | Recall |
| --- | --- |
| Latest 3 eligible completed Scenes | 🔵 Always on |
| Older managed Scenes | Vector or Keywords |

Keep the defaults first. Native Vector Storage is required for vector recall. New Nexus settings apply to new entries; explicitly apply them to eligible existing entries in Workshop. Older managed Scenes rotate during collection. Always-on flags still obey budgets.

## 🎮 Everyday RP — collect memories whenever you want!

Tap the collection icon → **Collect memories**, use **Collect memories** on the Sloth home, or enter:

```text
/nextmemory
```

Open **Collect memories** from the Sloth home or the mini menu. Confirm the source range, count, destination, AI profile, summary prompt, and Hide policy. Use **One-time collection request** for details you want to retain in this collection. Leave it blank to use the usual instructions.

The progress view shows source preparation, memory writing, and verified saving. You can cancel before saving starts. The result shows saved Scenes and Nexus changes, remaining messages, and the verified Hide outcome. Expand a Scene to read the stored text. Successful results save directly. Use the recovery action when a stored response is available.

### 🦥 Memory Books mini menu

<img src="assets/readme/mobile/ui-sloth-mini-menu.svg" width="440" alt="Memory Books mini menu — ready and during collection" />

Tap the collection icon next to the chat input to access these five actions without opening extension settings. Choose from 20 icons in Advanced settings (the book is the default). During active collection and Side Prompt work, the icon becomes a rotating hourglass and returns to your choice when the operation ends. The bundled Duolingo and outline heart artwork comes from [Font Awesome Free](https://fontawesome.com/) (v7.3.1 and v6.5.2, respectively; © Fonticons, Inc., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

- **Collect memories:** confirm the source range and message count whenever you want to save memories. The AI identifies completed events in uncollected messages and leaves ongoing events for the next collection. `/nextmemory`
- **Collect a range:** enter a message range (e.g. 120-145) or use the marked scene. Already collected messages are skipped. `/scenememory 120-145`
<img src="assets/readme/mobile/ui-sloth-mini-range.svg" width="440" alt="Confirm collection range and collect a range" />

<img src="assets/readme/mobile/ui-collection-result-r4.svg" width="440" alt="Collection progress and result" />

- **Side Prompts:** select a chat range or saved Scene and the linked prompts to run. Review or edit the generated drafts, optionally view their translations, then save the selected drafts. The same workflow is available inside **Side Prompts** in settings, next to the editor and destination settings. `/sideprompt 120-145`

<img src="assets/readme/mobile/ui-sloth-mini-side.svg" width="440" alt="Choose Side Prompts" />

<img src="assets/readme/mobile/ui-side-inline-r4.svg" width="440" alt="Inline Side Prompt run and draft review" />

**Starting partway through a chat?**

- **Set collection start:** enter 120 to start future normal collections at message 120. Earlier messages are not marked as collected or hidden. `/stmb-set-highest 119`
- **Clear collection start:** clears only the manually set start. Saved memories and actual collection records remain intact. `/stmb-set-highest none`

The same Memory Books commands follow the selected mode. `/stmb-set-highest N` means the next eligible message is N+1, so use `119` to start at message 120. Only the canonical Memory Books commands are registered. Use `/stmb-set-highest -1` in Sloth mode to explicitly start at message 0; `none` clears the manual start. `/sideprompt` opens the configured prompt picker in Sloth mode; named templates and sets keep their original arguments.

<img src="assets/readme/mobile/ui-sloth-mini-boundary.svg" width="440" alt="Set and clear collection start" />

Open the menu during collection to see the current stage and elapsed time. A manual operation can be canceled before saving begins.

To register source ranges you have already summarized, use **Register summary ranges** in Memory Workshop instead of setting a start.

> **Hide does not delete chat.** Hide is opt-in in Advanced settings. Manual and automatic collection use the same setting and recent-message tail. Only verified saved ranges are hidden.

<details>
<summary>How collection works</summary>

One request per source chunk by default, with uncollected source, editable Nexus, character context and recent completed Scene titles/Results. Long chats may be chunked; unsafe input can stop rather than silently truncate. Optional review may add a request. AI can misinterpret details, so inspect important memories. Normal collection has no final body-edit popup.

</details>

## 🪄 Optional settings

**Automatic collection:** off by default. Set 50,000 tokens or 50 messages initially; it runs after replies when both books are linked and the threshold is reached.

**Side Prompts:** choose Diary, optional NPC records (legacy NPC Directory where configured), Memorable Quotes (actual original dialogue), or a custom prompt → enable → select destination → choose injection.

<details>
<summary>More about Side Prompts and Advanced settings</summary>

Add slots, continue existing entries or create a dedicated book on first approved save. No injection is default; Always on, Vector and Keywords are optional. Edit suggested keywords during review. Enabled prompts can run as separate follow-ups after manual collection or from Run Side Prompts. The settings workflow stays in the Side Prompt section: choose the source and prompts, review/edit drafts, then save selected drafts. Their draft review is separate. Automatic collection does not run these follow-ups.

Collection icon visibility, icon, position and size (default 14 px) are adjustable. Hide after collection is off by default; the default number of recent collected messages to keep visible is 0.

</details>

## 👥 NPC management (optional)

Connect an existing NPC book under Side Prompts → NPC management, or open Memory Workshop → Organize NPCs, choose an existing or new book, choose its injection mode and select records.

<img src="assets/readme/final/ko/ko-medium-ui-sloth-npc-management-440-blue.svg" width="440" alt="NPC management (Korean UI)" />

Existing person-specific Nexus entries can be copied without an AI request. Mixed or duplicate records can receive AI proposals after separate analysis consent and review. Originals are preserved; only verified active person-specific copies replace duplicate Nexus injection for the current story. Use the NPC records Side Prompt for subsequent updates. Normal collection does not automatically create the NPC book.

## 🧰 Memory Workshop — saved memories need attention?

On the Sloth home, select **Memory Workshop** next to Current memory. The overview card shows both linked books, the Scene count and the always-on count. Select Memory overview to inspect stored Nexus text, or choose **Analyze and clean up** under Memory editing. Use Back to return. The tools use two columns on wide panels and one column on narrow panels.

<img src="assets/readme/mobile/ui-memory-workshop.svg" width="440" alt="Memory Workshop" />

### 🔎 Memory overview

<img src="assets/readme/mobile/ui-memory-overview.svg" width="440" alt="memory overview" />

Read stored Nexus token estimates, always-on flags, role sizes and identical paragraphs. Select an entry to view Markdown or compatible saved translations.

**Read-only.** These are stored Nexus measurements, not actual RP inclusion.

### 🧹 AI memory review and cleanup

<img src="assets/readme/final/ko/ko-medium-ui-memory-review-v53-unified-440.svg" width="440" alt="memory review" />

Analyze → select changes → compare before/after → apply. View translation translates the proposal’s reason and evidence together; the preview is not saved.

- Changes: validated exact duplicate removal or verbatim Core-to-Anchor moves.
- Review only: possible conflicts/validity concerns.

> Moving Core text into Anchor may mean it isn't recalled every turn. Explicitly approve only changes you want.

<details>
<summary>Review scope and safeguards</summary>

Explicit consent sends eligible active Nexus entries to the configured Memory Workshop AI (collection AI by default), not chat history. Protected, disabled and archived entries are excluded. Pending recovery or stale source/settings blocks unsafe writes. AI suggestions are not a semantic guarantee.

</details>

### Memory revision

Describe a desired change to stored memories. The Workshop proposes revisions to related active managed Nexus, Memory and linked NPC records, excluding protected, disabled, special and archived records and the original chat.

<img src="assets/readme/final/ko/ko-medium-ui-retcon-location-v53-unified-440.svg" width="440" alt="Memory revision menu (Korean UI)" />

<img src="assets/readme/final/ko/ko-medium-ui-retcon-input-v53-unified-440.svg" width="440" alt="Memory revision input (Korean UI)" />

Choose Analyze memories, expand the proposals and check only the records you want to revise. One View translation button translates the reason and before/after together. Select the apply button to revise the checked records directly, without a separate final confirmation or backup download.

<img src="assets/readme/final/ko/ko-medium-ui-retcon-review-v53-unified-440.svg" width="440" alt="Memory revision review (Korean UI)" />

The original chat, unrelated memories, keywords and activation settings remain unchanged. Approved Core canon changes are protected from ordinary collection overwriting them. AI may miss related memories. Use Memory Workshop → Undo Workshop changes to review and restore verified changes; later changes to affected books may block restoration. This is separate from collection undo and uses no AI request.

### ✂️ Scene maintenance

Merge related completed events, split a supported Scene, or shorten a selected long event. Review and approve the proposed changes. This is not automatic consolidation.

Choose automatic discovery or manual selection. Discovery reads saved Scenes within bounded batches; merge groups contain 2–16 Scenes from the same original chat. Split proposals are verified against the saved original messages, including hidden messages. Missing or unverifiable source data remains excluded. Review translations and changes before saving. Originals are archived and verified inverse records are retained.

### 🗂️ Memory management

Change eligible existing entries individually or by role, using the same blue constant circle, green keyword circle, vector chain and disabled icon. Review current and proposed modes before applying. The latest three completed Scenes stay always-on. Register ranges to skip only when already summarized.

<img src="assets/readme/mobile/ui-legacy-ranges.svg" width="440" alt="legacy ranges" />

Enter only ranges covered by the selected Memory book, e.g. `0-18, 22-25`. Matching phrases are clues, not proof of full coverage. Blank clears registration. This does not create memories or certify old Scenes for rotation.

<details>
<summary>Prefer Original Memory Books?</summary>

Select Original in Usage mode. Range selection, Memories, Clips, Topical Clips, Side Prompts, consolidation and compression remain available. See [original guide](./Start_Here.md).

If the chat or the original entry changes while reviewing a Clip edit, reopen the review before saving.

</details>

## 📊 How much AI did collection use?

**Current memory → View statistics**, **Collection settings → Recent collection statistics**, or **Memory Workshop → Collection statistics**.

<img src="assets/readme/mobile/ui-collection-stats.svg" width="440" alt="collection stats" />

The latest 30 attempts in this browser: collection/review/attached Side Prompt usage, token/cache/cost reports, elapsed time, Scene/Nexus results and recovery receipts. These are collection statistics, not RP prompt counts.

<details>
<summary>Measurement and recovery</summary>

Reported usage and estimates are separate. Unknown is not zero; cache tokens may overlap input. Clear local history deletes only statistics, not memories or recovery. Statistics store no chat text or credentials.

Valid results may save independently, while rejected changes remain for recovery. If original chat, ranges, books and content still match, collect again to review/reuse a retained response. Targeted evidence checks apply to important Anchor and protected Core/Continuity changes; exact quotation does not guarantee meaning. UID, role, duplicate, section, source, stale-write and save/readback checks remain. The two books are not a single atomic transaction; keep backups.

</details>

## 🧩 Works well with

- [STLO](https://github.com/AmbasaS2/SillyTavern-LorebookOrdering): optional Jev recall and book budgets.
- [WorldInfo Info](https://github.com/AmbasaS2/SillyTavern-WorldInfoInfo): verified insertion and Lore Insight.
- [Lorebook Manager](https://github.com/AmbasaS2/lore-manager): read saved memories and translations.

**[Illustrated four-extension guide](docs/four-extensions-guide.md).** Each extension works independently.

> Collection, review, Side Prompts and AI maintenance may send chat/lore to the selected provider. Costs and results vary. Overview, statistics and stored translation reading make no extra AI requests.

Illustrations are UI-based examples, not live screenshots. Theme and window size may differ.


---

<a id="-메모리북"></a>

<a id="korean"></a>

# 📕 게으름뱅이 메모리북

<b>게으름뱅이 메모리북 설치하기</b>

[GitHub 다운로드](https://github.com/AmbasaS2/SillyTavern-MemoryBooks)

```txt
https://github.com/AmbasaS2/SillyTavern-MemoryBooks
```

원본 메모리북과 같은 내부 식별자를 사용합니다. <br />기존 확장을 삭제한 후 설치해 주세요. <br />(= 동시에 실행하지 마세요!)

## 이 확장, 누가 쓰면 좋을까? ✍️(◔◡◔)

- 🧠 어제 있었던 일을 캐릭터보다 내가 더 잘 기억해서 슬픈 사람
- 🦥 사건마다 구간 지정하고 요약하고 저장하고 핵심과 인물 등 직접 정리하기는 너무 귀찮은 사람
- 📕 기억을 자꾸 합치고 압축하다 중요한 디테일이 없어지는 게 싫은 사람
- 🧭 지금의 상태와 지나간 사건을 각각의 로어북에 정리하고 싶은 사람
- 📔 캐릭터의 일기나 명대사 모음 등을 로어북에 AI가 알아서 모으길 기도하는 사람
- 🧹 저장한 기억이 너무 많아져서 중복 및 오류를 누가 정리해주길 영원히 기다리는 사람

## ⚡ 간단 사용 설명

<b>처음 한 번</b><br />Nexus와 Memory 두 권 지정 → 수집에 사용할 AI 선택 → 이전 기억의 호출 방식 선택!

<b>평소에는</b><br />평소처럼 롤플 → 기억을 정리하고 싶을 때 수집 아이콘에서 기억 수집 선택 → 저장 확인 → 다시 롤플!

<img src="assets/readme/final/ko/ko-medium-memory-books-workflow-mobile-440-blue.svg" width="440" alt="롤플 → 기억 수집 → 다시 롤플" />

오래된 기억은 본문을 줄이는 대신 호출 방식만 바꿉니다.<br />실리태번 기본 호출 또는 게으름뱅이 로어북 예산 관리기(STLO 포크)의 Jev 기능으로 필요한 기억을 불러올 수 있어요.

## 📖 사용 설명서

## ① 사용할 모드와 로어북 설정하기

<b>1. 사용할 모드 선택하기</b>

1:1 캐릭터 채팅 → 확장 메뉴 → 메모리 북 → <b>사용 모드 → For 게으름뱅이</b>

<img src="assets/readme/final/ko/ko-medium-ui-sloth-mode-440.svg" width="440" alt="메모리북 모드와 기본 화면" />

- <b>For 게으름뱅이 (1:1 기본값)</b> ← 신설 모드
- <b>기존 메모리북</b> ← 원본 사용 기능을 그대로 쓰려면 여기

탭을 바꾸는 것과 모드를 바꾸는 것은 다릅니다.<br />그룹 채팅은 기존 메모리북 모드를 사용합니다.

<b>2. 로어북 두 권 지정하기</b>

로어북 준비에서 Nexus와 Memory에 서로 다른 두 권을 지정하세요.

<img src="assets/readme/final/ko/ko-medium-ui-lorebook-roles-440.svg" width="440" alt="로어북 준비" />

<b>🧭 Nexus: 지금 우리는 어떤 사이인가?</b>

핵심 사실, 관계, 현재 상태, 장기 기억, NPC.

<b>📕 Memory: 우리는 어떻게 여기까지 왔는가?</b>

처음 만난 날, 다투었던 날, 화해했던 날. 끝난 사건 하나하나.

예를 들어 오늘 화해했다면 화해했음이 현재 관계로 갱신되나, 어제 싸운 일은 사건으로 남겨지게 됩니다.

- 책 이름은 자유! 책이 없다면 첫 수집 저장 때 만들 수 있습니다.
- 한 권만 있다면 부족한 다른 한 권을 생성하세요.
- 여러 AU라면 고급 설정 → 채팅 및 기억 관리 → 채팅별 로어북 / 분기 → 이 채팅에만 로어북 따로 지정 <br />실리태번 분기 채팅도 기본적으로 캐릭터의 기존 로어북을 공유합니다. 기억을 따로 관리하고 싶다면 분기 채팅 로어북 설정에서 원본 로어북 복사 또는 빈 로어북으로 시작을 선택하세요. <br />원본 로어북 복사는 원본의 마지막 저장 시점과 일치하는 경우에만 가능해요. <br />자세한 조건은 ⓘ에서 확인하세요.

<details>
<summary><b>💡 이미 열심히 정리해 둔 로어북이 있다면?</b></summary>

먼저 원본을 백업하고 현재 채팅+캐릭터에 연결된 책을 확인합니다. <br />기억 정비소의 요약 건너뛸 구간 등록으로 이미 보존한 원문 범위를 등록할 수 있습니다. <br />다만! 이전 STMB\_start/end 정보만으로 수집 완료+최근 Scene 회전이 보장되지는 않습니다. <br />이미 수집한 채팅의 책 변경에는 별도 이전 검토가 필요할 수 있습니다.
</details>

<b>3. 수집에 사용할 AI 선택하기</b>

수집 설정 → <b>수집에 사용할 AI</b> → 연결 프로필 선택.

<img src="assets/readme/final/ko/ko-medium-ui-collection-settings-440.svg" width="440" alt="수집 설정" />

실리태번 연결 프로필 또는 메모리북 AI 프로필을 사용합니다. 평소 롤플에 사용할 AI와 수집 AI를 따로 지정할 수 있습니다. 당연히 메인 외 프로필을 추천합니다.

<b>일단 기본 프롬프트로 시작하세요!</b> <br />기본 수집은 사건 순서와 인물의 행동+대사+수량+감정 맥락을 보존하도록 작성합니다.

<details>
<summary>✍️ 프롬프트와 요약 검증 (선택)</summary>

- 요약 검증 및 재시도: 고급 설정 → AI 설정에서 켤 수 있으며 기본 꺼짐. 큰 누락이나 왜곡을 점검하며 AI 요청이 최대 한 번 더 발생할 수 있어요.
- 요약 검증 AI: 고급 설정 → AI 설정에서 지정합니다. 수집 AI 사용이 기본값이며 별도 프로필을 지정할 수 있습니다. 검증 AI를 바꿔도 첫 수집 AI는 바뀌지 않아요. 보류 응답을 재사용할 때는 추가 검증 요청이 발생하지 않습니다.
- 사용자 지정 프롬프트도 그대로 쓸 수 있습니다.
- 프롬프트 라이브러리: 전체 보기 / 복제 / 수정 / 저장 / 이름 변경 / 호환 JSON 가져오기/내보내기.
</details>

<b>4. 주입 설정</b>

로어북 준비 → <b>주입 설정</b>. 기본값으로 써도 충분합니다!

<img src="assets/readme/final/ko/ko-medium-ui-injection-settings-440.svg" width="440" alt="Nexus와 Memory 주입 설정" />

<b>Nexus: 네 종류의 핵심 기록</b>

- <b>🔵 Core Memory (코어)</b> 언제나 알아야 할 사실과 관계
- <b>🔵 Current Continuity (현재 상태)</b> 지금 상황과 아직 이어지는 일
- <b>Anchor (앵커, 기존 LT)</b> 필요할 때 꺼낼 개별 장기 기억
- <b>NPC</b> 인물별 기억

코어와 현재 상태는 기본 상시 <br />앵커와 NPC는 기존 상세 호출 방식(보통 벡터)이 기본입니다. <br />각 역할별 주입 방식은 선택할 수 있어요.

<b>Memory: 오래되어도 사건 기록은 그대로!</b>

🔵 최근 완료 Scene 3개: 상시

그 이전 Scene: 벡터 또는 키워드

3개보다 적으면 있는 만큼 상시로 관리합니다.

<details>
<summary>💡 호출 방식을 바꿀 때</summary>

벡터를 쓰려면 실리태번 벡터 저장소를 설정합니다. <br />Nexus 설정은 새 항목에 적용하고 기존 항목은 ④ 기억 정비소에서 변경하세요. <br />관리되는 이전 Scene은 다음 수집 때 호출 방식이 갱신됩니다.
</details>

---

## ② 기억 수집하기

입력창 옆 메모리북 아이콘에서 <b>기억 수집</b>을 선택하거나 Sloth 기본 화면에서 <b>기억 수집</b>을 누르세요.

또는 입력창에 명령어 입력!

```txt
/nextmemory
```

**기억 수집**에서 범위, 메시지 수, 대상 로어북, 수집 AI, 요약 프롬프트와 Hide 설정을 확인합니다. 이번에 남기고 싶은 내용이 있으면 **이번 수집 요청**에 입력합니다. 비워 두면 평소 요약 지침을 따릅니다.

진행 화면에서 원문 준비, 기억 작성, 저장 및 결과 확인 단계를 볼 수 있습니다. 저장 시작 전에는 취소할 수 있습니다. 결과에서 저장된 Scene과 Nexus 변경, 남은 메시지, 실제 Hide 결과를 확인하고 Scene 제목을 펼쳐 저장된 전문을 읽을 수 있습니다. 보관된 응답이 있으면 결과 화면에서 복구로 들어갈 수 있습니다.

완료 사건 → Memory에 저장

새로 알아야 할 사실과 현재 상태 → Nexus 갱신

아직 끝나지 않았거나 검증되지 않은 내용을 AI가 수집했을 때 <br />→ 다음 수집을 위해 복구 정보에 남겨 둠
<b>🦥 입력창의 메모리북 미니 메뉴</b>

확장 메뉴를 열 필요 없이 입력창 옆 수집 아이콘을 누르면 다섯 가지 기능을 바로 선택할 수 있습니다.

<img src="assets/readme/final/ko/ko-medium-ui-sloth-mini-menu-440-blue.svg" width="440" alt="메모리북 미니 메뉴" />

- <b>기억 수집:</b> 기억을 정리하고 싶을 때 수집 범위와 메시지 수를 확인하세요. <br />AI가 미수집 원문에서 완료된 사건을 찾아 저장하고 진행 중인 사건은 다음 수집을 위해 남겨 둡니다. 명령어는 <code>/nextmemory</code>
- <b>구간 수집:</b> 특정 사건만 수집하고 싶다면 메시지 범위(예: 120-145)를 입력하거나 표시한 장면을 사용하세요. 이미 수집한 메시지는 제외합니다. 명령어는 <code>/scenememory 120-145</code>

<img src="assets/readme/final/ko/ko-medium-ui-sloth-mini-range-440-blue.svg" width="440" alt="기억 수집과 구간 수집" />

<img src="assets/readme/final/ko/ko-medium-ui-collection-result-r4-440.svg" width="440" alt="수집 진행과 결과" />

- <b>사이드 프롬프트:</b> 채팅 메시지 범위 또는 저장된 Scene을 선택해 연결한 프롬프트를 실행합니다. 초안을 확인하거나 편집하고, 필요하면 번역문을 펼쳐 본 뒤 선택한 초안을 저장합니다. 설정창의 **사이드 프롬프트**에서도 편집, 저장 대상 설정, 실행까지 할 수 있습니다. 명령어는 <code>/sideprompt 120-145</code>

<img src="assets/readme/final/ko/ko-medium-ui-sloth-mini-side-440-blue.svg" width="440" alt="사이드 프롬프트 실행" />

<img src="assets/readme/final/ko/ko-medium-ui-side-inline-r4-440.svg" width="440" alt="사이드 프롬프트 인라인 실행 및 초안" />

<b>처음부터 수집하고 싶지 않다면?</b>

- <b>수집 시작점 지정:</b> 120번을 지정하면 이후 일반 수집은 120번부터 시작합니다. 앞의 메시지를 수집 완료로 기록하거나 숨기지 않습니다. 명령어는 <code>/stmb-set-highest 119</code>
- <b>수집 시작점 해제:</b> 수동 지정한 시작점만 초기화합니다. 기존 기억과 실제 수집 기록은 그대로 유지돼요. 명령어는 <code>/stmb-set-highest none</code>

<details>
<summary>기존 메모리북 명령어?</summary>

명령어는 모두 원본과 동일하며, 선택한 모드에 따라 실행됩니다. <br /><code>/stmb-set-highest N</code>은 N+1번부터 수집한다는 뜻이므로 120번부터 수집하려면 <code>119</code>를 입력하세요. <br />0번부터 수집을 직접 지정하려면 <code>/stmb-set-highest -1</code>, 시작점 해제는 <code>/stmb-set-highest none</code>입니다. <br />게으름뱅이 모드의 <code>/sideprompt</code>는 설정된 프롬프트 선택 창을 열며 기존 이름 기반 템플릿+세트 명령어도 유지합니다.
</details>

<img src="assets/readme/final/ko/ko-medium-ui-sloth-mini-boundary-440-blue.svg" width="440" alt="수집 시작점과 경계 초기화" />

수집 중 아이콘을 다시 누르면 진행 단계와 경과 시간을 확인할 수 있습니다. <br />수동 수집은 저장이 시작되기 전까지 취소할 수 있습니다.

이미 저장해 둔 요약 범위를 등록하려면 시작점 지정 대신 ④ 기억 정비소의 요약 건너뛸 구간 등록을 사용하세요.

<details>
<summary>💡 수집이 어떻게 진행되나요?</summary>

기본은 구간당 한 AI 요청입니다. 미수집 원문, 수정 가능한 Nexus, 캐릭터 정보, 최근 완료 Scene 제목과 Result를 참고합니다. 긴 대화는 구간을 나누고, 안전하게 처리하기 어려운 입력은 임의로 잘라내지 않고 중단할 수 있습니다. 선택 검증은 요청을 추가할 수 있어요. 일반 수집에는 계획 승인이나 최종 본문 편집 팝업이 없습니다. AI가 사건 경계나 정보를 잘못 판단할 수 있으니 중요한 기억은 확인하세요.
</details>

---

## ③ 자동 수집 및 사이드 프롬프트 (필요한 사람만!)

<b>⏰ 자동 수집</b>

자동 수집 켜기 → 토큰 또는 메시지 간격 선택.

- <b>자동 수집</b> (기본값: 꺼짐)
- <b>토큰</b> (기본값: 50,000)
- <b>메시지</b> (기본값: 50개)

두 기억 책이 연결된 채팅에서 설정한 분량이 쌓이면 답변이 끝난 뒤 수집합니다. <br />수집 후 /hide 처리와 남길 최근 수집 메시지 수는 수동 수집과 똑같이 적용됩니다. 검증 및 저장이 끝난 메시지만 숨기고 아직 수집하지 않은 메시지는 그대로 남깁니다. <br />처음에는 수동으로 써 보시는 것을 추천합니다.

<b>📔 사이드 프롬프트 (기억 외에 따로 저장하거나 보고 싶은 것)</b>

<b>사이드 프롬프트</b>를 펼치세요!

내장 사이드 프롬프트 목록

- <b>Diary</b> 캐릭터의 일기
- <b>NPC Directory</b> 주변 조연 인물록
- <b>Memorable Quotes</b> 실제 대사 명대사 모음 등

빈 칸에서 <b>프롬프트 선택 → 체크 → 저장할 책 지정 → 주입 방식 선택</b>

<details>
<summary>💡 사이드 프롬프트를 더 알고 싶다면</summary>

필요한 만큼 슬롯을 추가하거나 사용자 프롬프트를 선택합니다. 기존 항목에 이어 쓰거나 첫 승인 저장 때 전용 책을 만들 수 있어요. 미주입이 기본이며 상시/벡터/키워드도 선택합니다. 키워드는 저장 전 검토 화면에서 수정하세요.

수동 수집에서 Scene을 저장한 뒤 활성 사이드 프롬프트를 후속 실행하거나 사이드 프롬프트 실행 버튼으로 별도 실행합니다. 설정에서 실행하면 같은 섹션 안에 초안이 표시되며, 확인·편집·번역 후 선택 초안을 저장합니다. 일반 기억과 사이드 프롬프트의 저장 검토는 별개이고 일반 자동 기억 수집은 후속 실행하지 않습니다. 사이드 프롬프트 카드를 펼쳐 트래커 간격을 지정하면 일반 자동 기억 수집이 꺼져 있어도 해당 사이드 프롬프트만 독립적으로 자동 실행합니다(0 = 끄기). Scene 수집이나 Hide는 하지 않습니다.
</details>

<details>
<summary>🎛️ 수집 버튼과 숨김 설정</summary>

고급 설정은 AI 설정 / 알림 / 미니 메뉴 / 채팅 및 기억 관리로 구분됩니다.

- <b>이 채팅 수집 AI 별도 기억:</b> 이 채팅에서 사용할 수집 AI를 따로 기억합니다.
- <b>요약 검증 AI:</b> 요약 검증 및 재시도를 켠 경우에 사용할 AI를 따로 지정합니다. 기본값은 수집 AI 사용입니다.
- <b>초안 번역 AI:</b> 사이드 프롬프트와 기억 정비소의 번역문 보기에 공통으로 사용합니다. 기본은 수집 AI 사용. 번역 언어는 실리태번 UI 언어를 따라갑니다. 정비소에서는 제안당 버튼 한 번으로 관련 내용을 함께 번역하며, 실제 저장은 원문으로 합니다.
- <b>기억 정비소 AI 별도 설정:</b> AI 기억 분석, 기억 조작, 사건 합치기 / 나누기 / 줄이기, NPC 정리 등에 사용할 AI를 따로 지정합니다.

알림은 자동 기억 수집을 꺼도 작동해요. 미니 메뉴에서 아이콘의 표시 여부, 모양, 위치, 크기(기본 14px)를 설정합니다. 아이콘은 20개 중 선택하며 기본값은 메모리북 책입니다. 기억 수집 및 사이드 프롬프트 등 작업 중에는 회전하는 모래시계가 표시되고, 작업이 끝나면 선택한 아이콘으로 돌아옵니다.

채팅 및 기억 관리에는 /hide 처리(기본 꺼짐), 남길 최근 수집 메시지 수(기본 0), 메시지 삭제 시 자동 롤백(기본 꺼짐)이 있어요. 마지막 수집 되돌리기는 ④ 기억 정비소에서 실행합니다. 숨긴 메시지도 조건을 충족하면 복원할 수 있어요.
</details>

---

## 👥 NPC 관리 (선택)

캐릭터 주변 인물의 기억을 인물별로 따로 정리하고 싶다면 NPC 로어북을 사용해 보세요.

<b>NPC 로어북 연결 및 생성</b>

- 이미 NPC 로어북이 있다면 사이드 프롬프트 아래 <b>NPC 관리 (선택)</b> → NPC 로어북을 지정
- 새 책을 만들거나 기존 기록을 정리하려면 <br /><b>기억 정비소 → NPC 정리</b> → 기존 책 선택 또는 새 로어북 이름 지정 → 주입 방식 선택 → 다음!

<img src="assets/readme/final/ko/ko-medium-ui-sloth-npc-management-440-blue.svg" width="440" alt="NPC 관리와 NPC 정리하기" />

<b>정리할 기록을 선택하고 검토하세요.</b>

- 기존 로어북의 인물별 항목은 이름을 확인하고 관리 대상으로 등록할 수 있습니다.
- Nexus에 이미 있는 개별 NPC 기록은 AI 호출 없이 복사할 수 있어요.
- 인물록에 여러 인물이 섞였거나 중복된 기록은 AI로 인물별 분리 및 갱신 제안을 받을 수 있습니다. 별도 분석 동의 → 변경안 확인 → 승인!

원본 로어북과 기록은 보존합니다. 검증된 활성 개별 NPC 복사본이 있을 때만 현재 서사에서 중복되는 Nexus 원본 주입을 대신합니다.

<b>이후 NPC 기록도 갱신하고 싶다면?</b>

사이드 프롬프트에서 <b>NPC 기록</b>을 선택하고 연결된 NPC 로어북을 사용하세요. 일반 기억 수집으로 NPC 책이 자동 생성되지는 않습니다.

---

## ④ 메모리북을 통해 저장한 로어북을 정리시키고 싶다면? 기억 정비소!

Sloth 기본 화면의 현재 기억 옆 <b>기억 정비소</b> 버튼을 누르세요. 이전 화면으로 돌아가려면 뒤로 버튼을 누르세요. 기억 편집, Scene 정비, 로어북 관리, 기록 및 복구에서 작업을 선택할 수 있습니다. 넓은 PC 화면은 2열, 모바일처럼 좁은 화면은 1열입니다.
<img src="assets/readme/final/ko/ko-medium-ui-workshop-overview-v53-unified-440.svg" width="440" alt="기억 정비소 전체 메뉴" />

<b>🔎 기억 개요</b>

<img src="assets/readme/final/ko/ko-medium-ui-memory-overview-440.svg" width="440" alt="기억 개요와 저장 번역" />

저장된 기억의 크기와 상시 설정 토큰, 역할별 분량, 큰 항목과 동일 문단을 한눈에 확인하세요. <br />제목을 선택하면 현재 본문과 호환 확장의 저장 번역도 읽을 수 있습니다.

<b>읽기 전용입니다!</b>
<b>🧹 분석 및 정리 (AI 기억 분석)</b>

중복되거나 앞뒤가 안 맞는 기억이 있다면 AI에게 정리 제안을 받을 수 있습니다.

<img src="assets/readme/final/ko/ko-medium-ui-memory-review-v53-unified-440.svg" width="440" alt="AI 기억 분석 및 정리 제안 묶음 번역" />

기억 정비소 → Nexus 분석 및 정리 → 원하는 제안 체크 → 전체 변경 전후 보기 → <b>선택한 변경 적용</b>

제안 옆 번역문 보기를 누르면 이유와 근거를 함께 번역해 줍니다.

- <b>정리 가능:</b> 검증된 동일 문단 제거 / Core → Anchor 원문 이동
- <b>확인 필요:</b> 충돌이나 유효성 문제 등 직접 검토할 안내

기능을 선택한 뒤 원하는 변경만 승인하세요! <br />Core에서 Anchor로 옮긴 기억은 매번 주입되지 않을 수 있습니다.

<details>
<summary>💡 분석의 데이터와 안전장치</summary>

명시적 승인 후 적격 활성 Nexus 기억을 기억 정비소 AI에 전달합니다. 별도로 지정하지 않았다면 수집 AI를 사용합니다. 채팅 원문은 보내지 않고 보호/비활성/아카이브 항목을 제외합니다. 복구 대기나 원본, 대상, 설정 변경 시 안전하지 않은 저장을 막아요. 의미의 정확성은 직접 확인해 주세요.
</details>

<b>🪄 기억 조작</b>

이미 저장한 기억을 원하는 설정으로 바꾸고 싶다면? AI가 관련 기억을 찾아 수정안을 제안해 줍니다.

<img src="assets/readme/final/ko/ko-medium-ui-retcon-location-v53-unified-440.svg" width="440" alt="기억 편집에서 기억 조작 선택" />

<img src="assets/readme/final/ko/ko-medium-ui-retcon-input-v53-unified-440.svg" width="440" alt="기억 조작 입력 화면" />

기억 조작 입력 화면 · 설명용 SVG

1. <b>기억 조작</b> → 원하는 변경 입력 → 기억 분석하기
   예시) 단둘이 한번도 여행한 적 없는 걸로 조작할래!
2. 수정 제안을 펼쳐 보고 바꿀 기억만 체크하세요. 모두 선택도 가능합니다.
3. <b>선택한 기억 N개 수정</b> → 완료!

번역문 보기를 한 번 누르면 펼친 기억의 변경 이유 / 이전 / 이후를 함께 번역해 줍니다. 실제 저장은 원문으로 됩니다.

<img src="assets/readme/final/ko/ko-medium-ui-retcon-review-v53-unified-440.svg" width="440" alt="기억 조작 수정 제안 3개 중 2개 선택" />

수정 제안 3개 중 2개 선택 · 설명용 SVG

기억 제목을 누르면 상세 내용이 접히거나 펼쳐집니다. 체크박스는 저장할 기억만 선택할 때 사용하세요. 선택하지 않은 기억은 그대로 남습니다.

<b>채팅 원문은 그대로!</b> 별도 백업 다운로드나 최종 적용 팝업 없이 체크한 기억을 수정합니다.

<details>
<summary>💡 분석 범위와 안전장치</summary>

- 활성 Nexus / Memory / 연결된 NPC 기록 중 지원 대상만 분석합니다. 보호·비활성·특수 기록, 아카이브와 채팅 원문은 제외합니다.
- 기억 정비소 AI(미지정 시 수집 AI)를 사용합니다. 입력 한도나 저장 충돌 등으로 작업이 제한될 수 있어요. 모든 관련 기억을 찾는다는 보장은 없습니다.
- 원문과 관련 없는 기억, 키워드, 활성화 설정은 유지합니다. Core에 보존한 승인 설정은 일반 수집의 덮어쓰기로부터 보호됩니다.
- Jev 없이도 사용할 수 있습니다. 원래 채팅과 분석 대상 밖의 기억은 수정하지 않습니다.
</details>

<b>✂️ Scene 정비</b>

- <b>Scene 병합:</b> 이어지는 완료 사건을 한 기록으로
- <b>Scene 분할:</b> 한 기록에 여러 사건이 섞였을 때
- <b>사건 줄이기:</b> 긴 Scene을 골라 줄인 뒤 원문과 비교합니다. 필요하면 초안을 편집하고 저장할 수 있습니다.

병합·분할은 자동 탐색 또는 직접 선택 → 후보와 원문 검토 → 변경안 확인 → 승인. 병합은 같은 원본 채팅의 Scene 2~16개를 지원합니다. 분할은 숨겨진 메시지도 저장된 원문을 검증할 수 있으면 활용합니다. 원본을 확인할 수 없는 기록은 제외합니다. 사건 줄이기는 제목, 분량, 원문을 보고 선택할 수 있습니다.

합치기 / 나누기 / 줄이기도 제안이나 비교 묶음 단위로 번역할 수 있어요. 같은 작업에서 번역한 본문은 다음 검토창에서도 재사용합니다.

매번 기억을 합치고 압축하는 기능은 아닙니다. 일회성!

<details>
<summary>💡 사건 정비 전 확인</summary>

정비 이전에 Memory를 백업하는 것을 추천합니다. AI의 멍청 이슈로 이상한 변경이 발생할 수도 있습니다. 나누기는 보이는 원문 범위와 순서를 검증할 수 있는 지원 대상 최신 완료 Scene에 한해 사용할 수 있으며 기존 기억을 아카이브에 보존합니다. 숨긴 원문이나 복합적인 구형 기록은 제한될 수 있어요.
</details>

<b>🗂️ 기억 주입 변경</b>

이미 저장된 기억의 주입 방식도 바꾸고 싶다면? 역할 옆 아이콘을 누르세요.

- 방식 선택 → 변경 내용 검토 → 적용
- 최근 완료 Scene 3개는 상시 주입을 유지합니다. 본문과 신규 항목 기본 설정은 그대로예요.
- 키워드가 없는 로어를 키워드 발동으로 바꾸려 하면 제외 토스트가 뜹니다.

<b>↩️ 수집 되돌리기</b>

마지막으로 검증 및 저장된 수집을 되돌릴 수 있습니다. <br />해당 수집으로 숨긴 메시지도 복원됩니다.
최초 설정, 부분 저장, 외부에서 수정한 로어북이나 새로 연결한 책이 있다면 되돌리기가 제한될 수 있어요.

고급 설정의 메시지 삭제 시 자동 롤백은 채팅 끝부분의 정확한 삭제가 확인되었을 때 자동으로 되돌리는 별도 기능입니다. <br />중단된 되돌리기가 있다면 먼저 완료하세요.

<b>↩️ 조작 되돌리기</b>

잘못 조작했다면 기억 정비소 → <b>조작 되돌리기</b> → 확인

다운로드한 파일 없이 해당 서사의 마지막 조작 한 건을 되돌릴 수 있어요. <br />새 조작을 하면 이전 되돌리기 기록은 대체됩니다.

조작 이후 해당 로어북이 달라지면 복원은 제한됩니다.
마지막 수집 되돌리기와는 별개이며, 이전 버전에서 내려받은 백업은 되돌릴 기록이 없을 때 기존 파일 복원으로 사용할 수 있습니다.

<b>📝 요약 범위 등록</b>

기억 정비소 → <b>요약 건너뛸 구간 등록</b>

<img src="assets/readme/final/ko/ko-medium-ui-legacy-ranges-440.svg" width="440" alt="요약 범위 등록" />

현재 Memory에 이미 저장한 원문 메시지 번호만 입력합니다. 예: <code>0-18, 22-25</code>.

원문에서 일치한 구절은 확인을 돕는 단서일 뿐입니다. <br />실제 보존 범위만 등록하고 빈 칸으로 등록을 지울 수 있어요. <br />새 기억을 만들거나 구형 Scene을 자동 회전 대상으로 인증하는 기능은 아닙니다.

<details>
<summary>📕 기존 메모리북을 쓰고 싶다면?</summary>

사용 모드를 기존 메모리북으로 변경하세요. <br />구간 지정, 일반 기억, 클립, 주제별 클립, 사이드 프롬프트, 통합, 압축을 쓸 수 있습니다. <br />탭 전환과 모드 변경은 다르고 그룹 채팅은 기존 모드를 사용합니다.

[원본 기능 전체 사용설명서](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/Start_Here.md)
</details>

---

## ⑤ 기억 수집 통계 및 복구 (통제광 전용)

현재 기억 → <b>통계 보기</b>, 수집 설정 → <b>최근 수집 통계</b>, 또는 기억 정비소 → <b>수집 통계</b>

<img src="assets/readme/final/ko/ko-medium-ui-collection-stats-440.svg" width="440" alt="최근 수집 통계" />

<b>최근 수집 통계에서 확인할 수 있는 것</b>

- <b>AI 사용량:</b> 입력/출력/캐시 토큰 및 비용
- <b>수집 시간:</b> 소요 시간 및 AI 요청 횟수
- <b>저장 결과:</b> 새로 저장한 사건 수, 생성하거나 갱신한 Nexus 항목 수
- <b>수집 상태:</b> 저장 성공/실패 및 복구 여부

최근 30회의 수집 기록을 현재 브라우저에 보관합니다. (롤플 모델이 아닌 기억 수집용 AI의 사용량입니다!)

<details>
<summary>💡 통계와 저장 복구에 관해</summary>

- 공급자 보고값과 추정값은 별개. 미계측은 0이 아니며 캐시 토큰은 중복 합산하지 않습니다.
- 로컬 통계 삭제는 이 브라우저의 통계만 삭제합니다. 기억, 설정, 복구 기록은 유지되고 통계에 채팅 본문이나 인증정보를 저장하지 않습니다.
- 기억 수집, 요약 검증, 사이드 프롬프트 요청을 구분해 볼 수 있어요.
- 정상 결과는 검증해 저장하고 보류분은 복구에 남깁니다. 수동 수집을 다시 눌렀을 때 채팅, 범위, 책, 내용이 맞으면 기존 응답을 검토하고 재사용할 수 있습니다.
- 일반 Nexus 갱신은 원문을 근거로 합니다. 중요한 Anchor 또는 보호 대상 Core/Continuity 변경에는 출처를 검증합니다. 원문 인용이 정확해도 의미까지 보장하지는 않아요.
- UID, 책 역할, 중복, 섹션, 원문 범위, 동시 수정, 저장 및 복구 검증은 유지됩니다. 두 책이 동시에 성공하거나 동시에 취소되는 원자적 트랜잭션은 아닙니다. 별도 백업을 권장합니다.
</details>

## 🧩 함께 쓰면 좋은 확장

[게으름뱅이 로어북 예산 관리기 / Lorebook Ordering (Sloth)](https://github.com/AmbasaS2/SillyTavern-LorebookOrdering#korean) 🔮

각 로어북의 중요도 등을 설정해<b> 로어북 인풋 예산을 관리하는 확장</b>입니다.<br />Jev 기능을 사용하면<b> Jev가 직접 주요도를 판단해 주입</b>하게 할 수도 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 저장된 기억의 호출+예산을 예산 관리기가 관리합니다. Jev를 쓰면 오래된 기억을 지금 장면에 맞춰 골라 줄 수도 있습니다.

[게으름뱅이 월드인포인포 / WorldInfo Info (Sloth)](https://github.com/AmbasaS2/SillyTavern-WorldInfoInfo#korean)

<b>이번 답변에 실제로 주입된 로어와 발동 이유</b>를 확인하는 확장입니다.<br />로어 인사이트에서는 로어북별 토큰과 확인된 제외 이유도 볼 수 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 저장한 기억이 이번 RP에 진짜 들어갔는지 쉽게 확인합니다.
[로어북 매니저: 게으름뱅이 / Lorebook Manager (Sloth)](https://github.com/AmbasaS2/lore-manager#korean)

로어북을<b> 별도의 플로팅 창을 통해</b> 가독성 좋게 읽고 관리할 수 있는 확장입니다.<br />모바일에서도 쉽게 로어 항목을 찾아낼 수 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 생성된 넥서스와 메모리를 로어북 매니저로 쉽게 읽어볼 수 있습니다.

[실리태번 로어북 4종 연동 사용설명서](docs/four-extensions-guide.md#한국어-안내)

다만 모든 연동은 <b>선택 사항</b>이며, 게으름뱅이 메모리북은 단독으로도 사용할 수 있습니다!

#### 📋 원작 및 라이선스

[원작 저장소](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) / [원본 시작 안내](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/Start_Here.md) / [실리태번 기억 방식 설명](https://www.hanasaki.ai/ref/stmemory.html) / [AGPL-3.0 라이선스](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/LICENSE)

Copyright © 2026 AmbasaS2<br />Licensed under the GNU Affero General Public License v3.0.

---

<details>
<summary>Documentation basis / 검증 이력</summary>

**Earlier documentation and verification baseline / 과거 검증 기록:** User-facing UI reviewed against [d6c87d1](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/d6c87d1a0cbbdbc14ffcfda9d9e391cefd344687) (9.4.0-ambasa.7, including the subsequent setup layout polish). Prompt text is not revised in this documentation update. Earlier verified runtime [PR #19 / `204d0db`](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/204d0dbe762aaafef62dcd92d7a1b9965568c566), merged to main on 2026-11-27. Node 657/657 and Bun build; isolated SillyTavern 1.19.1 Chrome host verification of revised UI, role compatibility and storage safeguards. UI-only follow-up [PR #21](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/21) passed 658 Node tests, a Bun build and isolated Chrome layout checks (390/1280px, Korean/English). Follow-up [PR #22](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/22) passed 662 Node tests, a Bun build and four isolated Chrome layout checks. Translation lookup compatibility was tested with synthetic records; live installed-device data and latency were not measured. Actual AI accuracy and installed-device behavior vary.

</details>

## Original Memory Books documentation / 원본 기능 안내

> **Not sure how AI memory actually works?**  
> Read [How Memory Works in SillyTavern](https://www.hanasaki.ai/ref/stmemory.html) for a plain-language explanation of chat history, summaries, lorebooks, vector retrieval, trackers, and where Memory Books fits.

- [Quickstart / 원본 기능 시작하기](./Start_Here.md)
- [Memory Books AI Reference Manual / 원본 AI 참조 매뉴얼](userguides/1%20Memory_Books_AI_Reference_Manual.md) — download and upload to an assistant to ask about the original features.
- [Original source / 원작 저장소](https://github.com/aikohanasaki/SillyTavern-MemoryBooks)

Fork modifications and documentation: AmbasaS2. Thanks to Aiko Hanasaki for the original extension.

## Copyright and License

SillyTavern Memory Books is Copyright © 2024–2026 Aiko Hanasaki.

The original code in this repository is licensed under the GNU Affero General Public License v3.0. Modified versions and forks must preserve applicable copyright and license notices, identify their modifications, and comply with the AGPL's source-availability requirements.

See [LICENSE](./LICENSE).
