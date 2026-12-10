<!--
Copyright (C) 2024–2026 Aiko Hanasaki
SPDX-License-Identifier: AGPL-3.0-only
-->

<a id="-memory-books-sloth"></a>
<a id="english"></a>

# 📕 Memory Books (Sloth)

Based on [Memory Books by Aiko Hanasaki](https://github.com/aikohanasaki/SillyTavern-MemoryBooks).

[한국어 안내 ↓](#korean) / [Four-extension guide](docs/four-extensions-guide.md) / [Original guide](./Start_Here.md)

## 📥 Install Memory Books (Sloth)

[GitHub download](https://github.com/AmbasaS2/SillyTavern-MemoryBooks)

```txt
https://github.com/AmbasaS2/SillyTavern-MemoryBooks
```

The fork uses the same internal identifier as Original Memory Books.<br />
Remove the original extension before installing the fork.<br />
Do not run the two extensions together!

Back up your chats, lorebooks and settings first.<br />
In SillyTavern, open Install extension, paste the URL, install and reload.

## Who is this extension for? ✍️(◔◡◔)

- 🧠 Anyone who remembers yesterday better than their character does
- 🦥 Anyone too lazy to select, summarize and save every event, then organize key facts and characters manually
- 📕 Anyone tired of losing important details when memories are repeatedly merged and compressed
- 🧭 Anyone who wants the current state and past events in separate lorebooks
- 📔 Anyone praying for the AI to collect character diaries or memorable quotes in a lorebook
- 🧹 Anyone waiting forever for someone to clean up duplicate or inconsistent memories

## ⚡ Quick start

**Once:**<br />
Prepare Nexus and Memory → choose the collection AI → choose how older memories are recalled!<br />If you don't have the books yet, create them when saving your first collection.

**Everyday:**<br />
RP → Memory Books icon next to the chat input → Collect memories → review and save → back to RP!

<img src="assets/readme/notion-guide/en/01-workflow.svg" width="480" alt="RP, collect memories, return to RP" />

Older memories keep their full text; only their recall mode changes.<br />
Use SillyTavern's native recall or Jev in Lorebook Ordering (the STLO fork) to retrieve the memories you need.

## 📖 User guide

## ① Choose the usage mode and set up lorebooks

### 1. Choose the usage mode

Individual character chat → Extensions → Memory Books → **Mode dropdown → For Sloth**.

<img src="assets/readme/notion-guide/en/02-mode.svg" width="480" alt="Usage mode and Sloth home" />

- **For Sloth (default for 1:1):** the dedicated Sloth mode
- **Original Memory Books:** choose this to use the original features

The actual mode label in the extension is "For 게으름뱅이".<br />
Switching tabs does not switch usage mode.<br />
Group chats use Original Memory Books.

### 2. Choose two lorebooks

Under Lorebook setup, assign two different books to Nexus and Memory.<br />If you don't have the books yet, they can be created on your first approved save.<br />If you only want diaries or memorable quotes, you can skip the two memory books.

<img src="assets/readme/notion-guide/en/03-lorebooks.svg" width="480" alt="Nexus and Memory lorebook setup" />

#### 🧭 Nexus: Who are we now?

Key facts, relationships, current state, lasting memories and NPCs.

#### 📕 Memory: How did we get here?

The day you first met, the day you argued, the day you made up.<br />
Each completed event has its own record.

For example, if you reconcile today, that becomes part of your current relationship.<br />
Yesterday's argument remains an event in Memory.

- Name the books however you like!<br />If you have no books yet, they are created on the first successful collection as Nexus - Character and Memory - Character.<br />A shared numeric suffix is added only if a name is taken.
- If you have only one book, create the missing one.
- For different AUs, go to Advanced settings → Chat-specific books / branches → assign separate lorebooks for this chat.<br />SillyTavern branches share the character's existing books by default.<br />For separate memories, choose Copy parent lorebooks or Start with empty lorebooks in the branch lorebook settings.<br />Copying the parent books is available only at the identical saved parent tip.<br />Check ⓘ for detailed conditions.

<details>
<summary><b>💡 Already have lorebooks you worked hard to organize?</b></summary>

Back up the originals and check which books are linked to the current chat and character.<br />
Register previously summarized source ranges under Memory Workshop → Register ranges to skip.<br />
Old STMB_start/end metadata alone does not prove successful collection or eligibility for recent-Scene rotation.<br />
Changing books after collecting memories may require a separate migration review.

</details>

### 3. Choose the collection AI

Collection settings → **Collection AI** → select a connection profile.

<img src="assets/readme/notion-guide/en/04-collection-ai.svg" width="480" alt="Collection AI settings" />

Use a SillyTavern connection profile or a Memory Books AI profile.<br />
You can choose different AIs for RP and memory collection.<br />
A separate collection profile is recommended.

**Start with the Default prompt!**<br />Collection settings → Summary prompts → choose and save a preset.<br />Choose Dense for more dialogue and emotional detail, or Compact or Essential for shorter memories.

<img src="assets/readme/notion-guide/en/26-summary-presets.svg" width="480" alt="Summary prompt presets" />

| Preset | Memory body maximum (prompt) |
| --- | ---: |
| Default (no length limit) | None |
| Dense (target 520 words) | 520 words |
| Compact (target 320 words) | 320 words |
| Essential (target 170 words) | 170 words |

The prompted maximum counts Timeline, Scene and Result together for each completed memory, in English words.<br />
Titles, keywords and Nexus updates are outside this budget.<br />
Simple events can be shorter.<br />
Exceeding the target does not truncate text, fail collection or trigger another AI request.

<details>
<summary>✍️ Prompts and summary review (optional)</summary>

- Review and retry summaries: off by default.<br />It checks for major omissions or distortions and may add one AI request.
- Summary review AI: choose it under Advanced settings → AI settings.<br />Use collection AI is the default; you can select a separate profile.<br />Changing the review AI does not change the initial collection AI.
- Custom prompts can be used as usual.
- Prompt library: view, copy, edit, save, rename, import and export compatible JSON.

</details>

### 4. Injection settings

Lorebook setup → **Injection settings**.<br />
The defaults are a good starting point!

<img src="assets/readme/notion-guide/en/05-injection.svg" width="480" alt="Injection settings" />

#### Nexus: Four kinds of essential memories

- **🔵 Core Memory:** facts and relationships that should always be known
- **🔵 Current Continuity:** the current situation and ongoing matters
- **Anchor (legacy LT):** individual lasting memories to recall when needed
- **NPC:** memories organized by person

Core and Current Continuity are always on by default.<br />
Core keeps facts that should stay known; Current keeps the latest situation and unresolved matters.<br />
Detailed memories can move to Anchors when useful. Anchors and NPCs use on-demand recall (normally Vector). You can choose the injection mode of each role.

<details>
<summary>Memory length targets</summary>

Core targets about 400–600 English words in total; Current targets about 200–350. Anchors follow the topic.<br />
These flexible targets are independent of the Scene preset. Existing collection requests consolidate repetition and preserve independently recallable details in Anchors where appropriate, without additional AI calls or forced trimming. Details that cannot be preserved safely elsewhere stay in their original memory.

</details>

#### Memory: Even old event records keep their full text!

🔵 Latest 3 completed Scenes: always on by default

Older Scenes: Vector or Keywords

If there are fewer than three completed Scenes, all are always on by default.<br />Manual injection choices in World Info or Memory Workshop take priority.

<details>
<summary>💡 Changing recall modes</summary>

Set up SillyTavern Vector Storage for vector recall.<br />
Nexus settings apply to new entries; use ④ Memory Workshop to change existing entries.<br />Changes made in the Workshop or World Info persist through later collections.<br />
Automatic rotation applies to memories without a manual choice.

</details>

---

## ② Collect memories

Select **Collect memories** from the Memory Books icon next to the chat input, or use **Collect memories** on the Sloth home screen.

Or enter this command in the chat input!

```txt
/nextmemory
```

1. Check the source range, destination, collection AI, summary prompt and Hide settings. Add a one-time request if needed, then start.
2. When the AI finishes, review the new Scenes and Nexus changes. Scroll through longer lists or use Translate / Original to read them.
3. Select **Save** if you're satisfied, or **Cancel** to close the review without saving or hiding messages.

**Hide:** Hide the messages saved as memories from the RP AI (on by default). This does not delete chat messages.<br />
**Remaining in range:** messages in the selected range not yet saved as memories. This is separate from Hide.

Completed events → saved to Memory

New facts and current state → Nexus updates

Unfinished events stay in the chat.<br />
If collection fails, Memory Books shows the reason and offers a new collection request.

### 🦥 Memory Books mini menu next to the chat input

Tap the collection icon next to the input to access five actions without opening the Extensions menu.

<img src="assets/readme/notion-guide/en/06-mini-menu.svg" width="480" alt="Ready mini menu" />

*Ready mini menu*

<img src="assets/readme/notion-guide/en/07-mini-menu-working.svg" width="480" alt="Mini menu during collection" />

*Mini menu during collection*

- **Collect memories:** check the source range, message count and save settings, and enter a one-time request if needed.<br />The AI identifies completed events in uncollected messages and leaves ongoing events for the next collection.<br />Command: `/nextmemory`
Long ordinary or range collections automatically use smaller source windows before hitting the context limit. If the provider explicitly rejects a window for context size, only that window is reduced. Drafts are combined for final review. Unclassified message ranges are shown separately and remain uncollected; unfinished incidents remain pending. If even a single message plus required context cannot fit, the operation stops without saving. Optional summary review can also split its draft groups without regenerating memories.

- **Collect a range:** to collect a specific event, enter a message range (e.g. 120-145) or use the marked scene.<br />Already collected messages are skipped.<br />Command: `/scenememory 120-145`

<img src="assets/readme/notion-guide/en/08-collection-dialog.svg" width="480" alt="Collection settings dialog" />

*Collection settings*

<img src="assets/readme/notion-guide/en/09-range-dialog.svg" width="480" alt="Collect a range dialog" />

*Range collection settings*

<img src="assets/readme/notion-guide/en/10-collection-progress.svg" width="480" alt="Collection progress" />

*Preparing source: closes before the AI request*

<img src="assets/readme/notion-guide/en/11-collection-result.svg" width="480" alt="Review collected memories" />

*Review collected memories*

*Read-only collection review. Automatic collection saves without this confirmation.*

- **Side Prompts:** run only the prompts you've configured, such as a diary or memorable quotes.<br />Select a chat message range (or a saved Scene, if available) → check the prompts to run → review and edit the drafts → save selected drafts.<br />Cancellation requires confirmation; successful saves show one notification.<br />**(View translation / View original lets you inspect a translated draft too!)**<br />The home screen, mini menu and Side Prompts settings all open the same selection dialog.<br />Choose any configured prompt for this run, even if its collection checkbox is off.<br />After confirmation the settings close and the shared mini-menu/chat-top-bar progress is shown; the draft review opens when ready.<br />Command: `/sideprompt 120-145`

<img src="assets/readme/notion-guide/en/12-mini-side-prompts.svg" width="480" alt="Choose Side Prompts" />

<img src="assets/readme/notion-guide/en/14-side-prompt-draft.svg" width="480" alt="Review Side Prompt drafts" />

*Review Side Prompt drafts*

**Want to start partway through a chat?**

- **Set collection start:** enter 120 to start future normal collections at message 120.<br />Earlier messages are not marked as collected or hidden.<br />Command: `/stmb-set-highest 119`
- **Clear collection start:** clears only the manually set start.<br />Existing memories and actual collection records remain intact.<br />Command: `/stmb-set-highest none`

<details>
<summary>Original Memory Books commands?</summary>

The same commands are used in both modes and follow the selected usage mode.<br />
`/stmb-set-highest N` means collection starts at N+1, so enter 119 to start from message 120.<br />
To explicitly start at message 0, use `/stmb-set-highest -1`.<br />To clear the start, use `/stmb-set-highest none`.<br />
In Sloth mode, `/sideprompt` opens the configured prompt picker; existing named templates and sets keep their original arguments.

</details>

<img src="assets/readme/notion-guide/en/15-collection-start.svg" width="480" alt="Set and clear collection start" />

The preparation view closes before the AI request; use the chat top bar or mini menu to check progress.<br />You can cancel from the mini menu before saving starts.<br />
Review the saved Scenes and Nexus updates in the result view, then close it.<br />
You can also read saved memories in Lorebook Manager.

To register source ranges that you've already summarized, use ④ Memory Workshop → Register ranges to skip rather than setting a collection start.

<details>
<summary>💡 How does collection work?</summary>

By default, there is one AI request per source chunk.<br />
It uses uncollected source messages, eligible Nexus bodies, character information and the latest three completed Scene titles and Results.<br />
Collection context is separate from RP injection.<br />
Eligible Nexus memories with injection disabled can still be read and updated, with their injection settings preserved.<br />
Protected and archived entries are excluded.<br />
Older Scene bodies are not sent in full.<br />
Long conversations are divided into chunks; input that cannot be handled safely may stop rather than be silently truncated.<br />
Optional review can add a request.<br />
Manual collection offers a review with Save or Cancel.<br />
There is no separate plan-approval or ordinary collection body-edit step.<br />
AI can misjudge event boundaries or details, so check important memories.

</details>

---

## ③ Automatic collection and Side Prompts (only if you need them!)

### ⏰ Automatic collection

Turn on automatic collection → choose a token or message interval.

- **Automatic collection** (default: off)
- **Tokens** (default: 50,000)
- **Messages** (default: 50)

When both memory books are linked and the configured amount accumulates, collection runs after the reply finishes.<br />
Hide after collection and the number of recent collected messages to keep visible work just like manual collection.<br />
Only verified, saved messages are hidden; uncollected messages remain.<br />
Try manual collection first.

### 📔 Side Prompts (things you want to save or inspect separately from memories)

Expand **Side Prompts**!

Built-in Side Prompts include:

- **Diary:** a character's diary
- **Memorable Quotes:** actual memorable lines of dialogue

1. Choose a prompt in an empty slot.
2. Choose its destination lorebook and injection mode. Select Create lorebook if needed.
3. Run Side Prompts from the home screen or mini menu. Choose the source range and prompts, review and edit the drafts, then save.

Check a prompt if you also want it to run with manual collection.<br />A created dedicated book becomes that prompt's saved destination. Nexus and Memory are optional for standalone Side Prompts.

<details>
<summary>💡 More about Side Prompts</summary>

Add as many slots as needed or select a custom prompt.<br />
Continue existing entries or create a dedicated book on the first approved save.<br />The created book is remembered as the destination for that prompt.<br />Standalone chat ranges include hidden messages and do not change Hide or collection coverage.<br />
No injection is the default; Always on, Vector and Keywords are also available.<br />
Edit keywords in the review screen before saving.

**When should they run?**

- Checked with tracker interval 0: run with manual memory collection.
- Tracker interval set: run that prompt independently at the configured message interval, even without the two memory books or automatic memory collection.
- One-time run: choose any configured destination in the standalone dialog without changing the persistent checkbox.

Regular automatic collection does not run these follow-ups.<br />
Count again from current message restarts the counter for new messages without removing existing notes. Trackers do not collect Scenes or Hide messages.

</details>

<details>
<summary>🎛️ Advanced settings (AI, collection buttons and chat management)</summary>

Advanced settings lets you adjust AI, Hide, reminders, automatic collection, the mini menu and chat-specific roles.<br />
In a branch, check whether the current chat uses shared or independent memories.

- **Remember collection AI for this chat:** remembers a separate collection AI for the current chat.
- **Summary review AI:** choose a separate AI for Review and retry summaries.<br />Use collection AI is the default.
- **Draft translation AI:** used by View translation in both Side Prompts and Memory Workshop.<br />Use collection AI is the default.<br />The translation language follows the SillyTavern UI language.<br />In Workshop, one button translates related content for a proposal.<br />Editable drafts can also be edited in translation; only changed paragraphs are translated back to the original language before saving.
- **Separate Memory Workshop AI:** choose an AI for memory analysis, revision, merging, splitting or shortening events, and NPC cleanup.
- **Max response tokens:** set the output limit for Sloth AI requests in Advanced settings → AI settings.<br />Default: 20,000. Reasoning tokens may count toward this limit; the provider may enforce a lower limit.<br />This setting is independent of Original Memory Books and regular RP.
- **AI request timeout:** set a per-request limit in Advanced settings → AI settings.<br />The default is 0, which adds no timeout.<br />A timed-out Sloth request is stopped and reported as failed, without an automatic retry.

Reminders work even when automatic memory collection is off.<br />
If Chat Top Bar is installed, turn off **Show Memory Books icon in Chat Top Bar** under Reminders / mini menu to hide its icon without changing collection or queued jobs.<br />
Set icon visibility, appearance, position and size (default 14px) in the mini menu settings.<br />
Choose from 20 icons; the Memory Books book is the default.<br />
During an operation, a rotating hourglass appears, returning to your chosen icon when it finishes.

**Chat and memory management**

- **Hide after collection (default: on):** hide messages saved as memories.
- **Recent collected messages to keep visible (default: 0):** choose how many of the latest collected messages stay visible.
- **Automatic rollback on message deletion (default: off):** if you delete the end of the last collected conversation, automatically undo the latest collection when it can be safely restored. This helps keep deleted events out of memory.

Existing explicit user settings are preserved after updating.

</details>

---

## 👥 NPC management (optional)

Use an NPC lorebook if you want to organize memories of people around your character separately.

### Connect or create an NPC lorebook

With automatic character lorebook linking enabled, assigning or clearing the NPC destination also updates the additional lorebooks.<br />Books still used by another chat or Side Prompt remain linked.<br />Unlinking does not delete lorebook files or entries.

- If you already have an NPC book, open **NPC management (optional)** below Side Prompts and select it.
- To create a new book or organize existing records:<br />**Memory Workshop → Organize NPCs** → select an existing book or enter a new lorebook name → choose injection mode → Next!

<img src="assets/readme/notion-guide/en/16-npc-link.svg" width="480" alt="Connect an existing NPC lorebook" />

*Connect an existing NPC lorebook*

<img src="assets/readme/notion-guide/en/17-npc-workshop.svg" width="480" alt="Organize NPCs in Memory Workshop" />

*Organize NPCs in Memory Workshop*

**Select the records to organize and review them.**

- Existing individual NPC entries can be registered for management after checking their names.
- Individual NPC records already in Nexus can be copied without an AI request.
- If a directory mixes multiple people or contains duplicates, AI can propose individual splits and updates.<br />Separate analysis consent → review the proposals → approve!

Original lorebooks and records are preserved.<br />
Only verified active individual NPC copies replace duplicate Nexus injection in the current story.

**Want to update NPC records later?**

Configure the destination and automatic execution in **NPC management (optional)**, not in the general prompt selector.<br />For a one-time update, select **NPC records** in the Run Side Prompts dialog.<br />
Normal memory collection does not automatically create an NPC book.

---

## ④ Want to tidy up lorebooks saved by Memory Books? Try Memory Workshop!

On the Sloth home screen, select **Memory Workshop** next to Current memory. Use Back to return.<br />
Review changes when the AI finishes. You can close the Workshop menu while it works.

**Which button do I need?**

- See how much memory is stored → Memory overview
- Clean up duplicate or conflicting facts → Nexus analysis and cleanup
- Change past events or add new ones → Memory revision
- Merge, split or shorten events → Scene maintenance
- Change how often memories are recalled → Change memory injection
- Undo a recent collection or maintenance operation → the corresponding Undo button

<img src="assets/readme/notion-guide/en/18-workshop.svg" width="480" alt="Memory Workshop" />

### 🔎 Memory overview

<img src="assets/readme/notion-guide/en/19-memory-overview.svg" width="480" alt="Memory overview" />

Compare Nexus and Memory stored-body tokens and always-on tokens in one table.<br />
Check total and always-on Scene counts.<br />
Expand entries by size, recent always-on Scenes, role totals and repeated paragraphs when needed.<br />
Select an entry to read its stored text and translations from compatible extensions.<br />
Translations in Memory overview are read-only.<br />
Run **Nexus analysis and cleanup** under Memory editing.

**Read-only!**

### 🧹 Nexus analysis and cleanup

Ask AI for cleanup proposals when memories are duplicated or inconsistent.

<img src="assets/readme/notion-guide/en/20-memory-review.svg" width="480" alt="AI memory review and cleanup" />

Nexus analysis and cleanup → check the proposals you want → compare all changes → **Apply selected changes**

View translation next to a proposal translates its reason and evidence together.<br />
Expand the complete before/after view and use Edit on the revised memory.

- **Changes available:** AI proposals to resolve duplication, conflicts or outdated information, or move detail from Core to Anchor.<br />Review the complete changes before approving.
- **Review needed:** potential conflicts or validity issues for you to examine

Only approve changes you want!<br />
Memories moved from Core to Anchor may not be injected every turn.

<details>
<summary>💡 Analysis data and safeguards</summary>

After explicit consent, eligible active Nexus memories are sent to the Memory Workshop AI.<br />
Collection AI is used if a separate AI is not selected.<br />
Original chat messages are not sent; protected, disabled and archived entries are excluded.<br />
Changes to the source, destination or settings prevent unsafe saves.<br />
Check semantic accuracy yourself.

</details>

### 🪄 Memory revision

Want to change the story, add an event that never happened in chat, or skip ahead in time?<br />
AI proposes related revisions, removals and new memories.

<img src="assets/readme/notion-guide/en/21-revision-menu.svg" width="480" alt="Memory revision menu" />

<img src="assets/readme/notion-guide/en/22-revision-input.svg" width="480" alt="Memory revision input" />

*Memory revision input*

1. **Memory revision** → describe the desired change → Analyze memories

   The input field shows examples until you start typing.
   - Make it so the two have never traveled together.
   - Add a birthday celebration before their first date.
   - Create five years of memories in which they stay together, start their careers and move in together. Invent the important events in between.

2. Expand the proposals and check only the memories you want to change.<br />You can also select all.
3. **Apply N selected changes** → done!

One View translation button translates the expanded proposal's reason, before and after texts together.<br />
Edit the revised memory directly in either the original or translated view; only modified translated paragraphs are translated back before saving.

<img src="assets/readme/notion-guide/en/23-revision-review.svg" width="480" alt="Two of three revision proposals selected" />

*Two of three revision proposals selected (example)*

Select a memory title to expand or collapse its details.<br />
Use the checkboxes to choose which memories to save.<br />
Unselected memories remain unchanged.

**The original chat stays untouched!**<br />
Apply the checked changes directly, without a separate backup download or final confirmation popup.<br />
New Scenes follow the requested story order.<br />
After a time skip, start a new chat linked to the same books to continue from the updated present.

<details>
<summary>💡 Analysis scope and safeguards</summary>

- Only supported active Nexus, Memory and linked NPC records are analyzed.<br />Protected, disabled, special and archived records and original chat messages are excluded.
- Uses the Memory Workshop AI (collection AI if not specified).<br />Input limits or save conflicts may restrict the operation.<br />There is no guarantee that every related memory will be found.
- Unrelated memories, keywords and activation settings stay intact.<br />Revised memories are ordinary memories and can evolve with new events.<br />Undo is available when its record was saved successfully.<br />If the undo record cannot be saved, you can cancel or explicitly approve saving without guaranteed undo.
- Works without Jev.<br />Original chat and memories outside the analysis scope are not changed.

</details>

### ✂️ Scene maintenance

- **Merge Scenes:** combine related completed events into one record
- **Split Scene:** when several events are mixed into one record
- **Shorten event:** organize a particularly long event

Select only the events you need → review the proposals → save.<br />Successful lorebook changes show one completion notification.
Select multiple candidates with checkboxes or list-number ranges (1-10, 15, 20-25). Merge candidates must not overlap.<br />
Review drafts together, then save the approved results as one Workshop change.<br />

Merge, split and shorten operations can also translate individual proposals or comparison groups.<br />
Text translated during the same operation is reused in subsequent review screens.<br />
Expand the original when needed and edit the Markdown draft in place.<br />
Shorten event shows Timeline / Scene / Result in one body.<br />
AI shortens only the Scene; manual editing can cover the whole draft.<br />
If merge or split finds no suitable candidates, the result shows analysis, exclusion and failure counts without saving changes.

<img src="assets/readme/notion-guide/en/27-shorten-event.svg" width="480" alt="Shorten event review" />

This does not continuously merge or compress memories.<br />
Use it as a one-time operation whenever needed!

<details>
<summary>💡 Before maintaining Scenes</summary>

Back up Memory before making changes.<br />
AI can make silly mistakes and suggest unwanted changes.<br />
Splitting is available only for supported latest completed Scenes whose source ranges and order can be verified.<br />
Original memories are archived.<br />Shared source messages are allowed; split replacements must retain the full original source range without adding unrelated message IDs.<br />
Unverifiable source or complex legacy references may be restricted.

</details>

### 🗂️ Change memory injection

Want to change injection modes for saved memories?

- Change by role: check actual stored injection icons in Nexus / Memory / linked NPC book sections.<br />Mixed modes show multiple icons; no eligible entries show a dash.
- Individual entries: initially five per book, Show more (+5), or Show all.<br />Select all includes editable entries that are not displayed yet.
- Choose a mode → review changes → save.<br />Individual choices take priority over role-wide changes.
- The latest three completed Scenes are always on by default, and manual choices take priority.<br />Changes in World Info or Workshop persist across collections.<br />Text and defaults for new entries stay unchanged.
- Enter missing keywords when changing an individual entry to keyword recall.<br />Role-wide changes skip keywordless entries when needed and report them.

<img src="assets/readme/notion-guide/en/28-bulk-recall.svg" width="480" alt="Current role-wide injection modes" />

<img src="assets/readme/notion-guide/en/29-individual-recall.svg" width="480" alt="Individual memory list" />

### ↩️ Undo the latest collection

Undo the latest verified and saved collection.<br />Memory Workshop → **Undo the latest collection** → confirm or cancel.<br />Messages hidden by that collection are restored too. No AI request.

Newly created books stay linked and their collected entries are removed when undoing.<br />A missing undo record, an unverified save or externally modified lorebooks may prevent undo.

### ↩️ Undo Workshop changes

Memory Workshop → **Undo Workshop changes** → choose a history entry → Review restoration → Restore or Cancel.

<img src="assets/readme/notion-guide/en/30-undo-workshop.svg" width="480" alt="Workshop restoration history" />

Review the operation, date and affected lorebooks for saved Workshop changes.<br />
History retains up to 12 entries within its size limit.<br />
Restoration does not call AI.<br />
Later edits to an affected lorebook may restrict restoration.<br />
If undo history cannot be saved, cancel or explicitly approve saving without guaranteed undo.<br />
Collection undo is separate.<br />Earlier backup files can still be restored when applicable.

### 📝 Register ranges to skip

Memory Workshop → **Register ranges to skip**

<img src="assets/readme/notion-guide/en/24-register-ranges.svg" width="480" alt="Register ranges to skip" />

Enter only source message numbers already saved in the current Memory book.<br />
Example: 0-18, 22-25.

Matching phrases in the original chat are just clues to help you check.<br />
Register only the ranges actually preserved; leave the field blank to clear registration.<br />
This neither creates new memories nor certifies older Scenes for automatic rotation.

<details>
<summary>📕 Prefer Original Memory Books?</summary>

Switch Usage mode to Original Memory Books.<br />
Range selection, ordinary Memories, Clips, Topical Clips, Side Prompts, consolidation and compression remain available.<br />
Switching tabs is not the same as switching modes; group chats use Original mode.

[Full original feature guide](./Start_Here.md)

</details>

---

## ⑤ Collection statistics and recovery (for control freaks!)

Collection history on the home screen, or Collection settings → **Recent collection statistics**

<img src="assets/readme/notion-guide/en/25-statistics.svg" width="480" alt="Recent collection statistics" />

### What you can see in recent collection statistics

- **AI usage:** input/output tokens and cost; cache statistics are under Details
- **Collection time:** elapsed time and AI request count
- **Save results:** new event count and Nexus entries created or updated
- **Collection status:** save success/failure

The latest 30 collection records are kept in the current browser. (These are memory collection AI statistics, not RP model usage!)

<details>
<summary>💡 Statistics and save recovery</summary>

- If an undo was interrupted, run **Undo the latest collection** again in Memory Workshop to finish restoring.
- Provider-reported values and estimates are separate.<br />Unmeasured values are not zero; cache tokens are not counted twice.
- Clear local statistics deletes only this browser's statistics.<br />Memories, settings and recovery records stay intact.<br />No original chat text or credentials are stored in statistics.
- You can distinguish collection, summary review and Side Prompt requests.
- Recognizable response formatting is normalized without another AI request.<br />All selected memory and Side Prompt drafts are prepared before saving.<br />Failed AI responses are discarded; collection failure shows its reason and offers a new collection request.
- If lorebook saves were verified but collection history or Hide could not be verified, the result remains saved and shows a warning.<br />Check the saved memories and hidden messages before retrying; no fresh AI retry is offered for that warning.
- Collection checks source ranges, existing memory targets and data integrity.<br />The model judges story facts; literal proof quotations are not required for Scene or Nexus changes.
- UID, book ownership, source range, concurrent modification and verified storage checks remain in place.<br />If a server write fails, the extension attempts safe restoration and reports any unverified restoration.<br />Keep separate backups.

</details>

## 🧩 Works well with

### [Lorebook Ordering (Sloth)](https://github.com/AmbasaS2/SillyTavern-LorebookOrdering) 🔮

An extension that manages **lorebook input budgets** using each book's priority and other settings.<br />
With Jev, **Jev can decide relevance and what to inject**.

**How does it work with Memory Books?**<br />
Lorebook Ordering manages recall and budgets for saved memories.<br />
Jev can select older memories relevant to the current scene.

### [WorldInfo Info (Sloth)](https://github.com/AmbasaS2/SillyTavern-WorldInfoInfo)

An extension that shows **which lore was actually injected for this reply and why it was activated**.<br />
Lore Insight also shows tokens by book and verified exclusion reasons.

**How does it work with Memory Books?**<br />
Easily check whether memories saved by Memory Books actually entered the current RP.

### [Lorebook Manager (Sloth)](https://github.com/AmbasaS2/lore-manager)

Read and manage lorebooks in a **separate floating window**.<br />
Find lore entries easily on mobile too.

**How does it work with Memory Books?**<br />
Read the Nexus and Memory books generated by Memory Books in Lorebook Manager.

[Illustrated four-extension guide](docs/four-extensions-guide.md)

All integrations are **optional**; Memory Books (Sloth) also works on its own!

#### 📋 Original work and license

[Original repository](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) / [Original quickstart](./Start_Here.md) / [How Memory Works in SillyTavern](https://www.hanasaki.ai/ref/stmemory.html) / [AGPL-3.0 license](./LICENSE)

Copyright © 2026 AmbasaS2<br />
Licensed under the GNU Affero General Public License v3.0.

Illustrations are UI-based examples, not live screenshots.<br />
Themes and window sizes may differ.

<details>
<summary>Additional compatibility notes</summary>

- Compatible Original Side Prompts appear in Sloth without adopting the original targets or triggers.<br />Share existing custom prompts to publish their definitions; the Original manager remains their editor.<br />Summary contracts and prompts requiring custom command macros remain mode-specific.<br />Restore shared built-in Side Prompts in the Original manager.
- When Remember collection AI for this chat is unchecked, its selector remains visible but disabled.<br />An unavailable or failed review profile does not silently switch providers.
- Exact draft translations can be reused within the operation; oversized groups may be split before sending.<br />The preview is not saved.<br />Reminder and mini-menu detail controls appear when enabled.
- Scene discovery uses bounded batches; merge groups contain 2–16 Scenes from the same original chat.<br />Unverifiable sources are excluded.<br />Archived originals and verified inverse records support recovery.<br />If an Original Clip's source or entry changes during review, reopen the review before saving.
- Existing always-on flags still obey SillyTavern and optional lorebook budgets.<br />Stored memory overview measurements are not proof of actual injection.
- Collection, review, Side Prompts and AI maintenance may send chat or lore to the selected provider.<br />Costs and results vary.<br />Overview, statistics and reading stored translations do not make extra AI requests.
- The bundled Duolingo and outline heart artwork comes from [Font Awesome Free](https://fontawesome.com/) (© Fonticons, Inc., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

</details>

---

<a id="-메모리북"></a>

> 🐞 If you encounter an error, open **Debug logs** at the bottom of Advanced settings, copy the log and send it to me.

<a id="korean"></a>

# 📕 게으름뱅이 메모리북

[English ↑](#-memory-books-sloth) / [4종 연동 설명서](docs/four-extensions-guide.md#한국어-안내) / [원본 기능 안내](./Start_Here.md)

## 📥 게으름뱅이 메모리북 설치하기

[GitHub 다운로드](https://github.com/AmbasaS2/SillyTavern-MemoryBooks)

```txt
https://github.com/AmbasaS2/SillyTavern-MemoryBooks
```

원본 메모리북과 같은 내부 식별자를 사용합니다.<br />기존 확장을 삭제한 후 설치해 주세요.<br />두 확장을 동시에 실행하지 마세요!

## 이 확장, 누가 쓰면 좋을까? ✍️(◔◡◔)

- 🧠 어제 있었던 일을 캐릭터보다 내가 더 잘 기억해서 슬픈 사람
- 🦥 사건마다 구간 지정하고 요약하고 저장하고 핵심과 인물 등 직접 정리하기는 너무 귀찮은 사람
- 📕 기억을 자꾸 합치고 압축하다 중요한 디테일이 없어지는 게 싫은 사람
- 🧭 지금의 상태와 지나간 사건을 각각의 로어북에 정리하고 싶은 사람
- 📔 캐릭터의 일기나 명대사 모음 등을 로어북에 AI가 알아서 모으길 기도하는 사람
- 🧹 저장한 기억이 너무 많아져서 중복 및 오류를 누가 정리해주길 영원히 기다리는 사람

## ⚡ 간단 사용 설명

<b>처음 한 번</b><br />
Nexus와 Memory 두 권 준비 → 수집에 사용할 AI 선택 → 이전 기억의 호출 방식 선택!<br />
책이 없다면 첫 수집을 저장할 때 만들 수 있어요.

<b>평소에는</b><br />
롤플 → 입력창 옆 메모리북 아이콘 → 기억 수집 → 결과 확인 후 저장 → 다시 롤플!

<img src="assets/readme/notion-guide/ko/01-workflow.svg" width="480" alt="롤플, 기억 수집, 다시 롤플" />

오래된 기억은 본문을 줄이는 대신 호출 방식만 바꿉니다.<br />실리태번 기본 호출 또는 게으름뱅이 로어북 예산 관리기(STLO 포크)의 Jev 기능으로 필요한 기억을 불러올 수 있어요.

## 📖 사용 설명서

## ① 사용할 모드와 로어북 설정하기

### 1. 사용할 모드 선택하기

1:1 캐릭터 채팅 → 확장 메뉴 → 메모리 북 → <b>상단 모드 선택 → For 게으름뱅이</b>

<img src="assets/readme/notion-guide/ko/02-mode.svg" width="480" alt="사용 모드와 기본 화면" />

- <b>For 게으름뱅이 (1:1 기본값)</b>: 게으름뱅이 전용 모드
- <b>기존 메모리북</b>: 원본 기능을 그대로 사용하고 싶을 때

탭을 바꾸는 것과 모드를 바꾸는 것은 다릅니다.<br />그룹 채팅은 기존 메모리북 모드를 사용합니다.

### 2. 로어북 두 권 지정하기

로어북 준비에서 Nexus와 Memory를 서로 다른 두 권으로 지정하세요.<br />
책이 아직 없어도 괜찮아요. 첫 수집을 저장할 때 자동으로 만들 수 있습니다.<br />
일기나 명대사만 모으고 싶다면 두 기억 책은 생략해도 돼요.

<img src="assets/readme/notion-guide/ko/03-lorebooks.svg" width="480" alt="Nexus와 Memory 로어북 준비" />

#### 🧭 Nexus: 지금 우리는 어떤 사이인가?

핵심 사실, 관계, 현재 상태, 장기 기억, NPC.

#### 📕 Memory: 우리는 어떻게 여기까지 왔는가?

처음 만난 날, 다투었던 날, 화해했던 날.<br />끝난 사건 하나하나.

예를 들어 오늘 화해했다면 현재 관계에 화해한 사실이 반영됩니다.<br />어제 다툰 일은 사건 기록으로 남습니다.

- 책 이름은 자유!<br />책이 없다면 첫 수집 저장 때 Nexus - 캐릭터 이름, Memory - 캐릭터 이름으로 만듭니다.<br />이름이 겹칠 때만 (2)처럼 같은 번호를 붙입니다.
- 한 권만 있다면 부족한 다른 한 권을 생성하세요.
- 여러 AU라면 고급 설정 → 채팅별 로어북 / 분기 → 이 채팅에만 로어북 따로 지정<br />실리태번 분기 채팅도 기본적으로 캐릭터의 기존 로어북을 공유합니다.<br />기억을 따로 관리하고 싶다면 분기 채팅 로어북 설정에서 원본 로어북 복사 또는 빈 로어북으로 시작을 선택하세요.<br />원본 로어북 복사는 원본의 마지막 저장 시점과 일치하는 경우에만 가능해요.<br />자세한 조건은 ⓘ에서 확인하세요.

<details>
<summary><b>💡 이미 열심히 정리해 둔 로어북이 있다면?</b></summary>

먼저 원본을 백업하고 현재 채팅과 캐릭터에 연결된 책을 확인합니다.<br />기억 정비소의 요약 건너뛸 구간 등록으로 이미 보존한 원문 범위를 등록할 수 있습니다.<br />다만!<br />이전 STMB\_start/end 정보만으로 수집 완료와 최근 Scene 회전이 보장되지는 않습니다.<br />이미 수집한 채팅의 책 변경에는 별도 이전 검토가 필요할 수 있습니다.
</details>

### 3. 수집에 사용할 AI 선택하기

수집 설정 → <b>수집에 사용할 AI</b> → 연결 프로필 선택

<img src="assets/readme/notion-guide/ko/04-collection-ai.svg" width="480" alt="수집 AI 설정" />

실리태번 연결 프로필 또는 메모리북 AI 프로필을 사용합니다.<br />평소 롤플에 사용할 AI와 수집 AI를 따로 지정할 수 있습니다.<br />롤플용 AI와는 별도의 프로필을 추천합니다.

<b>일단 디폴트 프롬프트로 시작하세요!</b><br />
수집 설정 → 요약 프롬프트에서 원하는 분량을 골라 저장하면 됩니다.<br />
상세한 대사나 감정까지 남기고 싶다면 밀도형, 짧고 간결하게 남기고 싶다면 압축형이나 핵심형을 골라 보세요.

<img src="assets/readme/notion-guide/ko/26-summary-presets.svg" width="480" alt="내장 요약 프리셋" />

| 프리셋 | 기억 본문 최대 분량 지침 |
| --- | ---: |
| 디폴트 (분량 제한 없음) | 없음 |
| 밀도형 (목표치 520단어) | 520단어 |
| 압축형 (목표치 320단어) | 320단어 |
| 핵심형 (목표치 170단어) | 170단어 |

위 분량은 <b>완료된 사건 하나의 Timeline, Scene, Result를 합친</b> 영어 단어 수 상한 지침입니다.<br />
제목, 키워드, Nexus는 분량 지침에서 제외합니다.<br />
단순한 사건은 더 짧게 작성할 수 있어요.<br />
초과 시 강제 절삭, 수집 실패, 자동 재호출을 하지 않습니다.

<details>
<summary>✍️ 프롬프트와 요약 검증 (선택)</summary>

- 요약 검증 및 재시도: 기본 꺼짐.<br />큰 누락이나 왜곡을 점검하며 AI 요청이 최대 한 번 더 발생할 수 있어요.
- 요약 검증 AI: 고급 설정 → AI 설정에서 지정합니다.<br />수집 AI 사용이 기본값이며 별도 프로필을 지정할 수 있습니다.<br />검증 AI를 바꿔도 첫 수집 AI는 바뀌지 않아요.
- 사용자 지정 프롬프트도 그대로 쓸 수 있습니다.
- 프롬프트 라이브러리: 전체 보기 / 복제 / 수정 / 저장 / 이름 변경 / 호환 JSON 가져오기/내보내기.
</details>

### 4. 주입 설정

로어북 준비 → <b>주입 설정</b>.<br />기본값으로 써도 충분합니다!

<img src="assets/readme/notion-guide/ko/05-injection.svg" width="480" alt="주입 설정" />

#### Nexus: 네 종류의 핵심 기록

- <b>🔵 Core Memory (코어)</b> 언제나 알아야 할 사실과 관계
- <b>🔵 Current Continuity (현재 상태)</b> 지금 상황과 아직 이어지는 일
- <b>Anchor (앵커, 기존 LT)</b> 필요할 때 꺼낼 개별 장기 기억
- <b>NPC</b> 인물별 기억

코어와 현재 상태는 기본적으로 상시 주입됩니다.<br />
코어는 계속 알아야 할 사실을, 현재 상태는 지금 진행 중인 상황을 중심으로 정리합니다. 상세한 추억은 필요에 따라 앵커에 남겨요.<br />
앵커와 NPC는 필요할 때 호출하는 방식(보통 벡터)이 기본이며 각 역할의 주입 방식은 바꿀 수 있습니다.

<details>
<summary>분량 기준이 궁금하다면</summary>

코어는 전체 400~600단어, 현재 상태는 전체 200~350단어 정도가 목표입니다. 앵커는 주제에 맞게 작성합니다.<br />
Scene 프리셋과 별개의 권장 분량이며, 중요한 내용은 안전하게 다른 기억으로 옮길 수 없으면 원래 기억에 남깁니다. 강제로 자르거나 AI를 추가 호출하지 않습니다.

</details>

#### Memory: 오래되어도 사건 기록은 그대로!

🔵 최근 완료 Scene 3개: 기본 상시

그 이전 Scene: 벡터 또는 키워드

3개보다 적으면 있는 만큼 기본 상시로 관리합니다.<br />월드인포나 기억 정비소에서 직접 지정한 방식이 우선합니다.

<details>
<summary>💡 호출 방식을 바꿀 때</summary>

벡터를 쓰려면 실리태번 벡터 저장소를 설정합니다.<br />Nexus 설정은 새 항목에 적용하고 기존 항목은 ④ 기억 정비소에서 변경하세요.<br />직접 변경한 주입 방식은 다음 수집에도 유지됩니다.<br />
자동 주입 규칙은 수동 변경하지 않은 기억에만 적용됩니다.
</details>

---

## ② 기억 수집하기

입력창 옆 메모리북 아이콘에서 <b>기억 수집</b>을 선택하거나, Sloth 기본 화면의 <b>기억 수집</b>을 누르세요.

또는 입력창에 명령어 입력!

```txt
/nextmemory
```

1. 수집할 범위와 수집 AI, 요약 프롬프트, 저장 대상 및 Hide 설정을 확인하고 시작하세요. 필요하면 이번 수집에만 적용할 요청을 입력합니다.
2. AI가 작성을 마치면 수집 내용 확인 창에서 새 Scene과 Nexus 변경 내용을 읽어 보세요. 긴 목록은 스크롤할 수 있고 번역 버튼으로 번역문도 확인할 수 있습니다.
3. 괜찮다면 <b>저장</b>, 마음에 들지 않으면 <b>취소</b>를 누르세요. 취소하면 기억을 저장하거나 원문을 숨기지 않습니다.

<b>Hide:</b> 저장된 원문을 롤플 AI가 다시 읽지 않도록 숨기는 설정입니다. 기본 켜짐이며 채팅을 삭제하는 것이 아니에요.<br />
<b>이번 범위 미수집:</b> 아직 기억으로 저장하지 않은 메시지 수입니다. Hide 여부와는 별개예요.

완료 사건 → Memory에 저장

새로 알아야 할 사실과 현재 상태 → Nexus 갱신

아직 끝나지 않은 사건은 채팅에 남습니다.<br />수집에 실패하면 실패 사유를 안내하고 다시 수집할 수 있습니다.

### 🦥 입력창의 메모리북 미니 메뉴

확장 메뉴를 열 필요 없이 입력창 옆 수집 아이콘을 누르면 다섯 가지 기능을 바로 선택할 수 있습니다.

<img src="assets/readme/notion-guide/ko/06-mini-menu.svg" width="480" alt="평소 미니 메뉴" />

*평소 미니 메뉴*

<img src="assets/readme/notion-guide/ko/07-mini-menu-working.svg" width="480" alt="수집 중 미니 메뉴" />

*수집 중 미니 메뉴*

- <b>기억 수집:</b> 수집 범위, 메시지 수와 저장 설정을 확인하고 필요하다면 이번 수집 요청을 입력하세요.<br />AI가 미수집 원문에서 완료된 사건을 찾아 저장하고 진행 중인 사건은 다음 수집을 위해 남겨 둡니다.<br />명령어는 <code>/nextmemory</code>
긴 채팅이나 구간 수집은 컨텍스트 한도에 걸리기 전부터 작은 범위로 나누어 요청합니다. AI 제공자가 컨텍스트 초과로 거절한 범위만 더 줄입니다. 전체 결과를 검토한 뒤 저장하며, AI가 분류하지 못한 메시지 번호는 따로 표시하고 미수집으로 남깁니다. 미완결 사건도 다음 수집을 위해 남습니다. 단일 메시지와 필수 배경도 한도에 맞지 않으면 저장하지 않고 중단합니다. 요약 검증을 켰다면 검증 요청도 필요할 때 분할하며 이미 작성된 기억은 다시 생성하지 않습니다.

- <b>구간 수집:</b> 특정 사건만 수집하고 싶다면 메시지 범위(예: 120-145)를 입력하거나 표시한 장면을 사용하세요.<br />이미 수집한 메시지는 제외합니다.<br />명령어는 <code>/scenememory 120-145</code>

<img src="assets/readme/notion-guide/ko/08-collection-dialog.svg" width="480" alt="기억 수집 설정" />

*기억 수집 설정*

<img src="assets/readme/notion-guide/ko/09-range-dialog.svg" width="480" alt="구간 수집 설정" />

*구간 수집 설정*

<img src="assets/readme/notion-guide/ko/10-collection-progress.svg" width="480" alt="기억 수집 진행 화면" />

*원문 준비 화면: AI 요청 직전에 닫힙니다.*

<img src="assets/readme/notion-guide/ko/11-collection-result.svg" width="480" alt="수집 내용 확인 화면" />

*수집 내용 확인 화면*

수동 기억 수집과 구간 수집에서는 저장 전에 새로운 기억과 Nexus 변경 내용을 확인할 수 있습니다. **번역 / 원문**으로 각 기억의 제목과 본문을 함께 전환할 수 있습니다. **저장**하면 준비된 전체 수집을 저장합니다. **취소**하면 저장하거나 메시지를 숨기지 않고 확인창을 닫습니다.<br />저장 완료 시 토스트만 표시합니다.<br />자동 수집은 기존과 동일하게 진행됩니다.

- <b>사이드 프롬프트:</b> 일기나 명대사 등 설정해 둔 사이드 프롬프트만 따로 실행할 때 사용합니다.<br />채팅 메시지 범위 또는 저장된 Scene(있는 경우) 선택 → 실행할 프롬프트 체크 → 초안을 확인하고 편집한 후 선택 저장!<br />취소는 한 번 더 확인하며 저장 완료 시 토스트를 표시합니다.<br /><b>(번역문 보기 / 원문 보기로 초안도 번역해서 확인 가능합니다!)</b><br />기본 화면 / 미니 메뉴 / 사이드 프롬프트 설정에서 같은 선택창을 엽니다.<br />설정 체크 여부와 무관하게 저장처가 지정된 항목을 이번에만 선택할 수 있어요.<br />확인 후 설정창을 닫고 미니메뉴 / 챗탑바에 진행 상황을 표시하며 응답이 오면 초안을 검토합니다.<br />명령어는 <code>/sideprompt 120-145</code>

<img src="assets/readme/notion-guide/ko/12-mini-side-prompts.svg" width="480" alt="사이드 프롬프트 선택" />

<img src="assets/readme/notion-guide/ko/14-side-prompt-draft.svg" width="480" alt="사이드 프롬프트 초안 검토 화면" />

*사이드 프롬프트 초안 검토 화면*

<b>처음부터 수집하고 싶지 않다면?</b>

- <b>수집 시작점 지정:</b> 120번을 지정하면 이후 일반 수집은 120번부터 시작합니다.<br />앞의 메시지를 수집 완료로 기록하거나 숨기지 않습니다.<br />명령어는 <code>/stmb-set-highest 119</code>
- <b>수집 시작점 해제:</b> 수동 지정한 시작점만 초기화합니다.<br />기존 기억과 실제 수집 기록은 그대로 유지돼요.<br />명령어는 <code>/stmb-set-highest none</code>

<details>
<summary>기존 메모리북 명령어?</summary>

명령어는 모두 원본과 동일하며, 선택한 모드에 따라 실행됩니다.<br /><code>/stmb-set-highest N</code>은 N+1번부터 수집한다는 뜻이므로 120번부터 수집하려면 <code>119</code>를 입력하세요.<br />0번부터 수집을 직접 지정하려면 <code>/stmb-set-highest -1</code>, 시작점 해제는 <code>/stmb-set-highest none</code>입니다.<br />게으름뱅이 모드의 <code>/sideprompt</code>는 설정된 프롬프트 선택 창을 열며 기존 이름 기반 템플릿과 세트 명령어도 유지합니다.
</details>

<img src="assets/readme/notion-guide/ko/15-collection-start.svg" width="480" alt="수집 시작점 설정과 해제" />

원문 준비 화면은 AI 요청 직전에 닫힙니다.<br />수집 진행 상태는 챗탑바와 미니 메뉴에서 확인하고, 저장 시작 전에는 미니 메뉴에서 취소할 수 있습니다.<br />결과 화면에서 저장한 Scene과 Nexus 갱신을 확인하고 닫을 수 있습니다.<br />저장한 기억은 로어북 매니저에서도 확인할 수 있습니다.

이미 저장해 둔 요약 범위를 등록하려면 시작점 지정 대신 ④ 기억 정비소의 요약 건너뛸 구간 등록을 사용하세요.

<details>
<summary>💡 수집이 어떻게 진행되나요?</summary>

기본은 구간당 한 AI 요청입니다.<br />미수집 원문, 수집 대상 Nexus 본문, 캐릭터 정보, 최근 완료 Scene 3개의 제목과 Result를 참고합니다.<br />
롤플 AI의 주입 여부와 기억 수집 AI의 읽기 범위는 별개입니다.<br />
미주입으로 설정한 수집 대상 Nexus도 갱신할 수 있으며 주입 설정은 그대로 유지됩니다.<br />
보호 및 아카이브 항목은 제외하고 이전 Scene 전체 본문을 보내지는 않습니다.<br />긴 대화는 구간을 나누고, 안전하게 처리하기 어려운 입력은 임의로 잘라내지 않고 중단할 수 있습니다.<br />선택 검증은 요청을 추가할 수 있어요.<br />수동 수집은 결과 검토창에서 저장 또는 취소할 수 있습니다.<br />
별도 계획 승인이나 일반 수집 본문 편집 단계는 없습니다.<br />AI가 사건 경계나 정보를 잘못 판단할 수 있으니 중요한 기억은 확인하세요.
</details>

---

## ③ 자동 수집 및 사이드 프롬프트 (필요한 사람만!)

### ⏰ 자동 수집

자동 수집 켜기 → 토큰 또는 메시지 간격 선택.

- <b>자동 수집</b> (기본값: 꺼짐)
- <b>토큰</b> (기본값: 50,000)
- <b>메시지</b> (기본값: 50개)

두 기억 책이 연결된 채팅에서 설정한 분량이 쌓이면 답변이 끝난 뒤 수집합니다.<br />수집 후 /hide 처리와 남길 최근 수집 메시지 수는 수동 수집과 똑같이 적용됩니다.<br />검증 및 저장이 끝난 메시지만 숨기고 아직 수집하지 않은 메시지는 그대로 남깁니다.<br />처음에는 수동으로 써 보시는 것을 추천합니다.

### 📔 사이드 프롬프트 (기억 외에 따로 저장하거나 보고 싶은 것)

<b>사이드 프롬프트</b>를 펼치세요!

내장 사이드 프롬프트 목록

- <b>Diary</b> 캐릭터의 일기
- <b>Memorable Quotes</b> 실제 대사 명대사 모음 등

1. 빈 칸에서 원하는 프롬프트를 선택하세요.
2. 저장할 로어북과 주입 방식을 지정하세요. 책이 없다면 로어북 생성하기를 선택하면 됩니다.
3. 기본 화면 또는 미니 메뉴의 사이드 프롬프트를 실행하세요. 범위와 프롬프트를 고른 뒤 초안을 확인하고 저장하면 끝!

평소 기억을 수집할 때도 같이 실행하고 싶다면 해당 항목을 체크하세요.<br />
생성한 전용 책은 다음 실행부터 저장처로 사용합니다. Nexus와 Memory 없이도 쓸 수 있어요.

<details>
<summary>💡 사이드 프롬프트를 더 알고 싶다면</summary>

필요한 만큼 슬롯을 추가하거나 사용자 프롬프트를 선택합니다.<br />
기존 항목에 이어 쓰거나 첫 승인 저장 때 전용 책을 만들 수 있어요.<br />
생성한 전용 책은 다음부터 해당 프롬프트의 저장처로 사용합니다.<br />
단독 실행은 숨긴 메시지도 읽으며 수집 범위와 Hide 상태는 바꾸지 않습니다.<br />
미주입이 기본이며 상시 / 벡터 / 키워드도 선택합니다.<br />
키워드는 저장 전 검토 화면에서 수정하세요.

<b>언제 실행할까요?</b>

- 체크하고 자동 갱신 간격 0: 수동 기억 수집과 함께 실행합니다.
- 자동 갱신 간격 설정: 일반 자동 수집을 꺼도 해당 프롬프트만 설정한 메시지 간격으로 실행합니다. 두 기억 책이 없어도 됩니다.
- 한 번만 실행: 기본 화면 또는 미니 메뉴에서 직접 실행하세요. 평소 체크 여부는 바뀌지 않습니다.

일반 자동 기억 수집 자체는 사이드 프롬프트를 후속 실행하지 않습니다.<br />
현재 메시지부터 다시 계산을 누르면 새 메시지부터 간격을 다시 셉니다. 기존 기록은 유지되며 사이드 프롬프트만 실행할 때 Scene 수집이나 Hide는 하지 않습니다.
</details>

<details>
<summary>🎛️ 고급 설정 (AI, 수집 버튼, 채팅 관리)</summary>

고급 설정에서 AI, Hide, 알림, 자동 수집, 미니 메뉴와 채팅별 역할을 조정할 수 있습니다.<br />분기에서 현재 채팅이 공용 기억과 독립 기억 중 무엇을 쓰는지 확인할 수 있습니다.

- <b>이 채팅 수집 AI 별도 기억:</b> 이 채팅에서 사용할 수집 AI를 따로 기억합니다.
- <b>요약 검증 AI:</b> 요약 검증 및 재시도를 켠 경우에 사용할 AI를 따로 지정합니다.<br />기본값은 수집 AI 사용입니다.
- <b>초안 번역 AI:</b> 사이드 프롬프트와 기억 정비소의 번역문 보기에 공통으로 사용합니다.<br />기본값은 수집 AI 사용입니다.<br />번역 언어는 실리태번 UI 언어를 따라갑니다.<br />정비소에서는 제안당 버튼 한 번으로 관련 내용을 함께 번역합니다.<br />편집 가능한 초안은 번역문도 수정할 수 있으며 저장 전 수정된 문단만 원문 언어로 역번역합니다.
- <b>기억 정비소 AI 별도 설정:</b> AI 기억 분석, 기억 조작, 사건 합치기 / 나누기 / 줄이기, NPC 정리 등에 사용할 AI를 따로 지정합니다.
- <b>최대 응답 토큰 수:</b> 고급 설정 → AI 설정에서 게으름뱅이 AI 요청의 출력 한도를 지정합니다.<br />기본값은 20,000입니다. 추론 토큰도 포함될 수 있으며 제공자가 더 낮은 한도를 적용할 수 있습니다.<br />기존 메모리북과 일반 RP의 설정은 그대로 유지됩니다.
- <b>AI 요청 타임아웃:</b> 고급 설정 → AI 설정에서 요청별 최대 대기 시간을 지정합니다.<br />0은 기본값으로, 별도의 제한을 두지 않습니다.<br />시간 초과 시 실패로 안내하며 자동으로 다시 요청하지 않습니다.

알림은 자동 기억 수집을 꺼도 작동해요.<br />챗탑바를 사용한다면 알림 / 미니 메뉴에서 <b>챗탑바에 메모리북 아이콘 표시</b>를 끌 수 있어요. 기억 수집과 작업 대기열은 그대로 유지됩니다.<br />미니 메뉴에서 아이콘의 표시 여부, 모양, 위치, 크기(기본 14px)를 설정합니다.<br />아이콘은 20개 중 선택하며 기본값은 메모리북 책입니다.<br />작업 중에는 회전하는 모래시계가 표시되고, 작업이 끝나면 선택한 아이콘으로 돌아옵니다.

<b>채팅 및 기억 관리</b>

- <b>/hide 처리 (기본 켜짐):</b> 기억으로 저장한 메시지를 숨깁니다.
- <b>남길 최근 수집 메시지 수 (기본 0):</b> 수집한 메시지 중 최근 몇 개를 숨기지 않고 남길지 정합니다.
- <b>메시지 삭제 시 자동 롤백 (기본 꺼짐):</b> 마지막으로 수집한 채팅의 끝부분을 삭제하면, 안전하게 복원할 수 있는 경우 마지막 수집을 자동으로 되돌립니다. 삭제한 이야기가 기억에 남지 않도록 하는 기능입니다.

기존 사용자 설정은 업데이트 후에도 유지됩니다.
</details>

---

## 👥 NPC 관리 (선택)

캐릭터 주변 인물의 기억을 인물별로 따로 정리하고 싶다면 NPC 로어북을 사용해 보세요.

### NPC 로어북 연결 및 생성

캐릭터 로어북 자동 연동을 켜면 NPC 로어북의 지정과 해제도 추가 로어북 목록에 반영됩니다.<br />
다른 채팅이나 사이드 프롬프트에서 사용하는 책은 연결을 유지합니다.<br />
연동을 해제해도 로어북 파일이나 항목은 삭제되지 않습니다.

- 이미 NPC 로어북이 있다면 사이드 프롬프트 아래 <b>NPC 관리 (선택)</b> → NPC 로어북을 지정
- 새 책을 만들거나 기존 기록을 정리하려면<br /><b>기억 정비소 → NPC 정리</b> → 기존 책 선택 또는 새 로어북 이름 지정 → 주입 방식 선택 → 다음!

<img src="assets/readme/notion-guide/ko/16-npc-link.svg" width="480" alt="기존 NPC 로어북 연결" />

*기존 NPC 로어북 연결*

<img src="assets/readme/notion-guide/ko/17-npc-workshop.svg" width="480" alt="기억 정비소의 NPC 정리" />

*기억 정비소의 NPC 정리*

<b>정리할 기록을 선택하고 검토하세요.</b>

- 기존 로어북의 인물별 항목은 이름을 확인하고 관리 대상으로 등록할 수 있습니다.
- Nexus에 이미 있는 개별 NPC 기록은 AI 호출 없이 복사할 수 있어요.
- 인물록에 여러 인물이 섞였거나 중복된 기록은 AI로 인물별 분리 및 갱신 제안을 받을 수 있습니다.<br />별도 분석 동의 → 변경안 확인 → 승인!

원본 로어북과 기록은 보존합니다.<br />검증된 활성 개별 NPC 복사본이 있을 때만 현재 서사에서 중복되는 Nexus 원본 주입을 대신합니다.

<b>이후 NPC 기록도 갱신하고 싶다면?</b>

<b>NPC 관리 (선택)</b>에서 NPC 로어북과 자동 실행 설정을 관리하세요.<br />일반 프롬프트 선택 목록에는 NPC 기록이 없으며, 단독 실행창에서는 <b>NPC 기록</b>을 선택할 수 있어요.<br />일반 기억 수집으로 NPC 책이 자동 생성되지는 않습니다.

---

## ④ 메모리북을 통해 저장한 로어북을 정리시키고 싶다면? 기억 정비소!

Sloth 기본 화면의 현재 기억 옆 <b>기억 정비소</b> 버튼을 누르세요. 뒤로 버튼으로 돌아갈 수 있습니다.<br />
AI 작업이 끝나면 변경안을 검토할 수 있어요. 작업 중 정비소를 닫아도 됩니다.

<b>어떤 버튼을 누르면 될까요?</b>

- 기억이 얼마나 쌓였는지 보고 싶다면 → 기억 개요
- 중복되거나 앞뒤가 안 맞는 설정을 정리하고 싶다면 → Nexus 분석 및 정리
- 과거 설정을 바꾸거나 없던 사건을 추가하고 싶다면 → 기억 조작
- 사건을 합치거나 나누거나 짧게 만들고 싶다면 → Scene 정비
- 어떤 기억을 자주 불러올지 바꾸고 싶다면 → 기억 주입 변경
- 방금 수집한 기억이나 정비 결과를 되돌리고 싶다면 → 해당 되돌리기 버튼

<img src="assets/readme/notion-guide/ko/18-workshop.svg" width="480" alt="기억 정비소" />

### 🔎 기억 개요

<img src="assets/readme/notion-guide/ko/19-memory-overview.svg" width="480" alt="기억 개요" />

Nexus와 Memory의 저장 본문과 상시 설정 토큰을 한 표에서 비교하고 전체 Scene, 상시 Scene 수를 확인할 수 있습니다.<br />
크기순 항목, 최근 상시 Scene, 역할별 분량과 중복 문단은 필요할 때 펼치세요.<br />
항목을 선택하면 저장된 본문과 호환 확장의 번역을 읽을 수 있습니다.<br />
기억 개요의 번역은 열람용입니다.<br />
기억 편집에서 <b>Nexus 분석 및 정리</b>를 실행할 수 있습니다.

<b>읽기 전용입니다!</b>

### 🧹 Nexus 분석 및 정리

중복되거나 앞뒤가 안 맞는 기억이 있다면 AI에게 정리 제안을 받을 수 있습니다.

<img src="assets/readme/notion-guide/ko/20-memory-review.svg" width="480" alt="기억 분석 및 정리" />

Nexus 분석 및 정리 → 원하는 제안 체크 → 전체 변경 전후 보기 → <b>선택한 변경 적용</b>

제안 옆 번역문 보기를 누르면 이유와 근거를 함께 번역해 줍니다.<br />
전체 변경 전후에서 이전 기억은 펼쳐 보고, 수정된 기억의 편집 버튼으로 본문을 직접 수정할 수 있습니다.

- <b>정리 가능:</b> AI가 제안한 중복, 충돌, 오래된 내용 정리 또는 Core → Anchor 이동.<br />전체 변경 전후를 확인하고 승인합니다.
- <b>확인 필요:</b> 충돌이나 유효성 문제 등 직접 검토할 안내

기능을 선택한 뒤 원하는 변경만 승인하세요!<br />Core에서 Anchor로 옮긴 기억은 매번 주입되지 않을 수 있습니다.

<details>
<summary>💡 분석의 데이터와 안전장치</summary>

명시적으로 승인하면 분석 대상에 해당하는 활성 Nexus 기억을 기억 정비소 AI에 전달합니다.<br />별도로 지정하지 않았다면 수집 AI를 사용합니다.<br />채팅 원문은 보내지 않고 보호/비활성/아카이브 항목을 제외합니다.<br />원본, 대상, 설정 변경 시 안전하지 않은 저장을 막습니다.<br />의미의 정확성은 직접 확인해 주세요.
</details>

### 🪄 기억 조작

기존 이야기를 바꾸거나 채팅에서 실제로 진행하지 않은 사건을 추가하고 싶다면?<br />AI가 관련 기억 수정, 제거, 새 사건 추가와 타임스킵을 제안해 줍니다.

<img src="assets/readme/notion-guide/ko/21-revision-menu.svg" width="480" alt="기억 조작 메뉴" />

<img src="assets/readme/notion-guide/ko/22-revision-input.svg" width="480" alt="기억 조작 입력 화면" />

*기억 조작 입력 화면*

1. <b>기억 조작</b> → 원하는 변경 입력 → 기억 분석하기
   입력창의 예시를 참고해 자유롭게 요청하세요.
   - 두 사람이 지금까지 한 번도 함께 여행한 적 없는 설정으로 바꿔줘.
   - 첫 데이트 전에 함께 생일을 보낸 기억을 추가해줘.
   - 앞으로 5년간 두 사람이 연애를 이어가고, 각자의 직업을 갖고 동거를 시작한 기억을 만들어줘. 그 사이의 중요한 사건은 자연스럽게 구성해줘.
2. 수정 제안을 펼쳐 보고 바꿀 기억만 체크하세요.<br />모두 선택도 가능합니다.
3. <b>선택한 변경 N개 적용</b> → 완료!

번역문 보기를 한 번 누르면 펼친 기억의 변경 이유 / 이전 / 이후를 함께 번역해 줍니다.<br />수정된 기억은 원문 / 번역문 어느 쪽에서도 바로 편집할 수 있습니다.<br />번역문에서 바뀐 문단만 역번역하여 원문 언어로 저장합니다.

<img src="assets/readme/notion-guide/ko/23-revision-review.svg" width="480" alt="수정 제안 3개 중 2개 선택" />

*수정 제안 3개 중 2개 선택 (예시 화면)*

기억 제목을 누르면 상세 내용이 접히거나 펼쳐집니다.<br />체크박스는 저장할 기억만 선택할 때 사용하세요.<br />선택하지 않은 기억은 그대로 남습니다.

<b>채팅 원문은 그대로!</b><br />별도 백업 다운로드나 최종 적용 팝업 없이 선택한 변경을 저장합니다.<br />
새 Scene은 요청한 이야기 순서에 맞게 추가됩니다.<br />
타임스킵 후에는 같은 로어북을 연결한 새 채팅에서 이어가세요.

<details>
<summary>💡 분석 범위와 안전장치</summary>

- 활성 Nexus / Memory / 연결된 NPC 기록 중 지원 대상만 분석합니다.<br />보호된 기록, 비활성 기록, 특수 기록, 아카이브와 채팅 원문은 제외합니다.
- 기억 정비소 AI(미지정 시 수집 AI)를 사용합니다.<br />입력 한도나 저장 충돌 등으로 작업이 제한될 수 있어요.<br />모든 관련 기억을 찾는다는 보장은 없습니다.
- 원문과 관련 없는 기억, 키워드, 활성화 설정은 유지합니다.<br />수정한 기억은 일반 기억과 동일하며 새 사건에 따라 갱신될 수 있어요.<br />되돌리기 기록이 정상 저장되면 최근 수정을 되돌릴 수 있어요.<br />기록 저장에 실패하면 취소하거나 되돌리기가 보장되지 않는 상태로 저장할지 선택할 수 있습니다.
- Jev 없이도 사용할 수 있습니다.<br />원래 채팅과 분석 대상 밖의 기억은 수정하지 않습니다.
</details>

### ✂️ Scene 정비

- <b>Scene 병합:</b> 이어지는 완료 사건을 한 기록으로
- <b>Scene 분할:</b> 한 기록에 여러 사건이 섞였을 때
- <b>사건 줄이기:</b> 유독 긴 사건을 골라 정리

체크박스로 여러 후보를 고르거나 왼쪽 목록 번호를 범위로 입력합니다(예: 1-10, 15, 20-25).<br />
병합 후보가 같은 Scene을 공유하면 함께 선택할 수 없습니다.<br />
완성된 초안을 한 화면에서 확인하고 저장할 결과만 선택해 한 번에 저장합니다.<br />
실패하거나 적합한 변경안이 없는 기억은 그대로 유지되며, 일괄 저장은 정비 변경 되돌리기 한 건으로 기록합니다.<br />로어북 저장 완료 시 토스트 하나를 표시합니다.

합치기 / 나누기 / 줄이기도 제안이나 비교 묶음 단위로 번역할 수 있어요.<br />같은 작업에서 번역한 본문은 다음 검토창에서도 재사용합니다.<br />
이전 기억은 접어 둘 수 있고 수정된 기억은 마크다운으로 읽다가 편집 버튼으로 바로 수정합니다.<br />
사건 줄이기는 Timeline / Scene / Result를 한 본문으로 표시합니다.<br />
AI가 줄이는 부분은 Scene이며 직접 편집할 때는 전체를 수정할 수 있어요.<br />
병합 또는 분할에서 후보가 없으면 분석, 제외, 실패 수치와 변경 사항이 없음을 확인할 수 있어요.

<img src="assets/readme/notion-guide/ko/27-shorten-event.svg" width="480" alt="사건 줄이기" />

매번 기억을 합치고 압축하는 기능은 아닙니다.<br />필요한 때에만 한 번씩 사용하세요!

<details>
<summary>💡 사건 정비 전 확인</summary>

정비하기 전에 Memory를 백업하는 것을 추천합니다.<br />AI의 멍청 이슈로 이상한 변경이 발생할 수도 있습니다.<br />나누기는 표시된 원문 범위와 순서를 검증할 수 있고 기능을 지원하는 최신 완료 Scene에만 사용할 수 있습니다.<br />기존 기억은 아카이브에 보존합니다.<br />여러 사건이 같은 메시지를 참고할 수 있으며, 분할 후 원본의 전체 범위를 유지하고 범위 밖 메시지를 추가하지 않습니다.<br />확인할 수 없는 원문이나 복합적인 구형 참조는 제한될 수 있어요.
</details>

### 🗂️ 기억 주입 변경

이미 저장된 기억의 주입 방식도 바꾸고 싶다면?

- 역할별 일괄 변경: Nexus / Memory / 연결 NPC 책별 콜아웃에서 현재 주입 아이콘을 확인하세요.<br />여러 방식이 섞이면 아이콘을 함께 표시하고 대상이 없으면 하이픈(-)으로 표시합니다.
- 개별 기억: 책별 최초 5개 표시 → 더 보기(+5) 또는 전체 보기.<br />전체 선택은 아직 표시하지 않은 변경 가능한 기억까지 포함합니다.
- 방식 선택 → 변경 내용 검토 → 저장.<br />역할별 설정과 개별 선택이 겹치면 개별 선택이 우선합니다.
- 최근 완료 Scene 3개는 기본 상시 주입이며 직접 변경한 방식이 우선합니다.<br />월드인포 / 정비소에서 바꾼 방식은 다음 수집에도 유지됩니다.<br />본문과 신규 항목 기본 설정은 그대로예요.
- 개별 기억을 키워드 방식으로 바꿀 때 키워드가 없으면 입력할 수 있습니다.<br />역할별 일괄 변경에서 키워드가 부족한 항목은 건너뛰고 안내합니다.

<img src="assets/readme/notion-guide/ko/28-bulk-recall.svg" width="480" alt="역할별 일괄 변경" />

<img src="assets/readme/notion-guide/ko/29-individual-recall.svg" width="480" alt="개별 기억 목록" />

### ↩️ 마지막 수집 되돌리기

마지막으로 검증 및 저장된 수집을 되돌릴 수 있습니다.<br />
기억 정비소 → <b>마지막 수집 되돌리기</b> → 확인창에서 승인 또는 취소.<br />
해당 수집으로 숨긴 메시지도 복원됩니다. AI 호출은 없습니다.

최초 수집에서 새로 만든 책은 연결을 유지하며 이번 수집으로 생성된 항목만 제거합니다.<br />되돌리기 기록이 없거나 저장 확인에 실패했거나 외부에서 로어북을 수정한 경우 되돌리기가 제한될 수 있습니다.

### ↩️ 정비 변경 되돌리기

기억 정비소 → <b>정비 변경 되돌리기</b> → 이력 선택 → 복원 검토 → 복원 또는 취소

<img src="assets/readme/notion-guide/ko/30-undo-workshop.svg" width="480" alt="정비 변경 되돌리기" />

저장된 정비 변경의 종류, 날짜, 변경된 로어북을 확인할 수 있습니다.<br />
최근 최대 12건을 용량 한도 내에서 기록합니다.<br />
AI 호출 없이 복원합니다.<br />
이후 해당 로어북이 달라지면 복원이 제한됩니다.<br />
되돌리기 기록을 저장할 수 없으면 취소하거나 기록 없이 저장할지 선택할 수 있습니다.<br />
마지막 수집 되돌리기와는 별개이며 이전 방식의 백업 복원도 사용할 수 있습니다.

### 📝 요약 건너뛸 구간 등록

기억 정비소 → <b>요약 건너뛸 구간 등록</b>

<img src="assets/readme/notion-guide/ko/24-register-ranges.svg" width="480" alt="요약 건너뛸 구간 등록" />

현재 Memory에 이미 저장한 원문 메시지 번호만 입력합니다.<br />예: <code>0-18, 22-25</code>.

원문에서 일치한 구절은 확인을 돕는 단서일 뿐입니다.<br />실제 보존 범위만 등록하고 빈 칸으로 등록을 지울 수 있어요.<br />새 기억을 만들거나 구형 Scene을 자동 회전 대상으로 인증하는 기능은 아닙니다.

<details>
<summary>📕 기존 메모리북을 쓰고 싶다면?</summary>

사용 모드를 기존 메모리북으로 변경하세요.<br />구간 지정, 일반 기억, 클립, 주제별 클립, 사이드 프롬프트, 통합, 압축을 쓸 수 있습니다.<br />탭 전환과 모드 변경은 다르고 그룹 채팅은 기존 모드를 사용합니다.

[원본 기능 전체 사용설명서](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/Start_Here.md)
</details>

---

## ⑤ 기억 수집 통계 및 복구 (통제광 전용)

기본 화면의 수집 기록 또는 수집 설정 → <b>최근 수집 통계</b>

<img src="assets/readme/notion-guide/ko/25-statistics.svg" width="480" alt="최근 수집 통계" />

### 최근 수집 통계에서 확인할 수 있는 것

- <b>AI 사용량:</b> 입력/출력 토큰 및 비용 (캐시는 상세 정보에서 확인)
- <b>수집 시간:</b> 소요 시간 및 AI 요청 횟수
- <b>저장 결과:</b> 새로 저장한 사건 수, 생성하거나 갱신한 Nexus 항목 수
- <b>수집 상태:</b> 저장 성공/실패

최근 30회의 수집 기록을 현재 브라우저에 보관합니다. (롤플 모델이 아닌 기억 수집용 AI의 사용량입니다!)

<details>
<summary>💡 통계와 저장 복구에 관해</summary>

- 수집 되돌리기가 중단됐다는 안내가 나오면 기억 정비소의 <b>마지막 수집 되돌리기</b>를 다시 실행하세요.
- 공급자가 보고한 값과 추정값은 별개입니다.<br />측정하지 못한 값은 0으로 취급하지 않으며 캐시 토큰은 중복 합산하지 않습니다.
- 로컬 통계 삭제는 이 브라우저의 통계만 삭제합니다.<br />기억, 설정, 복구 기록은 유지되고 통계에 채팅 본문이나 인증정보를 저장하지 않습니다.
- 기억 수집, 요약 검증, 사이드 프롬프트 요청을 구분해 볼 수 있어요.
- 알아볼 수 있는 양식 오류는 AI 재호출 없이 정리합니다.<br />선택한 기억과 사이드 프롬프트 전체를 작성한 뒤 저장합니다.<br />실패한 AI 응답은 보관하지 않으며 수집에 실패하면 사유와 다시 수집할 방법을 안내합니다.
- 로어북 저장은 확인됐지만 수집 기록이나 Hide 확인에 문제가 생기면 저장 성공 상태를 유지하고 경고를 표시합니다.<br />다시 수집하기 전에 저장된 기억과 숨긴 메시지를 확인하세요.<br />이 경고만으로 새 AI 요청을 제안하지 않습니다.
- 수집은 원문 범위, 정확한 저장 대상과 데이터 구조를 확인합니다.<br />기억 내용은 AI가 판단하며 Scene이나 Nexus 변경에 별도 인용 근거를 요구하지 않아요.
- UID, 로어북 소속, 원문 범위, 동시 수정 및 실제 저장 확인은 유지됩니다.<br />서버 저장 실패 시 안전한 원상복구를 시도하며 복원 여부를 확인하지 못하면 안내합니다.<br />별도 백업을 권장합니다.
</details>

## 🧩 함께 쓰면 좋은 확장

[게으름뱅이 로어북 예산 관리기 Lorebook Ordering (Sloth)](https://github.com/AmbasaS2/SillyTavern-LorebookOrdering#korean) 🔮

각 로어북의 중요도 등을 설정해 <b>로어북 입력 예산을 관리하는 확장</b>입니다.<br />Jev 기능을 사용하면 <b>Jev가 직접 중요도를 판단해 주입</b>하게 할 수도 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 저장된 기억의 호출과 예산을 예산 관리기가 관리합니다.<br />Jev를 쓰면 오래된 기억을 지금 장면에 맞춰 골라 줄 수도 있습니다.

[게으름뱅이 월드인포인포 WorldInfo Info (Sloth)](https://github.com/AmbasaS2/SillyTavern-WorldInfoInfo#korean)

<b>이번 답변에 실제로 주입된 로어와 발동 이유</b>를 확인하는 확장입니다.<br />로어 인사이트에서는 로어북별 토큰과 확인된 제외 이유도 볼 수 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 저장한 기억이 이번 RP에 진짜 들어갔는지 쉽게 확인합니다.

[로어북 매니저: 게으름뱅이 Lorebook Manager (Sloth)](https://github.com/AmbasaS2/lore-manager#korean)

로어북을 <b>별도의 플로팅 창에서</b> 읽기 편하게 관리할 수 있는 확장입니다.<br />모바일에서도 쉽게 로어 항목을 찾아낼 수 있습니다.

<b>메모리북과 어떤 호환?</b><br />메모리북으로 생성된 넥서스와 메모리를 로어북 매니저로 쉽게 읽어볼 수 있습니다.

[게으름뱅이 기억 확장 프로그램 4종 연동 사용설명서](docs/four-extensions-guide.md#한국어-안내)

다만 모든 연동은 <b>선택 사항</b>이며, 게으름뱅이 메모리북은 단독으로도 사용할 수 있습니다!

#### 📋 원작 및 라이선스

[원작 저장소](https://github.com/aikohanasaki/SillyTavern-MemoryBooks) / [원본 시작 안내](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/Start_Here.md) / [실리태번 기억 방식 설명](https://www.hanasaki.ai/ref/stmemory.html) / [AGPL-3.0 라이선스](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/blob/main/LICENSE)

Copyright © 2026 AmbasaS2<br />Licensed under the GNU Affero General Public License v3.0.

<details>
<summary>기존 README의 추가 호환 안내</summary>

- 호환되는 기존 사이드 프롬프트는 게으름뱅이 모드에서 사용할 수 있지만 기존 저장 대상과 실행 조건을 그대로 가져오지는 않습니다.<br />기존 사용자 정의 프롬프트를 공유할 수 있으며 편집과 공용 내장 프롬프트 복원은 기존 메모리북 관리자에서 합니다.<br />요약 형식과 사용자 지정 명령어 매크로가 필요한 프롬프트는 모드별로 관리합니다.
- 이 채팅 수집 AI 별도 기억을 끄면 선택창은 표시된 채 비활성화됩니다.<br />검증 AI가 없거나 실패해도 다른 공급자로 자동 전환하지 않습니다.
- 같은 작업에서 동일한 초안 번역을 재사용하고, 한도를 초과하는 묶음은 전송 전에 나눌 수 있습니다.<br />번역은 저장하지 않습니다.<br />알림 및 미니 메뉴의 세부 설정은 켰을 때 표시됩니다.
- 사건 자동 탐색은 제한된 묶음으로 처리합니다.<br />병합은 같은 원본 채팅의 Scene 2~16개를 대상으로 하며 검증할 수 없는 원문은 제외합니다.<br />원본 아카이브와 검증된 되돌리기 기록을 보존합니다.<br />기존 메모리북에서 Clip을 검토하던 중 원문이나 항목이 달라지면 검토를 다시 열어 저장하세요.
- 상시 주입도 실리태번과 선택적으로 연결한 예산 관리기의 예산 제한을 받습니다.<br />기억 개요의 저장 분량은 실제 주입량과 다릅니다.
- 수집, 검증, 사이드 프롬프트 및 AI 정비는 선택한 공급자에게 채팅이나 로어를 전송할 수 있습니다.<br />비용과 결과는 달라질 수 있습니다.<br />기억 개요, 통계 및 저장된 번역의 열람에는 추가 AI 요청이 없습니다.
- Duolingo와 하트 윤곽 아이콘은 [Font Awesome Free](https://fontawesome.com/) (© Fonticons, Inc., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))를 사용합니다.

</details>

---

<details>
<summary>Documentation basis / 검증 이력</summary>

**Earlier documentation and verification baseline / 과거 검증 기록:** User-facing UI reviewed against [d6c87d1](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/d6c87d1a0cbbdbc14ffcfda9d9e391cefd344687) (9.4.0-ambasa.7, including the subsequent setup layout polish).<br />Prompt text is not revised in this documentation update.<br />Earlier verified runtime [PR #19 / `204d0db`](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/commit/204d0dbe762aaafef62dcd92d7a1b9965568c566), merged to main on 2026-11-27.<br />Node 657/657 and Bun build; isolated SillyTavern 1.19.1 Chrome host verification of revised UI, role compatibility and storage safeguards.<br />UI-only follow-up [PR #21](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/21) passed 658 Node tests, a Bun build and isolated Chrome layout checks (390/1280px, Korean/English).<br />Follow-up [PR #22](https://github.com/AmbasaS2/SillyTavern-MemoryBooks/pull/22) passed 662 Node tests, a Bun build and four isolated Chrome layout checks.<br />Translation lookup compatibility was tested with synthetic records; live installed-device data and latency were not measured.<br />Actual AI accuracy and installed-device behavior vary.

</details>

## Original Memory Books documentation / 원본 기능 안내

> **Not sure how AI memory actually works?**  
> Read [How Memory Works in SillyTavern](https://www.hanasaki.ai/ref/stmemory.html) for a plain-language explanation of chat history, summaries, lorebooks, vector retrieval, trackers, and where Memory Books fits.

- [Quickstart / 원본 기능 시작하기](./Start_Here.md)
- [Memory Books AI Reference Manual / 원본 AI 참조 매뉴얼](userguides/1%20Memory_Books_AI_Reference_Manual.md): download and upload to an assistant to ask about the original features.
- [Original source / 원작 저장소](https://github.com/aikohanasaki/SillyTavern-MemoryBooks)

Fork modifications and documentation: AmbasaS2.<br />Thanks to Aiko Hanasaki for the original extension.

## Copyright and License

SillyTavern Memory Books is Copyright © 2024–2026 Aiko Hanasaki.

The original code in this repository is licensed under the GNU Affero General Public License v3.0.<br />Modified versions and forks must preserve applicable copyright and license notices, identify their modifications, and comply with the AGPL's source-availability requirements.

See [LICENSE](./LICENSE).

> 🐞 오류가 생기면 고급 설정 맨 아래의 **디버그 로그** 버튼에서 로그를 복사해 제보해 주세요.
