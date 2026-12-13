# 🦥 게으름뱅이 시스템 · Memory Books fork development

## 2026-12-13 — Workshop response normalization after 1844b33

- The reported z-ai/glm-5.3 discovery request (11,755 input / 1,706 output, stop) failed extraction. No production response was available. Its exact framing is unknown. Do not infer truncation from token counts.
- Compared Phrase Desk e82f5f2 (recover identified units), Lorebook Manager 02e2162 (retain independent fields) and Folio 70b1c82 (separate partial display from write safety). Use the provider answer channel and identify complete task-shaped payloads across surrounding prose, brackets and reasoning. Normalize aliases, numeric UID strings and presentation differences before applying domain rules. No change to collection parsing, prompts, retry count, injection or storage.
- Only read-only candidate discovery can isolate malformed siblings. GLM returned an unlabelled display explanation and fused two rows in a closed, line-delimited candidate array. The former is recoverable. Exclude the latter as one unreadable group without inventing IDs, missing text or a split point. The original selection, source snapshot, protected references, draft review and commit gates still apply. Never salvage incomplete write bodies or split/linked edit transactions.
- Synthetic 55-Scene, three-constant SillyTavern Chrome trials with subscription-only GLM 5.3. Original responses at 10,848/271, 10,703/1,352 and 11,632/1,389 yielded 2, 12 and 12 groups. The 10,796/1,352 reply previously lost the entire list to malformed JSON. Replaying it recovered 10 correct groups with one damaged group omitted, no repair request. Selecting 054–055 and approving the GLM draft left 54 active Scenes and three constants. Separately framing an intact reply reproduced the reported extraction code on the old build and preserved all 12 groups on the new one. The framing was a test transformation, not evidence of the original incident.
- 1,245 tests and build passed. Alternate response shapes exercised in merge, split, compression, revision, Nexus, keyword proposals and translation. Local parse medians over 100 iterations were below 0.2 ms for each of the four discovery samples. No idle work. No paid calls, production chat replay or device testing. Roll back this change alone and rebuild if needed.

## 2026-12-13 — Workshop keywords and response handling

- Base 0e12fc2, version unchanged. Keyword maintenance (28a270b) uses the current scope and existing typed, eligible Scene/Core/Continuity/Anchor/NPC rows. Nothing runs on opening the Workshop. Automatic generation only selects missing primary cues. Manual regeneration and optional semantic cleanup batch by content and output budget. Local cleanup removes blank and duplicate literals with effective case rules. Preserve opaque macros, regex and secondary conditions. Deletion is explicit per key, including separate secondary selections. Only approved deltas enter guarded multi-book writes and Workshop undo. Translation is an explicit reading aid.
- Generation aims at four grounded recall cues, allows fewer and caps the total at six. Cleaning has no six-key cap. Collection guidance (including the Scene 2–5 recommendation), R07, injection modes and recent-three rotation are unchanged.
- The reported merge failure log identifies MALFORMED_JSON but has no phase, response or usage. The former example was invalid JSON. The collection reader also rejected some framed complete replies and could remove literal think tags in a string. Only Workshop generation now isolates a single complete object. It reuses the existing scanner and trailing-comma handling without changing collection parsing. Never infer missing data. Explicit retries add a format reminder for framing, syntax or schema errors only. Failure diagnostics distinguish phase, finish reason, reported tokens, known models and error class without payloads.
- Synthetic SillyTavern and Chrome with four extensions verified keyword scope, explicit AI and translation, deletion without AI, cancellation, stale edit refusal, injected second-write failure and undo. Four collections of three kept three automatic constants. Paired nine-run medians in ms before/after keyword work were 452/458 for chat changes, 192/203 for menu and 134/132 for the merge mode popup. No background integration was added.
- Local Qwen3-4B-Instruct-2507 on synthetic 55-record books returned an empty list on one set and also produced an invalid 21-member selection on another. The latter was blocked. Keep display numbering out of model source identifiers and reject explicitly conflicting citations. With deepseek/deepseek-v4.1-flash-1017 via the subscription-only endpoint the same 55-Scene comparison returned two correct pairs before and after (3,823 vs 3,535 input tokens). The larger 27,592-character prompt used 6,208 input and 226 output tokens, followed by 605/158 for the selected draft. Approval left 54 active Scenes and three constants. Real keyword generation returned two specific cues in one 355/38 request. All reported stop and zero cost. Build and 1,242 tests passed. This does not establish the cause of the user's original error. No paid or production model was used.
- For rollback revert the response commit before the keyword commit and rebuild. Do not edit saved lore or migrate data.

## 2026-12-13 — Workshop controls, proposals and recent Scene rotation

- Baseline fea0525, version unchanged. A valid STLO policy on a Memory book failed the ordering guard. Automatic discovery could not compute its scope and manual selection dismissed its dialog before reporting the error. Recognize typed STLO policy fields while retaining the separate neutral migration check, unknown-field rejection, linked record protection, causal validation and final snapshot checks. Read manual scope on confirmation, report errors in the dialog and retry a failed model step only on explicit request.
- The Workshop reports preparation, analysis, validation, review and completion in context. The saved Scene split request now passes the existing provider budget and truncation guards. Preserve the original English memory language for English drafts and explanations, independent of the interface. Translate proposals uses the existing translation profile, validates batches and retains results only within the operation. Approval reads original editable fields. This supersedes the UI-language explanation rule below.
- Nexus review requires an existing UID for edits and an explicit unaddressed create for new Anchors. Reject conflicting targets and duplicate additions. Explicit updates cannot create records in an empty Nexus. The initial collection compatibility path for unaddressed new material is retained.
- With keyword recall, older keyless automatic constants used to skip rotation. Retire only constants with the prior automatic marker and no manual override, warn about missing keywords and never invent keys. Ambiguous legacy constants remain protected. In isolated ST 1.19.1, four three-Scene collections produced 3/6/9/12 constants before and 3/3/3/3 after. A manual pin yielded four. Fresh World Info scans confirmed the flags. Recursive keyword matches can still activate additional nonconstant records.
- Chrome at 390 px with synthetic books and model responses covered discovery and manual merge/split, protected exclusions, retry, cancellation, compression, revision, Nexus update plus addition, missing target refusal, preview failure, toggling and English readback. No writes before approval in these review checks. Node tests 1,232 passed, Bun build and syntax check passed. Nine paired-condition observations per build gave median chat/menu/merge opening times of 430/197/151 ms before and 429/204/147 ms after, with zero AI requests or saves on opening. In a separate ten-run comparison the same medians were 396.5/186.5/155.5 and 435.5/218.5/128 ms. The timing spread does not establish a speedup. No new background processing.
- No live provider, production chat, physical phone, or end-to-end NPC adoption run. Model language and semantic quality remain unverified. Revert this change with its generated assets as a unit if needed. Reverting code does not undo approved writes.

## 2026-12-12 — Workshop review (development, separate from integration)

- The previous picker concatenated every title, printed the model's UID-prefixed lines, asked for English and built hidden HTML for all sources. The review locale now comes from the loaded i18n dictionary (English fallback). Only human-facing explanations, event summaries and a display-only merge title use it. Merge and split drafts keep the existing stored-language rules. Verbatim evidence, UID references, source order, full-text causal recheck, R07, length presets, keyword/vector rules and transaction guards remain in place.
- Checkbox selection updates the count, review action and only affected conflicts. Select all still uses the existing disjoint-set policy. The compact scan summary keeps partial/excerpt warnings. Read Scene numbers from titles only. The info control explains overlap. Create evidence on expansion, then each requested source independently. Reuse the operation snapshot, existing manager lookup and sanitized read-only nodes while open. The split and final selection views, NPC originals, revision and cleanup comparisons use lazy body slots. Compression already had them. Scope/range inputs remain available.
- Isolated ST 1.19.1 Chrome, mock responses, 390px and desktop, Korean/English/Japanese, dark, light and custom theme variables. Before and after screenshots (closed and expanded) and measurements are in D:/Private/SlothBridge-20261212/verification.html. With 60 groups, five runs, median display 245.8 → 197.3 ms, first checked layout 275.4 → 218.5 ms and initial elements 1195 → 567. Selecting all chose 59 non-overlapping groups. No POST after startup in the direct picker fixture. Detail expansion 17.3 → 10.0 ms plus 57.3 ms on demand to open one long body. This last cost is separate.
- Actual menu flow used one mock analysis in Korean and two English drafts. Reused a stored Korean translation, toggled English, edited and saved only one approved group, then restored exact original entries with Undo. Cancellation wrote nothing. Concurrent edits prevented the write. The complete Node suite covers stored provenance and injection guards. No production user books, mobile devices or live models tested. Other locales were checked as dictionaries only.
- Roll back the Workshop commit with its generated bundle and locales to 1773450. The optional post-save integration has its own rollback base 8fbb86f. No migration, settings reset or version change.

## 2026-12-12 — Optional post-save notifications (development)

After the verified Sloth transaction, notify versioned companion callbacks once. Pass only the Memory and Nexus book names to STLO and changed UIDs, field names and source fingerprints to the manager. Original mode checks new UID/title ownership before translation. No subscriber polling or prefetch. Both options default off. Only the verified STLO metadata patch participates in the Undo comparison. Translation runs independently and cannot cancel a save.

In isolated ST, confirmed range 0–5 with synthetic responses wrote a receipt with both toggles off and on. Only the latter wrote role budgets and issued two mock translations. Duplicate replay sent no POST. Test failure and cancellation with slothPartialRecoveryIntegration.test.js. Revert this feature commit independently with its generated bundle.

## 2026-12-12 — Sloth collection diagnostics and debug copy

