# Original command compatibility — candidate, 2026-11-29

Base: 68a0270ac56fd1a3c6f319bfb832946cad0f305e (9.4.0-ambasa.21). Upstream 9.5.0 registers 13 commands. The existing public command names, arguments and string return contracts must remain usable; Sloth aliases remain for existing Quick Replies. The mini menu is a UI for the same runtime, not a separate implementation. Original mode and group chats keep their own original behavior.

| Original command | Sloth action |
| --- | --- |
| /nextmemory | Collect uncollected messages using the existing Sloth collector |
| /scenememory X-Y | Collect the explicit range without asking for the range again |
| /creatememory | Collect the marked range through the same action |
| /stmb-highest | String checkpoint from the same contiguous receipt resolver as the visible boundary; a valid manually chosen start is considered only for command queries |
| /stmb-set-highest N | Set first eligible message to N+1, including a future next message; never fabricate collected ranges |
| /stmb-set-highest none | Clear only the manual override, preserving actual collection receipts |
| /stmb-catchup | Sequential explicit chunks; no additional range confirmations or automatic paid retries; require both configured books and no interactive Sloth Side Prompts; stop on incomplete, failed or uncertain save |
| /stmb-stop | Cancel existing STMB generation and the shared Sloth manual action when it is not saving |
| /memory-assist | Resolve the non-Scene report and Clips to the assigned Nexus book |
| /sideprompt | Empty or range opens the existing Sloth picker; a configured Sloth preset name selects that preset; legacy named templates retain their original arguments and protected role routing | 
| /sideprompt-set, /sideprompt-macroset | Original template/set arguments and macros, with protected role routing |
| /sideprompt-on, /sideprompt-off | Existing Sloth preset names and `all` use the same configured-character links as the settings checkboxes; legacy named templates retain their original behavior |

The canonical /sideprompt command now opens the Sloth picker with empty/range input and routes configured preset names to the existing reviewed output. /sloth-side-refresh remains a compatibility alias. /sloth-collect, /sloth-collect-range, /sloth-set-start and /sloth-clear-start call the same action lane as the equivalent Original commands. Direct command arguments do not open a redundant range/start input popup; menu actions without arguments still do.

The collector and boundary share receipt/legacy/reviewed coverage readers. The display reuses the host's cached Memory book, refreshed through existing lifecycle paths, and remains a display of actual evidence, not a manually advanced start. A manual future boundary is anchored to the preceding existing message. Catch-up follows the Sloth visible-source and completed-event policy; the collector may legitimately leave incomplete source pending, so a partial receipt is never treated as a successful chunk. Original-mode settings, actual memory contents, book identities, source metadata, and existing verified receipts are not migrated or overwritten by this change.

No new MutationObserver, event subscription, idle timer, DOM polling, or background lorebook read. New work is triggered only by existing command/action invocations. Existing menu listeners and progress subscription are reused.

Release gates: Node tests, Bun bundle build, original and Sloth runtime checks with real SillyTavern on desktop/mobile; verify group chats, Quick Reply execution, named Side Prompt and queued Memory Assistance writes, chat switches, batch cancel/partial saves, and legacy/manual receipt compatibility. The source candidate is not a released build. Remaining wider audit: upstream 9.5 profile changes, mode-safe auto rollback, reminders/tracker, branch books, and automatic-operation cancellation. Do not silently wire deletion or rollback to Original's single-book implementation.