- Compared the initial manual range 0–45 with one trailing synthetic message at b7eccee, 7a72638, 3b51713, 6930101 (#120) and 4afe42a. All five saved the valid fixture. Malformed JSON, invalid Scene range and missing body all produced the same single request log, usage, unset result counts and zero book, receipt or Hide writes. A bad Nexus body failed later with proposal counts populated. This reproduces the lost diagnostics. The incident's device revision, provider result and persisted state are unknown. No paid calls or live chat writes.
- A trailing message sets partialSource. Only multiple successfully staged windows earn the split label. Usage may arrive before truncation, parse or content checks. Preserve prompts, source verification, deferred events, temporary chaining, rollback and retry gates. The 52-message fixture checks draft carry and second-window rejection before commit.
- The existing bounded debug log and v1 run history now retain allowlisted failure fields. Separate rejected responses, compensated writes, uncertain setup and verified saves with receipt or Hide warnings. The log also covers workshop and settings actions, translation, tracker recovery, undo history and original-mode failures. No new observers, timers, polling or storage reads.
- Copy selects the modal text on the original tap before trying the secure clipboard API. Keep manual selection and retry available after reported success. Windows WebKit 26.5 reported a successful clipboard write with an empty paste even on a minimal page. Chrome 158 and WebKit 26.5 passed copy and paste over HTTP and HTTPS with the selection path and retained selectable JSON under forced denial. Physical iOS and the Galaxy host remain unverified. Version stays 9.5.0-ambasa.102.

## 2026-12-12 — Sloth range picker latency

Compared with main 3b51713 in isolated SillyTavern 1.19.1, Chrome 158 headless, 1440×1000, custom theme, 32 third-party scripts including Memory Books, 1,200 synthetic messages. The composer menu and settings home both keep the native modal, autofocus and local preview. Only the range picker skips the opening animation and backdrop blur. The composer reuses loaded settings. The collector resolves the destination for the preview and rechecks it before authoritative reads. The first continuous segment and its count come from the remaining ranges. Pending deletion inventory waits for confirmation under the collection lock with cancellation and origin checks. Editor deletes remain protected. No added runtime cache, observer or timer.

- Composer with simulated linked destinations and local receipt, 8 clicks per build in counterbalanced blocks. First clearly rendered popup in Chrome screencast frames (lower panel luminance ≥212/255) median 298.5 → 198.5 ms. Focus 132.3 → 139.9 ms, first trusted input sent on focus 152.7 → 162.5 ms. The correctly prefilled range was 600–709 in all 16 samples. No ordinary typing speedup demonstrated. Browser style recalculation remains expensive on the first native modal.
- Follow-up after removing the redundant inventory request at teardown, with two synthetic book files present, 4 clicks per build. Clear frame 307.5 → 183 ms and trusted input 163.1 → 151.3 ms. No stable typing gain across runs. An already collected range was disabled. Confirming a valid range and cancelling during the delayed inventory produced one list request and no subsequent book load, generation or save.
- Settings home, 5 per build, first nontransparent animation frame 199 → 65 ms, trusted input 61 → 52 ms. Simulated stale inventory with 300 ms per response, 3 per build, 2 → 0 list calls before confirmation, first nontransparent frame 1089 → 179 ms, trusted input 879 → 169 ms. These frame callbacks and screencast measurements use different endpoints.
- Diagnostic runs on the baseline with no prior books showed sensitivity to the theme and loaded extensions. Timed DOM mutation callbacks were small. Disabling only other extensions' mutation callbacks did not eliminate the delay. No changes to host settings or other extensions. Results vary with host load and do not measure a live personal chat, physical mobile device or model generation.

## 2026-12-11 — Shared prompt block order

One optional module-level order per prompt type is shared across Sloth and Original. Sloth Advanced AI settings and Original General Settings open the same editor. Default layouts and all original guidance are preserved; customized order is applied only at prompt assembly. Collection, Side Prompts and consolidation/Scene merge use the same renderer, with unavailable blocks omitted. No additional API requests, observers, timers, storage or recall changes.

## 2026-12-10 — Dedicated built-in summary presets (V16)

Approved targets are 520 / 320 / 170 English words per completed memory, including Timeline, Scene and Result and headings; default and authored custom copies retain their previous behavior and text. Evaluation permits 10% tolerance (572 / 352 / 187), but no runtime truncation, rejection or automatic retry is introduced. Adopted V9 writing style with only updated numeric targets. In isolated SillyTavern, DeepSeek V4.1 Flash returned all three complete events in each of three requests: Essential 153/143/157; Compact 243/265/280; Dense 370/341/352 words (9/9 at nominal targets, 9/9 source ranges, HTTP 200 x3). Important commitments, amounts, treatment and unresolved adoption were preserved; some secondary details and Nexus overgeneralization remain model-dependent. No additional calls or changes to Nexus rules, default, existing data or Original mode. Synthetic single-fixture experiment is not a universal quality guarantee. Prior experiments below are historical.

## 2026-12-09 분량별 전용 작성 프롬프트 실험 (진행 중 / 배포 보류)

기준 main: `bdac41d0c43e2572fbb2da6b0307e6f6f8287fa0` (.100, PR #99). 기존 핵심형은 Scene 본문만 165단어 상한, #99는 Timeline + Scene + Result 합계 150단어 상한을 기존 R07 상세 서술 지침에 추가했습니다. 회사 PC SillyTavern 1.19.1 격리 환경, NanoGPT DeepSeek V4.1 Flash, 가상 RP 18개 메시지/완료 사건 3개, 실제 요청 각 1회에서 이전 전체 본문 362/345/352단어, #99 327/297/324단어로 둘 다 150단어 준수 0/3이었습니다. ST 토크나이저 추정 평균 409→366토큰. 단순히 분량 지시를 덧붙이는 방법은 충분하지 않습니다.

사용자 승인 방향: 디폴트 R07은 그대로 유지하고, 밀도형(500)/압축형(300)/핵심형(150)은 각각의 서술 지침 자체를 교체합니다. 공통 사건 구분, 출처 범위, 사실/행위자/지식/수량/약속·조건/결과 및 Nexus 갱신 계약은 보존합니다. 밀도형은 인과, 감정, 인상적인 대사와 행동까지, 압축형은 주요 전환 및 중요한 대사, 핵심형은 핵심 원인·행동·결정·관계·약속·결과 중심입니다. Timeline과 Result에 필요한 단어를 먼저 확보하고 남은 분량으로 Scene을 작성하도록 합니다. 제목·키워드·Nexus·JSON 제외, 각 완료 사건의 Timeline/Scene/Result 및 표제 합산 영어 단어 수 상한입니다. 상한을 채울 필요는 없습니다. 분량 때문에 사건을 합치거나 누락하거나 미완료로 분류하지 않습니다.

실험은 별도 브랜치와 PC 격리 ST에서만 진행합니다. 동일한 18메시지의 3사건 및 별도의 가상 검증 자료로 실제 모델 요청을 반복 비교합니다. 성공 기준: 각 제한형에서 모든 완료 사건이 해당 단어 상한 안에 들어가고, 사건 수/출처 범위/미완료 처리와 핵심 사실·정확한 행위자·약속·조건·결과가 보존되어야 합니다. 실제 요청 횟수·단어 수·실패 원인과 결과를 기록합니다. 시험에서 통과하지 않으면 배포하지 않습니다. 모델 확률적 준수는 일반화 보장이 아닙니다. 실사용 자동 재호출, 토큰 상한 강제, 절삭, 저장 거부, 상시 감시 및 사용자 데이터 변경은 하지 않습니다. 기존 프리셋 ID와 사용자 지정/복제 프롬프트, Core/Current/Anchor, Original 모드는 유지합니다. 실제 테스트 및 전체 회귀/빌드·4종 계약 확인 후에만 배포합니다.



**실측 중간 체크포인트 (2026-12-09, 배포 보류):** 동일 가상 자료 A(18메시지/3사건), 동일 DeepSeek V4.1 Flash 연결 프로필, 1회씩 실제 요청, 회차별 HTTP 200. 세 실험 모두 3개 사건과 [[0,5]], [[6,11]], [[12,17]] 범위를 보존했습니다.
- V1 전용 작성 지침 및 일반적인 상세 분량 지시 제거: 301/270/297단어(평균 289.3), 150단어 이내 0/3.
- V2 핵심형 압축 예시, 5문장/90~110 Scene 단어 지시, 모든 출처 ID를 검토하되 사소한 각 턴을 재서술할 필요 없다고 명시: 108/111/173단어(평균 130.7), 준수 2/3. 원문의 비공개 약속의 구체적 조건, 향후 네 방향 독립 검증 약속, 진료 후 관리 지침 누락을 확인. 분량 감소만으로 합격 처리하지 않습니다.
- V3 약속의 실제 조건, 미래 의무, 유효한 관리 지침을 우선 보존하는 압축 예시: 169/167/192단어(평균 176.0), 준수 0/3. V2에서 빠진 위 세 가지 정보가 복원되었으나 분량 상한 미충족.
- 세 후보 모두 미채택. 독립 검증 자료 B, 밀도형/압축형 실모델 비교, 전체 회귀 및 배포 빌드는 아직 미실행. 다음 실험은 V3 사실 우선순위를 유지하면서 불필요한 과정/도구/반복을 더 제거하는 방향. 모델 자체 단어 수 준수는 보장되지 않으며 사용자 승인 범위 밖의 강제 절삭/자동 재요청은 도입하지 않습니다.
- PC 체크포인트: `%TEMP%/sloth-dedicated-experiment-checkpoint-20261209`에 가상 자료 응답/후보 소스만 보존. 테스트 서버 종료 및 임시 데이터/복제된 연결 자격 증명 삭제 확인. 운영 8000 포트 정상. 메인 런타임과 사용자 기억 변경 없음. 현재 실모델 비교는 종료했고 배포하지 않았습니다.



**후속 실측 V4–V8 (2026-12-09, 배포 보류):** 같은 PC 격리 ST 1.19.1 및 DeepSeek V4.1 Flash 프로필로 실제 수집 요청 12회, 모두 HTTP 200. A는 기존 18메시지/완료 3사건, B는 별도 14메시지/완료 3사건과 미완료 1사건. V4–V6의 핵심형 A는 각각 176/172/197, 223/223/263, 156/160/191단어. 전부 범위 보존, 분량 불합격. 단순 문장 수 강제, 압축 예시 추가만으로는 안정적이지 않았습니다. V6부터 Nexus 상세 보존 지침의 적용 범위와 사건 본문 상한을 분리하고 중복된 서술 지시를 줄였습니다.

| 후보/프리셋 | 자료 | 전체 본문 단어 수 | 완료 사건/범위 | 분량 |
| --- | --- | --- | --- | --- |
| V7 핵심형 | A | 162/148/177 | 3/3 정확 | 1/3 |
| V7 핵심형 | B | 125/140/145 | 3/3 정확, 미완료 12–13 유지 | 3/3 |
| V7 압축형 | A | 328/333/341 | 3/3 정확 | 0/3 |
| V7 압축형 | B | 196/167/182 | 3/3 정확, 미완료 유지 | 3/3 |
| V7 밀도형 | A | 352/342 | 2/3, 완료 구조·진료를 입양 미결로 잘못 보류 | 저장된 2/2, 전체 불합격 |
| V7 밀도형 | B | 187/164/161 | 3/3 정확, 미완료 유지 | 3/3 |
| V8 핵심형 | A | 125/133/172 | 3/3 정확 | 2/3 |
| V8 압축형 | A | 353/351/351 | 3/3 정확 | 0/3 |
| V8 밀도형 | A | 351/321/334 | 3/3 정확 | 3/3 |

V7의 B 분량 통과는 사실 보존 통과와 별개입니다. 핵심형 B의 첫 사건은 Omar의 질병을 비밀로 유지했으나 Jules가 Omar에게 직접 한 비공개 약속의 주체/조건을 명확히 남기지 않았습니다. V7 핵심형 A의 고양이 사건은 재진 조건도 누락했습니다. V8에서는 완료된 사건의 미래 조건/후속 선택이 미해결이어도 완료 사건을 보존하고, 공유 경계 메시지를 허용하는 규칙을 복원했습니다. A 밀도형에서 구조·진료 사건 누락을 재현하지 않았습니다. V8 핵심형 A는 비공개 약속, 네 방향 검증 약속, 진료 후 재진 지침을 보존했지만 마지막 사건이 172단어이고 일부 상세 사실은 추가 확인 필요합니다. V8 B 및 반복 표본, 전체 회귀·4종 계약·배포 빌드 미검증입니다.

결론: 전용 작성 방식은 분량을 실질적으로 줄일 가능성이 있으나, 모델의 자기 단어 계수만으로 상한과 사실 보존을 동시에 안정적으로 만족하지 못했습니다. 특히 압축형이 자료 A에서 원문의 과정까지 재서술하는 문제가 남았습니다. 8차까지 어느 후보도 전체 채택하지 않습니다. 향후에는 사건 완료 판단과 작성 지침을 명확히 분리한 V8의 장점을 보존하고, 핵심형/압축형의 실제 작성 구조를 더 간결하게 설계해야 합니다. 사용자 승인 없는 추가 AI 호출·강제 절삭·저장 거부는 도입하지 않습니다.

PC 체크포인트: `%TEMP%/sloth-dedicated-experiment-checkpoint-20261209/v4-v8`에 V4–V8 응답 및 후보 소스, 실험 드라이버 보존(16파일). 실험 서버 종료, 격리 데이터 및 복제 연결 자격 증명 삭제, 운영 8000 포트 정상 및 시험 18877 포트 미사용 확인. main 런타임과 실제 사용자 기억은 수정하지 않았습니다. 이번 실험 종료.


## 2026-12-08 내장 Scene 분량 목표 조정 (.98)

기준 main: c12d7776ad9d57e5cf14b987d45f9d8991c7a19a (.97). 밀도형 500/550, 압축형 300/330, 핵심형 150/165 영어 단어로 Scene별 목표/최대 작성 지침을 조정합니다. 기존 10% 여유를 유지합니다. 디폴트, Core/Current/Anchor, 사건 분리, 기억 보존, 저장 검증 및 AI 호출 횟수는 그대로입니다. 내장 ID 및 선택값을 유지하고 기존 사용자 복제 프롬프트의 분량도 보존합니다. 11개 번역 로케일, 영문 기본 이름, README 및 프리셋 안내 SVG를 일치시켰습니다.

.97 사이드 프롬프트 저장처 자동 연결은 생성하기 선택이 남은 경우에만 설정 열기/명시적 실행 시 기존 전용 책 목록을 조회합니다. 실제 이름으로 저장된 후에는 추가 조회를 생략합니다. 평소 롤플의 조회/AI 요청 증가 없음. 본 변경은 해당 로직을 수정하지 않습니다.

검증: Node 1140/1140, Bun 배포 빌드, JS 구문 및 diff 검사 통과. 신규 회귀 1개(기존 복제 프리셋 호환). 실제 모델 분량 준수와 생성 시간, 사용자 설치 및 모바일 실기기는 미검증입니다. 롤백 기준: 위 main 커밋.

## 2026-12-08 NPC 설정 단일화 및 사이드 프롬프트 저장처 (.97)

기준 main: 355ed237eeebbc7343ddd69185d192852e7a88be (.96). NPC 관리의 버튼 아이콘 간격을 6px로 조정합니다. 일반 프롬프트 선택 목록에서는 NPC 기록만 제외하고 NPC 관리에서 기존 로어북 지정, 수집 연동, 주입 및 자동 갱신 설정을 관리합니다. 기존 NPC 기록 실행 프리셋과 저장된 설정은 유지합니다. 단독 실행 선택창에는 NPC 기록이 유지됩니다.

자동 생성된 사이드 프롬프트 로어북은 저장 성공 후 실제 이름으로 캐릭터/독립 분기별 저장처 설정에 반영합니다. 저장 및 체크포인트 확정 후에만 반영하고 명시적으로 지정된 저장처는 변경하지 않습니다. 기존 생성하기 설정은 설정 열기 또는 단독 실행 시 같은 소유자의 유일한 연동 전용 책을 확인할 때만 실제 저장처로 전환합니다. 설정 저장 실패는 기억 저장 실패나 AI 재호출로 취급하지 않습니다. 단독 실행은 기존대로 숨긴 메시지를 읽으며 기존 수집 범위 및 Hide 상태를 유지합니다. 상시 감시, 옵저버, 타이머 및 AI 요청 추가 없음.

검증: Node 전체 1139/1139 통과, Bun 배포 빌드 및 구문/diff 검사 통과. 실제 사용자 설치와 모바일 실기기는 미검증입니다. 사용자 데이터 변경 없음.

## 2026-12-08 수집 확인창 및 기억 조작 입력 예시 (.96)

기준 main: 20fad51bbf014e04d190305563550dd40f0c5c43 (.95). 수집 확인/결과 팝업의 최대 높이를 620px, 화면 높이의 76%, 화면 여백 24px 중 가장 작은 값으로 제한합니다. 내용은 기존 popup-content에서 스크롤하고 저장/취소 등 네이티브 버튼은 고정합니다. 짧은 결과는 내용에 맞는 높이를 사용합니다. Hide는 실제 범위만 표시하고 미검증과 꺼짐 상태를 구분합니다. 수집 범위와 숨김 로직은 변경하지 않습니다.

기억 조작의 접힌 예시 목록은 제거하고 12개 언어의 예시 3개를 입력창 placeholder에 배치합니다. 실제 입력값은 비어 있으며 입력 안내 제목은 700 굵기입니다. 텍스트와 CSS 및 표시 테스트만 변경합니다. 프롬프트의 수집 기준, AI 호출, 저장 검증, 신규 옵저버/타이머/설정 변경 없음.

참메모리 9c5dbdac17466bcb99bb56259bb9331537a092d7의 core/charm.js 수집 프롬프트 비교: 타임라인과 감정 기억은 구체적인 상세 서술과 비압축을 요구합니다. 일부 모드의 현재 상태는 12개 슬롯의 한 문장 기록입니다. Sloth는 Scene의 사건별 유연한 분량 목표, Core 400~600단어와 Current 200~350단어의 역할 전체 목표 및 Anchor 이관 기준을 유지합니다. 실제 본문 분량/모델 품질은 비교 실험하지 않았습니다.

검증: Node 22 전체 1136/1136, Bun 1.4.5 배포 빌드 및 구문/diff 검사 통과. 격리 Chrome 모의 팝업에서 320x568/390x844/844x390/1280x900의 높이 제한, 펼치기 후 높이 유지, 내부 스크롤, 버튼 가시성, Hide 범위 및 입력 예시/볼드 확인. 실제 설치/모바일 실기기 미검증. 사용자 데이터 변경 없음. 롤백 기준: 위 main 커밋.

## 2026-12-08 기억 조작 확장 (.95)

기준 main: ee73f5a7a97ab7bf66d88429f1f0259881cb3e99 (.94). 사용자가 명시적으로 요청한 기억 조작에 한해 기존 기록 수정, 완전히 무효화된 Scene/Anchor 제거, 새 Scene 삽입 및 타임스킵을 제안합니다. 기존 기억 정비소 AI 요청 1회에서 기존 edits와 creates를 함께 작성하고 Core/Current/Anchor 및 연결 NPC의 관련 변경을 제안합니다. 누락된 Nexus 역할은 기존 생성 경로를 재사용합니다. 선택된 변경만 저장합니다. 일반 수집의 사실 근거 정책은 그대로 유지합니다.

새 Scene에는 실제 채팅 출처/수집 범위를 부여하지 않으며 기존 번호 순서에 맞춰 삽입합니다. 기존 UID와 원문 범위, 아카이브, 보호 기록은 유지합니다. 제거된 Scene은 비활성 처리하고 기존 수집 범위를 보존해 다시 수집되지 않도록 합니다. 기존 정비소 되돌리기로 복원합니다. 새로 작성한 Scene은 원문 근거가 필요한 분할/병합 및 범위 등록 후보에서 제외합니다. 타임스킵 이후에는 같은 책을 연결한 새 채팅에서 갱신된 현재를 기준으로 진행합니다. 원래 채팅을 수정하지 않습니다.

입력칸과 접을 수 있는 입력 예시에 설정 변경, 과거 사건 추가, 5년 타임스킵의 예시를 제공합니다. 검토창에 신규/제거/삽입 위치를 표시합니다. 추가 AI 요청, 자동 재호출, 상시 감시, 옵저버, 폴링, 설정 없음. 사용자가 선택한 번역은 기존 별도 호출입니다. 긴 생성 요청의 응답 시간과 비용은 분량에 따라 달라질 수 있습니다.

검증: 격리 Linux Node 22 전체 1135/1135 통과, 신규 회귀 6개. 기존 Scene 20개 중간 삽입, 새 채팅에서 수집, 타임스킵, 제거 후 수집 범위 유지, 빈 책, 분할 이력, AI 요청 1회를 모의 검증했습니다. 실제 모델의 창작 및 관련 기억 선별 품질, 실제 사용자 설치 및 모바일 실기기는 미검증입니다. 롤백 기준: 위 main 커밋.

## 2026-12-08 Core 및 Current 상세 기억의 Anchor 이관 (.94)

기준 main: c5efeb6fe0a24719070f281eff0f0aa7b6e365a7 (.93). .93의 기존 기억 임의 이관 금지를 보완합니다. 일반 수집의 같은 AI 응답에서 Core/Current의 중복을 정리하고 독립 회상할 가치가 있는 상세 내용은 필요에 따라 Anchor로 옮깁니다. 기존 주제와 일치하는 Anchor를 우선 갱신하고 없을 때만 신규 생성합니다. Core에는 핵심 장기 사실과 회상 단서, Current에는 미해결 사실과 지식 범위 및 최신 상태를 남깁니다. 해결된 과거 맥락은 Scene 또는 Anchor에 보존하며 실제로 기록된 본문과 제목/Result만 읽은 경우를 구분합니다.

이관할 때 원래 기억과 목적 Anchor의 전체 갱신 본문을 같은 edits 배열에 작성합니다. 이미 충실히 기록된 기억은 중복 생성하지 않습니다. 목적지가 안전하게 보존하지 못하거나 미주입 상태이거나 응답 예산이 부족하면 원래 기억에 보존합니다. 원래 사실의 의미, 대사, 화자, 불확실성, 인과와 기존 UID/주입/키워드/보호 원문을 유지합니다. 기존 Nexus 본문은 사실 보존/이관의 근거로만 쓰고 새로운 사건이나 사실을 지어내지 않습니다. 과거 구간으로 현재 사실을 되돌리지 않습니다.

런타임 변경은 기존 수집 프롬프트 문구 및 이미 읽은 항목의 미주입 여부 전달뿐입니다. 저장/검증 코드, 기존 JSON 계약, 설정, 호출, 감시 및 정비소는 변경하지 않습니다. 강제 분량 제한, 일괄 이관, 자동 재시도 및 추가 검토 없음.

검증: Node 22 전체 1129/1129, Bun 1.4.5 배포 빌드 및 JS 구문/diff 검사 통과. 신규 모의 통합 회귀에서 수동/자동 수집 각 AI 요청 1회, 기존 Anchor 갱신과 새 Anchor 생성, Core/Current 수정, 미주입 Anchor 및 Memory 보존, 되돌리기 후 원본 복원을 확인했습니다. 실제 모델의 이관 선별 및 의미 보존 품질, 실제 사용자 설치/모바일은 미검증입니다. 롤백 기준: 위 main 커밋.

## 2026-12-08 Core 및 Current 자동 관리 (.93)

기준 main: 4439ac9b4dac8d066e9becff07c68fc937d3cc50 (.92). 기존 수집 요청의 wholeSlothNexusGuidance만 수정합니다. Core는 전체 영어 400~600단어, Current는 전체 영어 200~350단어를 유연한 목표로 사용합니다. Scene 프리셋과 독립이며 최소/최대 강제, 추가 AI 요청, 자동 절삭 또는 저장 거부를 하지 않습니다.

Core는 장기적으로 필요한 사실을 주제별로 통합합니다. 반복 확인은 새 항목으로 만들지 않고 중복 표현을 정리합니다. 고유한 사실과 기억은 오래되거나 분량이 길다는 이유로 삭제하지 않습니다. 사건 전개는 Scene, 독립 회상은 Anchor에 맡기며 기존 고유 정보를 임의 이관하지 않습니다.

Current는 최신 실제 장면으로 Present Handoff를 교체하고 진행 중인 일, 인물별 지식, 현재 조건을 갱신합니다. 완료/해결/회복/정정/철회된 사실만 현재 상태에서 제외합니다. 과거 구간 수집은 최신 Handoff를 되돌리지 않습니다. 혼합 레거시 항목의 UID, 제목, 주입, 키워드, 보호된 원문은 보존합니다. 사용자 데이터 일괄 변경, 새 옵저버/설정/타이머/폴링 없음.

검증: 격리 Linux Node 22 전체 1128/1128, 신규 회귀 1개, Bun 1.4.5 배포 빌드 및 JS 구문/diff 검사 통과. 새 기준의 프롬프트 전달과 모의 갱신의 UID/주입 보존을 확인했습니다. 의미 판단 및 권장 분량 준수는 AI에 의존합니다. 실제 모델 출력 품질, 장기 운용 및 모바일 실기기는 미검증입니다. 롤백 기준: 위 main 커밋.

## 2026-12-08 최대 응답 토큰 및 수집 상태 표시 (.87)

기준 main: 5ae4683c7e00b2f7a7baef3985e6e8f721ee9af4. 실사용 보고: GLM-5.3 첫 수집 45개, 입력 39,131, 출력 4,000, 요청 41.8초, 실패. 제공자가 실제로 출력 제한을 적용했는지는 기존 통계만으로 확정할 수 없습니다.

게으름뱅이 고급 설정의 AI 설정에 최대 응답 토큰 수를 추가합니다. 기본 20,000, 기존 게으름뱅이 전용 값이 없는 설치에도 적용합니다. 사용자가 지정한 새 값은 유지합니다. 일반 수집, 검증, 정비소, 검토형 사이드 프롬프트와 NPC 요청 및 입력 예산 계산에서 같은 값을 사용합니다. Original의 maxTokens 및 RP 설정은 보존합니다. 모델의 실제 출력 한도와 추론 토큰 사용은 제공자에 따라 다릅니다.

제공자가 응답 잘림을 알린 경우, 사용할 수 없는 응답이 요청한 출력 한도에 도달한 경우, 응답 본문이 없는 경우를 구분해 안내합니다. 완전한 정상 JSON은 토큰 한도에 도달했다는 이유만으로 새롭게 거부하지 않습니다. 실패 응답 재사용, 부분 저장, 자동 재호출을 추가하지 않습니다. 준비 중 / 응답 대기 중 / 응답 처리 중을 실제 요청 흐름에 맞춥니다. 수집 확인 후 실행 시작과 종료 시각을 공통으로 사용하며 결과창에서 다시 준비 중으로 표시하지 않습니다. 수집 확인창에 요청 출력 한도를 보여 주고 항목명만 600, 값은 400으로 조정합니다. 신규 상시 감시, 옵저버 및 타이머 없음.

검증: 격리 Linux Node 22 전체 1122/1122 통과, 신규 회귀 11개. Bun 1.4.5 배포 빌드와 JS 구문/diff 검사 통과. 실제 템플릿과 확인창 함수를 사용한 격리 Chrome 모의 호스트에서 320/390/768/1280px 및 밝은/어두운 테마 8개 조합의 토큰 입력, 확인창 숫자, 굵기, 넘침 검사 통과. 직접 요청, Full Manual 및 연결 프로필의 20,000 전달과 Original 4,000 보존, 응답 잘림 구분, 한도에 도달한 정상 응답 수용, 요청 전 예산 거부, 진행 종료와 11개 비영어 로케일을 확인했습니다. 실제 사용자의 ST 설치와 모바일 실기기 및 라이브 모델 응답은 미검증이며 사용자 데이터는 변경하지 않았습니다. 롤백 기준: 위 main 커밋.

## 2026-12-08 · 삭제된 Sloth 로어북 상태 초기화 (.86)

기준 main: dd1744d8e239a6b6fa5c2205f055a7e57f494cd7. 성공한 서버 로어북 목록과 네이티브 삭제 경로에서 실제로 사라진 Sloth 지정 책만 정리합니다. 두 권이 없으면 첫 수집 상태로 돌아가고 한 권만 사라지면 남은 책을 보존합니다. 연동 해제, 이름 변경, 로딩 실패 및 분기 복사 진행 중인 책은 삭제로 간주하지 않습니다. 삭제 세대를 설정에 기록해 이전 채팅을 다시 열거나 확인된 삭제 이후 같은 이름을 재사용해도 이전 수집 범위가 부활하지 않게 합니다. 채팅별 별도 역할과 NPC/사이드 프롬프트 지정 범위를 보존합니다. 삭제된 책과 관련된 수집 상태만 정리하며 메시지/Hide, 살아 있는 책, Original 진행점, 프로필 및 프롬프트 설정은 변경하지 않습니다. 기존 이벤트와 저장 잠금/검증을 재사용하며 폴링, 신규 옵저버, AI 호출은 추가하지 않습니다.

검증: 격리 Linux Node 22 전체 1111/1111 통과, 신규 삭제 회귀 18개 및 Bun 1.4.5 배포 빌드, 번들 구문/diff 검사 통과. 실사용 SillyTavern 및 iOS/Android/Termux 미검증; 사용자 설치와 데이터 미변경. 외부에서 삭제 후 동일 이름으로 재생성하여 삭제를 관찰할 수 없는 경우는 구별 불가. 롤백 기준: 위 main 커밋.

## 2026-12-08 · NPC 로어북 자동 연동 정책 통일 (.85)

기준 main: ac57187ffa255616d4ceba39d7b1c8b7f191d651. 캐릭터 로어북 자동 연동을 켠 상태에서 NPC 목적지를 지정, 교체하거나 해제할 때 Nexus/Memory와 동일한 네이티브 추가 로어북 목록을 사용합니다. 기존 NPC 선택 및 정비소 NPC 생성/교체 경로에 공통 저장 함수를 적용합니다. 이전 목적지를 같은 캐릭터의 다른 채팅, Nexus/Memory 역할 또는 사이드 프롬프트가 사용하면 연결을 유지합니다. 다른 캐릭터의 연결, 기본 로어북, 일반 사이드 프롬프트의 지정/해제 정책, 파일과 항목은 변경하지 않습니다. 자동 연동을 끄면 기존 추가 목록을 유지하며 명시적인 NPC 새 책 생성의 연결 동작은 종전대로 유지합니다. 확인 문구, 도움말 및 README 영/한을 갱신합니다. 기존 저장 검증을 재사용하며 불확실한 저장을 무조건 재시도하지 않습니다. 채팅 열기, 수집, 렌더링 시 추가 동기화/감시/타이머/AI 호출 없음.

검증: 격리 Windows Node 24 전체 1093/1093 통과, 신규 회귀 8개(지정/교체/해제, 공유 참조 및 다른 캐릭터 보호, 자동 연동 끄기, 네이티브 목록과 설정 동시 저장, 충돌 및 저장 응답 실패, 호출 경로, 다국어 문구). Bun 1.4.5 배포 빌드 및 JS 구문/diff 검사 통과. 실사용 SillyTavern 및 모바일 기기 미검증; 사용자 설치 및 데이터 미변경.

## 2026-12-08 · ⓘ 안내문 줄바꿈 (.84)

기준 main: 5657bfe3585595da48753acbaef00cbacad0bb1c. 게으름뱅이 설정의 긴 안내문을 의미 단위로 분리합니다. 사이드 프롬프트는 저장처 지정, 수동/자동 실행, 단독 실행을 문단으로 나눕니다. 자동 수집, 채팅별 AI, 검증, 정비소 AI, 타임아웃, 숨기기, 롤백, 분기, 알림 및 저장처 도움말의 줄바꿈을 정적 텍스트에 기록합니다. 11개 비영어 로케일에 적용하고 기존 영어 템플릿과 내장 번역의 줄바꿈을 맞춥니다. 누락된 채팅별 AI 및 최근 메시지 숨기기 설명은 해당 언어로 보완합니다. 설명은 기존 크기를 유지하며 400 굵기, 1.5 줄간격 및 pre-line으로 표시합니다. 첫 수집 안내, 버튼, 체크박스 기본값, 기존 설정과 동작은 변경하지 않습니다. 추가 이벤트/옵저버/폴링/AI 요청 없음.

검증: 격리 Windows Node 24.19.0 전체 1085/1085 통과, Bun 1.4.5 배포 빌드 및 번들 구문/diff 검사 통과. 신규 회귀에서 11개 언어의 주요 설명 줄바꿈과 영어 템플릿/내장 번역 일치, 첫 수집 안내 유지 확인. 최초 회귀는 기존 10개 언어의 도움말 2종 누락을 드러냈으며 번역 추가 후 통과했습니다. 실제 모바일/SillyTavern 화면 미검증, 사용자 설치 및 데이터 미변경.

## 2026-12-08 · 콜아웃 제목 가독성 (.83)

기준 main: f473a6a91781cf267fe4173e6a4b3342ea811a0d. 게으름뱅이 메인 콜아웃 및 기억 정비소 주요 그룹 제목은 700, 하위 콜아웃 및 정비소의 구조적 상세 제목은 600으로 구분합니다. 우측 상태/모델명, 숫자, 설명, 선택 UI는 기존 굵기를 유지합니다. 기존 첫 수집 안내 및 미니메뉴의 캐릭터/모드별 노출 정책은 변경하지 않습니다. CSS만 수정하고 배포 버전 및 회귀 테스트를 갱신합니다. 추가 이벤트, 옵저버, 타이머, 읽기, AI 호출 없음.

검증: 격리 Windows Node 24.19.0 전체 1084/1084 통과, Bun 1.4.5 배포 빌드 및 diff 검사 통과. JS 배포 번들 및 소스맵 변경 없음. 실제 SillyTavern 화면 및 모바일 실기기 미검증, 사용자 설치 및 데이터 미변경.

## 2026-12-08 · AI 요청 타임아웃 및 수집 시작점 버튼 (.82)

기준 main: f8200f290293c11df7c91005de56b5b3b72d9338. 원본 9.5.0의 채팅별 프로필 기억과 통합 전용 연결은 이미 Original 모드에 있으며 게으름뱅이 모드의 채팅별 수집 AI와 기억 정비소 AI가 동등한 역할을 제공합니다. 기존 선택 및 저장 경로를 그대로 유지하고 별도 API 설정 콜아웃이나 중복 선택기를 추가하지 않습니다. 기억 정비소 AI의 사용 범위와 타임아웃 설명을 기존 고급 설정의 AI 설정 영역에서 ⓘ로 접어 둡니다. 수집 시작점 지정 및 해제의 텍스트 링크 스타일만 기존 menu_button으로 교체하고 동작 및 저장 정책은 유지합니다.

AI 요청 타임아웃은 0~3600초이며 기본 0(기존 동작)입니다. 게으름뱅이 수집, 요약 검증, 정비소, 검토형 사이드 프롬프트/NPC AI 요청에 적용합니다. 실제 요청 및 응답 본문 처리에만 요청당 타이머 하나를 사용하며 설정 0에서는 타이머를 만들지 않습니다. 입력 사전검사, RP, 수동 검토 및 저장, Original 모드는 적용 대상이 아닙니다. 시간이 초과되면 요청 신호를 중단하고 명확한 실패 사유를 표시하며 늦게 도착한 결과는 사용하지 않습니다. 기존 취소와 실패를 구분하며 자동 재호출, 새 복구 기록, 옵저버 및 폴링 없음. 제공자 서버가 취소 신호를 무시하면 원격 생성이 계속될 수 있습니다.

검증: 격리 Windows 체크아웃 Node 24.19.0 전체 1083/1083 통과, Bun 1.4.5 배포 빌드 및 번들 구문 검사. 첫 실행의 CRLF 줄바꿈에 의한 기존 소스 추출 테스트 실패 및 새 요청 헬퍼가 누락된 VM 시험 환경은 격리 소스 LF 정규화와 실제 헬퍼 주입으로 수정했습니다. 새 회귀 9개는 타임아웃 설정, 0 유지, 성공/오류/취소, 늦은 응답 및 자동 재요청 없음, 연결 프로필과 직접 응답 본문, AI 설정 위치와 버튼 마크업을 검증합니다. 실제 SillyTavern 브라우저 및 iOS/Android/Termux, 라이브 모델은 미검증이며 사용자 설치/데이터 변경 없음. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 역할별 현재 주입 아이콘 (.79)

기준 main: 349e6c1aaeb4de558884824ee8d0411427245d8b. 기억 주입 변경의 일괄 변경 영역에서 기존 로어북을 읽어 생성한 목록으로 역할별 현재 주입 모드를 집계합니다. Nexus Core/Continuity/Anchor/NPC, Memory 이전 Scene, 연결 NPC 로어북에 현재 저장된 실제 설정을 기존 아이콘으로 표시합니다. 동일 모드는 한 개, 혼합 모드는 중복 없이 함께 표시, 해당 역할의 대상 없음은 대시입니다. 보호 항목과 Memory 최근 세 Scene은 이전 Scene 집계에서 제외하며 복합 Nexus 역할은 해당 역할에 표시합니다. 표시 상태와 변경 없음(preserve) 선택값은 분리하여 처음 열거나 취소할 때 변경하지 않고, 같은 모드를 명시적으로 선택하는 기존 일괄 변경 동작을 유지합니다. 기존 선택·저장·되돌리기·수집 정책·아이콘 색상·개별 목록 페이지는 그대로입니다. 추가 파일 읽기, AI 호출, 감시, 타이머 없음.

검증: Node 22 전체 1071/1071 통과(신규 회귀 2개), Bun 배포 빌드 및 구문/diff 검사. 격리 ST 1.19.1 Chrome 모의 테스트 책에서 단일/혼합/미주입/대상 없음, 선택 전 미변경, 같은 모드 선택 후 취소, 원래 아이콘 조합 복원, 개별 최초 5개 유지, 월드인포 저장 후 다시 열었을 때 표시 갱신, 취소 시 책 원본 동일, 320/390/844x390/1280px 가로 넘침 없음 확인. 첫 시험은 테스트에서 host 버튼 disabled 속성을 잘못 읽어 중단되었으며 실제 attribute 확인으로 보정한 재시험 통과. AI 요청 및 페이지 예외 0개. 실제 사용자 설치/데이터, iOS/Android 실기기 및 라이브 모델 미변경/미검증. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 기억 주입 설정 보존 및 책별 목록 페이지 (.78)

기준 main: d3dc3a0cb89c650ca36e782ed7b076d79ec09d66. 수집 AI의 읽기 범위와 RP 주입 방식을 분리합니다. 일반 수집의 Nexus 대상 본문 및 최근 완료 Scene 3개의 제목·Result는 주입 여부와 무관하게 읽으며, 오래된 Memory 전체 본문이나 임의의 연결 책을 추가 전송하지 않습니다. 기존 구조적 보호/Outlet/아카이브 및 미관리 비활성 항목은 제외합니다. Nexus 본문 갱신에서 기존 주입 설정·키워드를 유지합니다. NPC 별도 수집과 기존 정비 작업별 대상 범위는 그대로입니다.

최근 완료 Scene 3개는 기본 상시 주입이며 수동 설정이 우선합니다. Memory 개별 변경(최근 항목 포함), 이전 Scene 일괄 변경, 월드인포에서 직접 바꾼 상시/키워드/벡터/미주입 설정을 이후 수집·회전에 유지합니다. 저장된 최종 적용 모드(STMB_slothSceneRecallApplied)와 실제 플래그를 수집 작업 시점에 비교해 수동 선택을 보존합니다. 기존 기록은 마지막 적용 기준이 없으므로 기존 순서·기본 모드와 다른 설정 및 명시된 override를 추론해 보존하며, 기본과 동일한 과거 선택은 구분할 수 없습니다. 정비소에서 체크한 항목에 일괄 모드를 선택하면 같은 모드도 명시 선택으로 기록할 수 있습니다. 새 기록 기본값, 원문/출처 범위, 기존 저장·되돌리기 검증을 보존합니다. NPC 책 일괄 변경도 새 기록의 기본값은 변경하지 않습니다.

일괄 변경은 Memory/Nexus/연결 NPC별 콜아웃, 개별 기억은 동일 책별 목록으로 최초 5개·더 보기 5개·전체 보기를 제공합니다. 아직 DOM에 없는 항목을 포함한 전체 선택과 변경 상태를 작업 내 Map으로 보존하며 명시적인 개별 선택이 역할별 일괄 선택보다 우선합니다. 보호 항목 잠금, 기존 주입 아이콘·색상, 키워드 필요 조건, 기존 검토·저장 절차를 유지합니다. 상시 감시·옵저버·타이머·폴링·추가 AI 요청 없음.

검증: Node 22 전체 1069/1069 통과(신규 6개); 격리 ST 1.19.1 Chrome에서 책별 최초 5개/더 보기/전체 보기, 미표시 항목 포함 24개 선택·변경, 접기/펼치기 상태 보존, 320/390/844x390/1280px 가로 넘침 없음, 역할별 설정과 개별 선택 우선순위, 보호 항목 동일, 검토 전 저장 없음 확인. ST 기본 saveWorldInfo 경로로 주입 모드를 바꾼 뒤 실제 수집/검토/저장 시험: 수동 Memory 모드 유지, 미주입 Nexus 본문 읽기·갱신 및 미주입 최근 Scene Result 읽기, 보호 기록/오래된 Scene 본문 제외, 새 Scene 기본값 유지, 모의 AI 요청 1회·예상 외 요청 0·페이지 예외 0. 첫 브라우저 시험의 테스트 비교 문자열과 저장 승인 순서를 수정하여 재시험 통과. 실제 사용자 설치·데이터 미변경; 실제 iOS/Android/Termux, 라이브 모델, 월드인포 편집 버튼의 실제 조작 경로는 미검증. 롤백 기준: 위 main 커밋.

## 2026-12-05 · Scene 분량 프리셋 및 기억 주입 변경 콜아웃 (.77)

기준 main: 1e4e9a330b3f289ec7fbbb9b04f88cc4f32b468d. 기존 R07 기본 프롬프트는 수정하지 않고 밀도형(75%)·간결형(55%)·핵심형(35%)을 내장 프리셋으로 추가합니다. 기준 400 영어 단어는 합의한 예시 기준이며 실제 기본형 평균을 측정한 수치는 아닙니다. Scene 목표/프롬프트 최대 단어수는 각각 300/330, 220/242, 140/154입니다. 기본 R07의 사건 경계, 인과·화자·관계·감정·유머·결말 보존 지침과 기존 수집 경로를 유지하고 분량 지침만 추가합니다. 단순 사건은 더 짧게, Timeline/Result/키워드/Nexus는 분량 기준 제외, 전체 응답 한도는 기존대로 유지합니다. 초과 자체로 저장 거부/강제 절삭/재호출하지 않습니다. 내장 프리셋은 기존 기본형처럼 읽기 전용, 복제·내보내기 가능, 기존 사용자 프리셋과 기본 선택값을 보존합니다. 수집 전 확인창에서 적용된 프리셋 이름을 표시합니다. 기억 주입 변경의 개별 선택 및 검토에 책별 Memory/Nexus/연결 NPC 콜아웃을 적용하며 기존 접기/펼치기, 선택, 잠금, 일괄 주입 변경, 키워드 처리 및 저장 로직을 유지합니다. 수동 수집 되돌리기와 정비 변경 되돌리기의 기존 플로팅 확인/취소 경로를 코드로 재확인했으며 이번에 복구 로직은 수정하지 않았습니다.

검증: Node 22 전체 1063/1063 통과(신규 회귀 2개), 기존 R07 프롬프트와 분량 변형의 실제 요청 조립 비교, 추가 AI 요청 없음, 복제 일치 및 기본/사용자 프리셋 보존. 격리 ST 1.19.1 Chrome에서 세 프리셋 선택·저장·다시 열기·수집 전 선택 표시, 개별 기억 Memory/Nexus 콜아웃 분리, 320/390/844x390/1280px 가로 넘침 없음, 접기/펼치기 선택 보존, 변경 검토 후 취소 시 원본 로어북 동일 확인. 브라우저 시험 모델 호출 0개, 페이지 예외 0개. 라이브 모델의 실제 분량 준수율 및 iOS Safari/Android/Termux 미검증. 실제 사용자 설치·데이터 미변경. 새 옵저버·타이머·폴링 없음. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 정비소 원문/번역문 표시 일치 및 전체 본문 편집 (.76)

기준 main: 5edfed3670fd191a8b385acef0195ce26a87a5ba. 사건 줄이기에서 Timeline/Scene/Result를 별개 고정 표시와 편집창으로 나누지 않고 수정된 기억 전체를 하나의 Markdown 미리보기 및 편집창으로 표시합니다. AI가 줄이는 범위는 기존대로 Scene만 유지하며 사용자가 명시적으로 편집하면 전체 본문의 변경을 승인 저장할 수 있습니다. 원문을 읽거나 번역만 했을 때 원문 및 기존 압축 이력은 변하지 않습니다. 정비소 공통 읽기 전용 미리보기는 번역 시 별도 text_pole/pre 요소를 생성하지 않고 같은 표시 요소의 내용만 변경합니다. Markdown 본문은 div에 렌더링하여 테마 입력창 테두리/배경을 상속하지 않습니다. 변경 문단만 역번역하는 정책, 원문 접기 상태, 기존 저장/되돌리기/수집 정책 및 프롬프트 유지. 신규 감시/타이머 없음.

검증: Node 22 전체 1061/1061 통과(신규 회귀 2개). 격리 ST 1.19.1 Chrome 모의 AI 시험에서 사건 줄이기 원문/번역문 동일 DOM 및 계산된 배경·테두리·패딩·글자 크기·폭·스크롤 스타일 일치, 원문 펼침 상태 유지, 전체 Timeline/Scene/Result 마크다운 표시 및 단일 편집창, 320/390px 세로·844x390 가로·1280px 화면 가로 넘침 없음, 번역된 Result만 편집 후 원문 전환/실제 테스트 로어북 저장, 역번역 1회에 1문단, 원본 스냅샷 및 출처 범위 보존을 확인했습니다. 예상 외 AI 요청/페이지 예외 0개. 다른 정비소의 공통 표시 경로는 단위 테스트로 검증했으며 각 기능의 실제 브라우저 전체 흐름과 iOS Safari/Android/Termux 및 라이브 모델은 이번에 별도 재시험하지 않았습니다. 실제 사용자 데이터 및 설치 미변경. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 정비소 플로팅 통일 및 번역 편집 (.75)

기준 main: d2ce9b584f40afc3f7ffe867d84557ef38ad378b. 정비소 AI 실행은 입력창만 확인 후 닫고 정비소 메뉴의 강제 종료를 제거합니다. 메뉴 유지 또는 사용자가 직접 닫기 모두 가능하며 기존 진행 토스트·미니메뉴·챗탑바 상태를 사용합니다. 병합/분할 후보 없음과 분석 통계, 수정 제안의 이전 본문 접기, 이후 본문의 Markdown 미리보기 및 동일 카드 내 편집 버튼을 정비소에 공통 적용합니다. 사건 줄이기에서는 기존 Timeline/Result를 보존하고 Scene 본문만 편집하며 별도 중복 편집창은 제거합니다.

정비소에서 편집 가능한 초안은 번역문도 편집할 수 있습니다. 빈 줄 기준 문단별 원문/번역 대응을 작업 메모리에 보존하며, 저장 또는 원문 보기 전환 시 바뀐 문단·제목만 기존 초안 번역 AI로 원문 언어에 역번역합니다. 변경되지 않은 문단은 원문 그대로, 삭제와 동일 문단 이동은 재번역 없이 반영합니다. 실패/모호한 대응 시 저장하지 않고 편집을 유지하며 번역 수정 취소 후 원문 편집도 가능합니다. 이전 본문/근거/보호 항목은 읽기 전용입니다. Nexus 정리와 기억 조작의 본문 편집은 기존 대상/소속/원본/보호/저장·되돌리기 검사에 연결합니다. 이미 승인된 연결 NPC의 동일 사본은 동일 편집을 반영하고 서로 다른 편집은 충돌로 처리합니다. 기존 일반 수집, Side Prompt, Hide, Original 모드, 기존 프롬프트 및 기존 저장 방식 유지. 새로운 상시 감시/폴링/타이머/번역 영구 저장 없음.

검증: Node 22 전체 1059/1059 통과, Bun 1.4.5 번들 빌드 및 구문/diff 검사. 격리 ST 1.19.1 Chrome에서 병합 후보 없음/정비소 유지, 분석 중 사용자가 메뉴를 닫은 후 결과 검토, Nexus 본문 320/390/1280px 가로 폭, 모의 역번역에서 변경 문단만 전송/원문 보존/실제 테스트 로어북 저장, 역번역 실패 시 편집·원본 보존 및 취소, 사건 줄이기 단일 편집창과 미리보기 갱신, 병합/분할 초안 및 최종 취소 후 원본 동일 확인. 첫 연속 브라우저 시나리오의 마지막 줄이기 단계는 선택창 대기 초과로 중단되었으나 별도 재현에서는 줄이기/병합/분할 흐름 모두 통과. 기억 조작·NPC 편집은 자동 테스트/공통 편집기 연결 검증이며 실제 브라우저 전체 저장 흐름은 미검증. 라이브 모델과 실제 사용자 iOS/Android/Safari/Termux는 미검증. 사용자 설치 및 데이터 미변경. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 기억 정비소 비모달 AI 진행 및 기억 개요 (.74)

기준 main: b07ed680136ac437fa0474d93b97150feee2c12b. 사용자가 승인한 UX: 정비소의 기억 조작, Nexus 정리, 사건 줄이기, Scene 병합/분할 및 AI가 필요한 NPC 정리의 각 모델 실행 직전에 입력창과 해당 설정창만 닫습니다. 진행 토스트와 기존 미니 메뉴/챗탑바 상태를 표시하고 결과 검토창을 엽니다. 번역은 검토창을 유지하고 실제 요청에만 진행 토스트, 표시 완료 시 읽기 전용 안내를 사용합니다. 캐시 조회에는 요청하지 않습니다. 기억 개요는 저장/상시 토큰 비교표, Scene 수와 접힌 상세 정보로 정리합니다. 기존 프롬프트, 저장·검증 정책, 되돌리기, Hide, Original 모드에 변경 없음. 새 상시 감시·옵저버·타이머·자동 AI 호출 없음.

검증: 격리 SillyTavern 1.19.1 Chrome, 기억 개요 320/390/1280px 가로 폭 및 상세 접기, Nexus 분석 중 열린 dialog 0개와 진행 토스트, 번역 중 검토 dialog 1개와 진행 토스트, 번역 완료 안내, 캐시 재사용과 취소 후 로어북 동일 확인. 모의 AI 요청 2회, 예상 외 요청 및 페이지 예외 0개. 실제 iOS Safari/Android/Termux 및 라이브 모델은 미검증. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 되돌리기 기록 저장 불가 안내의 접힌 상세 설명

기준 main: 9c3e606937c05b05675673427745078de388f299. 기존 정비소 경고의 저장·취소 동작은 변경하지 않고 기존 자세히 접기 UI를 재사용하여 되돌리기 기록의 역할과 서버 연결/장애, 저장 공간/기록 용량, 기존 기록 읽기/형식 오류 등 가능한 원인을 기본 접힌 상태로 안내합니다. 안내만으로 AI 응답이나 로어북 본문 오류가 확인된 것은 아님을 명시합니다. 기존 다국어 키 관례를 유지하며 신규 감시·이벤트·타이머·AI 요청 없음.

검증: Node 22 전체 1048/1048 통과, Bun 1.4.5 빌드 및 JS 구문·diff 검사 통과. 격리 SillyTavern 1.19.1 Chrome 실제 UI에서 HTTP 503을 모의하여 기본 접힘/펼치기/다시 접기, 취소 시 원본 유지, 승인 시 변경 내용 한 번 저장을 확인. 사용자 실제 Safari/Termux 및 라이브 AI는 미검증. 롤백 기준: 위 main 커밋.

## 2026-12-05 · 정비소의 잔여 부가 검증 제거

기준 main: 2738ad1023ee87f0c25deddeac0620c4e1f575f0. 병합 후보 수 24개 제한과 분할 결과 4개 제한을 제거하고 5개 이상 분할된 아카이브도 정상 인식합니다. 선택하지 않은 그룹/Outlet/사이드 기록은 병합·분할 및 해당 Scene 주입 회전에서 보존합니다. 실제 선택한 보호 항목, 실제 UID 참조, 서사 소속, 원본 범위, 저장 시점의 변경 및 실패 검증은 유지합니다. 동일한 UID의 동일 본문 수정은 중복 적용하지 않고 서로 다른 수정만 충돌로 판단합니다. 기억 조작에서 빈 제목은 기존 제목을 유지합니다. 기존 Scene 주입 방식 일괄 변경은 적용 가능한 기록에 적용하고 키워드가 없는 기록은 기존 상태를 보존하며 안내합니다.

정비 변경의 되돌리기 기록을 읽거나 작성하지 못한 경우에만 기록 없이 저장할지 확인합니다. 취소하면 쓰지 않고, 저장을 승인하면 기존 검증된 저장 경로를 한 번 실행합니다. 이미 확인된 중단 복구와 동시 변경 충돌은 그대로 보호합니다. 되돌리기 기록 저장 실패를 실제 로어북 저장 실패와 혼동하지 않습니다. 상시 감시·옵저버·타이머 및 자동 AI 재호출 없음. 기존 병합 그룹의 최대 16개 원본, 실제 요청 크기 및 지원하지 않는 중첩 아카이브 제한은 유지합니다.

검증: 신규 회귀 8개 포함 Node 22 전체 1047/1047 통과. Bun 1.4.5 배포 빌드·JS 구문·diff 검사 통과. 격리 SillyTavern 1.19.1 Chrome 데스크톱 실제 UI와 파일 저장에서 동일 UID 수정 중복 및 되돌리기 기록 업로드 HTTP 503을 재현: 취소 시 원본 전체 동일, 승인 시 검토한 Nexus 본문만 저장, Memory/채팅/Hide 변경 없음, AI 요청 각각 1회, 추가 자동 요청/페이지 예외 없음. AI 응답은 모의 응답이며 사용자의 실제 Safari/Termux와 라이브 모델은 미검증. 사용자 설치/데이터 변경 없음. 롤백 기준: 위 main 커밋.


## 2026-12-04 · 선제 실행 경로 감사 및 회귀 보강

main edd3840 기준. 단독 사이드 저장/저장된 Scene 비교/동반 사이드와 본 수집의 로어북 비교는 JSON 객체 속성 순서 차이를 실제 변경으로 보지 않습니다(배열 순서와 실제 내용 변경은 검사). 기존 서사의 모든 사이드 대상(자동 선택된 기존 기록, 보호된 아카이브, 중복 대상, 지원하지 않는 매크로 포함)을 본 수집 AI 호출 전에 검사하고, 모든 사이드 실행 전에 다시 검증합니다. 최초 설치는 본 수집 결과에 따라 역할 책을 생성할지 단독 사이드 범위로 남을지 결정하므로 확정된 서사 검증은 사이드 호출 전에 수행합니다. Sloth의 일기/명대사/일반 사이드/NPC는 실패 시 다른 연결 경로로 재호출하지 않습니다. Original 모드는 기존 동작 유지. 기존 책 저장 뒤 연결 실패는 실제 저장과 구분합니다.

실패한 후속 수집이 원상복구되면 직전 성공 수집의 되돌리기 저널을 복원합니다. 저장 여부 불확실 또는 실제 저장 완료 시 이전 저널을 덮어쓰지 않습니다. 기존 키워드 주입 NPC의 승인된 키워드 수정, 사이드 주입 설정과 정상 JSON 래퍼, 미완결 장면만 반환된 응답을 수정했습니다. 요약 검토 프로필 누락은 본 수집 호출 전에 실패하며 검토의 본문 필드 별칭/동일 중복 응답은 정상 처리하고 미제공 날짜/결과/키워드를 보존합니다. 서로 다른 수정 내용, 실제 UID/소속/출처 변경, 저장 불확실성 검사는 유지. 신규 상시 이벤트/옵저버/타이머 및 응답 저장/자동 재호출 없음.

검증: Node 22 전체 1038/1038 통과(신규 회귀 8개), Bun 1.4.5 배포 빌드 및 JS 구문/diff 검사 통과. 실제 사용자 설치 ST/Safari/모바일 및 라이브 AI는 미검증. 사용자 데이터 변경/유료 AI 호출 없음. 기준/롤백: edd384041a0711f6967aa04a03b36d7b1176e6f0.

## 2026-12-04 · 기억 정비소의 수집 정책 일치 및 완료 알림

기존 main ba1dca8 기준. Nexus 분석/정리, 기억 조작, Scene 병합/분할/줄이기, NPC 정리, 기존 기억 주입 변경 및 되돌리기의 저장 전 검토를 유지합니다. 기존 번역 미리보기는 원문 저장과 분리되어 있으며 주입 변경의 제목·키워드에도 명시적 번역 버튼을 연결합니다. 로어북 저장 후에는 동일한 🦥 메모리북: 로어북 저장 완료 토스트만 표시합니다. 건너뛸 구간 등록처럼 메타데이터만 저장한 경우에는 저장 완료로 구분합니다. NPC 정리에서 JSON 속성 순서만 다른 동일한 데이터는 저장 실패로 보지 않으며, 저장 후 편집기 갱신 오류를 실제 저장 실패와 분리합니다.

정상 수집과 동일하게 AI가 의미/인과/기억 품질을 판단하고 사용자가 검토합니다. 새/편집된 Scene 제목의 번호는 실제 기존 번호 또는 호스트가 부여한 새 번호를 사용합니다. 비어 있지 않은 본문은 제목/Timeline/Scene/Result 표기 누락만으로 거부하지 않고 서식을 정규화합니다. 없는 사실을 보충하지 않습니다(별도 Timeline/Result 미제공 표기). 키워드 누락과 보조 설명·인용·반복 제안 때문에 작업 전체를 실패시키지 않습니다. 병합/분할의 원문 참조 중복, 동일 메시지를 참조하는 별도 사건, 동일 종료 메시지 및 인접 Scene의 범위/출처 차이는 허용합니다. 원본 범위의 합집합을 유지하며 실제 수집된 범위는 원래 기록에서만 가져옵니다. 기존 아카이브의 원문은 그대로 보존합니다. 관련 없는 옛 기억의 불완전한 본문 때문에 정상적인 별도 Scene 정비를 막지 않습니다. 정비소 요청의 자동 재호출은 추가하지 않습니다.

남겨 둔 검사와 이유: 실제 기존 UID/소속/보호 항목 및 서로 충돌하는 전체 본문 수정(잘못된 기억 덮어쓰기 방지), 실제 원문 메시지의 존재·유효한 범위 및 분할 전후 범위 합집합 보존(없는 출처를 추가하거나 원본을 비활성화하면서 기억 범위를 유실하지 않기 위함), 현재 서버와 검토 시점 데이터의 일치 및 실제 저장 확인(다른 기기/탭 수정 덮어쓰기 방지), 보존해야 하는 매크로/특수 지시·아카이브 및 해석할 수 없는 참조 구조(일반 본문과 달리 실행·주입·되돌리기 관계에 영향). 지원하지 않는 중첩 병합/분할 아카이브와 다른 서사의 병합은 현재 구조에서 안전하게 역변환할 수 없어 제한을 유지합니다. 잘린 응답과 빈 본문은 저장하지 않습니다. 실제 모델 문맥/저장 용량 한계는 유지합니다. 기존 주입 설정 변경에서 키워드 없는 기억을 검색 불가능한 방식으로 강제 변경하지 않습니다. 상시 옵저버/이벤트/타이머 추가 없음.

검증: Node 22 전체 1030/1030 통과, Bun 1.4.5 배포 빌드 및 JS 구문/diff 검사 통과. 정비소 Scene 병합/분할/조작의 새 본문 정규화, 중복/겹치는 범위 합집합, 기존 출처 보존, 대상 오류 및 아카이브 무결성, 이전 되돌리기 및 수집 회귀 테스트 포함. 실제 사용자 설치 환경과 라이브 모델 실행은 미검증. 기준 및 롤백: ba1dca825448b1b35bca4241864e4afc891f5383.

## 2026-12-04 · 수집 완료 UX, 마지막 수집 되돌리기 및 통계

수동 기억 수집은 저장 전 번역/확인 화면을 유지하되 성공 후 두 번째 결과창 대신 기존 Sloth 토스트(🦥 메모리북: 로어북 저장 완료)를 한 번 표시합니다. 최근 결과는 명시적으로 열 수 있고 실패 안내는 유지합니다. 사이드 프롬프트 검토에도 동일한 ST 취소 확인 가드를 적용합니다. 단독 실행은 해당 실행 취소 문구를, 동반 실행은 전체 수집 취소 문구를 사용합니다. 계속 검토하면 기존 편집 및 번역 상태를 유지합니다. 저장 완료 토스트를 통일하고 중복 편집기/목록 갱신을 제거합니다. 승인 직후 저장 진행 표시를 시작합니다. 실제 저장/Hide와 동시 수정 검증은 유지합니다. 자동 AI 재호출이나 상시 이벤트·옵저버·타이머 추가 없음.

되돌리기: 이전 코드가 최초 설정, Nexus-only, 새 사이드 책이 있는 수집을 저널 생성에서 제외한 결함을 수정합니다. 신규 책은 삭제하거나 연결 해제하지 않고 해당 수집으로 생성된 항목을 제거하여 빈 책으로 복원합니다. 기존 책의 내용, 이번 수집의 Hide 및 수집 지점을 복원합니다. 과거에 기록하지 않은 본문은 추측하지 않습니다. 기록이 없으면 안내합니다. prepared 기록도 실제 수집 기록/원문/로어북 해시가 맞는 경우 되돌릴 수 있습니다. 무관한 단독 사이드 실행이 저널을 무조건 무효화하던 경로를 삭제하고 실제 변경된 책을 검증합니다. 저장 직후 중복 책 읽기를 제거하되 되돌리기 실행 시 저장 상태를 재확인합니다. 저널 파일 오류 시 정상 수집을 실패시키지 않는 기존 방침 유지.

통계: 저장 결과, 범위, 소요 시간, 모델, 요청 및 입출력 토큰/비용 중심으로 표시합니다. 캐시 읽기/쓰기와 검증 정보는 접힌 상세 정보에서 확인합니다. 캐시는 AI 서비스의 동일 입력 재사용이며 이전 수집 응답의 재사용이 아닙니다. 기존 로컬 기록 및 응답값/추정값/미계측 구분을 보존합니다.

정비소: 현재 전체 본문 방식 Nexus 정리의 실행 테스트를 사용하도록 수정하고 NPC 응답에 공통 완전 JSON 읽기 경로를 적용합니다. 기존 병합/분할/압축/조작/되돌리기 회귀 테스트 유지.

검증: Node 22 전체 1025/1025 통과, Bun 1.4.5 배포 빌드·JS 구문 및 diff 검사 통과. 첫 수집(새 Nexus/Memory 및 동반 새 사이드 책 포함) 및 Nexus-only 실제 수집 코드→저널→되돌리기, Hide 복원, prepared 저널과 기록 없음, 사이드 확인창 계속 검토/취소, 토스트 및 통계 상세 접힘을 합성 호스트로 검증. 실제 사용자 ST 서버/맥 Safari/모바일 및 라이브 모델 호출은 미검증. 운영 데이터 변경 없음. 저장 시간은 실제 서버에서 측정하지 않았습니다. 기준/롤백: 67e96f46769de8f001a39a7c913ac63caf8bb71b.

## 2026-12-04 · 수동 수집 저장 전 확인 및 번역

수동 UI 기억 수집/구간 수집에서 Scene·Nexus 및 동반 사이드 프롬프트의 저장 준비가 끝나면 기존 결과 화면을 저장 전 확인 화면으로 재사용합니다. 새 Scene 본문 및 Nexus 변경 전후 본문과 제목에 기존 정비소 번역문 보기/원문 보기 기능을 연결합니다. 번역은 명시적인 버튼 요청으로만 실행하고 기존 번역 프로필을 사용합니다. 저장 전후 같은 실행에서는 기존 메모리 내 번역 캐시를 공유하며 종료 시 지웁니다. 번역문은 읽기 전용 미리보기이며 원문을 저장합니다. 저장은 전체 승인입니다. 취소 시 별도의 ST 확인 팝업에 미저장·Hide 미적용을 각각 문단으로 안내하며, 계속 검토하면 원래 화면과 번역 세션을 그대로 유지합니다. 확인한 취소만 전체 폐기이며 이전 AI 응답 복구나 일부 저장은 도입하지 않습니다. 승인 이후 기존 원문/저장 대상 검증 및 저장·Hide를 수행합니다. 실제 저장 결과와 통계/되돌리기 및 최근 성공 결과 화면은 유지합니다. 자동 수집, 명시적 catch-up, 결과창을 사용하지 않는 기존 호출은 승인 팝업 없이 진행합니다. 단독 사이드 프롬프트 검토 방식은 그대로입니다. 신규 상시 이벤트/옵저버/타이머/자동 AI 재호출 없음.

검증: Node 22 전체 1020/1020 통과, Bun 1.4.5 배포 빌드·JS 구문·정적 미정의 참조 검사 통과. 초기 로어북 생성 및 기존 기억·동반 사이드 프롬프트의 취소 시 저장/Hide/메타데이터 변경 없음, 승인 시 전체 저장, 검토 중 원문 변경 차단, 자동 수집 비대화형 동작을 합성 호스트 테스트로 확인. 격리된 Chrome 320/768px 뷰포트에서 실제 결과 렌더러 및 공유 번역 세션의 버튼·원문 전환·캐시·가로 넘침 검증 통과. 실제 설치 ST 및 macOS Safari 웹앱·라이브 AI는 미검증. 기준 및 롤백: 6c876eedc8e8bb48b113db7a69df11afbdfd0ff6.

## 2026-12-04 · 정상 기억 저장을 막는 부가 검증 제거

실사용 보고: 수정본 f8c0e8d 업데이트 후 macOS Safari 웹앱에서 수집 43초 후 일반 오류 안내. 콘솔을 열고 재실행했으나 오류 원문을 확보하지 못함. 이전 AI 응답 보관·복구를 재도입하지 않음. 실제 실패 응답 및 설치 환경에 대한 직접 접근이 없어 해당 오류의 정확한 원인은 미확정임. 기존 Memory Books, charmM, archive-lore의 실제 응답 해석과 저장 경로를 대조하고 ST 호스트의 World Info 생성·저장 API도 확인함. STLO의 Jev는 회수/주입이므로 기억 생성기와 구분함. 별도의 Jev Lorebook 저장소는 정확히 확인하지 못함.

- 완전한 JSON 응답을 읽는 공통 경로를 사용하고 불필요한 코드펜스/필드 표기 제한을 완화함. 잘린 응답에서 일부 행만 구제하지 않음. 별도의 제목이나 Result가 빠져도 모델이 작성한 본문은 보존함(별도 Result 미제공은 사실을 지어내지 않고 명시). 신규 Nexus 기억 유형을 식별할 수 없으면 일반 Anchor로 저장하며 제목이 비어 있으면 공급된 본문의 첫 줄을 사용함. 기존 기억 주소·원문 범위·보호 대상 검증은 유지함.
- 누락된 검색 키워드 때문에 본문 저장을 거부하지 않음. 기존 키워드를 보존하며 새 키워드를 발명하지 않음. 신규 키워드 방식의 빈 키워드도 그대로 저장하고 검색에서 불러오지 못할 수 있음을 안내함. 기존/신규 Scene의 키워드 전환에 필요한 키워드가 없으면 해당 Scene의 현재 주입 상태를 유지함. 부가적인 Scene 회전에서 관련 없는 과거 기록/아카이브가 정상적인 신규 수집을 막지 않게 함. 실제 병합·분할 아카이브 변경의 안전 검사는 유지함.
- 사이드 프롬프트/NPC 검토의 빈 키워드 저장 차단 제거. 기존 저장 대상 및 검토·번역을 유지함. 기억 조작과 되돌리기에서 누락된 retconLabel/retconError 정의를 복원함. 기존 기억 덮어쓰기·실제 저장 확인·동시 수정 보호는 유지하고, JSON 객체의 속성 순서만 다른 동일 데이터의 비교 오류를 제거함.
- 결과는 실제 저장 성공 또는 실패로 표시함. 이미 로어북이 저장된 뒤의 채팅 메타데이터/Hide 실패는 그대로 알리고 재호출을 유도하지 않음. 실패 단계와 안전한 오류 종류를 표시하며 콘솔에 오류 위치를 기록함. AI 응답 보관·부분 성공·자동 재호출·추가 상시 이벤트/옵저버 없음.

검증: Node 22 전체 1012/1012 통과, Bun 1.4.5 배포 빌드와 JS 구문 검사 및 수정 모듈의 미정의 참조 정적 검사 통과. 15개 원문, Scene 4개, Nexus 신규 기억, 키워드/제목/Result 누락, 실제 동반 사이드 공통 스테이징 경로, 신규 및 기존 파일 저장·객체 키 순서·오류 시 원본 보존 테스트를 포함함. 테스트는 합성 호스트/응답이며 실제 macOS Safari 웹앱과 사용자 모델 호출은 미검증. 사용자 유료 호출 없음. 작업용 VPS 임시 파일 용량 부족으로 현재 작업의 비교용 사본/이전 테스트의 재생성 가능 의존성만 정리했으며 ST 운영 데이터는 접근하지 않음. 기준 및 롤백: f8c0e8d25e67a8cb7fdc55fe94c39e4cad599ce8.

## 2026-12-04 · 첫 수집 대상 지정 및 사이드 프롬프트 실행창 수정

실사용 보고: GLM-5.3, 초기 설정, 메시지 0–14, Scene 4개 / Nexus 제안 5개, AI 요청 1회 성공 후 저장 준비 중 잘못된 기억 대상 안내. 이전 실패 응답은 보관하지 않으므로 실제 탈락 행은 확인할 수 없음. 빈 Nexus에서도 기존 UID 수정 예시를 전달하고, AI가 신규 항목에 붙인 UID를 기존 항목으로 조회하던 문제 및 신규 Core/Continuity 중복 생성 거부를 재현하여 수정. 초기 수집은 신규 작성만 안내하며 확장이 UID를 부여함. 명시적 신규 생성은 기존 항목을 수정하지 않음. 같은 실행에서 새로 제안된 Core/Continuity의 본문은 기존 기억을 덮어쓰지 않고 모두 보존하여 역할별 한 항목으로 합침. 기존 UID 수정은 원래 스냅샷에 존재하는 대상만 허용하며 실제 상충 수정은 차단. NPC 빈 인벤토리 및 신규 번호 처리, 정비소의 실제 대상 숫자 문자열·참조 표시 및 동일 수정 반복도 정규화. 기존 기억 소속·보호·원문·저장 검증은 유지. 지정한 사이드 프롬프트 저장처와 명시적 대상의 존재는 기억 수집 요청 전에 확인하고 준비된 스냅샷 재사용. 사이드 단독 실행은 두 원문 종류(채팅 범위/저장된 Scene)를 항상 표시하며 Scene 없으면 비활성화. 채팅 전체 범위를 초기 입력, 명시적 범위 우선, 실제 Scene 선택 시 별도 목록 표시. 실행 버튼은 기존 다국어 Run 사용. 실패 사유 구분과 수집 통계의 채택 시점 보정, 신규 실행에서 폐지된 보류·복구 지표 숨김. 자동 재호출/상시 옵저버 추가 없음.

검증: Node 22 전체 1006/1006 통과, Bun 1.4.5 배포 빌드·JS 구문·diff 검사 통과. 15개 메시지, 4개 Scene, 신규 Nexus 제안 5개(중복 역할 및 임의 UID 포함) 초기 설정의 실제 수집 경로를 합성 호스트에서 한 번의 요청으로 저장·연결 검증. 동반 사이드 프롬프트, 기존 대상 보호, 할당 오류, 유효하지 않은 저장처의 사전 차단, NPC 및 정비소 대상 테스트 포함. 사용자의 실제 폐기 응답 재현 및 설치 PC/모바일 라이브 AI 테스트는 미실시. 기준/롤백: 01be3d72865b4e5206fb1320bbc73fc119951205.

## 2026-12-04 · 수집 실패 루프 제거 및 AI/코드 책임 분리 (최우선 확정)

사용자 승인 사항이며 아래의 v5/v6 보류·부분 저장·응답 복구 방침보다 우선합니다. 구현 및 실제 설치 검증 상태는 별도로 기록합니다.

- 기억 수집, 사이드 프롬프트, 기억 정비소에서 의미·중요도·중복·인과·인물 동일성·갱신 내용을 AI가 판단합니다. 기존 대상과 본문 및 신규 채팅을 제공하고, 기존 항목은 UID와 변경 후 전체 본문만 요청합니다. 관련 없는 사실, 대사, 추억, 관계·조건은 보존하고 변화가 없는 항목은 출력하지 않습니다. 신규 항목의 유형·제목·본문·키워드는 AI가 작성하며 UID와 주입 설정은 코드가 관리합니다.
- 기존 문장 일치·기억 유형 중복 지정·일반 기억 제목 중복 금지·Continuity 소제목 강제·과거 범위라는 이유만으로 Continuity 갱신을 금지하는 제한을 제거합니다. 기존 Core/Continuity가 있다면 신규 생성 대상으로 제공하지 않습니다. 과거 범위와 현재 기억을 함께 설명해 옛 상태를 현재로 덮어쓰지 않도록 지시합니다. 상시/벡터 기억의 빈 키워드 배열은 정상입니다. 키워드 주입에는 실제 키워드가 필요하며 기존 키워드를 보존하고 코드는 의미를 추측하거나 주입 방식을 바꾸지 않습니다.
- Scene의 기존 작성 품질 지침·완결 사건 정책·Timeline/Scene/Result·최신 Scene 회전을 보존합니다. 작성 필드를 정규화해 서식을 조립합니다. 실제 메시지 범위·소속·저장 확인만 엄격히 검사합니다. 명시적으로 미완결인 사건과 새 기억 없음은 정상이며 실패 항목을 미완결로 바꾸거나 숨기지 않습니다.
- NPC의 필수 인용문 일치·이름/별칭 인용 검사·의미 기반 중복 거부를 제거합니다. 기존 UID와 서사 소속은 검증합니다. 일기/명대사/커스텀 작성과 번역·검토·선택은 유지합니다.
- 기억 정비소의 조작·정리·병합·분할·압축·NPC 정리는 AI가 작성한 수정안을 사용자가 검토·승인한 후 저장합니다. 소제목·인용·길이·정해진 단어 등 품질을 다시 강제 심사하지 않습니다. 실제 대상·보호 대상·원문 범위·동시 수정·저장 및 되돌리기 안전성은 유지합니다.
- 선택한 작업 전체(동반 사이드 프롬프트 포함)를 저장 전에 작성하고 준비합니다. 일부 결과만 저장하는 의도적 부분 성공을 없애며, 사용자가 직접 선택에서 제외한 항목은 실패가 아닙니다. 범위를 몰래 첫 구간으로 축소하지 않습니다. 실제 저장 실패는 원상복구를 시도하고 복원이 확인되지 않으면 사실대로 안내합니다. ST 서버의 다중 파일·채팅 메타데이터 쓰기는 원자적 트랜잭션이 아닙니다.
- 실패한 AI 응답을 저장·재사용·보류·재처리하지 않습니다. 기존 응답 복구 UI·검증 탈락 목록·JSON 편집·부분 성공 경로를 제거합니다. 실패 사유와 새 수집 제안만 표시하며 자동 추가 AI 호출을 만들지 않습니다. 과거 응답이 다음 수집이나 정비소를 차단하지 않게 합니다. 기존 성공한 기억·채팅 원문·독립적인 되돌리기 저널·실제 저장 확인은 보존합니다.
- 확장 내 한국어 안내는 존댓말을 사용합니다. README/공개 Notion 안내는 잘못된 부분 저장·보류·응답 복구 문구만 국소 정정합니다. 새 설정·상시 감시·옵저버·폴링·타이머를 추가하지 않습니다. 전체 본문 수정은 토큰과 내용 누락 위험이 있으므로 프롬프트에서 원문 보존을 분명히 요청합니다.

기준 커밋: 0692add1fd57e5822c92c5aa37f7eb0f0329bb44. 이 섹션은 확정 구현 기준이며, 구현 완료 여부는 테스트와 실제 반영 결과로 구분합니다.

구현 검증: Node 22 전체 998/998 통과, Bun 1.4.5 배포 빌드 및 JS 구문 검사 통과. 실패 응답·이전 보류 데이터 무시/정리, 전체 준비 후 저장, 기존 파일 보상 복원, 새 파일 링크 실패 및 동시 수정·Hide 검증을 포함합니다. 일반 수집은 선택 전체를 한 번에 작성하며 컨텍스트 한도 초과 시 호출 전에 실패를 안내합니다. 별도의 명시적 /stmb-catchup interval 명령은 사용자가 정한 구간마다 독립 수집하는 기존 계약을 유지합니다. 열린 채팅의 이전 응답 파일은 기존 진입/수집 경로에서 최선 노력으로 정리하고 저장된 기억 및 되돌리기 저널은 삭제하지 않습니다. 실제 설치 PC/모바일 및 라이브 AI 검증은 미실시입니다. 서버 장애로 신규 파일 삭제·링크 또는 채팅 영수증 확인이 불가능하면 성공으로 표시하지 않으며 실제 저장 파일이 남을 수 있습니다. 롤백: 기준 커밋 0692add.

## 2026-12-04 — Standalone Side Prompt selection and shared progress

Separate one-time standalone execution from the persistent per-character collection checkbox. A standalone run lists prompts with a configured destination (or permitted dedicated-book creation), including unchecked prompts; select only this run's items, initially unchecked unless a slash command explicitly names them. Never modify the persistent check or tracker interval from this selection. Manual full/range memory collection retains checked follow-ups without a tracker interval; checked interval-based trackers retain their independent existing schedule, and regular automatic memory collection does not trigger interactive follow-ups. The mini menu, Sloth home and Side Prompt settings use one selection dialog; after confirmed source verification, dismiss only the owning settings dialog and reuse shared mini-menu/chat-top-bar progress/cancel, then show the existing reviewed draft/translation/edit/save popup. Preserve source identity, destination and branch guards, independent side-only roles, and unchanged collection coverage/Hide. Selection labels use ordinary checkboxes without checked-text strike-through or dimming. No new observer, polling, timer, global listener, runtime setting or extra AI request. Updated relevant README passages and 11 non-English locales; old inline execution illustration omitted. Node 22: 1014/1014 tests; Bun 1.4.5 build and JS syntax passed. Isolated Chrome 153 computed-style/overflow fixture passed at constrained popup widths 210/320/390/768px, including a conflicting checked-label theme rule. Installed mobile/PC and live model verification remain separate. Rollback: ea50b8e0f43130049667be66eda251d93f363ece.

## 2026-12-04 — Readable automatic Nexus/Memory book names

First setup uses Nexus - Character and Memory - Character; the first unused shared suffix (2), (3), etc. is selected only if either name conflicts. Missing companion creation checks only the role being created. Compare against the fresh server book list using the existing case-insensitive NFKC comparison; reuse the initial preflight list request and retain the existing pre-write absence, ownership/link and read-back checks. Never rename or overwrite existing books; explicit independent branch and Side Prompt naming remain unchanged. No new background work, observers, polling, AI calls or runtime settings. Existing exact draft-binding checks remain; a pre-update unsaved first-setup draft bound to old random names may need explicit recovery rather than automatic reuse. Server World Info has no atomic create-if-absent API, so independent clients still have a narrow concurrent-create race. Node 22: 1010/1010 tests; Bun 1.4.5 distribution build and syntax check passed. Actual installed PC/mobile verification remains separate. Rollback: 8734eaa81774c34df9a708bca00de92cab379772.

## 2026-12-04 — v6 — Collection without literal-proof gates; ordinary memory revision

This is the controlling v6 implementation policy. It supersedes conflicting validation/canon requirements in the two implemented v5 notes below. Existing runtime baseline: `efb20593b8f6cb04f366ea0f349d90870e7c61f8`.

- **Responsibility boundary:** the collection model decides narrative facts, meaning, completion and state changes; code handles parseable data, exact source/target identity, structure, deduplication and verified storage. Remove mandatory literal source quotations, quotation matching and quotation-based semantic/contradiction gates from ordinary Sloth collection, including existing Core/Anchor replacements and Continuity replacements/retirements/Knowledge Boundaries changes. A Scene closure quote is optional, not a save gate. Remove corresponding mandatory proof requirements from the collection prompt/schema and do not add a replacement AI verifier, keyword heuristic or compulsory confirmation. Distinguish source quotation checks from exact existing-text matching used to locate an actual mutation target; keep the latter, with deterministic unambiguous format repair. Keep protected non-memory entries, exact source/target and chat/book identity, duplicate prevention, structural integrity, verified receipts, concurrent-write and Hide safety. No fabricated source IDs, targets, story facts or outcomes.
- **Format repair:** retain deterministic normalization of recognizable field aliases/case, strings/lists, completion flags, formatted Scene/Result sections and unambiguous whitespace-only target spans; tolerate a missing completion flag when usable body/outcome are present and use Unknown for an unknown date. An explicitly unfinished event remains uncollected. Correct format locally before considering a hold; genuinely missing/unusable data is not invented.
- **Partial results and optional pending review:** save valid items independently; retain unresolved items and report their reason in the existing result/pending-review UI. Keep the current latest optional pending response per chat, not a multi-response archive, separate management queue, or automatic carry-forward of old Nexus proposals. Normal collection is not blocked by optional holds; unmatched/uncollected source remains eligible for later ordinary collection. The latest optional response can be replaced by a subsequent collection response. Explicit retry uses the verified original scope and preserves committed items; no automatic retry. Explicit save-as-written uses the retained response without AI and still requires valid source, destination and structurally usable content; it must not bypass actual write-integrity or protected-entry checks. After removal of literal-proof gates, do not retain an artificial evidence-bypass distinction for this action. Damaged responses and failed/unverified writes/receipts remain distinct recovery cases. Existing binding/conflict protections still apply to stale responses. Common structural failure reasons are localized in all 11 supported non-English locales; unknown detailed errors retain the original diagnostic. Display affected memory titles (or the proposed UID) where known in the existing details UI.
- **Memory Workshop revision (retcon):** an approved revision is ordinary saved memory, not permanently pinned canon. Do not create `STMB_slothRetcon`/canonFact markers, inject an extra canon sentence solely for protection, tag an entry as userRevised in subsequent collection prompts, or prevent ordinary future updates on the basis of a previous Workshop revision. Stop honoring legacy retcon markers as collection locks. The existing explicit undo capability remains, including its necessary separate bounded rollback record; “no trace” means no special lasting canon/protection marker in active memory or collection prompt, not deletion of undo data or original chat. Handle legacy marker compatibility narrowly on existing explicit write/revision/undo paths; no background migration or sweep, no deletion of actual memory prose merely because it matched an old canon marker, and no reintroduction of permanent lock semantics via undo. Remove legacy markers only on touched Nexus entries, explicit revisions and merged active Scenes. Old backup/undo records can restore inert legacy metadata for exact recovery compatibility; collection and split no longer use it as a gate. Existing stored memory is the current baseline; guide the model not to resurrect old facts simply by rereading already-known past events, but allow actual new developments to update it. Recollecting old original chat may still resurrect an old fact; do not claim otherwise. No new permanent protection toggle.
- **Performance/scope:** no added background polling, MutationObserver, global event listener, timer, repeated render, automatic AI retry/request, persistent pending archive or new runtime setting. Reuse existing explicit operations and UI. Keep original mode and unrelated Workshop/Side Prompt features unchanged. Update only relevant README/guide passages when the runtime implementation lands; build and targeted regressions should distinguish structural rejection from accepted narrative edits and confirm that revisions, legacy markers, pending replay, undo, partial saves and source coverage behave as intended. Implementation removes the supersession enum requirement for explicit whole-line Continuity deletion; the exact target/whole-line/section guards remain. The existing optional summary review remains user-controlled. Regression and distribution build are verified before integration; live-model and installed PC/mobile verification remain outstanding. Rollback: a7721c7f1800f741057493556ef4d2cab2a26904.

## 2026-12-04 — Implemented baseline: optional pending review and format repair

User-approved follow-up to v5: structurally recoverable response variations are normalized without an AI call; unresolved rows are kept as the latest optional pending response in the existing recovery file, separate from blocking recovery. The result/home history can reopen the proposed content, approve a no-AI save (skip literal evidence checks only), or explicitly retry the original scope while preserving committed items. A later collected response replaces the latest optional record; unmatched source remains uncollected. No new background monitoring or automatic generation. Source identity, exact mutation target, protected records, duplicate/coverage/receipt and concurrent-write guards remain. Rollback: `462da31588ca85bbac9ad6b08b7b04a2f53473ad`.

## 2026-12-04 — Implemented baseline: practical collection validation (v5)

User-approved decision: keep data/target/source-range integrity, verified save, duplicate prevention, user-approved canon, concurrency and Hide safeguards. A normal single collection accepts complete usable Scene/Result prose with valid source IDs even if an optional closing quotation does not match; explicit open incidents and unverified ranges stay uncollected. Missing completion flag with a complete body and outcome is tolerated. Ordinary Nexus additions/new entries and routine current-state patches require structural validity rather than a separate literal proof. Existing Core/Anchor replacements, Continuity retirement and existing Knowledge Boundaries replacements retain evidence checks. Individual invalid rows are skipped and reported, not a mandatory recovery trigger; damaged responses and failed writes/receipts retain recovery. Previously retained responses are evaluated under v5 when explicitly reprocessed. Preserve the original-mode and Workshop paths and optional summary review; no extra model call, retry, polling, observer, runtime option or monitoring. Rollback: `09b4447fcd0a83ec60109a7c3c1f1ef9a39d159d`. User-installation/model verification remains separate from automated regression.

## 2026-12-03 — .73 Bounded Workshop discovery

Replace the pairwise merge scan with one full or verbatim excerpt inventory per source-chat identity. Keep nonadjacent Scenes together, exact identifiers/ranges, standard Timeline/Result cues, and sampled body text; no generated summary, cache or extra network requests. Split discovery keeps full bodies when they fit in one or two calls, otherwise uses bounded excerpts. At most three discovery requests per operation (48,000 serialized inventory characters per request; existing model-specific preflight remains); if the entire eligible scope cannot fit safely, require a smaller manual selection rather than omit records. Excerpt candidates are provisional and can miss relationships or independent events. The selected merge is independently checked during full-text draft generation; split still checks full saved Scene and original chat, exact ranges, and complete coverage. Retain review, verified save, rollback, recent-three rotation, prompts outside discovery/merge verification, collection and Hide defaults. No added observer, listener, timer, vector query or persistent state. Rollback: `2c3babee6103fe47944fd9060aedd3831ced59ed`. Live-model discovery quality and physical device tests remain unverified.

## 2026-12-03 — .72 Remove temporary popup instrumentation

Remove the opt-in cold-open diagnostic module, menu pointer instrumentation and popup wrapper. Keep the native popup opening and precompiled settings template. Collection dialog elapsed-time updates every three seconds and on existing progress changes; skip hidden-tab and duplicate text writes; retain cancellation, save lock, cleanup and mini-menu behavior. Rebuild the distribution with a complete source map. Hide defaults, collection prompts, Workshop discovery, storage and generation paths are unchanged. Rollback: `c79df1fbd1c077d7dc4b8290fa72a1a8a7445830`. Physical installed devices are not verified.

## 2026-12-03 — .71 Hide unused job sorting controls

CSS-only: the Chat Top Bar job drawer hides sorting unless actual job rows exist, and collapses the empty rows container during Sloth progress. Existing sorting and jobs behavior is unchanged, with no added JavaScript, listeners, observers, timers or storage. Chromium 144 isolated DOM fixture: 35 checks across 180/206/320/480/1280px, including empty, collecting, populated, mixed and cleared states. Bun 1.4.5 build: runtime JS unchanged; Node 979/979 with regenerated local source map. Shipped source map remains unchanged (the previously disclosed .69 incomplete map assertion is not addressed by this CSS-only change). Physical ST devices untested. Rollback: `9a3258a6aa7b268592578afd10b4efc5a942bbff`.

## 2026-12-03 — .70 Compact Chat Top Bar jobs drawer

Scope is CSS only: equal-width sort buttons in a two-column grid, 360px maximum toolbar width, no blank action row, compact drawer spacing and centered empty state. Theme variables and existing buttons, sorting, jobs, listeners, recovery and storage are unchanged. Synthetic Chromium layouts passed at 180, 206, 320, 480 and 1280px, including Korean, English and German labels and active/empty states. Bun rebuilt the CSS; runtime JS is byte-identical. Node regression on shipped baseline: 978/979, with the pre-existing .69 incomplete source-map assertion failing; a regenerated complete local map passes that focused test but its connector upload was blocked by transport size. The existing shipped map is unchanged. Physical SillyTavern devices not tested. Rollback: `7f4b3b887a46bd651183327393d7d0abf51c8c4a`.

## 2026-12-03 — .69 Default Sloth Hide on and clarify remaining-in-range count

New Sloth settings enable /hide after verified saves by default; existing explicit false/true values remain intact, and an unset value inherits the new default. Original mode, hide ranges, visible-tail policy, collection/rollback behavior and event/render paths are unchanged. Korean collection result label is `이번 범위 미수집`; guide examples reflect the default. Node 22: 979/979 tests passed; Bun 1.4.5 rebuilt the distribution and syntax check passed. Physical SillyTavern desktop/mobile tests not performed. Rollback: .68 `413421333a3bca0ec1876ed70904ec3ac490fdba`.

## 2026-12-02 — .59 Mini-menu icons and working indicator

The approved 20 choices appear in a fixed five-column grid, with a book default and all retained explicit choices preserved. Removed IDs fall back to book; the legacy book-open ID still maps to book. Both mini-menu selects fill their responsive columns. Duolingo and outline heart use attributed local Font Awesome SVG masks; the existing host glyphs handle the rest. During tracked collection, Side Prompt, automatic/tracker and cancellable settings operations, the existing busy state shows a CSS-only 1.8-second rotating hourglass, restoring the selected glyph on completion/cancellation/error. Reduced motion keeps the hourglass still. No new polling, global listeners, observers, model calls or data writes. Existing mini-menu actions and cancellation remain in place. Rollback: .58 `11929c052aac8e19d99e4a4c0f5dc62506aa6aac`. Node 22: 952/952 tests; Bun 1.4.5 distribution build and syntax check passed. Physical installed PC/mobile checks are separate.


## 2026-12-02 — .56 Opt-in cold popup diagnostics (historical; removed in .72)

Append `?stmbPopupDiag=1` (or `&stmbPopupDiag=1` if a query already exists) to the SillyTavern URL, reload, and open Memory Books from the extension menu. The report appears after two animation-frame opportunities; copy or screenshot it for the first and repeated opens. Records menu pointer timing, click dispatch delay, settings/data preparation, Handlebars, sanitization, Popup constructor and setup, scoped native showModal, post-show processing, frame opportunities and host opening callback. Frame timing is not a direct measurement of physical screen paint. Diagnostic mode is off by default; its pointer listener is menu-local, the native method is wrapped only on that dialog and restored immediately, and report UI is inserted after frame measurements. No chat content, book names, settings values, storage, network, polling, observers, or background processing. Does not attempt another unverified latency fix. Node 22 regression: 943 tests passed, including four diagnostic tests. Bun 1.4.5 bundle and syntax checks passed. Headless Chromium fixture could not launch under the remote service's Snap cgroup; mobile timing remains unverified. CSS unchanged; generated source map preserves mappings, edited/external source contents and existing omitted-unchanged-source policy. Rollback .55 `119383b36bf13c4738c052628b18388825b87fa2`.

## 2026-12-02 — .55 Defer collapsed prompt editor mounting on Memory Books open

Mount summary and Side Prompt editors on their own drawer's first open instead of on every settings popup open. Preserve already mounted editors and unsaved drafts across popup refreshes; bind fresh unmounted slots after restoring drawer state. Skip the initial textarea scrollTop reset (new textarea is already at top), preserve subsequent resets. No observers, polling, timers, or background requests. The reported .54 PC first-paint latency was 354–359 ms; new real-device timings are not yet measured. Isolated Linux Node 22 regression: 939 tests passed, including three focused lazy-mount tests; Bun 1.4.5 build and syntax checks passed. Runtime JS regenerated; unchanged CSS retained. Source map retains exact generated mappings, names, debug ID, edited source contents and external dependency contents; some unchanged repository source contents are omitted (the source files ship alongside it) to fit connector upload limits. The full original generated map is retained in the isolated build workspace. Rollback: .54 `c237e2393a8016089dd1b3447ff5ad80e2b642e2`.

## 2026-12-01 — .53 Compact memory revision and latest undo without downloads

Review every proposed revision as an independently checked, native collapsible card; the first is open and its grouped translation control sits below the title. Display proposal/selected counts and show the prior-story note only for a partial selection. Apply selected revisions directly, without a second confirmation or required/optional backup download. Preserve the existing revision validation, linked NPC constraints, source chat, keywords and injection modes. A single bounded inverse journal per linked story replaces the previous revision in the existing user-file recovery store; it contains only changed prior entries and book hashes, is persisted before writing, and is restored on verified compensation or retained for partial recovery. Undo the latest revision after matching exact book hashes and scope; keep legacy file import folded away when no latest journal exists. Normal RP, collection, merge/split and other Workshop operations are unchanged. No observers, polling, timers or background calls added. Rollback .52 `63b021e`.

## 2026-12-01 — .52 Grouped Workshop draft translation and English analysis reasons

Group each revision, finding, affected-entry comparison, merge pair, split part, compression comparison and NPC proposal under one translation/original toggle. Numbered JSON maps complete texts back to the original fields; only explicit clicks request translations, already-known exact source/locale pairs are reused within the operation, and preflight capacity refusals may split groups before sending. A single oversized field fails with guidance rather than truncation; paid failures are not automatically retried. Keep analysis reasons in English, memory prose in its existing language, and preview translation in the ST UI language. Side Prompt single-draft behavior, source fields, writes and collection/Jev prompts are unchanged. Bounded in-memory cache, popup-local controls, cancellation/stale-origin checks, no observers/polling/global listeners/persistent translations. Rollback .51 `fb4242c`.

## 2026-12-01 — .51 Compact Memory Workshop dialogs and controls

Keep Sloth dialogs within 420px for brief confirmations, 500–540px for forms and normal reviews, and 680px for long comparisons, with viewport-safe limits overriding native wide minimums. Preserve the existing compact overview, stats and collection dialogs and Original workspace. Memory revision uses a plain-language request, labelled book roles, an example placeholder, and concise consent; restore has an explicit file chooser, filename and disabled confirmation until selection. Workshop recall shares the existing icon/color definitions and stages only an explicitly selected non-keep value. Draft translation buttons align with their captions without changing the source or save path. New listeners are popup-local; no extra model requests, observers, polling, global events, or background reads. Rollback: .50 `aee4c4b`.

## 2026-12-01 — .48 Protect Original clip review from stale writes

Manual Clip, compaction, Topical Clip, Combine Clips and Memory Assistance compare against the server before applying edits and verify the stored result. Topical Clip preserves unrelated entries and retains the separate-create option when an update target changed. Combine Clips preserves newer source edits and only disables the selected sources in a confirmed save. Memory Assistance preserves the pending report when a suggestion or report changed. There are no background checks. Rollback baseline: .47 `a0858c98192f7b10bb6fbb69affca146fca62a19`.

## 2026-12-01 — .47 Keep Outlet entries out of Scene compression

The Workshop excludes Outlet entries from both the Scene compression picker and staging, even when the title and content resemble a completed numbered Scene. Ordinary active Scenes remain available. Rollback baseline: .46 `b200dbdd8af7a5c69b20edca334716d4613988d9`.

## 2026-11-30 — .46 Keep Outlet entries out of NPC Workshop sources

NPC Workshop omits Outlet entries from both source selection and analysis even when their titles match an NPC or directory. Individual NPC entries and ordinary directories stay available. Rollback baseline: .45 `6234a92`.

## 2026-11-30 — .45 Clarify concurrent lorebook role changes

If a character's lorebook assignment is still being verified, a second selection shows a retry notice in the current SillyTavern language. The existing guard rejects the overlapping write and preserves the first assignment. Once verification finishes, both roles can be assigned in sequence. The translation uses the existing exception formatter and covers all 11 supported non-English locales. Rollback baseline: .44 `f1acc4d`.

## 2026-11-30 — .44 Sloth workspace dialog sizing

Use the same standard SillyTavern dialog sizing and placement as Lorebook Ordering for the Sloth settings tab. The Original tab still uses its wide layout. The existing tab-selection path updates the native layout classes and adds no resize listener or observer. The Advanced profile label explicitly identifies the AI for this chat only. Rollback baseline `.43` `bde8701`.

## 2026-11-30 — .43 startup work, scene isolation and context rows

Current chat metadata is the sole scene-range authority; no global scene range can overwrite another chat or a newly loaded header. Skip legacy context migration when there are no legacy references, and passive context lookups never initialize missing documents. The one startup autocomplete refresh uses a single private Side Prompt snapshot for templates and all sets. NPC option ownership checks use per-render sets, retaining live write guards and the existing option order. Original popup refresh reuses its already computed Sloth data and ignores a stale chat after awaits. Additional Context selection rows are inserted immediately; late title lookups update only surviving nodes, and adding a selected entry reuses the picker title without reloading other rows. Existing sort controls are refreshed rather than destroyed/recreated. No new global listeners, observers, timers, polling, model requests or prompt changes. Rollback: .42 `8d4ee3c`. Verified before merge: 888/888 Node tests (17 new cases), 11/11 four-extension contract/reader fixtures, Bun build, syntax and byte-identical repeat build. [Bundle verification](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46411115791); [regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46411153098); [contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46411153107). Generated bundle commit `c4eebd8`; temporary branch-only build workflow removed before merge. Installed host/PC/mobile and real loading-time measurements remain separate.

## 2026-11-30 — .42 settings document and entry-picker safety

The Summary, Consolidation and Context Settings managers now initialize only on HTTP 404, keep private edit snapshots, and reuse the Side Prompt document writer for serialized, preflight/read-back verified writes. Existing unreadable or malformed files remain untouched; explicit Summary/Consolidation imports retain their intentional replacement behavior. Failed writes invalidate the cache rather than carrying rejected edits into later saves. Consolidation reset stops if its requested backup fails. The existing context entry selectors discard outdated results, including errors, and reject adding disabled selections; profile deletion escapes the user-supplied name. No new observers, event listeners, intervals, background reads, full UI renders, model requests or prompt changes. Extra network checks only on file writes/first creation, not idle chat. Rollback baseline: .41 `3b03473`. Verified before merge: 871/871 Node tests (37 new settings safety/picker cases), 11/11 four-extension contract/reader fixtures, Bun build, syntax and byte-identical repeat build. [Bundle verification](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46407620767); [regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46407657817); [contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46407657894). Generated bundle commit `629e7a5`; temporary branch-only build workflow removed before merge. Installed PC/mobile/live API remain separate.

## 2026-11-30 — .41 shared AI selection and save preflight safety

Explicitly deleting the shared collection AI through the profile manager selects and saves the surviving default with a localized notice. A missing stable shared key from outside the deletion UI remains missing; legacy name lookup applies only when no stable key exists. Chat, Workshop, review and translation overrides remain independent. Multi-book writes re-read each book immediately before writing, including the first after the remaining preflight reads; single-book writes without an async guard keep their existing read count. Async forward guards are followed by a fresh read. This reduces but cannot eliminate cross-client races without a host conditional-write API. No new listeners, observers, timers, prompts or persistent user-data changes beyond the explicit settings operation. Rollback baseline: .40 `b342992`. Verified before merge: 834/834 Node tests (including six new cases), 11/11 four-extension contract/reader fixtures, Bun build, syntax and byte-identical repeat build. [Bundle verification](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46404899994); [regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46404929067); [contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46404928892). Generated bundle commit `7b024ce`; remove temporary branch-scoped build workflow before merging. Installed PC/mobile/live API remain separate.

## 2026-11-30 — .38 Advanced AI selector placement
Move only the optional summary review AI selector from Collection settings into Advanced settings → AI settings, between the chat-specific collection AI toggle and Side Prompt translation AI. Keep the collection AI selector and Review and retry summaries toggle in Collection settings; move the Workshop AI selector after translation. Retain the same profile IDs, disabled state, individual-character scope, inheritance, persistence, request routing and localization keys. No added observers, listeners, model requests, or runtime logic. Correct the combined guide's Hide parity and .26 unresolved-evidence details. Verify template order and uniqueness, full regression, and rebuilt installable bundle before merging. Rollback: .37 `0225d17`. Installed desktop/mobile check is separate.

## 2026-11-30 — .37 automatic and manual Hide parity
Apply the same existing opt-in Hide and recent saved-message tail to manual and automatic Sloth collection. Reuse the verified scene ranges and receipt/recovery/undo guards; no change to automatic triggering, interactive Side Prompt followups, prompts, Original mode, or save policy. The automatic collection help is updated in all supported non-English locales. Regression tests compare the actual manual and automatic collector paths, retained recent messages, unfinished source, disabled Hide, and unverified receipt. Verified: 825/825 tests (no skips), four-extension contracts, Bun runtime rebuild, syntax and identical second build. [Bundle verification](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46375615301); [regular regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46375615209); [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46375615173). Actual installed host/mobile validation remains separate. Rollback: .36 96d5ed9. Temporary branch-only build workflow removed before merge.

## 2026-11-30 — Side Prompt draft translation preview and compact Advanced settings (.36)
User explicitly declined Lorebook Manager integration and translation persistence. Add a small horizontal Translate/Original button beside each normal Side Prompt draft title. Use an independent Side Prompt translation AI selector in Advanced settings (default: inherit collection AI) and English lorebook-body translation guidance, copied as a standalone prompt; target the current ST UI locale. Translate only on click, retain results only within this popup, and keep the original editable textarea and save/approval path unchanged. No dependency, shared storage, background requests or changes to existing prompts. Advanced settings hide reminder interval and mini-menu options while disabled; position and size wrap as two fields, with an inline icon chooser. Existing setting values are preserved. No NPC Workshop change. Verified: all regression tests, four-extension contracts, rendered template/CSS at wide and narrow widths, setting visibility/value retention, inline icon selection layout and read-only draft translation using a mocked response. Browser build, syntax and identical rebuild passed. See GitHub Actions runs 46374690504, 46374690510 and 46374690493. Actual installed PC/mobile host and live model requests have not been tested or changed. Rollback .35 07a596b.

## 2026-11-30 — .35 independent summary review AI, localized notices and bounded recovery
User requested the same independent AI selection as Workshop for optional summary verification. Collection settings offers an explicit review profile or inheritance of the collection profile. Existing optional-review default and R07 unchanged. The first request uses the collection AI; the optional second request uses the review profile, independently capacity-checked. Retained response replay and disabled review do not create an extra request. Deleted explicit profile is not silently replaced. Model selection and original/review request routing covered by automated tests.

Localize audited static and dynamic notices in 11 non-English locales, including new review controls; exception presentation follows the loaded ST locale, retaining raw diagnostics in the console. No changes to authored prompts, chat text or provider payloads. Legacy UI and external provider/host error text outside the audited paths are not claimed fully localized.

Safety/performance: bounded wait for same-chat host save before a manual Sloth boundary; no wait through generation/edit/switch. Keep the full source and metadata write checks. Pending progress schedules only when pending, with blocked retry backoff; explicit rename checks coalesce and back off. Clip avoids converting selections outside chat and drops stale selection text. Bound idle successful job stores (32 plus current/protected work); failed/canceled, running and pending jobs remain. No new always-on observers, timers or AI calls. Actual rapid consecutive commands, physical PC/mobile UI, Original group tracker, concurrent/partial writes and long-session CPU/RAM remain for host acceptance. Rollback: .34 3d7952f. No production install/data changes.

Verification: [816/816 tests, no failures or skips, synchronized bundle and identical rebuild](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46368718232), [regular regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46368718086), [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46368718047). Generated bundle commit 64de394; temporary branch-scoped build workflow removed before merging. Actual host/model validation remains separate.

## 2026-11-30 — .34 optional NPC management and compact Side Prompt UI

User feedback on .33: NPC Workshop delayed opening until chat, recovery, settings and book-list reads completed. First dialog now uses the already-loaded book names; fresh source, recovery, settings and names are checked after Next, before review, AI or writes. Cancellation at the first dialog performs no server reads or writes. NPC lorebook is optional, in its own collapsed section below Side Prompt, not a third required role. Existing bindings are retained, blank is supported, and the legacy automatic Side Prompt destination cannot create an NPC book. The Workshop remains the explicit named creation path. Restore full Korean mini-menu labels; show only the current icon in the picker button. Remove the redundant Sloth built-in restore toolbar, preserving Original mode and all prompt data. R07, collection behavior, source ownership and write verification unchanged. Validate the changed dialogs on actual PC and mobile, including no-NPC collection, existing bindings, cancellation and stale-name conflict. Release candidate PR #47: source 4cba610 passed Node regression, Bun build and four-extension contracts. Version .34 is intended for the regenerated and verified JS/CSS/source map; do not install a source-only intermediate commit. Actual PC/mobile host verification remains open. Baseline and rollback: .33 f71caf9.

Verification: [809/809 tests, no failures or skips, synchronized bundle and identical rebuild](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46364378623), [regular regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46364378540), [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46364378536). Generated bundle commit b2aa1ec; CSS unchanged by this patch and reproduced byte-for-byte. The R07 prompt, Scene prompt and final writing test blobs match .33. Temporary branch-scoped build workflow removed before merging.

## Previous installable baseline — 2026-11-30, 9.4.0-ambasa.33

Base: `dd226cc` tracker no-details checkpoint recovery and PR #46. R07 remains the default after the three-model benchmark (78 collection calls and three NPC calls, reported USD 0). No model retest or default prompt replacement in this change. NPC management now selects an existing or named new destination, vector/keyword recall, reviewed source copies and optional historical-record split/update proposals. Original source records remain intact; only verified single-source Nexus copies suppress the corresponding original. Unresolved/AI-analyzed legacy directory originals are not silently disabled. Existing memory injection is a reviewed choice for Nexus, dedicated NPC and older Scenes, not an invisible reapplication of defaults. Workshop action locking follows the action lifetime; merge scans can select a smaller source scope, and stage-specific Korean errors preserve the original diagnostic in the console. Advanced controls are compact; mini-menu order is display, icon position, icon size, icon. Verify actual host behavior of the changed dialogs independently of the earlier PR #45 host acceptance. Do not change production data during verification. Rollback base: `dd226cc` source; .32 installable bundle `8ca0155`.

Verification: source `df24413ccd5cfd80e19dffb5d6732d5018536597`; synchronized JS, source map and CSS bundle `f61b5f5232bbf7408e182e144a3b2c502f79744f`. [804/804 tests, no failures or skips, Bun build and syntax](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46361673617), [four-extension contract regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46361673763), [verified bundle and identical rebuild](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46361673812). Manifest .33 now matches the generated files. The temporary write-enabled build workflow is removed. Earlier tracker and R07 decisions remain intact. The previous isolated host test was for the .32/#45 source plus tracker repair; the new #46 NPC and recall dialogs require fresh PC/mobile host acceptance, especially cancellation/reopening and reviewed source writes. No operating installation or user data was changed. New user-facing strings are verified in Korean; other locales may fall back to English until their translation is completed.

## 2026-11-30 — final host check and tracker checkpoint repair

Source baseline: PR #45 merge `63fdc5a9a3fad53ffcc44d4aefbae1bc71f83d0d`. Roll back to this commit if a retry repeats generation, advances past an unverified source, or overwrites an external edit. When the tracker reports no new details and its checkpoint write lacks acknowledgment, it verifies the loaded chat against the server. It acknowledges an exact stored checkpoint or retries the metadata write once against the unchanged snapshot. A conflict or repeated failure ends the operation with its own message. This path creates no lorebook entry and does not schedule another model request. Approved results that changed a book still use its durable receipt.

Rapid consecutive manual boundary commands intermittently hit SillyTavern's active-chat or metadata-write guard. That path remains a separate investigation.

R07 remains the built-in writing prompt. Three-model trials on synthetic source found that removing repetition reduced request size and sometimes improved in-story date accuracy. The shorter candidates also introduced avoidable event splitting or lost part of an open thread. Exact JSON, source, closure and Nexus evidence checks remain in place. The development Notion records the full prompts and trial evidence.

Historical installation baseline (before the .33 build above): the checked-in JS, CSS and manifest still belonged to 9.4.0-ambasa.32 (`8ca015576241252e1c4f8ec2f65ff453d6c3dcda`). The isolated host validation uses a fresh Bun build from development source. Publish matching generated artifacts and a manifest version together when preparing an installable release.

## 2026-11-30 — independent NPC records (.32)

Base and rollback: .31 / `b12a78f70d22831dad3167cd4c2b6877ab97d19c`. The existing source and UID stay intact during migration. Memory Workshop copies unambiguous individual NPC records into a verified dedicated World Info book and links it after approval. Protected entries, overlapping aliases, and the NPC Index are listed separately and remain intact. Scoped injection suppresses the matching original only while a viable copy is linked to the active story. Disabling the copy or removing the connection restores the original route. If a legacy undo or edit changed the source after migration, an unchanged copy does not override that source.

The optional NPC Side Prompt requests a single batch, uses exact source references and stable UID/name matches, and routes approved entries through the existing review and book write lanes. The legacy NPC Directory remains available where configured. Fresh collection edits use Core, Continuity and Anchor only. The contract is stored with new recovery records; legacy stored drafts and undo journals retain their original behavior. R07 remains the default writing layer. A/B/C trial outputs are comparative evidence, not part of the installation bundle.

## 2026-11-30 — optional branch books and advanced layout (.31 candidate)

Host acceptance follow-up: separate inherited Undo pointers from recovery markers owned by this chat. A stale inherited pointer does not gate ordinary collection. A live owner still protects shared books, and branch creation can select empty books without consuming or rewriting the parent's recovery. Provider failures display a localized connection message, including an HTTP status when supplied by the adapter. World Info read failures include a localized message, book name and HTTP status. Raw provider errors remain attached as causes for diagnosis. The experimental host uses a separate data root and no production installation is updated by this change.

Base .30 / 010528051cdce7592228ec27790986d0dbd0ebdc. User requested normal character-linked lorebook selection by default, optional two-radio branch copy/empty setup only, removal of forced linked-book confirmation/automatic-copy checkbox, vertical advanced controls, and auto-link moved under chat/memory management. Native lineage is not independent book ownership. Actual independent bindings and pending transactions preserve their protections; old shared decisions are not required and old auto-copy settings no longer trigger copying. Original mode and existing user data are unchanged. Local desktop/mobile acceptance and wider toast localization/NPC restructuring/model experiment are separate. Rollback baseline .30. Candidate requires regression, four-extension contracts, and generated bundle verification before release.

Verification: final source `13232624e3dbfd651ecfd3d06bcc7d59bde23fd6`; generated installation bundle `127aa5af140fe175aac4f497658d4bf9fd60c12c`. All 772 Node tests passed, zero failures/skips; Bun browser bundle and syntax check, identical rebuild, and four-extension contract regression passed. [Regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46344001101) / [bundle](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46344001105) / [contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46344001129). Korean locale now covers 95 additional keys for 100 collector error call sites and six legacy notifications. This is not a claim of total toast localization: dynamic provider/server errors and other Original-mode paths remain for host audit.

Status: PR #43 ready for local host acceptance; not merged to main, which remains .30. No installation, live model calls or user data writes were performed here. Verify the ordinary branch UI and persisted role changes in isolated desktop/mobile host, including existing independent branch bindings, old checkpoint/main_chat metadata, and parent undo markers inherited on a branch. Keep actual in-progress recovery protections: do not simply clear pending parent transactions in shared books. NPC removal/migration and NPC Side Prompt must be integrated and tested together as a separate data-safe change; do not remove the old path in this candidate before migration is available. Experimental A/B/C prompt comparisons are separate; do not replace the current default without acceptance.

## 2026-11-30 — linked branch continuation and Hide undo (.30)

Base `c7628f860f5340b1e7a508ff290d174f10dbddfc`. SillyTavern stores `main_chat` for both native branches and checkpoints. A branch or checkpoint with that parent marker shows character-linked books immediately. An explicit **Continue with linked lorebooks** confirmation records the choice in the current chat. Separate branch setup still verifies an exact saved tip before copying and retains its own Nexus, Memory and Side Prompt destinations. An independent branch with existing bindings keeps them. The linked-book option, confirmation, pending warning and help are available in all 11 translated locales.

The saved-tip check treats an implicit first swipe as equivalent to the same explicit swipe after SillyTavern opens a legacy chat. Actual alternative swipes and differences in message content still block copying.

Verified existing-book collections retain a manual undo journal even when automatic rollback is disabled. Hide rollback records the IDs actually hidden during that collection, verifies the saved message state, and preserves previously hidden IDs. An interrupted undo can resume. Trackers apply a 200-visible-message cap to each request. World Info scoping builds its branch ownership lookup once per pass. The AI connection wait clears its abort listener when each sleep settles and uses bounded backoff.

Host checks use isolated SillyTavern 1.19.1 with synthetic chats, Chrome 1280 px and 390 px, and a single mocked collection. The Hide run preserved the original message text, restored Nexus and Memory, and kept the already hidden source message hidden. Remaining audit items include cross-device writes, shared prompt library conflict handling, and deeper tracker and Original-mode runtime validation.

## 2026-11-30 — intuitive Sloth settings and canonical commands (.29)

Base .28 / 95468791528e88c95bbf896a2e2f1fff1ccdd925. Maintainer request: remove all five Sloth-only slash registrations, preserve the underlying action lane, mini menu and Original-mode behavior. Sloth-only canonical /stmb-set-highest -1 explicitly starts at message 0; none still clears only the manual override. Existing scripts using old names require migration (see SLASH_COMMAND_COMPATIBILITY.md).

Lorebook setup now folds chat-only and branch options into one closed section; branch setup displays a short status rather than a disabled chat override checkbox, with detailed explanation behind the existing i control. The independent-book guard is unchanged: no parent injection or writes in pending native branches, and no unsafe early-history copy. Advanced settings show four labeled groups with separators (AI, reminders, mini menu, chat and memory management). Reminder and tracker help explicitly state that automatic memory collection is not required. Sloth rollback label covers both manual and automatic undo; Hide/initial setup/new books/conflicts remain excluded until verified visibility restoration is separately implemented. No user data or actual settings changed; no new event, timer, or observer. All 11 locale files updated. Rollback: .28. Verification: initial 765/766 failed only on a legacy assertion expecting the removed alias; adjusted that test to check the canonical dispatch. [766/766 tests, Bun build, syntax and reproducible installation bundle](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46333661289), [regular regression](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46333661265), and [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46333661278) passed. Verified source 2a2f5d6 and generated bundle e7da942. Actual installed mobile/desktop behavior, exact user chat identity, real AI and Hide-aware undo remain unverified or outside scope. Temporary build workflow removed. Earlier stability audit remains open, not resolved by this UI patch.

## 2026-11-29 — latest verified collection undo (.27 candidate)

Base .26 / a23a7fd. Opt-in history and automatic tail-deletion rollback. Separate per-chat user file, bounded inverse entry changes (2 MiB) and whole-book SHA-256 before/after digests; prepared history before durable writes, ready only after verified receipt and existing-book Side Prompt writes. Manual Workshop undo, same-chat exact sources and roles, no pending paid draft, no later book/receipt changes; existing multi-book write lane and compensation. Persist undo intent before inverse writes for retry after receipt failure. First book creation, Hide, partial collection/recovery and new Side Prompt books/link changes are excluded; ambiguous/middle deletion and external edits remain review-only. Independent Side Prompt saves invalidate latest history. No new observer/listener/timer. Optional journal failure leaves valid memory and Side Prompt writes intact. Receipt-bound deletion proof and durable metadata are checked before forward writes, and all restored books are checked before restoring the receipt. Pending state is visible and localized. Actual PC/mobile host deletion timing and cross-device CAS remain unverified; do not release before regression and build.

## 2026-11-29 — Original 9.5 profile parity (9.4.0-ambasa.26)

Base .25 / 2670f02. Port upstream 9.5 stable profile-selection contract and tests. Original chat choice inherits global by default; explicit profile zero and deleted references are handled as upstream, without changing the independent Sloth collection/Workshop selection. Original consolidation snapshots capture the effective connection for direct, preview retry, queued and regeneration paths. Explicit Side Prompt profile/template overrides retain priority; original unoverridden Side Prompts inherit the chat choice. New help stays collapsed. No new persistent listener/observer/timer. [745/745 tests, Bun and syntax](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46273225827), [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46273225709) passed. Reused upstream translations for 11 non-English locales; [verified installation bundle and registration guard](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46273405233), generated commit 9adaa3b. Temporary workflow removed. Actual installed device and real model not tested. Previous main 2670f02; remaining durable undo, tracker, branch and template unification.

## 2026-11-29 — verified single-deletion source repair (9.4.0-ambasa.25 candidate)

Base main `8bf41264` / 9.4.0-ambasa.24. During the existing explicit Memory Workshop source repair, only a single exact deletion (same unique surviving objects and unchanged source fields, verified surviving-prefix fingerprint) can shift intact explicit Scene source references and collection receipt ranges. Overlapping, malformed, out-of-bounds and legacy-only entries keep the conservative archive path. SHA-256 surviving-prefix, cached exact-chat entry and receipt baselines are captured at the deletion event (up to 256 affected entries, otherwise conservative fallback); later entry edits/additions cannot inherit them. Shifted receipts require actual matching explicit collected Scene ranges. A per-entry rebase receipt makes retry after book-save/chat-receipt failure idempotent; an intervening edit/deletion or changed fingerprint disables the rebase. Existing text, UID, recall, other-chat entries and Original mode remain untouched. No new observer, listener, timer, AI call, or automatic memory deletion. Reviewed legacy ranges still require explicit current-chat confirmation. Nexus and Side Prompt semantic rollback, durable cross-book undo history and branch behavior remain separate. Verified source b61f3b4: [737/737, Bun build and syntax](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46271903354), [four-extension contracts](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46271903409). [One-time build](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46272086623) repeated 737/737 and emitted install bundle/map and candidate manifest in fbcbf06. MutationObserver 3→3, ResizeObserver 0→0, listeners 83→83, host events 22→22, intervals 0→0, timeouts 20→20 in changed runtime files. Temporary workflow removed. Actual installed PC/mobile and model tests remain unverified.

## 2026-11-29 — source range integrity, reminders and help (9.4.0-ambasa.24)

PR #37: shared cached coverage for optional visible-uncollected-message reminders (off by default, session-local deduplication). Existing mode/auto-link/injection explanatory text and the new reminder help are hidden until the existing info control is opened. Known source edits/swipes/deletions affecting tracked ranges quarantine those indices; collection and the boundary do not silently treat them as valid. In Memory Workshop, explicit reviewed repair preserves entry text, UIDs and recall, archives invalid numeric source associations and registers only user-verified current ranges. Automatic attempt checkpoint is reset on relevant source mutations. Nexus-only writes record a conservative source-through guard without fabricating collected Scene coverage. No automatic deletion or rollback of Nexus/Memory/Side Prompt text, no automatic middle-deletion reindex, no new observer/listener/timer registration. Known limitations: source conflict detection relies on the active chat's receipts and cached exact-chat book references, not a retrospective global scan; old unavailable provenance and semantic corrections still require review. [Verification/build](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46264307845); [four-extension integration](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46264202906). Actual PC/mobile and live model tests not performed. Remaining: verified multi-book transaction undo history and automatic rollback, safe exact index rebase, smart tracker and branch behavior, original 9.5 profile parity and complete side-template unification. Earlier entries below are historical.


## 2026-11-29 — examples, cancellation and profile choice (9.4.0-ambasa.23)

PR #36: explicit numeric example placeholders in both modes (Korean `예시)`, English fallback `Example)`), pending/active automatic Sloth collection cancellation via existing stop controls before durable save; optional chat-specific collection AI and separate Workshop AI (defaults: existing shared collection profile, Workshop inherits collection). Remembered profiles use stable keys; removed remembered Memory Books profile blocks collection instead of silently choosing another provider. Existing memory records, UID, Side Prompt inheritance, prompt content, layout and role semantics preserved. No added observer, listener or timer registrations. [Verification/build](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46261524898); [four-extension integration](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46261455970). Live PC/mobile and real-model smoke test not performed. Outstanding: actual safe multi-book rollback and source reindexing after edits/deletion; uncollected reminders, smart tracker, branch books, full original 9.5 profile parity and template-library consolidation. Do not claim those are implemented. Older entries below are historical.


## 2026-11-29 — canonical command compatibility (9.4.0-ambasa.22)

Current development baseline: PR #35, verified bundle `cb71fc8`. Existing Memory Books command names dispatch by the selected Original/Sloth mode; old Sloth names are compatibility aliases. Keep the five existing mini-menu actions, configured Side Prompt workflow and visible layout. The collector and boundary share the same receipt/legacy/reviewed-range policy. Boundary and macro reads reuse existing book/cache lifecycle paths; no new observer, listener, polling or timer registration. Side Prompt checkbox state and canonical on/off commands share configured character links. Existing named templates/sets retain argument and macro handling. No user memory or lorebook migration is performed.

Verification: [722 Node tests, Bun build and registration-count guard](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46257811876), [four-extension integration](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/46257764678). Build/checks are not a live SillyTavern desktop/mobile smoke test. Remaining: upstream 9.5 chat/consolidation profile stickiness; safe Sloth rollback requires verified two-book history, not the Original single-book deletion logic; reminders/tracker/branch behavior, automatic-operation cancellation and full legacy template-library integration need separate verification. Optional additions belong in advanced settings and default off if they change existing behavior. See SLASH_COMMAND_COMPATIBILITY.md. Older notes below are historical.


Project: [AmbasaS2/SillyTavern-MemoryBooks](https://github.com/AmbasaS2/SillyTavern-MemoryBooks), forked from [aikohanasaki/SillyTavern-MemoryBooks](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) v9.4.0 / `5a79f667` (AGPL-3.0).

## Current main status — 2026-11-27 (KST)

Published version: `9.4.0-ambasa.7`, display name **Memory Books (Sloth)**. [PR #22](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/22) moves Workshop below Advanced settings with compact icon actions; memory previews reuse WorldInfo Info's exact `lore-manager-translations.js` (cc78436, blob de1f4b1). The per-popup file lookup is lazy and read-only; original rendering does not await it. The selected original/translation is sanitized Markdown, with no new observer, timer, extra token counts, background rendering or data writes. UI-only [PR #21](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/21) groups the existing seven tools, aligns native disclosures and keeps only Lorebook setup initially open. No observer, timer, event listener or render function was added. The core runtime baseline is [PR #19 / 204d0db](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/204d0dbe762aaafef62dcd92d7a1b9965568c566), merged in [026698a](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/026698a473c43e00e6a858e09f3d909294d43937); merge tree matches the tested candidate. PR #21 changes presentation and labels only; the new bundles were built and verified. The final version/documentation commit does not alter these bundles. Install/update the existing fork from [AmbasaS2/SillyTavern-MemoryBooks](https://github.com/AmbasaS2/SillyTavern-MemoryBooks); do not install a second Memory Books alongside it.

- Sloth is for individual character chats; Original mode remains available and group chats use Original mode. Nexus/Memory are roles, not required filename prefixes.
- Single collection request per source chunk; optional review can add one request and Side Prompts are separate. Manual Hide is opt-in, automatic collection does not Hide. Recent three completed Scenes remain always on; earlier Scenes retain their full text in configured vector/keyword recall.
- Memory overview is read-only. The Memory Workshop drawer contains all maintenance actions. AI memory review and cleanup analyzes on request, displays suggested changes, and writes only explicitly selected and approved changes; Core-to-Anchor moves require acknowledgment of recall impact. Existing LT titles and internal role `lt` remain compatible with the public Anchor name.
- Preserve existing protected entries, original content, UIDs, recall settings, and recovery contracts. Targeted evidence guards and recoverable partial writes remain; two-book saves use compensating rollback rather than an atomic server transaction. Do not discard whole memories merely because a model's interpretation is imperfect.
- Verification: [657/657 Node tests and Bun build](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/45967046865), isolated ST 1.19.1 Chrome host checks (Korean/English, 390/1280px, light/dark), legacy/new Anchor compatibility, actual storage readback and rollback. No new model calls in the final host test. UI follow-up [658/658 Node tests, Bun and isolated Chrome](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/45971741986) passed narrow/wide Korean/English layout, initial disclosure state and native opening/closing with node identity preserved. The UI follow-up is not a fresh live ST host test. [PR #22 verification](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/actions/runs/45975063228): 662/662 Node tests, Bun and isolated Chrome compact-menu checks (Korean/English × 390/1280). Synthetic translation-path, one-read, fresh-hash/fallback and Markdown renderer tests passed. Actual installed translation files and latency were not tested. Rollback for this UI/reader update: 9aef091 (.6).
- Known limits: a valid closing quote does not establish semantic accuracy; omissions, attribution mistakes and incorrect emotional interpretations can still be saved. User's release gate is functional/data safety, not perfect model interpretation. Some host/role labels remain English in Korean UI. Actual RP retrieval and installed devices are not covered by the final isolated host verification.
- #20 remains a separate unadopted writing experiment; do not include it in this version or require repeated model runs. Pre-release rollback reference: `83223a6f700a12b2212f1d049056d2430793d7b7`. Back up existing user data before updating or downgrading; resolve pending recovery first, as older code may not understand newer recovery contracts.

### Taking over a manually maintained story

1. Numbered, active entries with a completed Scene and Result participate in recent-three rotation when a new Scene is saved. Existing content, source metadata, archived entries, Outlets, and disabled entries are preserved. Keyword rotation still requires older Scenes to have recall keywords.
2. In **Memory Workshop → Register previously summarized ranges**, enter the exact ranges that are already covered. Check the displayed endpoints before saving. The record is scoped to this chat and Nexus/Memory pair. A source edit inside a reviewed span requires reviewing or clearing the span again. Legacy numeric hints alone do not skip any messages.
3. Reuse the existing active Long-Term Memory, Scene Continuity, Status, LT, and NPC UIDs. Preserve their activation settings. Compare aliases and topic context before creating an entry. An explicit NPC alias or a qualified form of an existing name can block a duplicate without merging two existing entries.
4. A native chat rename carries the same per-chat role assignment forward. A native World Info rename can retarget Sloth role names and Side Prompt story links when the editor supplies a unique, exact copy followed by the removal of the old filename. An ambiguous copy cannot be used to infer a rename.
5. Model classification and proposed edits still require empirical comparison. A structurally valid Scene can be saved while an invalid Nexus change is skipped.

Historical development log follows. Do not treat its old draft-only, no-main, or not-implemented statements as present instructions.

---

## Historical development log — 2026-11-23 onward

The following text describes earlier development snapshots and is preserved for provenance.

### Previous main snapshot — 2026-11-27 (historical)

Reviewed source baseline: [main `0883ddc`](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/0883ddc24b3e689fe997a674ab98f63e938a3a63), manifest `9.4.0-ambasa.3`, display name **Sloth's Memory Books**. See [current bilingual guide](./readme.md). That snapshot already includes the Sloth workflow and compiled JS/CSS. The November 23 development-branch sections below are retained as historical records; their old branch names, release restrictions, tests, and incomplete-feature lists are **not** the current project state.

- **Purpose:** replace recurring manual chat/JSON memory updates inside SillyTavern, while keeping Original mode available. Sloth is for individual character chats; group chats use Original mode. Nexus and Memory are roles, not mandatory filename prefixes.
- **Current workflow:** one collection request per source chunk without range/plan approval. Optional review adds up to one request; optional Side Prompts remain separate. Manual Hide is opt-in; automatic collection does not Hide. See SLOTH_SINGLE_COLLECTION_EXPERIMENT.md.
- **Nexus:** reuse recognized existing combined Long-Term Memory/continuity and LT/NPC entries where possible; first setup may create separate Core Memory and Current Continuity entries. Preserve protected/disabled entries and special Outlets. Normal Nexus updates no longer require literal chat quotation receipts; structural checks and optimistic write/read-back remain. Two-book saves use compensating rollback, not an atomic server transaction.
- **Memory:** new collection uses causal event boundaries, Timeline / Scene / Result, source ranges and recent-three rotation. Older recall is vector or keyword by configuration. Jev retrieval belongs to the optional STLO fork, not this extension.
- **Verification history:** the November 26 side-prompt commit [`b010ca3`](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/b010ca3bc4fb87410f3cb6254fcf51c2d42a225b) was recorded as passing 543 Node tests and a Bun build. Earlier isolated browser tests and real-model trials are historical evidence, not a fresh test of this HEAD. Live installed-device behavior and semantic model accuracy are not guaranteed.

- **2026-11-27 recall UI:** injection settings default to collapsed; Nexus and Memory columns wrap according to panel width. Icon pickers choose each type independently. NPC collection remains enabled (legacy off falls back to the configured detail mode). Node tests 548/548 and Bun build passed; actual ST rendering and real-model comparison remain pending.

## Naming

- Full: **🦥 게으름뱅이 시스템**
- Short: **🦥 게으름뱅이**
- Icon-only in narrow UI: **🦥**
- World Info roles: **Nexus** (Core Memory, Current Continuity, LT, NPC and existing non-Scene entries) and **Memory** (complete Scene entries). These are roles, **not required filename prefixes**.

## Implemented in this development branch

### Role configuration and new-chat continuity

- The main popup has a scoped Sloth connection card with a clear Korean explanation and two role selectors.
- Detects **SillyTavern character-linked** World Info books: the primary `character.data.extensions.world` plus additional `world_info.charLore[].extraBooks`, matched by the character's avatar filename. It does **not** treat chat-only lorebook binding as a character book.
- Stores the user's role choice keyed by character avatar in extension settings `nexusCharacterRoles`, so the same roles resolve in a new chat without copying old chat processing markers or hiding new chat messages.
- Both Nexus and Memory roles must be configured with **different**, currently linked and existing books before Sloth collection starts. Missing/detached books fail closed, and unrelated characters never inherit these roles.
- Character avatar rename/deletion updates or removes the corresponding role settings. Existing single-book character locks, old chats and group behavior are not migrated or rewritten.
- The assigned **Memory** target overrides stale chat-bound and manual lorebook selection for memory collection. Assigned **Nexus** is the default target for non-Scene Side Prompt updates, while explicit custom Side Prompt targets remain supported if not the assigned Memory Scene book.
- Automatic summaries, reminders and auto-hide are suppressed when Sloth roles are active. Memory saves still require explicit preview approval.

### Per-chat AU lorebook overrides (2026-11-23 development slice)

- In an individual character chat with a stable chat filename, turn on **Use different lorebooks for this chat only** to override the character's default Nexus/Memory pair. The existing selectors then edit only that chat's pair; turn it off to restore the character defaults.
- The opt-in pair is stored in the nexusChatRoleOverrides extension setting under character:<avatar>:<chat-file>, not copied per-chat metadata. New and branched chats start with the character defaults rather than accidentally inheriting an AU. A queued job resolves the original chat key, even if another chat becomes active.
- Only existing character-linked books are eligible. A missing, detached or corrupt mapping blocks writes; different Nexus and Memory books remain mandatory. Group chats still use legacy behavior.
- Changing the pair is blocked after the chat has a Sloth collection receipt or legacy processed checkpoint; previously collected Scenes require a separate reviewed migration. New collection receipts also bind the saved pair, preventing external changes to the settings from silently redirecting later collections.
- Avatar file renames migrate the chat-key registry without replacing a conflicting record; deleting a character clears its old chat overrides.
- Added pure and routing regression tests, source/UI wiring checks, and translations for the new controls in non-English locales. Original user lorebooks, installed ST, main, and extension manifest are untouched. **Not live-tested**.

### Reviewed legacy Nexus migration (2026-11-23 development slice)

- Added an explicit **🦥 Review legacy Nexus migration** button in the same character role screen. This is **not** an automatic conversion and **not** an installed release.
- Examines the selected **Nexus** World Info for legacy Long-Term Memory (…), Scene Continuity (…) and Status entries, including the title shape present in the user-provided Remus/Catherine Core JSON. Refuses duplicate UIDs, duplicate source types, conflicting new titles, disabled originals, special Outlets and ambiguous structures; does not read source contents through an AI.
- Before any write, clones the full Nexus JSON and constructs a lossless proposal: Long-Term Memory text is copied verbatim into a new, always-on Core Memory entry, with its original insertion position/order; old Scene Continuity and Status texts are copied verbatim into source-labelled sections of a new, always-on Current Continuity. No unconfirmed lore, attribution, dates or current status is inferred. When there is no old status content, the migration does not invent a Current Continuity entry.
- Every original entry (including content, UID, STMB history, STLO/custom metadata, NPC/LT, Kinks, PanelAssets, and other Outlets) stays in the same Nexus file. Migrated original entries are marked as **disabled archives**, never deleted, to prevent double injection. A migration receipt on each new entry ties its source UIDs to the archived records; missing/invalid links fail closed. Old Side Prompt upserts in the Memory Books extension are blocked from recreating or overwriting archived legacy types. Existing Side Prompt templates themselves remain untouched and require separate reviewed redesign; not silently retargeted.
- Preview displays exact original and proposed new text. The user must explicitly approve after triggering a download of the full original JSON backup. Before writing, the server copy is freshly reloaded to reject stale edits; write is followed by server read-back. On a failed/uncertain write, an optimistic rollback restores the original only if the server still holds the staged version, otherwise warns that manual recovery from backup may be required.
- This slice is intentionally **Nexus-only**. The Memory World Info is read for safety but not written. **Old combined one-book Memory + Side Prompt + special Outlet layouts still require a separately designed, two-book UID/reference-preserving split**; they are detected and blocked. Neither already-existing split/merged Scene repair nor final semantic conversion of the verbatim Current Continuity sections is claimed as finished.
- Isolation tests cover known legacy title format, history preservation, source copy integrity, Outlet/UID conflicts, idempotency, blocked Side Prompt writes, optimistic save/read-back/recovery, UI wiring and localization. Actual running SillyTavern, STLO, lore-manager, browser popup and real content-quality tests remain unfinished.

### Reviewed mixed one-book Memory → Nexus / Memory split (2026-11-23 development slice)

- Implemented a second path behind the same explicit legacy-migration command. It detects an older combined Memory World Info containing both completed, numbered Scenes and non-Scene records (Long-Term Memory, Scene Continuity, Status, NPC Index, Kinks/PanelAssets and other existing entries). This path is separate from the earlier Nexus-only migration.
- Pure-policy preflight rejects duplicate entry UIDs, duplicate destination titles, existing conflicting new Core/Current entries, incomplete/un-numbered Scene structures, source metadata with unresolved cross-entry references, unsafe STLO root configuration and keyword-only recall without keys. **No file is changed when an unsupported structure is detected.**
- On isolated cloned books, copy each non-Scene source record into Nexus with its complete original entry snapshot (including the prior UID and all STMB history/custom metadata). Assign a new Nexus UID and preserve an explicit source→target UID map. Run the previous lossless Core/Current migration on the copied legacy source entries, leaving those old source records as disabled archives. Kinks, PanelAssets, NPC Index and other eligible non-Scene records keep their original conditions and Outlets. The original Memory book becomes Scene-only; the original Scene content, UID, source ranges and message history remain byte-identical, while recent-three activation/older recall flags are re-evaluated.
- The approval popup explicitly describes that the non-Scene records will be **removed from the old Memory file after being preserved in Nexus**, lists each moved original UID and new UID, previews new Core/Continuity bodies, reports Scene count/rotation changes, and triggers a full JSON backup of **both original books** before approval.
- Both books are freshly reloaded before write, then written/read back using the existing guarded two-book commit with best-effort compensating rollback. The server does not support a genuinely atomic two-book transaction; partial failures can require manual restore from the backup. No Hide, chat deletion or per-chat collection checkpoint changes.
- A structure-only sanitized fixture derived from the real previously supplied Remus/Lyra 24-entry example (20 Scenes + four Side Prompts, **no narrative content transferred**) exercised the code successfully: 20 Scenes remained, four non-Scenes moved, Core/Current created, recent three Scenes activated. This is a **schema-shape test**, not proof of correct interpretation of the actual roleplay or a tested installed extension.
- Still blocked or pending: original Memory books with complex STLO/canonical links, ambiguous or conflicting entries, AU-specific cross-book content deduplication, lossless reconstruction of advanced historical Side Prompt regeneration behavior after cross-book UID remapping, live STLO/lore-manager interoperability, actual PC/mobile runs, AI causal-quality testing and release review.

### Scene rotation (first integration)

- Keeps the latest three numbered, **completed** Scene entries constant/always-on. Older complete Scenes become vector-recalled, or keyword-recalled when existing keywords are present.
- Stages the change against a clone before the original World Info save. Failing validation/save does not modify the user's source book in memory.
- Rejects mixed/unnumbered/incomplete Scene structures and duplicates; preserves each entry's content, custom Outlets, STMB/STLO metadata, position and order.
- Legacy opt-in rotation for dedicated books named `Memory` or `Memory-...` remains for users who have not assigned character roles.

### UI and localization

- Sloth's new role settings use small, responsive **clean UI** cards scoped to `.stmb-popup`, ST theme colors and inherited font, with a single-column mobile layout. Existing Memory Books screens are still largely upstream and **not yet fully redesigned**.
- Labels follow the 🦥 naming convention; short mode and 3-Scene setting use 🦥 게으름뱅이.
- Translated new controls/explanations in Korean and supported non-English locale JSON; en*.json untouched per upstream AGENTS.md.

## Manual AI collector — development implementation (2026-11-23)

- In the main Memory Books popup, **🦥 Collect completed events** appears when this character has valid Nexus and Memory role assignments. It runs **only after a user click**. No background or automatic token-count trigger.
- nexusCollectorRuntime.js reads original, currently visible chat messages and determines the uncollected set from per-chat ledger, legacy checkpoint and already saved Memory source IDs; originating avatar, linked roles and source message fingerprint are checked after asynchronous AI operations and before writes.
- nexusCollectionAI.js reuses the existing Memory Books completion profile and ST provider, dividing large sources into evidence-only windows before the AI causal event plan. nexusCollectionPolicy.js checks **complete coverage**: each original source message belongs once to a completed event or a deferred unfinished incident. Noncontiguous causal source segments stay distinct from intervening independent events.
- First review offers editable Scene titles and exact source ranges, then validates the changed plan. After approval, Scene bodies are composed in Timeline → Scene → Result format. Existing Nexus is compared for exact-span changes, append-only additions or newly grounded entries. Kinks, PanelAssets, disabled items, custom Outlets and unrelated World Info are protected.
- Optional third AI omission audit is OFF by default. Enabling it uses an extra request and blocks storage on reported omissions or misattributions. Actual model calls and token cost may exceed the two logical phases.
- nexusCollectionPolicy.js stages isolated clones of both World Info JSONs, adds only completed Scenes, retains exact source segments without inventing one continuous STMB_start/end for discontiguous events, and rotates the latest three completed Scene entries.
- Second review displays the full Scene body and the before/after text of every Nexus edit. A combined JSON pre-commit backup download must be triggered as part of explicit final save approval. No automatic Hide. When all source is complete, only a candidate manual Hide endpoint is shown.
- nexusCollectionCommit.js acquires existing STMB lorebook write lanes, rereads both books from the SillyTavern server (optimistic conflict check), saves and rereads each, attempts reverse-order compensation on failure, repairs client cache where needed. **This is best-effort compensating rollback, NOT an atomic two-book server transaction**. Partial recovery is reported as unsafe rather than claiming success. Per-chat collected ledger changes only after verified success for both books.
- This is developer code, **not tested inside running SillyTavern**. AI model quality, actual browser popup flow, legacy data and STLO/lore-manager coexistence require live integration QA before any release.
- New modules: nexusCollectionPolicy.js, nexusCollectionAI.js, nexusCollectionCommit.js, nexusCollectorRuntime.js and their test files. Existing index.js, templates.js, style.css, localization, bundle and CSS build updated. No edits to manifest.json, main or installed user lorebooks.
- Baseline rollback point: feature branch commit 7e6b0ecd (before this collector slice).

## Still missing / blocked / unverified

- Two separately reviewed legacy migration paths now exist in developer code: Nexus-only and selected simple **mixed Memory→Nexus/Memory split**. Complex STLO and cross-entry references remain blocked. Actual SillyTavern verification and semantic subsection-aware Current Continuity conversion remain pending; collector still blocks unreviewed legacy input.
- AI-assisted merge or split of already saved Scene memories, preserving UID/source references.
- AU branch-copy policies for importing existing content between chats are still missing. Per-chat AU role overrides isolate selection, and the reviewed legacy combined-book splitter handles supported simple mixed layouts, but it does not merge histories from different AUs or reconcile advanced cross-book STLO/canonical references.
- Truly atomic two-book writes are not available over two independent SillyTavern World Info endpoints; compensation is best effort, not a database transaction.
- Long-chat provider quality evaluation and token handling, original user PC/mobile SillyTavern UI tests, STLO vector recall and lore-manager synchronization, whole-extension clean digital UI redesign.
- User-approved install/release and version/manifest adjustment or main merge.


## Testing and release safety

Run `node --check` on changed JS, `node --test` and `bun run build.ts`; commit both `index.build.js` + map and `style.build.css` after rebuilding. Node test failures present in unchanged upstream `stmbJobsProgress.test.js` are tracked separately from regressions in this fork.

No manifest/version bump, main merge, live lorebook write or new ZIP release before actual SillyTavern tests. For design decisions, source revision and work log see [Notion](https://app.notion.com/p/421a96b06fd4816b9778fe6a60046d54).


## 2026-11-23 · Current Continuity section-preserving updates (developer slice)

- Added a pure `nexusContinuitySections.js` policy and tests. Existing canonical Present Handoff / Active Threads / Knowledge Boundaries / Active Conditions headings are treated as immutable section boundaries, so one AI edit cannot delete a neighboring section or rewrite an unrelated preamble.
- Introduced a `continuity / append_section` AI-delta action targeting one named section instead of appending unrelated continuity facts to the document tail. A missing named section is appended with a canonical heading while retaining the original text exactly. Existing `replace_exact` can still patch verified text within one section, but generic Continuity `append`, multi-section rewrites and unstructured legacy replacement are rejected before staging writes.
- For migrated legacy Continuity, the `=== BEGIN/END ORIGINAL ... ===` source blocks must remain byte-for-byte unchanged; appending new named sections is allowed. New AI-generated Current Continuity entries must have at least one named section. This does NOT rewrite the historical archives, infer what happened afterward, or complete the separate semantic-conversion/review feature.
- AI delta instructions now request `append_section` and explicitly preserve old source blocks. Existing source, World Info metadata, user installation and character JSON remain untouched. Existing event planning, Scene rotation and two-book approval/backup/rollback code are not modified.
- Regression checks: targeted section tests plus all Node tests, Bun bundle, JS syntax, 26 locale JSON parsing and whitespace check. Expected pre-existing upstream failures: two `stmbJobsProgress.test.js` tests with `createViewSort is not defined`. **No real SillyTavern, provider, STLO or mobile integration QA**.
- Do not bump manifest/version, merge `main`, install over a user's ST, or claim this slice completes all Current Continuity semantic updates. Rollback commit: `9c00f9c4348df03178d48f166ffda29c0dcaf109` before this slice.

## 2026-11-23 · Two-Scene causal merge staging (developer-only, not UI-wired)

- Added `nexusSceneMerge.js` + tests. An explicitly selected pair of completed, numbered Scenes can be inspected and staged as one causal memory without changing the source World Info object. Causality is NOT inferred by this deterministic code; `sameCausalIncident` must be supplied only after a separate AI proposal and explicit user review.
- Enforces exactly two distinct UIDs, compatible stable source-chat identity (no cross-AU merge), valid non-overlapping provenance segments, no source overlap with independent Scenes, no missing/contradictory legacy ranges and no duplicate/incomplete entries. Root STLO, custom Outlets, groups, unknown canonical/cross-entry structures, disabled sources and previously merged Scenes fail closed. Nonstandard old records need a separate reviewed flow.
- Keeps the later Scene UID as the survivor, with a full exact snapshot of BOTH originals in `STMB_slothSceneMerge.sources`; earlier source UID remains as an unchanged-content, disabled archive with a versioned pointer to the survivor. All original UID, body, metadata, chat/source ranges and independent/intervening Scenes can be recovered. Source ranges remain discontiguous where required; no fictitious continuous `STMB_start/end` is invented. Existing keywords are retained and reviewed additions appended. The original input book is never mutated by staging.
- `planNexusSceneRotation` excludes ONLY well-formed, verifiably disabled merged-source archives from the recent-three calculation and vector/keyword recall; it rejects tampering and orphan history. Independent completed Scenes retain original text and provenance, while their activation flags may still rotate normally. Subsequent ordinary Scene collection can add another numbered Scene without re-enabling the archive.
- This slice is an internal **inspection/staging policy only**. It does not add an AI candidate finder, final human approval UI, World Info save endpoint, backup-download button or live migration operation. Do NOT present it as usable merge UI or a finished merge feature. Connecting this staging policy to the existing backup/review/optimistic-save machinery requires an independently reviewed workflow and actual SillyTavern QA.
- Validation: Node targeted tests and full suite, Bun bundle, source/compiled JS syntax and Git whitespace check. The two pre-existing `stmbJobsProgress.test.js` failures remain separate. Leave manifest/version/main and user's World Info untouched. Roll back this slice to `0f5e30dc39ceaaa3061e47a467dc890ca7d3d49d` if the isolated rotation archive handling regresses.


## 2026-11-23 · Manually reviewed existing Scene merge (development slice, NO release)

- Added 'nexusSceneMergeProposals.js' as a pure, source-book-only AI proposal boundary: enumerate completed Scene records **from the current saved chat/AU only**, reject invalid Memory history or oversized catalogs, verify each proposed pair's exact UID, causal explanation, specific saved-Scene evidence, same source chat, non-overlapping ranges, non-Scene/Outlet/canonical/STLO restrictions, and duplicate candidates. AI model suggestions do not grant permission to write.
- 'nexusCollectionAI.js': explicit button-only candidate analysis of *existing saved Scene bodies* and subsequent combined 'Timeline → Scene → Result' draft. This is **not** a cross-check against the original full chat, nor is AI causal correctness proven by source-shape tests. The model may return no safe candidates or fail closed.
- 'nexusCollectorRuntime.js' + 'index.js': explicit Sloth menu action with (1) causal candidate/evidence selection, (2) editable merged title and prose review, (3) final preview of the two original records and merged Scene, with required **complete original Memory JSON backup download + explicit approval**. No background trigger, automatic Hide, Nexus write, chat collection checkpoint edit, or live user-data mutation during development.
- Reuses the existing tested 'stageNexusSceneMerge' snapshot/archive+rotation planner, 'commitSlothNexusMigration' single-book optimistic write/read-back/conditional rollback (generic operation label, unchanged default legacy behavior), 'withStmbWriteLane', role and original chat checks. The earlier Scene is retained as a disabled full-history archive, later UID contains the merged result, and intervening independent Scenes remain intact. A competing World Info writer causes a fail-closed conflict; uncertain rollback is explicitly reported.
- Added 19 UI translation keys in 11 supported non-English locales, with en*.json, manifest.json, version and main deliberately unchanged. No broader UI redesign.
- Isolated VPS tests: **425 Node tests: 423 PASS, 2 pre-existing upstream FAIL** ('stmbJobsProgress.test.js' / 'createViewSort is not defined'). New candidate, UI wiring/translation, pre-existing archive and single-book commit tests pass; Bun browser bundle + sourcemap, JS syntax and Git diff whitespace check pass.
- Unverified release blockers: real ST chat/AI provider and permission flow, popup rendering/backup browser download, full original-chat comparison for merge quality, STLO/canonical complex references, concurrent Lore Manager editing, desktop/Termux/mobile. Keep PR #1 Draft. Do not change manifest/version, merge main or ship ZIP before field QA.
- Rollback point: db494b57291a0717907e880407608fcdf164fb08 on development branch, before this slice.


## 2026-11-23 · Grounded Nexus continuity updates + deferred-only collection (development slice, NO release)

### Observed defect and cause

- The manual collector sent the *generated completed Scene drafts* and Nexus entries to its AI delta planner, but did not show it the **original uncollected chat or deferred/ongoing incidents**. Current Continuity could therefore miss real continuing injuries, unresolved promises or newly disclosed secrets, and any returned delta was checked for exact text but not for original-chat citations.
- If the event planner returned **zero completed Scenes**, the collector exited immediately and never offered an explicitly reviewed Nexus-only current-state update, even when continuing conditions had source-backed changes.

### Narrow implementation

- Added 'nexusEditEvidence.js': verifies each Nexus delta's message ID, verbatim 8–400-character quote and specific reason against original source messages; Current Continuity 'replace_exact' also requires a stated observed resolution/correction/retraction or confirmed new information. A quote is evidence of what was said, **not proof that the model's inference is correct**. Unsupported/missing evidence fails closed. Does not modify World Info.
- 'nexusCollectionAI.js' now receives *the approved event/deferred classifications and original chat messages* when planning Nexus changes. For longer sources, it separately extracts source-quote-bearing evidence windows with exact-ID verification rather than dropping earlier or ongoing messages. Never invents closure merely because a window or date ended.
- 'nexusCollectorRuntime.js' shows each Nexus change with the reason and source quote(s) in the second approval screen, and includes their review receipts in the original JSON backup. When the event analysis finds no completed Scene, it can propose, preview, back up and explicitly approve an **isolated Nexus-only** change through the already-tested single-book optimistic commit/readback/conditional recovery path. It neither modifies Memory nor advances the per-chat Scene collection ledger or Hide boundary.
- 'nexusCollectionPolicy.js' refuses exact duplicate append content and no-op replacements to avoid repeated state accumulation. No rewriting of old legacy source blocks, side-prompt templates, canonical/STLO data, unrelated entries, manifest or main.
- Added 'nexusEditEvidence.test.js', 'nexusGroundedUpdateIntegration.test.js' and five small UI translation keys in each of 11 supported non-English locales. English source strings are included in UI JS; en*.json intentionally left untouched per upstream AGENTS.md.

### Verification, known limitations and rollback

- Isolated VPS Node suite: **435 tests, 433 PASS and the same two pre-existing upstream FAIL** in 'stmbJobsProgress.test.js' ('createViewSort is not defined'). Targeted source-evidence and Nexus-only mock-save tests PASS; JS syntax, Bun browser bundle and sourcemap, 26 locale JSON parse and Git whitespace checks PASS.
- Runtime still **not tested** on an actual SillyTavern Windows/Termux instance, real model responses, mobile popup or STLO/lore-manager simultaneous writes. Direct quotes are validated but model *interpretations* still require human review. Large model contexts and source windows can fail closed; no truncation or guaranteed two-request count. Legacy verbatim archive text has not been semantically restructured into canonical current state. Scene splitting, initial two-book creation and full clean UI remain pending.
- All changes are developer-branch only. No version/manifest bump, main merge, release ZIP or user World Info modification. Rollback point: **bb97c52b5b8c68aac1648a3054341c6e0114fa7d**.


## 2026-11-23 · One-time reviewed semantic Current Continuity reconstruction (development slice, NOT RELEASED)

### Defect and intended behavior

- Prior safe legacy migration copied old Scene Continuity/Status text verbatim into an always-on Current Continuity entry; old statements could therefore continue to be injected as if they were present facts. This new flow is **separate** from the original lossless migration; it never runs automatically.
- New explicit Sloth button: **Review old Current Continuity**. A migrated, unchanged legacy wrapper is a prerequisite. AI compares every verified old source UID with the currently visible original chat and proposes which assertions remain confirmed, and which are historical, resolved, superseded or unverified.
- Every newly active fact must cite both a short, **byte-exact quote from its old source entry** and an **exact current-chat message ID and quote**. Claiming resolution/supersession without a direct current-chat citation is rejected. If no facts are still corroborated, the original Current body is not modified. The system never infers recovery/completion from time or silence. Model judgment still requires user review.

### Changes and safety rails

- Pure module 'nexusLegacySemantic.js' inspects the original 'STMB_slothLegacySources' links and disabled archived original entries; verifies expected untouched '=== BEGIN/END ORIGINAL ... ===' wrappers; rejects pre-migration, manually modified, corrupted or previously reconciled Continuity. Validates model current/noncurrent classifications and source quotes. One-time staging replaces ONLY the active Current Continuity prose with named canonical Present Handoff / Active Threads / Knowledge Boundaries / Active Conditions sections that have current-chat evidence.
- The exact former active body is retained in the versioned 'STMB_slothContinuityReconciliation.originalContent' metadata; source UID/title/content snapshots and proposal evidence are retained too. All source entries themselves remain unchanged and disabled in the same Nexus file with **all** original metadata, including Side Prompt history, and every other NPC, Core, Outlet, Memory Scene and STLO structure is untouched. The prior active historical text is **not** silently erased: removing it from current injection is shown prominently in the approval popup and explicitly approved after a full original Nexus JSON backup. Idempotence and receipt tampering are checked.
- 'nexusCollectionAI.js' adds an explicit provider-only proposal using the existing evidence window helper, no writes. 'nexusCollectorRuntime.js' wires candidate generation, source-chat fingerprint and role checks after async steps, complete before/after and exclusion review, full backup download, single-book optimistic server conflict check/write/read-back/conditional compensation. No auto collection, Scene creation, Hide, collected-message ledger update or Nexus role switching.
- 'index.js' adds the manual review button; 'templates.js' adds one hint. 14 new locale keys translated across 11 non-English JSON files; en*.json untouched per upstream AGENTS.md. Existing Scene-merge UI test had overbroad slicing to the end of nexusCollectorRuntime.js, so its test scope was narrowed to its own function when a new export was appended; no change to merge runtime behavior.

### Validation and limitations

- Isolated VPS developer-clone Node full suite: **447 tests, 445 PASS / two pre-existing upstream FAIL**, both 'stmbJobsProgress.test.js / createViewSort is not defined'. New pure archive/ref validation, tamper and source-corroboration tests, simulated single-book commit/rollback and existing UI/translation and merge regression tests pass.
- Bun browser bundle and source map, JavaScript syntax, all 26 locale JSON parses, Git whitespace check PASS. Before remote write, compare GitHub Git tree SHA against tested staged tree SHA.
- This is an opt-in **high-impact content change** that requires explicit user review: old facts without CURRENT corroboration leave the active context (but survive in archived original entries, metadata and downloaded backup). Do not claim AI's semantic interpretation has been field-validated. Real Windows/Termux SillyTavern, model, provider, browser download/popup, mobile and STLO/lore-manager integration remain unverified. Complex altered legacy data is blocked. Already saved Scene splitting and full clean UI still pending.
- Change scope: development branch only. No manifest/version bump, main merge, ZIP publication, live user World Info or installation modification. Rollback point: '0c048d116e3a0944f2c5529a6ea3081525c3550b'.


## 2026-11-23 · Manually reviewed newest completed Scene split (developer-only; NOT a release)

### Scope and reason

- Previously implemented merge could join two saved completed Scenes, but the reverse operation was unavailable. A single existing Scene could contain independent finished causal incidents and remain indivisible for future recall.
- This first safe slice **ONLY splits the newest completed numbered Scene in a character's currently saved chat**, **ONLY when every original source message is visible** and source spans/UIDs are verifiable. This deliberate restriction prevents renumbering earlier Scenes or silently altering existing canonical/STLO references. Older Scenes, previously split/merged Scenes, advanced STLO root or cross-entry references, missing chat identity, hidden/blank original messages, ambiguous numbering and conflicting source spans are blocked. No claim of general legacy Scene splitting.

### Implementation

- Added 'nexusSceneSplitArchives.js': pure provenance range parser and archive-child link validator, including exact original full-record snapshot, no source message lost or assigned twice, archived original disabled and never re-enabled, and orphan/tampered metadata rejection.
- 'nexusSceneRotation.js' now validates this split history and excludes only intact split archives from the recent-3 activation/keyword-vector recall, while leaving existing merged-history logic intact. The old numbered Scene remains present as a disabled archive; new complete Scenes take fresh later sequence numbers and UIDs. Older Scene numbering and content are unchanged.
- 'nexusSceneSplit.js' inspects source history, selects **latest completed Scene only**, validates AI's 2-4 independently completed incidents with verbatim in-part current-chat evidence and exhaustive original message coverage (including discontiguous ranges), orders replacement Scenes by **actual final source message ID**, stages cloned Memory book and full source snapshot. Each new Scene uses Timeline / Scene / completed Result; existing source history and metadata remain preserved. No automatic Hide or collection-ledger changes.
- 'nexusCollectionAI.js' has a manual, read-only AI split analyzer that prefers NO SPLIT over an invented incident, rejects context beyond its safe untruncated budget, and reuses the existing Scene prose writer. The existing optional precision omission audit can be enabled to inspect proposed drafts before saving.
- 'nexusCollectorRuntime.js' and 'index.js' wire three explicit reviews: editable event titles/source ranges, editable completed Scene bodies, final original-and-new comparison + **full original Memory JSON download and explicit approval**. Commit reuses the existing Memory-only optimistic server reread/save/read-back/conditional rollback, chat fingerprint and role protection. Memory is the only written lorebook; Nexus, Side Prompts, characters, chat, Hide and collection receipts are untouched. New 16 UI translation keys in 11 non-English locales; no changes to en*.json or upstream manifest/version.
- New tests 'nexusSceneSplit.test.js' and 'nexusSceneSplitIntegration.test.js' cover untouched original provenance, out-of-order evidence, missing/duplicate/hidden/cross-AU messages, independent Scene preservation, rotation after later collection, keyword retrieval of older entries without archive reactivation, stale writer conflicts, failed-save rollback, manual UI and localization.

### Limitations, rollback and release

- Tests are against isolated developer-clone pure functions and simulated World Info reads/writes. **Not yet verified inside running SillyTavern** on Windows/Termux, desktop/mobile Popup or actual AI model. The original chat may already be hidden; those incidents are safely blocked until a separate, explicitly reviewed recovery path exists.
- The AI's semantic distinction between genuinely independent incidents remains a judgment requiring explicit human review. Exact quote/coverage checks do not prove that every unique character voice, habit or emotional nuance survived rewriting; the unchanged original is retained in the disabled entry and original JSON backup. This is a feature slice, not finished general Scene splitting.
- VPS isolation validation: **461 Node tests, 459 PASS, only two pre-existing upstream FAIL** (stmbJobsProgress.test.js / createViewSort is not defined). Bun browser bundle and source map, all changed JS syntax, 26 locale JSON parse, targeted split/merge/rotation/single-book rollback tests and Git whitespace check PASS. GitHub staged/remote tree SHA must match before publishing the development commit. Keep PR #1 Draft, never merge main or change manifest/version, create release ZIP or touch actual user World Info before real runtime QA. Rollback point: '0cd12a1e31121f17596a2046fde04d03fb6aceb0'.

## 2026-11-23 · Follow-up review after initial setup and bundled build (development only)

- **Baseline:** GitHub `feature/nexus-memory-rotation` at `c667b5856e5d69b3489125649861a1711dd678ed`, following `563f153` initial two-book setup. The VPS isolation worktree is separate from the prior worktree; no user's SillyTavern install, real lorebooks, chat, manifest, version or main branch is changed.
- **Regression corrected:** `nexusEditEvidence.test.js` still asserted that every empty Current Continuity replacement must fail. The newly approved `observed_resolution / observed_correction / explicit_retraction` retirement policy permits deletion of exactly one cited, fully ended line. Updated the test to require evidence and allowed supersession; added a section-level test proving unrelated Continuity sections, NPC and STMB history remain intact and partial-line removal is rejected.
- **New safety guard:** `fingerprintSlothChat` now captures both the originally selected source message values **and the entire chat length**. If another turn is added while the AI analyzes or the approval popup is open, the old candidate's current-state changes cannot be committed silently. The previous check only compared selected message IDs and missed appended turns. Added a regression test for this specific race; no content/metadata is changed by the check.
- **Checks:** Node suite 472/472 PASS in the VPS's independent copy, including the preceding source-only tests. Build artifact is regenerated with the repository's pinned Bun v1.3.2 build script, JS syntax checks and source-map provenance checks. Compilation/automatic tests are **not** a claim of actual SillyTavern desktop/Termux/mobile or model-quality validation.
- **Risks and scope:** The added chat-length fingerprint intentionally rejects a pending operation even if a new turn is unrelated; restart the reviewed operation instead of saving stale state. Semantic correctness of an AI-proposed retirement still requires the user's review. First-book creation and legacy references still need actual SillyTavern QA. Keep Draft PR, no installation, main merge, release or version bump. **Rollback target:** `c667b58`.

## 2026-11-23 · Reviewed collector UX, editable Nexus/Scene drafts, clean Sloth navigation (staging only)

- Starting from \`7e91111926dda2feec5466f16b75e2575746e399\` in a **separate VPS worktree** (\`/tmp/memorybooks-qa-sandbox-20261123\`); use current remote branch head when resuming rather than this snapshot if the branch has moved.
- The manual Sloth workflow now has an always-visible AI profile selector, short collection steps, character-linked Nexus/Memory roles and first-book/companion actions. Existing legacy Memory Books controls are retained under a collapsed original-tools section when Sloth is active. The original manual Create Memory footer buttons are not offered in Sloth mode to avoid sending the user down the wrong collection path; ordinary Memory Books mode is unchanged. UI inherits ST theme styles and supports narrow mobile width, with no global CSS or web fonts.
- During the **final reviewed collection save**, the user can now edit each approved Scene's title, full narrative and exactly five recall keywords, and can edit each proposed Nexus operation's replacement/append/create text and new detail keywords. New pure helper \`nexusCollectionReview.js\` validates the form shape and Scene output while keeping source ranges, operation kind/UID, original excerpt, reason and verified citations outside the editable surface. \`nexusCollectorRuntime.js\` restages **both entire candidate books from original snapshots** and reruns the existing grounded-evidence and Continuity boundary guards before backup/commit. Invalid edits reject saving; no partial book mutation occurs from a cancelled draft.
- Added \`nexusCollectionReview.test.js\` for editable text persistence, original source ranges, refusal of bad Scene shape/keys, preserved read-only Nexus evidence and special Outlet content, rejection of inserted headings, and UI wiring. Updated the pre-existing UI test to match the new computed Sloth setup state. Added seven translated interface keys to each of 11 non-English locales; \`en*.json\`, manifest, version, main, old data and all other extension assets remain unchanged.
- Isolated Node suite: **477/477 PASS**. Original Bun 1.3.2 build \`bun run build.ts\` PASS, JS syntax PASS, all 26 locales parse. Browser JS/CSS and external sourcemap rebuilt. These are compilation and automatic tests, **not** live SillyTavern/PC/mobile/model/World Info/STLO/lore-manager integration acceptance.
- Remaining before release: actual isolated SillyTavern UI + mobile functional run for new collection setup, missing-book companion, long chats, review/title edits, backup, server writes/reads and conflict recovery; AI causality/attribution quality against real original chats; vector/keyword/Outlet/STLO/lore-manager interactions; legacy merged/split histories. Keep Draft PR, no install/main/manifest/version/release. **Rollback**: \`7e91111\`.


## 2026-11-25 · Remove mandatory Nexus quotation receipts; retain structural safeguards

- Baseline: `bc1d007e75252e49b0d865613c13b2e7367218d8`. User requested removal of mandatory literal chat citations for normal Nexus collection. Remove the reason/evidence output requirement, per-edit source-quote gate and literal NPC-name proof gate. The original chat still guides the model; keep the exact existing-span, UID, role, duplicate, section, protected-entry, chat-origin and save/rollback safeguards. Whole-line retirement still requires an explicit resolution/correction/retraction classification; no quotation receipt. Existing stored memories are unchanged.
- Keep independent Scene/event range and legacy reconciliation evidence checks; those are not the ordinary Nexus update gate. No added model call, observer, timer or redraw path.
- Fix invalid UID coercion (null/blank/boolean/array must not become UID 0). Index original Scene entries by UID once instead of scanning all records for each rotation.
- Node regression suite: 542 passing in isolation (obsolete quote-gate tests removed/replaced); rebuild browser bundle and source map with Bun 1.3.2. Real model responses, installed SillyTavern/Termux/iOS and long-running RP not exercised. Rollback: restore previous code and bundled output; preserve all user data.


## Reader-facing Side Prompt examples (2026-11-26)

Diary is unchanged. NPC Directory and Memorable Quotes are optional built-ins, with no injection by default. Existing independent always-on, vector, keyword and no-injection paths apply to built-ins and custom presets. Quotes require original chat messages; no reconstruction from summaries. Nexus collection is unchanged. Existing destinations, review and save routes are reused.


## 2026-11-30 — stability and Korean UI candidate (unreleased)

- Base .32 / 8ca0155; no changes to the writing prompt, NPC contracts, installed bundle, manifest, or user data.
- Original side-prompt previews require explicit approval. Interval tracker captures the origin before async lookups, validates selected messages before generation/preview and inside the lorebook write lane, and compiles hidden messages without changing visibility. Queued job execution retains the existing contract; persisted/remote source validation remains open.
- Korean preview/source-change notices and localized interval request/save failures. Avoid idle rename-check timers, pending-progress scheduling with no pending records, and floating Clip updates outside chat.
- Source-only candidate; regression tests added. CI, verified bundle, and isolated host verification required before merge. Cross-device writes, shared prompt-library serialization, remaining localization and profiling are open.


## 2026-11-30 — advanced settings and workshop consent (candidate)

- Compact the four advanced groups; move composer picker below position and size, expose chat-specific profile and retained Hide-count help; preserve original inputs and settings handlers. Korean UI uses formal endings. Scope CSS to the advanced group.
- Scene merge now asks before starting the AI analysis; existing selection/backup/final save approval remains. NPC migration confirmation shows source/destination and item counts, with folded lists. No automatic execution added.
- Existing R07, model request behavior outside merge consent, user data, and manifest unchanged. Real Chrome layout/host approval regression still required.

## 2026-11-30 — follow-up candidates (unreleased)

- Advanced layout and merge consent: 99c8fd7, multilingual consent coverage restored at e92ae22. The initial locale key-count regression was corrected. Korean product copy uses formal phrasing for the revised UI and runtime paths; other legacy surfaces still require a full audit.
- Shared Side Prompt library: 758b011. Legacy locally stored custom definitions appear in a collapsed disclosure listing names; migration is optional and confirmed. Restore built-in writing is separate, above cards, preserving execution settings, custom definitions and records. Independent snapshots, serialized writes and preflight/read-back checks reject stale files; same-origin Web Locks are used when available. This is not an atomic cross-device transaction.
- Existing NPC book adoption: bffbb1f. Optional lorebook selector after Nexus/Memory and NPC side card use a shared reviewed binding action. Recognized NPC titles are suggested; ordinary titles require explicit selection and name confirmation. Managed records keep original UID, text, keys and flags. Unselected entries stay untouched. Foreign/other-role destinations are rejected; binding changes require approval. Identical Nexus originals can be matched by exact body and identity, not inferred. Existing migration stays conservative for nonidentical records; review conflicts manually. Node and four-extension CI passed on bffbb1f; latest source changes still need CI and isolated host verification.
- Writing benchmark fixtures: experiments/writing/B.json, B2.json, B3.json and README.md. R07 is unchanged. No real model calls, default change, operational data writes or deployment.

## 2026-11-30 — Original queued tracker and approval hardening

- Queue snapshots carry hashed bounded source, original chat identity and previous-record proof. Verify saved chat before generation, before review and inside the write lane, including current live source if open. Re-read the target book and reject stale or unsaved local editor data; protect managed Sloth books. Deduplicate active tracker jobs by chat and stream; serialize interval evaluation per chat. Original interval cap takes the oldest eligible source, not a tail that would discard prior messages. Missing last-message metadata no longer becomes zero.
- Single/batch Original queued Side Prompt approvals must explicitly accept; failed/missing/cancelled approvals never save, and blank edited output is rejected. No automatic model retry was added. Tests cover bounded backlog, stored-source proof, approval gates and target proof. Source-level candidate pending CI and actual ST host checks; no claims of cross-device CAS.

## 2026-11-30 — Sloth tracker checkpoint recovery candidate

- Before writing an approved tracker result, persist a pending-save marker with the actual destination and exact reviewed bound. Store a receipt alongside the approved lorebook entry changes, including the source fingerprint and changed-entry proofs. On the next completed reply (even when the next interval is not due), repair a verified tracker checkpoint without another model request. If the old book is unchanged, clear only the pending-save marker; if its receipt or destination cannot be verified, stop and show a Korean recovery warning. No Scene coverage or Hide writes. Existing v1 checkpoints are still accepted. A failed no-details checkpoint has no lorebook receipt and can still require retry. A manual rename/deletion during a pending save may require explicit review/reset. No cross-device CAS guarantee.
- Added pure recovery tests and visible blocked-checkpoint notices. Actual host fault-injection and persistent read-back must still be verified. No model calls or operating data changes. R07 remains the default.

## 2026-11-30 — final experiment preparation and tracker link recovery

- Tracker recovery also verifies an already-approved automatic book link before advancing checked coverage. Existing explicit side destinations are unchanged.
- B/B2/B3 import files use the R07 writing wrapper. Offline benchmark assembly reads the exact production prompt-building block and generates requests without calling a provider or loading ST. Three synthetic cases and a checked shared-wrapper regression are included. R07 is unchanged. The old benchmark cases can be reused without rewriting their source. This is not a model quality verdict.

## 2026-12-04 — Running SillyTavern regression: legacy swipe defaults

- Baseline main: `1fdb4ebcd973ae2160d9ded3ceaf0e3f7f7895f4`. Version/manifest unchanged. Actual host: isolated SillyTavern 1.19.1 (`82b64a45c34facbc98ff4b9f33c067d3ccab6a17`), Chrome headless at 390x844 and 1280x900, synthetic character/chat, real host Popup UI and persisted chat/lorebook files. Only the AI endpoint was mocked; no user data or paid requests.
- Reproduced on baseline: loading old messages populates missing default swipe fields in browser memory without immediately saving the chat. The full stored/live snapshot guard then incorrectly rejects a valid collection before the AI request. Read normalization now supplies only those missing deterministic defaults for the active chat, never copies live swipe content or replaces an existing stored field. Actual external swipe edits remain conflicts. No polling, added requests, new persistence or relaxed source guards.
- Runtime regression: initial collection, translated preview, cancel/continue, confirmed discard, first role-book creation/link, exact Hide/receipt, success toast; Nexus cleanup with translated review and exact undo; collection undo restores original visibility; standalone side translated preview/cancel/save and unchanged Hide; existing paired collection with original-language toggle; malformed AI response leaves disk unchanged, no automatic retry; compression, merge, split and each Workshop undo. Actual server JSON compared before/after. Three successful browser runs, 17 mocked calls total, zero unexpected provider calls or uncaught page errors. Source regression exercises host-generated defaults and genuine external swipe changes.
- This does not certify actual NanoGPT/model output quality, the user's installed ST/Safari environment, other extensions, every automatic tracker path, arbitrary legacy archives or concurrent multi-device edits. The fixture and test host are isolated. Rollback: restore baseline code and its matching bundle; no user-data migration is needed.
