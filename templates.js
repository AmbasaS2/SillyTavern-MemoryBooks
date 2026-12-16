// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import { Handlebars } from '../../../../lib.js';

/**
 * Main settings template. The build precompiles this literal in place.
 */
export const settingsTemplate = Handlebars.compile(`
    {{#*inline "slothRolePicker"}}
              <div class="stmb-sloth-role-grid">
                <label for="stmb-sloth-role-nexus">
                  <strong data-i18n="STMemoryBooks_SlothNexusRole">Nexus · key facts and current state</strong>
                  <select id="stmb-sloth-role-nexus" class="text_pole">
                    <option value="" data-i18n="STMemoryBooks_SlothUnassigned">Choose a lorebook</option>
                    {{#if slothNexusMissing}}
                    <option selected disabled value="{{slothNexusMissingName}}">⚠ {{slothNexusMissingName}}</option>
                    {{/if}}
                    {{#each slothNexusRoleOptions}}
                    <option value="{{name}}" {{#if selected}}selected{{/if}} {{#if disabled}}disabled{{/if}}>{{name}}</option>
                    {{/each}}
                    {{#if slothUnlinkedBooks}}
                    <optgroup label="Unlinked lorebooks" data-i18n="[label]STMemoryBooks_SlothUnlinkedBooks" {{#unless slothAutoLinkCharacterBooks}}disabled{{/unless}}>
                      {{#each slothUnlinkedBooks}}<option value="{{this}}">{{this}}</option>{{/each}}
                    </optgroup>
                    {{/if}}
                  </select>
                </label>
                <label for="stmb-sloth-role-memory">
                  <strong data-i18n="STMemoryBooks_SlothMemoryRole">Memory · scenes to remember</strong>
                  <select id="stmb-sloth-role-memory" class="text_pole">
                    <option value="" data-i18n="STMemoryBooks_SlothUnassigned">Choose a lorebook</option>
                    {{#if slothMemoryMissing}}
                    <option selected disabled value="{{slothMemoryMissingName}}">⚠ {{slothMemoryMissingName}}</option>
                    {{/if}}
                    {{#each slothMemoryRoleOptions}}
                    <option value="{{name}}" {{#if selected}}selected{{/if}} {{#if disabled}}disabled{{/if}}>{{name}}</option>
                    {{/each}}
                    {{#if slothUnlinkedBooks}}
                    <optgroup label="Unlinked lorebooks" data-i18n="[label]STMemoryBooks_SlothUnlinkedBooks" {{#unless slothAutoLinkCharacterBooks}}disabled{{/unless}}>
                      {{#each slothUnlinkedBooks}}<option value="{{this}}">{{this}}</option>{{/each}}
                    </optgroup>
                    {{/if}}
                  </select>
                </label>
              </div>
    {{/inline}}
    <div class="stmb-workspace">
        <header class="stmb-workspace-header">
          <div class="stmb-workspace-brand">
            <h2><i class="fa-solid fa-book" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_Settings">Memory Books (Sloth)</span></h2>
          </div>
          <select id="stmb-memorybooks-mode" class="text_pole" aria-label="Mode" data-i18n="[aria-label]STMemoryBooks_Mode" {{#unless slothCharacterAvailable}}disabled{{/unless}}>
            <option value="original" {{#unless slothModeActive}}selected{{/unless}} data-i18n="STMemoryBooks_OriginalTab">Original Memory Books</option>
            <option value="sloth" {{#if slothModeActive}}selected{{/if}} {{#unless slothCharacterAvailable}}disabled{{/unless}}>For 게으름뱅이</option>
          </select>
          <button type="button" id="stmb-sloth-tutorial" class="menu_button stmb-tutorial-trigger" title="Sloth quick guide" aria-label="Sloth quick guide" data-i18n="[title]STMemoryBooks_SlothTutorialLabel;[aria-label]STMemoryBooks_SlothTutorialLabel"><i class="fa-solid fa-circle-question" aria-hidden="true"></i></button>
        </header>
        <div class="stmb-workspace-tabs" role="tablist" aria-label="Memory Books (Sloth)" data-i18n="[aria-label]STMemoryBooks_Settings">
          <button type="button" id="stmb-sloth-tab" role="tab" aria-selected="true" aria-controls="stmb-sloth-panel" data-stmb-workspace-tab="sloth">For 게으름뱅이</button>
          <button type="button" id="stmb-original-tab" role="tab" aria-selected="false" aria-controls="stmb-original-panel" tabindex="-1" data-stmb-workspace-tab="original" data-i18n="STMemoryBooks_OriginalTab">Original Memory Books</button>
        </div>
        <section id="stmb-sloth-panel" class="stmb-tab-panel" role="tabpanel" aria-labelledby="stmb-sloth-tab" data-mode-active="{{#if slothModeActive}}true{{else}}false{{/if}}">
        <p id="stmb-sloth-mode-inactive" {{#if slothModeActive}}hidden{{/if}} data-i18n="STMemoryBooks_ModeSlothRequired">Choose Sloth mode in Memory Books settings first.</p>
        {{#unless isGroupChat}}
        <section id="stmb-sloth-home" class="stmb-sloth-home" aria-labelledby="stmb-sloth-home-count-label">
          <div id="stmb-sloth-home-notice" class="stmb-sloth-home-notice" hidden>
            <p id="stmb-sloth-home-warning" role="status"></p>
            <button type="button" class="menu_button" id="stmb-sloth-home-resolve" hidden></button>
          </div>
          <div class="stmb-sloth-home-card">
            <div class="stmb-sloth-home-section-title"><h3 id="stmb-sloth-home-count-label" data-i18n="STMemoryBooks_SlothHomeUncollected">Uncollected messages</h3><span id="stmb-sloth-home-range"></span></div>
            <div class="stmb-sloth-home-reading"><strong id="stmb-sloth-home-count">—</strong><span data-i18n="STMemoryBooks_SlothHomeCountUnit">messages</span></div>
            <div class="stmb-sloth-home-meta"><span id="stmb-sloth-home-scope"></span><span id="stmb-sloth-home-auto"></span></div>
            <div class="stmb-sloth-home-actions">
              <button type="button" id="stmb-sloth-home-collect" class="menu_button" data-stmb-sloth-action="collect" data-i18n="STMemoryBooks_SlothCollectButton" disabled>Collect memories</button>
              <button type="button" id="stmb-sloth-home-partial" class="menu_button" data-stmb-sloth-action="home-partial" data-i18n="STMemoryBooks_SlothMiniPartial" disabled>Collect a range</button>
              <button type="button" class="menu_button" data-stmb-sloth-action="home-side" data-i18n="STMemoryBooks_SlothMiniSide">Side Prompts</button>
            </div>
            <div data-stmb-collection-progress role="status" hidden></div>
          </div>
          <div class="stmb-sloth-home-card">
            <div class="stmb-sloth-home-section-title">
              <h3 data-i18n="STMemoryBooks_SlothHomeCurrent">Current memory</h3>
              <button type="button" class="stmb-sloth-home-link" id="stmb-sloth-initial-held" data-stmb-sloth-action="nexus-held" hidden><i class="fa-solid fa-clock" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_NexusHoldTitle">Held Nexus proposals</span></button>
              <button type="button" class="stmb-sloth-home-link" id="stmb-sloth-home-workshop" data-stmb-sloth-drawer="stmb-manage-memories" {{#unless slothRoleActive}}hidden{{/unless}}><i class="fa-solid fa-wrench" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_SlothManageBooks">Memory Workshop</span> <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
            </div>
            <dl class="stmb-sloth-home-facts">
              <dt>Nexus</dt><dd id="stmb-sloth-home-nexus">{{slothNexusName}}</dd>
              <dt>Memory</dt><dd id="stmb-sloth-home-memory">{{slothMemoryName}}</dd>
              <dt data-i18n="STMemoryBooks_SlothHomeLastStored">Last saved message</dt><dd id="stmb-sloth-home-receipt"></dd>
              <dt data-i18n="STMemoryBooks_SlothHomeProfile">Collection AI</dt><dd id="stmb-sloth-home-profile"></dd>
            </dl>
            <div class="stmb-sloth-home-history">
              <div id="stmb-sloth-home-history-stats">
                <span data-i18n="STMemoryBooks_SlothStatsTitle">Recent collection statistics</span>
                <button type="button" class="stmb-sloth-home-link" data-stmb-sloth-action="collection-stats" data-i18n="STMemoryBooks_SlothHomeViewStats">View statistics</button>
              </div>
              <div id="stmb-sloth-home-history-result" hidden>
                <span data-i18n="STMemoryBooks_SlothHomeRecentResult">Recent collection result</span>
                <button type="button" class="stmb-sloth-home-link" data-stmb-sloth-action="recent-result" data-i18n="STMemoryBooks_SlothHomeViewResult">View result</button>
              </div>
            </div>
          </div>
        </section>
        <details id="stmb-sloth-lorebooks" class="stmb-sloth-roles stmb-box stmb-workspace-drawer" aria-labelledby="stmb-sloth-roles-title">
          <summary id="stmb-sloth-roles-title">
            <span data-i18n="STMemoryBooks_SlothRolesTitle">Lorebook setup</span>
            {{#if slothCharacterAvailable}}{{#if slothLinkedBooksAvailable}}{{#unless slothRoleActive}}<button type="button" id="stmb-sloth-roles-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-roles-help" aria-label="Lorebook setup" data-i18n="[aria-label]STMemoryBooks_SlothRolesTitle"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>{{/unless}}{{else}}{{#if slothFirstSetup}}<button type="button" id="stmb-sloth-roles-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-roles-help" aria-label="Lorebook setup" data-i18n="[aria-label]STMemoryBooks_SlothRolesTitle"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>{{/if}}{{/if}}{{/if}}
            <small id="stmb-sloth-lorebooks-summary" class="stmb-sloth-drawer-status"></small>
          </summary>
          {{#if slothCharacterAvailable}}
            {{#if slothLinkedBooksAvailable}}
              {{#unless slothRoleActive}}
                <small id="stmb-sloth-roles-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothRolesDescription" hidden>Choose the existing books to use for Nexus and Memory.</small>
              {{/unless}}
            {{else}}
              {{#if slothFirstSetup}}
              <small id="stmb-sloth-roles-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothNoBooksYet" hidden>Nexus and Memory will be created and linked when your first collection is saved.</small>
              {{else}}
              <p class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothNoLinkedBooks">No lorebooks are linked to this character in SillyTavern. Connect them in the character lorebook settings first.</p>
              {{/if}}
            {{/if}}
            {{#if slothRoleChoicesAvailable}}
              {{#unless slothChatOverrideActive}}{{> slothRolePicker}}{{/unless}}
              {{#if slothSharedBook}}
              <p class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothSharedBook">This book is already assigned to another character. Choose a separate book for these memories.</p>
              {{/if}}
              {{#if slothNexusMissing}}
              <p class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothMissingRole">A selected book is no longer linked to this character. Reconnect it or choose another.</p>
              {{else}}{{#if slothMemoryMissing}}
              <p class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothMissingRole">A selected book is no longer linked to this character. Reconnect it or choose another.</p>
              {{/if}}{{/if}}
            {{/if}}
            {{#if slothCanReconnect}}
            <button type="button" id="stmb-sloth-reconnect-role-books" class="menu_button" data-i18n="STMemoryBooks_SlothAutoLinkReconnect">Reconnect selected lorebooks</button>
            {{/if}}
            {{#if slothHasWorldBooks}}
            <label class="checkbox_label stmb-sloth-chat-override">
              <input id="stmb-sloth-linked-books-only" type="checkbox" {{#if slothLinkedBooksOnly}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_SlothLinkedBooksOnly">Show only lorebooks linked to this character</span>
            </label>
            {{/if}}
            {{#if slothMissingCompanion}}
            <div class="stmb-sloth-controls stmb-sloth-companion-controls">
              <button type="button" class="menu_button" data-stmb-sloth-action="companion" data-i18n="STMemoryBooks_SlothPrepareCompanion">Create the missing lorebook</button>
            </div>
            {{/if}}
            <hr class="stmb-sloth-settings-rule">
            <details id="stmb-sloth-injection-settings" class="stmb-sloth-injection-settings stmb-workspace-drawer">
              <summary><span data-i18n="STMemoryBooks_SlothInjectionSettings">Injection settings</span> <button type="button" id="stmb-sloth-recall-note-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-recall-note" aria-label="Injection settings" data-i18n="[aria-label]STMemoryBooks_SlothInjectionSettings"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button></summary>
              <div class="stmb-sloth-recall-columns">
                {{#each slothRecallSections}}
                <section class="stmb-sloth-recall-column">
                  <h4 data-i18n="{{key}}">{{title}}</h4>
                  {{#each fields}}
                  <div class="stmb-sloth-recall-row">
                    <span id="{{id}}-label" class="stmb-sloth-recall-label" {{#if isNexus}}data-i18n="[title]{{labelKey}}" title="{{title}}"{{else}}data-i18n="{{labelKey}}"{{/if}}>{{title}}</span>
                    {{#if locked}}
                    <span class="stmb-sloth-recall-icon stmb-sloth-recall-locked" data-mode="{{current.value}}" title="{{current.label}}" data-i18n="[title]{{current.key}}"><i class="{{current.icon}}" aria-hidden="true"></i><span data-i18n="{{current.key}}">{{current.label}}</span></span>
                    {{else}}
                    <div class="stmb-sloth-recall-control">
                      <select id="{{id}}" class="stmb-sloth-recall-value" hidden {{#if isNexus}}data-stmb-nexus-recall-kind="{{kind}}"{{/if}}>
                        {{#each options}}<option value="{{value}}" data-recall-icon="{{icon}}" {{#if selected}}selected{{/if}} data-i18n="{{key}}">{{label}}</option>{{/each}}
                      </select>
                      <button type="button" id="{{id}}-trigger" class="stmb-sloth-recall-icon" data-stmb-recall-trigger="{{id}}" data-mode="{{current.value}}" aria-expanded="false" aria-controls="{{id}}-popover" aria-labelledby="{{id}}-label {{id}}-mode" title="{{current.label}}" data-i18n="[title]{{current.key}}"><i class="{{current.icon}}" aria-hidden="true"></i><span id="{{id}}-mode" data-i18n="{{current.key}}">{{current.label}}</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
                      <div id="{{id}}-popover" class="stmb-sloth-icon-popover stmb-sloth-recall-popover" popover="auto" hidden role="group" aria-labelledby="{{id}}-label">
                        {{#each options}}<button type="button" class="stmb-sloth-recall-icon" data-stmb-recall-choice="{{value}}" data-mode="{{value}}" aria-pressed="{{#if selected}}true{{else}}false{{/if}}" title="{{label}}" aria-label="{{label}}" data-i18n="[title]{{key}};[aria-label]{{key}}"><i class="{{icon}}" aria-hidden="true"></i></button>{{/each}}
                      </div>
                    </div>
                    {{/if}}
                  </div>
                  {{/each}}
                  <div class="stmb-sloth-recall-row">
                    <label for="{{positionId}}" class="stmb-sloth-recall-label" data-i18n="STMemoryBooks_InsertionPosition">Insertion position</label>
                    <select id="{{positionId}}" class="text_pole" data-stmb-sloth-insertion-position="{{positionRole}}">
                      {{#each positionOptions}}<option value="{{value}}" {{#if selected}}selected{{/if}}>{{label}}</option>{{/each}}
                    </select>
                  </div>
                </section>
                {{/each}}
              </div>
              <small id="stmb-sloth-recall-note" class="stmb-sloth-help stmb-sloth-recall-note" data-i18n="STMemoryBooks_SlothRecallNewEntries" hidden>For new entries. Existing entry settings are preserved.</small>
              {{#if slothRoleActive}}
              <button type="button" class="stmb-sloth-home-link" data-stmb-sloth-action="recall-apply" data-i18n="STMemoryBooks_SlothRecallApplyExisting">Change existing memory injection</button>
              {{/if}}
            </details>
          {{else}}
            <p data-i18n="STMemoryBooks_SlothSelectCharacter">Choose a character to configure its lorebooks.</p>
          {{/if}}
        </details>
        {{else}}
          <p data-i18n="STMemoryBooks_SlothSelectCharacter">Choose an individual character chat to connect lorebooks.</p>
        {{/unless}}
        {{#if slothCharacterAvailable}}
        <details id="stmb-sloth-collection-settings" class="stmb-workspace-panel stmb-workspace-drawer" aria-labelledby="stmb-sloth-settings-title">
          <summary id="stmb-sloth-settings-title"><span data-i18n="STMemoryBooks_SlothCollectionSettings">Collection settings</span><small id="stmb-sloth-profile-summary" class="stmb-sloth-drawer-status"></small></summary>
        <div class="stmb-sloth-settings-fields">
        <label for="stmb-sloth-profile-select" class="stmb-sloth-select-row">
            <span data-i18n="STMemoryBooks_SlothAIModule">Memory collection AI</span>
            <select id="stmb-sloth-profile-select" class="text_pole">
                {{#if slothConnectionProfileMissing}}
                <option value="st:{{slothConnectionProfileId}}" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#if slothProfileMissing}}
                <option value="missing" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#each slothProfiles}}
                <option value="{{@index}}" {{#unless @root.slothConnectionProfileId}}{{#if isSlothProfile}}selected{{/if}}{{/unless}}>{{name}}</option>
                {{/each}}
                {{#each slothConnectionProfiles}}
                <option value="st:{{id}}" {{#if selected}}selected{{/if}} title="{{model}}">{{name}}</option>
                {{/each}}
            </select>
        </label>
        </div>
        <hr class="stmb-sloth-settings-rule">
        <div data-stmb-prompt-library-slot="summary"></div>
        <button type="button" class="stmb-sloth-home-link" data-stmb-sloth-action="collection-stats" data-i18n="STMemoryBooks_SlothStatsTitle">Recent collection statistics</button>
        </details>
        {{/if}}
        <details id="stmb-sloth-auto" class="stmb-workspace-panel stmb-workspace-drawer">
          <summary><span data-i18n="STMemoryBooks_SlothAutoTitle">Automatic collection</span> <button type="button" id="stmb-sloth-auto-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-auto-help" aria-label="Automatic collection" data-i18n="[aria-label]STMemoryBooks_SlothAutoTitle"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button><small id="stmb-sloth-auto-summary" class="stmb-sloth-drawer-status"></small></summary>
          <div class="stmb-sloth-auto-fields">
            <label class="checkbox_label">
              <input id="stmb-sloth-auto-enabled" type="checkbox" {{#if slothAutoEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_SlothAutoEnable">Collect memories automatically</span>
            </label>
            <label class="stmb-sloth-select-row" for="stmb-sloth-auto-mode" {{#unless slothAutoEnabled}}hidden{{/unless}}>
              <span data-i18n="STMemoryBooks_SlothAutoIntervalUnit">Interval unit</span>
              <select class="text_pole" id="stmb-sloth-auto-mode">
                <option value="tokens" {{#if slothAutoUsesTokens}}selected{{/if}} data-i18n="STMemoryBooks_Tokens">Tokens</option>
                <option value="messages" {{#unless slothAutoUsesTokens}}selected{{/unless}} data-i18n="STMemoryBooks_SlothAutoMessageUnit">Messages</option>
              </select>
            </label>
            <label class="stmb-sloth-select-row" for="stmb-sloth-auto-interval" {{#unless slothAutoEnabled}}hidden{{/unless}}>
              <span data-i18n="STMemoryBooks_SlothAutoInterval">Collect every</span>
              <input id="stmb-sloth-auto-interval" type="number" min="1" max="{{slothAutoIntervalMax}}" class="text_pole" value="{{slothAutoInterval}}">
            </label>
            <div id="stmb-sloth-auto-progress" class="stmb-sloth-auto-progress" hidden>
              <small id="stmb-sloth-auto-status" role="status"></small>
              <progress id="stmb-sloth-auto-bar" max="1" value="0" hidden></progress>
            </div>
            <small id="stmb-sloth-auto-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothAutoHelp" hidden>In chats with Nexus and Memory linked, completed events are saved after a reply once enough unsaved messages accumulate.
The same Hide settings apply to manual and automatic collection.</small>
          </div>
        </details>
        <details id="stmb-sloth-side-prompts" class="stmb-workspace-panel stmb-workspace-drawer" aria-labelledby="stmb-sloth-side-title">
          <summary id="stmb-sloth-side-title">
            <span data-i18n="STMemoryBooks_Compaction_TypeSidePrompt">Side Prompt</span>
            <button type="button" id="stmb-sloth-side-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-side-help"
              aria-label="Side Prompt help" data-i18n="[aria-label]STMemoryBooks_SlothSideHelpTitle">
              <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
            </button>
          </summary>
          <small id="stmb-sloth-side-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothSidePromptHelp" hidden>Choose a destination for each prompt.

Checked prompts follow manual memory collection, or run independently at their configured tracker interval.

Standalone runs can select any configured prompt, even if unchecked.
The selection applies only to that run and character.</small>
          <div data-stmb-prompt-library-slot="side"></div>
          <div class="stmb-sloth-controls stmb-side-controls">
            {{#if slothCharacterAvailable}}
            <button type="button" class="menu_button stmb-sloth-side-inline-confirm" data-stmb-sloth-action="followup" data-i18n="STMemoryBooks_SlothSidePromptAction">Run Side Prompts</button>
            {{/if}}
          </div>
          {{#if slothCharacterAvailable}}
          <details id="stmb-sloth-npc-settings" class="stmb-side-card-options stmb-side-npc">
            <summary><span data-i18n="STMemoryBooks_SlothNpcOptionalTitle">NPC management (optional)</span>
              {{#if slothNpcName}}<small>{{slothNpcName}}</small>{{else}}<small data-i18n="STMemoryBooks_SlothNpcOptionalNone">Not used</small>{{/if}}
            </summary>
            <label for="stmb-sloth-role-npc" class="stmb-side-writing-field">
              <span data-i18n="STMemoryBooks_SlothNpcRole">NPC lorebook</span>
              <select id="stmb-sloth-role-npc" class="text_pole">
                <option value="" data-i18n="STMemoryBooks_SlothNpcOptionalNone">Not used</option>
                {{#if slothNpcMissingName}}<option selected disabled value="{{slothNpcMissingName}}">⚠ {{slothNpcMissingName}}</option>{{/if}}
                {{#each slothNpcRoleOptions}}<option value="{{name}}" {{#if selected}}selected{{/if}}>{{name}}</option>{{/each}}
              </select>
            </label>
            {{#if slothRoleActive}}
            <button type="button" class="menu_button" data-stmb-sloth-action="npc-migrate">
              <i class="fa-solid fa-address-book" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_SlothSideNpcOrganize">Organize NPCs / create lorebook</span>
            </button>
            {{/if}}
            {{#if slothNpcName}}
            <details id="stmb-sloth-npc-run-settings" class="stmb-side-card-options">
              <summary data-i18n="STMemoryBooks_SlothSideSlotSettings">Save and run settings</summary>
              <label class="checkbox_label">
                <input type="checkbox" id="stmb-sloth-npc-linked" data-stmb-side-preset-id="sloth-npc-records" {{#if slothNpcLinked}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_SlothSideLink">Include with memory collection or configured tracker</span>
              </label>
              <label class="stmb-side-writing-field">
                <span data-i18n="STMemoryBooks_SlothSideInjection">Injection mode</span>
                <select class="text_pole" id="stmb-sloth-npc-recall">{{#each slothNpcRecallOptions}}<option value="{{value}}" {{#if selected}}selected{{/if}}>{{label}}</option>{{/each}}</select>
              </label>
              <div class="stmb-side-tracker">
                <label class="stmb-sloth-select-row">
                  <span data-i18n="STMemoryBooks_SlothTrackerInterval">Tracker interval (0 = off)</span>
                  <input class="text_pole" type="number" id="stmb-sloth-npc-tracker" min="0" max="10000" step="1" value="{{slothNpcTrackerInterval}}" {{#unless slothNpcLinked}}disabled{{/unless}}>
                </label>
                <small class="stmb-side-hint" data-i18n="STMemoryBooks_SlothTrackerHelp">Automatically run only this linked Side Prompt after this many visible messages.</small>
                <button class="menu_button" type="button" id="stmb-sloth-npc-tracker-reset" {{#unless slothNpcLinked}}disabled{{/unless}} data-i18n="STMemoryBooks_SlothTrackerReset">Count again from current message</button>
              </div>
            </details>
            {{/if}}
          </details>
          {{/if}}
        </details>
        <details id="stmb-sloth-advanced" class="stmb-workspace-drawer">
          <summary data-i18n="STMemoryBooks_SlothAdvanced">Advanced settings</summary>
          <div class="stmb-sloth-advanced-fields">
            <details id="stmb-sloth-advanced-ai" class="stmb-workspace-drawer stmb-sloth-advanced-group">
            <summary data-i18n="STMemoryBooks_SlothAdvancedAI">AI settings</summary>
            <div class="stmb-sloth-advanced-group-fields">
            <button type="button" class="menu_button" data-stmb-prompt-order data-i18n="STMemoryBooks_PromptOrder_Title">Prompt block order</button>
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label">
                <input id="stmb-sloth-remember-profile" type="checkbox" aria-controls="stmb-sloth-chat-profile-row" aria-describedby="stmb-sloth-remember-profile-help" {{#if slothRememberProfile}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_SlothRememberProfile">Remember collection AI for this chat</span>
              </label>
              <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-remember-profile-help" aria-label="Remember collection AI for this chat" data-i18n="[aria-label]STMemoryBooks_SlothRememberProfile"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-sloth-remember-profile-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothRememberProfileHelp" hidden>When enabled, choose a collection AI below for this chat only.
When disabled, this chat uses the default AI in Collection settings.</small>
            {{#if slothCharacterAvailable}}
            <label id="stmb-sloth-chat-profile-row" for="stmb-sloth-chat-profile-select" class="stmb-sloth-select-row" {{#unless slothRememberProfile}}hidden{{/unless}}>
              <span data-i18n="STMemoryBooks_SlothChatCollectionAI">Separate AI for this chat only</span>
              <select id="stmb-sloth-chat-profile-select" class="text_pole" {{#unless slothRememberProfile}}disabled{{/unless}}>
                {{#if slothChatMissing}}
                <option value="{{slothChatValue}}" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#each slothProfiles}}
                <option value="{{@index}}" {{#if isChatProfile}}selected{{/if}}>{{name}}</option>
                {{/each}}
                {{#each slothConnectionProfiles}}
                <option value="st:{{id}}" {{#if chatSelected}}selected{{/if}} title="{{model}}">{{name}}</option>
                {{/each}}
              </select>
            </label>
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label">
                <input id="stmb-sloth-summary-review" type="checkbox" aria-describedby="stmb-sloth-summary-review-help" {{#if slothSummaryReview}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_SlothSummaryReview">Review and retry summaries</span>
              </label>
              <button type="button" id="stmb-sloth-summary-review-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-summary-review-help" aria-label="Review and retry summaries" data-i18n="[aria-label]STMemoryBooks_SlothSummaryReview"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-sloth-summary-review-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothSummaryReviewHelp" hidden>Check for major omissions or distortions.
Up to one extra request uses the selected review AI; reusing a retained response makes no extra request.</small>
            <label for="stmb-sloth-review-profile" class="stmb-sloth-select-row" {{#unless slothSummaryReview}}hidden{{/unless}}>
              <span data-i18n="STMemoryBooks_SlothReviewAI">Summary review AI</span>
              <select id="stmb-sloth-review-profile" class="text_pole" {{#unless slothSummaryReview}}disabled{{/unless}}>
                <option value="inherit" {{#if slothReviewInherit}}selected{{/if}} data-i18n="STMemoryBooks_SlothMaintenanceInherit">Use collection AI</option>
                {{#if slothReviewMissing}}
                <option value="{{slothReviewValue}}" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#each slothProfiles}}
                <option value="{{@index}}" {{#if isReviewProfile}}selected{{/if}}>{{name}}</option>
                {{/each}}
                {{#each slothConnectionProfiles}}
                <option value="st:{{id}}" {{#if reviewSelected}}selected{{/if}} title="{{model}}">{{name}}</option>
                {{/each}}
              </select>
            </label>
            {{/if}}
            <label for="stmb-sloth-side-translation-profile" class="stmb-sloth-select-row">
              <span data-i18n="STMemoryBooks_SlothSideTranslationAI">Draft translation AI</span>
              <select id="stmb-sloth-side-translation-profile" class="text_pole">
                <option value="inherit" {{#if slothTranslationInherit}}selected{{/if}} data-i18n="STMemoryBooks_SlothMaintenanceInherit">Use collection AI</option>
                {{#if slothTranslationMissing}}
                <option value="{{slothTranslationValue}}" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#each slothProfiles}}
                <option value="{{@index}}" {{#if isTranslationProfile}}selected{{/if}}>{{name}}</option>
                {{/each}}
                {{#each slothConnectionProfiles}}
                <option value="st:{{id}}" {{#if translationSelected}}selected{{/if}} title="{{model}}">{{name}}</option>
                {{/each}}
              </select>
            </label>
            <div class="stmb-sloth-select-row">
              <div class="stmb-sloth-help-row">
                <label for="stmb-sloth-maintenance-profile" data-i18n="STMemoryBooks_SlothMaintenanceAI">Memory Workshop AI</label>
                <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-maintenance-profile-help" aria-label="Memory Workshop AI" data-i18n="[aria-label]STMemoryBooks_SlothMaintenanceAI"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
              </div>
              <select id="stmb-sloth-maintenance-profile" aria-describedby="stmb-sloth-maintenance-profile-help" class="text_pole">
                <option value="inherit" {{#if slothMaintenanceInherit}}selected{{/if}} data-i18n="STMemoryBooks_SlothMaintenanceInherit">Use collection AI</option>
                {{#if slothMaintenanceMissing}}
                <option value="{{slothMaintenanceValue}}" selected disabled data-stmb-missing-profile data-i18n="STMemoryBooks_MissingConnectionProfile">Missing connection profile</option>
                {{/if}}
                {{#each slothProfiles}}
                <option value="{{@index}}" {{#if isMaintenanceProfile}}selected{{/if}}>{{name}}</option>
                {{/each}}
                {{#each slothConnectionProfiles}}
                <option value="st:{{id}}" {{#if maintenanceSelected}}selected{{/if}} title="{{model}}">{{name}}</option>
                {{/each}}
              </select>
              <small id="stmb-sloth-maintenance-profile-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothMaintenanceAIHelp" hidden>Used for Memory Workshop operations, including merging, splitting, shortening, and revising memories.
If not selected, uses the collection AI for this chat.</small>
            </div>
            <div class="stmb-sloth-select-row">
              <div class="stmb-sloth-help-row">
                <label for="stmb-sloth-max-response-tokens" data-i18n="STMemoryBooks_SlothMaxResponseTokens">Max response tokens</label>
                <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-max-response-tokens-help" aria-label="Max response tokens" data-i18n="[aria-label]STMemoryBooks_SlothMaxResponseTokens"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
              </div>
              <input id="stmb-sloth-max-response-tokens" aria-describedby="stmb-sloth-max-response-tokens-help" type="number" min="1" step="1" class="text_pole" value="{{slothMaxResponseTokens}}">
              <small id="stmb-sloth-max-response-tokens-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothMaxResponseTokensHelp" hidden>Maximum output per Sloth AI request (default: 20,000).
Reasoning tokens may count toward this limit. The provider may enforce a lower limit.
This does not change normal roleplay or Original Memory Books settings.</small>
            </div>
            <div class="stmb-sloth-select-row">
              <div class="stmb-sloth-help-row">
                <label for="stmb-sloth-ai-timeout" data-i18n="STMemoryBooks_SlothAiTimeout">AI request timeout (seconds)</label>
                <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-ai-timeout-help" aria-label="AI request timeout (seconds)" data-i18n="[aria-label]STMemoryBooks_SlothAiTimeout"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
              </div>
              <input id="stmb-sloth-ai-timeout" aria-describedby="stmb-sloth-ai-timeout-help" type="number" min="0" max="{{slothAiTimeoutMax}}" step="1" class="text_pole" value="{{slothAiTimeoutSeconds}}">
              <small id="stmb-sloth-ai-timeout-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothAiTimeoutHelp" hidden>Maximum wait per AI request in Sloth mode.
0 keeps the existing behavior.
It does not affect normal roleplay, review, or saving.</small>
            </div>
            </div>
            </details>
            <details id="stmb-sloth-advanced-chat" class="stmb-workspace-drawer stmb-sloth-advanced-group">
            <summary data-i18n="STMemoryBooks_SlothAdvancedChat">Chat and memory management</summary>
            <div class="stmb-sloth-advanced-group-fields">
            {{#if slothCharacterAvailable}}
            <div class="stmb-sloth-help-row">
            <label class="checkbox_label" for="stmb-sloth-auto-link-character-books">
              <input id="stmb-sloth-auto-link-character-books" type="checkbox" aria-describedby="stmb-sloth-auto-link-help" {{#if slothAutoLinkCharacterBooks}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_SlothAutoLinkCharacterBooks">Automatically link character lorebooks</span>
            </label>
            <button type="button" id="stmb-sloth-auto-link-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-auto-link-help" aria-label="Automatically link character lorebooks" data-i18n="[aria-label]STMemoryBooks_SlothAutoLinkCharacterBooks"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-sloth-auto-link-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothAutoLinkCharacterBooksHelp" hidden>Assigning or clearing Nexus, Memory or NPC updates the character's auxiliary lorebooks.
NPC books still used by another chat or Side Prompt stay linked.</small>
            {{/if}}
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label"><input id="stmb-sloth-auto-rollback" type="checkbox" {{#if slothAutoRollbackEnabled}}checked{{/if}}><span data-i18n="STMemoryBooks_SlothUndoEnabled">Automatic rollback after message deletion</span></label>
              <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-undo-help" aria-label="Automatic rollback after message deletion" data-i18n="[aria-label]STMemoryBooks_SlothUndoEnabled"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-sloth-undo-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothUndoHelp" hidden>Undo the latest verified collection and its Hide changes in Memory Workshop.
This switch adds automatic rollback after verified deletion at the end of the chat.</small>
            {{#if hasStloBudget}}
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label">
                <input id="stmb-budget-auto" type="checkbox" aria-describedby="stmb-budget-auto-help" {{#if applyStloBudget}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_BudgetAuto">Apply recommended STLO settings automatically</span>
              </label>
              <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-budget-auto-help" aria-label="Apply recommended STLO settings automatically" data-i18n="[aria-label]STMemoryBooks_BudgetAuto"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-budget-auto-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_BudgetAutoHelp" hidden>After the first collection, apply recommended STLO settings to dedicated Memory Books lorebooks. Your own settings are preserved.</small>
            {{/if}}
            {{#if hasLoreTranslation}}
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label">
                <input id="stmb-translate-collected" type="checkbox" aria-describedby="stmb-translate-collected-help" {{#if translateCollected}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_TranslateCollected">Automatically translate collected memories</span>
              </label>
              <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-translate-collected-help" aria-label="Automatically translate collected memories" data-i18n="[aria-label]STMemoryBooks_TranslateCollected"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-translate-collected-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_TranslateCollectedHelp" hidden>After saving, Lorebook Manager translates only selected fields. It reuses previews when the source text and target language match. Missing fields may require additional AI requests.</small>
            {{/if}}
            <div class="stmb-sloth-hide-setting">
              <div class="stmb-sloth-help-row">
                <label class="checkbox_label">
                  <input id="stmb-sloth-hide-after" type="checkbox" {{#if slothHideAfter}}checked{{/if}}>
                  <span data-i18n="STMemoryBooks_SlothHideAfter">Hide saved chat messages after collection</span>
                </label>
                <button id="stmb-sloth-hide-help-toggle" type="button" class="stmb-sloth-info"
                  aria-expanded="false" aria-controls="stmb-sloth-hide-help" aria-label="How hiding works"
                  data-i18n="[aria-label]STMemoryBooks_SlothHideHelpTitle">
                  <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
                </button>
              </div>
              <small id="stmb-sloth-hide-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothHideHelp" hidden>When you choose to hide messages after collection, 0 hides everything saved in that run.
6 keeps the last six saved messages visible.
Messages that were not saved stay visible.</small>
              <div class="stmb-sloth-select-row" id="stmb-sloth-hide-recent-row" {{#unless slothHideAfter}}hidden{{/unless}}>
                <div class="stmb-sloth-help-row">
                  <label for="stmb-sloth-hide-recent" data-i18n="STMemoryBooks_SlothHideRecent">Recent collected messages to keep visible</label>
                  <button type="button" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-hide-recent-help" aria-label="Recent collected messages to keep visible" data-i18n="[aria-label]STMemoryBooks_SlothHideRecent"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
                </div>
                <input id="stmb-sloth-hide-recent" aria-describedby="stmb-sloth-hide-recent-help" type="number" min="0" max="9999" class="text_pole" value="{{slothHideRecent}}">
                <small id="stmb-sloth-hide-recent-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothHideRecentHelp" hidden>When hiding after collection, exclude this many of the most recent saved messages from /hide.
Zero hides all saved messages; uncollected messages remain visible.</small>
              </div>
            </div>
            {{#if slothCharacterAvailable}}
            <details id="stmb-sloth-chat-books" class="stmb-workspace-drawer stmb-sloth-chat-books">
              <summary><span data-i18n="STMemoryBooks_SlothChatBooksSettings">Chat-specific books / branches</span></summary>
              {{#if slothChatOverrideAvailable}}
              <div class="stmb-sloth-home-card">
              <h3 data-i18n="STMemoryBooks_SlothHomeCurrentChat">Current chat memory</h3>
              <dl class="stmb-sloth-home-facts">
                <dt data-i18n="STMemoryBooks_SlothHomeScope">Memory scope</dt><dd id="stmb-sloth-branch-scope"></dd>
                <dt>Nexus</dt><dd id="stmb-sloth-branch-nexus">{{slothNexusName}}</dd>
                <dt>Memory</dt><dd id="stmb-sloth-branch-memory">{{slothMemoryName}}</dd>
              </dl>
              </div>
              <div class="stmb-sloth-help-row">
                <label class="checkbox_label stmb-sloth-chat-override" for="stmb-sloth-chat-override">
                  <input id="stmb-sloth-chat-override" type="checkbox" aria-describedby="stmb-sloth-chat-override-help" {{#if slothChatOverrideActive}}checked{{/if}}>
                  <span data-i18n="STMemoryBooks_SlothChatOverride">Choose books for this chat only</span>
                </label>
                <button type="button" id="stmb-sloth-chat-override-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-chat-override-help" aria-label="Choose books for this chat only" data-i18n="[aria-label]STMemoryBooks_SlothChatOverride"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
              </div>
              <small id="stmb-sloth-chat-override-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothChatOverrideHelp" hidden>Other chats still use the character's default books.</small>
              {{#if slothChatOverrideActive}}{{#if slothRoleChoicesAvailable}}{{> slothRolePicker}}{{/if}}{{/if}}
              {{/if}}
              {{#if slothChatOverrideInvalid}}
              <p class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothChatOverrideInvalid">This chat override is invalid. Turn it off, or choose two different connected lorebooks.</p>
              {{/if}}
              {{#if slothBranch}}
              <hr class="stmb-sloth-settings-rule">
              <div class="stmb-sloth-help-row">
                <h3 id="stmb-sloth-branch-label" data-i18n="STMemoryBooks_SlothBranchSettings">Branch chat lorebooks</h3>
                <button type="button" id="stmb-sloth-branch-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-branch-help" aria-label="Branch lorebook help" data-i18n="[aria-label]STMemoryBooks_SlothBranchSettings"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
              </div>
              <small id="stmb-sloth-branch-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothBranchOptionsHelp" hidden>By default the chat uses its linked lorebooks.
Select an option to make separate books for this branch.
Copying requires the parent's last saved message; an earlier branch can start with empty books.
Already hidden messages stay hidden.</small>
              {{#unless slothBranchIndependent}}<p class="stmb-sloth-branch-intro" data-i18n="STMemoryBooks_SlothBranchShared">By default, a branch uses the lorebooks connected to the parent chat or character.</p>{{/unless}}
              {{#if slothBranchIndependent}}
                <p class="stmb-sloth-branch-status"><span data-i18n="STMemoryBooks_SlothBranchIndependent">Using independent branch books</span>{{#if slothBranchCopied}}: <span data-i18n="STMemoryBooks_SlothBranchCopy">Copy parent lorebooks</span>{{/if}}{{#if slothBranchEmpty}}: <span data-i18n="STMemoryBooks_SlothBranchEmpty">Start with empty lorebooks</span>{{/if}}</p>
              {{else}}
                <div class="stmb-sloth-branch-options" role="radiogroup" aria-labelledby="stmb-sloth-branch-label">
                  <label class="checkbox_label"><input type="radio" name="stmb-sloth-branch-choice" value="copy"><span><span data-i18n="STMemoryBooks_SlothBranchCopy">Copy parent lorebooks</span><small data-i18n="STMemoryBooks_SlothBranchCopyContext">At the last saved point of the parent chat</small></span></label>
                  <label class="checkbox_label"><input type="radio" name="stmb-sloth-branch-choice" value="empty"><span><span data-i18n="STMemoryBooks_SlothBranchEmpty">Start with empty lorebooks</span><small data-i18n="STMemoryBooks_SlothBranchEmptyContext">For an earlier branch or a fresh start</small></span></label>
                </div>
                {{#if slothBranchPending}}<small class="stmb-sloth-warning" data-i18n="STMemoryBooks_SlothBranchFinishPending">Finish the pending lorebook copy before choosing a different option.</small>{{/if}}
              {{/if}}
              {{/if}}
            </details>
            <div class="stmb-sloth-controls">
              <button type="button" class="menu_button" data-stmb-sloth-action="boundary-set" data-i18n="STMemoryBooks_SlothMiniSetBoundary">Set collection start</button>
              <button type="button" class="menu_button" id="stmb-sloth-advanced-clear-boundary" data-stmb-sloth-action="boundary-clear" data-i18n="STMemoryBooks_SlothMiniClearBoundary" hidden>Clear collection start</button>
            </div>
            {{/if}}
            </div>
            </details>
            <details id="stmb-sloth-advanced-mini" class="stmb-workspace-drawer stmb-sloth-advanced-group">
            <summary data-i18n="STMemoryBooks_SlothAdvancedRemindersMenu">Reminders / mini menu</summary>
            <div class="stmb-sloth-advanced-group-fields">
            <div class="stmb-sloth-help-row">
              <label class="checkbox_label">
                <input id="stmb-sloth-memory-reminders" type="checkbox" aria-controls="stmb-sloth-reminder-interval-row" {{#if slothMemoryReminders}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_SlothReminderEnabled">Remind me about uncollected messages</span>
              </label>
              <button type="button" id="stmb-sloth-reminder-help-toggle" class="stmb-sloth-info" aria-expanded="false" aria-controls="stmb-sloth-reminder-help" aria-label="Remind me about uncollected messages" data-i18n="[aria-label]STMemoryBooks_SlothReminderEnabled"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>
            </div>
            <small id="stmb-sloth-reminder-help" class="stmb-sloth-help" data-i18n="STMemoryBooks_SlothReminderHelp" hidden>Works even when automatic collection is off.
Counts only visible, uncollected messages after the collection start.
Does not call AI.</small>
            <label id="stmb-sloth-reminder-interval-row" for="stmb-sloth-memory-reminder-interval" class="stmb-sloth-select-row" {{#unless slothMemoryReminders}}hidden{{/unless}}>
              <span data-i18n="STMemoryBooks_SlothReminderInterval">Reminder interval (messages)</span>
              <input id="stmb-sloth-memory-reminder-interval" class="text_pole" type="number" min="1" step="1" value="{{slothMemoryReminderInterval}}">
            </label>
            {{#if slothTopBarAvailable}}
            <label class="checkbox_label">
              <input id="stmb-sloth-topbar-icon-enabled" type="checkbox" {{#if slothTopBarIconEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_SlothTopBarIconToggle">Show Memory Books icon in Chat Top Bar</span>
            </label>
            {{/if}}
            <label class="checkbox_label">
              <input id="stmb-sloth-show-floating-clip-button" type="checkbox" {{#if slothFloatingClipEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_ShowFloatingClipButton">Show floating Clip button when text is highlighted</span>
            </label>
            <label class="checkbox_label">
              <input id="stmb-sloth-show-boundary-divider" type="checkbox" {{#if slothBoundaryDividerEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_ShowBoundaryDivider">Show memory boundary</span>
            </label>
            <label class="checkbox_label">
              <input id="stmb-sloth-show-boundary-jump" type="checkbox" {{#if slothBoundaryJumpEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_ShowBoundaryJumpButton">Show jump button</span>
            </label>
            <label class="checkbox_label">
              <input id="stmb-sloth-composer-enabled" type="checkbox" aria-controls="stmb-sloth-mini-options" {{#if slothComposerEnabled}}checked{{/if}}>
              <span data-i18n="STMemoryBooks_SlothComposerToggle">Show mini menu in the input bar</span>
            </label>
            <div id="stmb-sloth-mini-options" class="stmb-sloth-mini-options" {{#unless slothComposerEnabled}}hidden{{/unless}}>
              <div class="stmb-sloth-mini-fields">
            <label for="stmb-sloth-composer-position" class="stmb-sloth-select-row stmb-sloth-compact-field">
              <span data-i18n="STMemoryBooks_SlothComposerPosition">Icon position</span>
              <select id="stmb-sloth-composer-position" class="text_pole">
                <option value="left" {{#unless slothComposerOnRight}}selected{{/unless}} data-i18n="STMemoryBooks_SlothComposerLeft">Left · Extensions menu</option>
                <option value="right" {{#if slothComposerOnRight}}selected{{/if}} data-i18n="STMemoryBooks_SlothComposerRight">Right icon row</option>
              </select>
            </label>
            <label for="stmb-sloth-composer-size" class="stmb-sloth-select-row stmb-sloth-compact-field">
              <span data-i18n="STMemoryBooks_SlothComposerSize">Icon size</span>
              <select id="stmb-sloth-composer-size" class="text_pole">
                {{#each slothComposerSizes}}<option value="{{size}}" {{#if selected}}selected{{/if}}>{{size}} px</option>{{/each}}
              </select>
            </label>
              </div>
            <div class="stmb-sloth-select-row stmb-sloth-icon-field stmb-sloth-compact-field">
              <span id="stmb-sloth-composer-icon-label" data-i18n="STMemoryBooks_SlothComposerIcon">Choose icon</span>
              <button type="button" id="stmb-sloth-icon-trigger" class="menu_button stmb-sloth-composer-picker" aria-labelledby="stmb-sloth-composer-icon-label"
                aria-expanded="false" aria-controls="stmb-sloth-icon-popover" title="{{slothComposerIcon.title}}">
                <i class="{{slothComposerIcon.className}}" aria-hidden="true"></i>
              </button>
              <div id="stmb-sloth-icon-popover" class="stmb-sloth-icon-inline" hidden
                role="group" aria-labelledby="stmb-sloth-composer-icon-label">
                <div class="stmb-sloth-icon-options">
                  {{#each slothComposerIcons}}
                  <label title="{{title}}">
                    <input type="radio" name="stmb-sloth-composer-icon" value="{{id}}" aria-label="{{title}}" {{#if selected}}checked{{/if}}>
                    <i class="{{className}}" aria-hidden="true"></i>
                  </label>
                  {{/each}}
                </div>
              </div>
            </div>
            </div>
            </div>
            </details>
          </div>
        </details>

        {{#if slothRoleActive}}
          <details id="stmb-manage-memories" class="stmb-workspace-drawer stmb-sloth-maintenance">
            <summary><i class="fa-solid fa-wrench" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothManageBooks">Memory Workshop</span></summary>
            <div class="stmb-workshop-menu">
              <div class="stmb-workshop-page-header">
                <h2><i class="fa-solid fa-wrench" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_SlothManageBooks">Memory Workshop</span> <button type="button" class="menu_button menu_button_icon" data-stmb-workshop-guide title="Sloth quick guide" aria-label="Sloth quick guide" data-i18n="[title]STMemoryBooks_SlothTutorialLabel;[aria-label]STMemoryBooks_SlothTutorialLabel"><i class="fa-solid fa-circle-question" aria-hidden="true"></i></button></h2>
                <button type="button" class="stmb-sloth-home-link" data-stmb-workshop-back><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> <span data-i18n="STMemoryBooks_GoBack">Back</span></button>
              </div>
              <button type="button" class="stmb-workshop-overview" data-stmb-sloth-action="nexus-health">
                <span class="stmb-workshop-overview-icon"><i class="fa-solid fa-chart-pie" aria-hidden="true"></i></span>
                <span class="stmb-workshop-overview-copy">
                  <strong data-i18n="STMemoryBooks_SlothHealthTitle">Memory overview</strong>
                  <small id="stmb-sloth-workshop-books">{{slothNexusName}} + {{slothMemoryName}}</small>
                  <small id="stmb-sloth-workshop-scene-summary" hidden></small>
                </span>
                <i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i>
              </button>
              <p id="stmb-sloth-workshop-conflict" class="stmb-sloth-warning" hidden></p>
              <p data-stmb-workshop-status role="status" hidden></p>
              <div class="stmb-workshop-grid">
              <section class="stmb-workshop-tools" aria-labelledby="stmb-workshop-ai-heading">
                <h4 id="stmb-workshop-ai-heading" data-i18n="STMemoryBooks_SlothWorkshopEditing">Memory editing</h4>
                <div class="stmb-workshop-action-list">
                  <button type="button" class="stmb-workshop-action" hidden data-stmb-sloth-action="nexus-held"><i class="fa-solid fa-clock" aria-hidden="true"></i><span data-i18n="STMemoryBooks_NexusHoldTitle">Held Nexus proposals</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="nexus-health-review"><i class="fa-solid fa-broom" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopCleanup">Nexus analysis and cleanup</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="retcon"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothRetconTitle">Memory revision</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                </div>
              </section>
              <section class="stmb-workshop-tools" aria-labelledby="stmb-workshop-manual-heading">
                <h4 id="stmb-workshop-manual-heading" data-i18n="STMemoryBooks_SlothWorkshopManual">Scene maintenance</h4>
                <div class="stmb-workshop-action-list">
                <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="merge"><i class="fa-solid fa-code-merge" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothMergeButton">Merge Scenes</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="split"><i class="fa-solid fa-code-branch" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothSplitButton">Split a Scene</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="compress"><i class="fa-solid fa-compress" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothCompress">Shorten an event</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                </div>
              </section>
              <section class="stmb-workshop-tools" aria-labelledby="stmb-workshop-keys-heading">
                <h4 id="stmb-workshop-keys-heading" data-i18n="STMemoryBooks_Workshop_KeysTitle">Keyword maintenance</h4>
                <div class="stmb-workshop-action-list">
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="keys-generate"><i class="fa-solid fa-key" aria-hidden="true"></i><span data-i18n="STMemoryBooks_Workshop_KeysGenerate">Generate keywords</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="keys-clean"><i class="fa-solid fa-broom" aria-hidden="true"></i><span data-i18n="STMemoryBooks_Workshop_KeysClean">Clean up keywords</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="keys-delete"><i class="fa-solid fa-eraser" aria-hidden="true"></i><span data-i18n="STMemoryBooks_Workshop_KeysDelete">Delete keywords</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                </div>
              </section>
              <section class="stmb-workshop-tools" aria-labelledby="stmb-workshop-existing-heading">
                <h4 id="stmb-workshop-existing-heading" data-i18n="STMemoryBooks_SlothWorkshopLorebooks">Lorebook management</h4>
                <div class="stmb-workshop-action-list">
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="archive-cleanup"><i class="fa-solid fa-trash" aria-hidden="true"></i><span data-i18n="STMemoryBooks_Workshop_RemoveArchives">Remove replaced originals</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="recall-apply"><i class="fa-solid fa-sliders" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopRecall">Change memory injection</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="legacy-coverage"><i class="fa-solid fa-list-check" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopRegister">Register ranges to skip</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="npc-migrate"><i class="fa-solid fa-users" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopNpc">Organize NPCs</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                </div>
              </section>
              <section class="stmb-workshop-tools" aria-labelledby="stmb-workshop-history-heading">
                <h4 id="stmb-workshop-history-heading" data-i18n="STMemoryBooks_SlothWorkshopHistory">History and recovery</h4>
                <div class="stmb-workshop-action-list">
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="undo-latest"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopUndo">Undo collection</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="retcon-restore"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopUndoRevision">Undo Workshop changes</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                  <button type="button" class="stmb-workshop-action" data-stmb-sloth-action="collection-stats"><i class="fa-solid fa-chart-simple" aria-hidden="true"></i><span data-i18n="STMemoryBooks_SlothWorkshopStats">Collection statistics</span><i class="fa-solid fa-chevron-right stmb-workshop-arrow" aria-hidden="true"></i></button>
                </div>
              </section>
              </div>
            </div>
          </details>
        {{/if}}
        </section>
        <section id="stmb-original-panel" class="stmb-tab-panel stmb-original-panel" role="tabpanel" aria-labelledby="stmb-original-tab" hidden>
        {{#if showOriginalSettings}}
        <details class="stmb-help-drawer info-block hint">
            <summary>
                <i class="fa-solid fa-circle-question" aria-hidden="true"></i>
                <span data-i18n="STMemoryBooks_HelpGuidesSummary">Help &amp; Guides</span>
            </summary>
            <div class="stmb-help-drawer-content">
                <p class="stmb-help-drawer-copy" data-i18n="STMemoryBooks_AIReferenceManualOption">Download the Memory Books AI Reference Manual, upload it to your preferred assistant, and ask it questions about Memory Books.</p>
                <a class="menu_button menu_button_icon interactable stmb-help-drawer-link justifyCenter"
                    href="{{aiReferenceManualUrl}}" download="{{aiReferenceManualFilename}}">
                    <i class="fa-solid fa-download" aria-hidden="true"></i>
                    <span data-i18n="STMemoryBooks_DownloadAIReferenceManual">Download AI Reference Manual (.md)</span>
                </a>
                <small class="stmb-help-languages">
                    <a href="https://github.com/aikohanasaki/SillyTavern-MemoryBooks/tree/main/userguides"
                        target="_blank" rel="noopener noreferrer"
                        data-i18n="STMemoryBooks_BrowseGuideLanguages">Browse the guide in other languages</a>
                </small>
            </div>
        </details>

        {{#if hasScene}}
        <div id="stmb-scene" class="padding10 marginBot10">
            <div class="marginBot5" data-i18n="STMemoryBooks_CurrentScene">Current Scene:</div>
            <div class="padding10 marginTop5 stmb-box">
                <pre><code id="stmb-scene-block"><span data-i18n="STMemoryBooks_Start">Start</span>: <span data-i18n="STMemoryBooks_Message">Message</span> #{{sceneData.sceneStart}} ({{sceneData.startSpeaker}})
{{sceneData.startExcerpt}}

<span data-i18n="STMemoryBooks_End">End</span>: <span data-i18n="STMemoryBooks_Message">Message</span> #{{sceneData.sceneEnd}} ({{sceneData.endSpeaker}})
{{sceneData.endExcerpt}}

<span data-i18n="STMemoryBooks_Messages">Messages</span>: {{sceneData.messageCount}} | <span data-i18n="STMemoryBooks_EstimatedTokens">Estimated tokens</span>: {{sceneData.estimatedTokens}}</code></pre>
                {{#if sceneData.hasMostlyHiddenMessages}}
                <small class="warning">⚠️ <span data-i18n="STMemoryBooks_MostlyHiddenSceneWarning">More than 50% of the messages in this scene are hidden. Please ensure that the scene selection is correct.</span></small>
                {{/if}}
            </div>
        </div>
        {{else}}
        <div class="info-block warning">
            <span data-i18n="STMemoryBooks_NoSceneMarkers">No scene markers set. Use the chevron buttons in chat messages to mark start (►) and end (◄) points.</span>
        </div>
        {{/if}}

        {{#if hasHighestMemoryProcessed}}
        <div id="stmb-memory-status" class="info-block">
            <span>📊 <span data-i18n="STMemoryBooks_MemoryStatus">Memory Status</span>:
                {{#if highestMemoryProcessedManuallySet}}<span data-i18n="STMemoryBooks_LastProcessedManuallySet">last processed message manually set to</span> #{{highestMemoryProcessed}}.
                {{else}}<span data-i18n="STMemoryBooks_ProcessedUpTo">Processed up to message</span> #{{highestMemoryProcessed}}.
            {{/if}}</span>
        </div>
        {{else}}
        <div id="stmb-memory-status" class="info-block">
            <span>📊 <span data-i18n="STMemoryBooks_MemoryStatus">Memory Status</span>: <span data-i18n="STMemoryBooks_NoMemoriesProcessed">No memories have been processed for this chat yet</span> <small data-i18n="STMemoryBooks_SinceVersion">(since updating to version 3.6.2 or higher.)</small></span>
            <br />
            <small data-i18n="STMemoryBooks_AutoSummaryNote">Please note that Auto-Summary requires you to "prime" every chat with at least one manual memory. After that, summaries will be made automatically.</small>
        </div>
        {{/if}}

        <h3 class="stmb-section-title" data-i18n="STMemoryBooks_CurrentLorebookConfig">Current Lorebook Configuration</h3>

        <div class="info-block">
            <small class="opacity50p" data-i18n="STMemoryBooks_Mode">Mode:</small>
            <h5 id="stmb-mode-badge">{{lorebookMode}}</h5>

            <small class="opacity50p" data-i18n="STMemoryBooks_ActiveLorebook">Active Lorebook:</small>
            <h5 id="stmb-active-lorebook" class="{{#unless currentLorebookName}}opacity50p{{/unless}}">
                {{#if currentLorebookName}}
                    {{currentLorebookName}}
                {{else}}
                    <span data-i18n="STMemoryBooks_NoneSelected">None selected</span>
                {{/if}}
            </h5>

            <div id="stmb-manual-controls" style="display: {{#if manualModeEnabled}}block{{else}}none{{/if}};">
                <div class="buttons_block marginTop5 justifyCenter gap10px whitespacenowrap" id="stmb-manual-lorebook-buttons">
                    <!-- Manual lorebook buttons will be dynamically inserted here -->
                </div>
                <div id="stmb-manual-group-lorebook-bindings" class="marginTop10">
                    <!-- Group character lorebook bindings will be dynamically inserted here -->
                </div>
            </div>

            <div id="stmb-automatic-info" class="marginTop5" style="display: {{#if manualModeEnabled}}none{{else}}block{{/if}};">
                <small class="opacity50p">
                    {{#if slothRoleActive}}
                        <span data-i18n="STMemoryBooks_SlothRoleActive">🦥 Sloth: using the character Memory lorebook in this chat</span>
                    {{else}}{{#if chatBoundLorebookName}}
                        <span data-i18n="STMemoryBooks_UsingChatBound">Using chat-bound lorebook</span> "{{chatBoundLorebookName}}"
                    {{else}}
                        <span data-i18n="STMemoryBooks_NoChatBound">No chat-bound lorebook. Memories will require lorebook selection.</span>
                    {{/if}}{{/if}}
                </small>
            </div>
        </div>

        <div class="world_entry_form_control">
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-manual-mode-enabled" {{#if manualModeEnabled}}checked{{/if}} {{#if autoCreateLorebook}}disabled{{/if}}>
                <span data-i18n="STMemoryBooks_EnableManualMode">Enable Manual Lorebook Mode</span>
            </label>
            <small class="opacity50p" data-i18n="STMemoryBooks_ManualModeDesc">When enabled, you must specify a lorebook for memories instead of using the one bound to the chat.</small>
        </div>

        {{#unless isGroupChat}}
        <div class="world_entry_form_control">
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-narrator-mode-enabled" {{#if narratorModeEnabled}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_NarratorMode">Narrator Mode</span>
            </label>
            <small class="opacity50p" data-i18n="STMemoryBooks_NarratorModeDesc">Use one omniscient Memory Book plus separate Memory Books for a manually selected cast.</small>
            <div id="stmb-manage-narrator-cast-container" class="buttons_block marginTop5 justifyCenter gap10px whitespacenowrap {{#unless narratorModeEnabled}}displayNone{{/unless}}">
                <button type="button" id="stmb-manage-narrator-cast" class="menu_button interactable whitespacenowrap">
                    <i class="fa-solid fa-users"></i>
                    <span data-i18n="STMemoryBooks_ManageNarratorCast">Manage Narrator Cast</span>
                    {{#if narratorMemberCount}} ({{narratorMemberCount}}){{/if}}
                </button>
            </div>
        </div>
        {{/unless}}

        <div class="world_entry_form_control">
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-auto-create-lorebook" {{#if autoCreateLorebook}}checked{{/if}} {{#if manualModeEnabled}}disabled{{/if}}>
                <span data-i18n="STMemoryBooks_AutoCreateLorebook">Auto-create lorebook if none exists</span>
            </label>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoCreateLorebookDesc">When enabled, automatically creates and binds a lorebook to the chat if none exists.</small>
        </div>

        <div class="world_entry_form_control">
            <label for="stmb-lorebook-name-template">
                <h4 data-i18n="STMemoryBooks_LorebookNameTemplate">Lorebook Name Template:</h4>
                <small class="opacity50p" data-i18n="STMemoryBooks_LorebookNameTemplateDesc">Template for auto-created lorebook names. Supports {{char}}, {{user}}, {{chat}} placeholders.</small>
                <input type="text" id="stmb-lorebook-name-template" class="text_pole"
                    value="{{lorebookNameTemplate}}" data-i18n="[placeholder]STMemoryBooks_LorebookNameTemplatePlaceholder"
                    placeholder="LTM - {{char}} - {{chat}}"
                    {{#unless autoCreateLorebook}}disabled{{/unless}}>
            </label>
        </div>

        <h3 class="stmb-section-title" data-i18n="STMemoryBooks_Profiles">Memory Profiles:</h3>

            <div class="world_entry_form_control">
            <h4 data-i18n="STMemoryBooks_TitleFormat">Memory Title Format:</h4>
            <select id="stmb-title-format-select" class="text_pole">
                {{#each titleFormats}}
                <option value="{{value}}" {{#if isSelected}}selected{{/if}}>{{value}}</option>
                {{/each}}
                <option value="custom" {{#if isCustomTitleFormat}}selected{{/if}} data-i18n="STMemoryBooks_CustomTitleFormat">Custom Title Format...</option>
            </select>
            <input type="text" id="stmb-custom-title-format" class="text_pole marginTop5 {{#unless showCustomInput}}displayNone{{/unless}}"
                data-i18n="[placeholder]STMemoryBooks_EnterCustomFormat" placeholder="Enter custom format" value="{{titleFormat}}">
            <small class="opacity50p" data-i18n="STMemoryBooks_TitleFormatDesc">Use [0], [00], [000] for auto-numbering. Available: \{{title}}, \{{scene}}, &#123;&#123;char}}, &#123;&#123;groupname}}, \{{present}}, &#123;&#123;user}}, \{{messages}}, \{{profile}}, &#123;&#123;date}}, &#123;&#123;time}}</small>
        </div>

        <div class="world_entry_form_control">
            <select id="stmb-profile-select" class="text_pole">
                <option value="inherit" {{#if inheritChatProfile}}selected{{/if}} data-i18n="STMemoryBooks_Profile_UseGlobalDefault">Use global default</option>
                {{#if missingChatProfile}}<option value="missing" selected data-i18n="STMemoryBooks_Profile_MissingFallback">Missing profile — using the default</option>{{/if}}
                {{#each profiles}}
                <option value="{{@index}}" {{#if isSelected}}selected{{/if}}>{{name}}{{#if isDefault}} (Default){{/if}}</option>
                {{/each}}
            </select>
            <details><summary aria-label="Profile selections are remembered for this chat." data-i18n="[aria-label]STMemoryBooks_Profile_RememberChat"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></summary><small data-i18n="STMemoryBooks_Profile_RememberChat">Profile selections are remembered for this chat.</small></details>
        </div>

        <div id="stmb-profile-summary" class="padding10 marginBot10">
            <div class="marginBot5" data-i18n="STMemoryBooks_ProfileSettings">Profile Settings:</div>
            <div><span data-i18n="STMemoryBooks_Provider">Provider</span>: <span id="stmb-summary-api">{{selectedProfile.connection.api}}</span></div>
            <div><span data-i18n="STMemoryBooks_Model">Model</span>: <span id="stmb-summary-model">{{selectedProfile.connection.model}}</span></div>
            <div><span data-i18n="STMemoryBooks_Temperature">Temperature</span>: <span id="stmb-summary-temp">{{selectedProfile.connection.temperature}}</span></div>
            <div><span data-i18n="STMemoryBooks_TitleFormat">Title Format</span>: <span id="stmb-summary-title">{{selectedProfile.titleFormat}}</span></div>
            <details class="marginTop10">
                <summary data-i18n="STMemoryBooks_ViewPrompt">View Prompt</summary>
                <div class="padding10 marginTop5 stmb-box">
                    <pre><code id="stmb-summary-prompt">{{selectedProfile.effectivePrompt}}</code></pre>
                </div>
            </details>
        </div>

        <h4 class="stmb-section-title" data-i18n="STMemoryBooks_ProfileActions">Profile Actions:</h4>
        <div class="buttons_block marginTop5 justifyCenter gap10px whitespacenowrap" id="stmb-profile-buttons">
            <!-- Profile buttons will be dynamically inserted here -->
        </div>

        <h4 class="stmb-section-title" data-i18n="STMemoryBooks_extraFunctionButtons">Extra Function Buttons:</h4>
        <input type="file" id="stmb-import-file" accept=".json" class="displayNone">
        <div class="buttons_block marginTop5 justifyCenter gap10px whitespacenowrap" id="stmb-extra-function-buttons">
            <!-- extra function buttons will be dynamically inserted here -->
        </div>

        <h4 class="stmb-section-title" data-i18n="STMemoryBooks_promptManagerButtons">Settings</h4>

        <div class="info-block">
            <small class="opacity50p" data-i18n="STMemoryBooks_PromptManagerButtonsHint">Use the buttons below to explore customization options.</small>
            <div class="buttons_block marginTop5 justifyCenter gap10px whitespacenowrap" id="stmb-prompt-manager-buttons">
                <!-- prompt manager buttons will be dynamically inserted here -->
            </div>
        </div>

        {{/if}}
        <div class="stmb-original-actions" id="stmb-original-actions"></div>
        </section>
    </div>

`);

/** Automatic reminder controls are only shown in Automatic Memories. */
const automaticMemoryReminderSettingsFragment = `
    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" data-memory-reminder="automaticMemoryReminders" {{#if automaticMemoryReminders}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_Reminder_AutomaticEnabled">Turn on reminders for automatic memories</span>
        </label>
        <label>
            <span data-i18n="STMemoryBooks_Reminder_AutomaticInterval">Automatic reminder interval (messages)</span>
            <input type="number" class="text_pole" data-memory-reminder="automaticMemoryReminderInterval" value="{{automaticMemoryReminderInterval}}" min="1" step="1">
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_Reminder_AutomaticHelp">When auto-create is on, first remind at the message interval plus buffer plus this many messages, then repeat every this many additional messages. Always counts chat messages, even with token-triggered generation.</small>
    </div>
`;

const manualMemoryReminderSettingsFragment = `
    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" data-memory-reminder="manualMemoryReminders" {{#if manualMemoryReminders}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_Reminder_ManualEnabled">Turn on reminders to make memories manually</span>
        </label>
        <label>
            <span data-i18n="STMemoryBooks_Reminder_ManualInterval">Manual reminder interval (messages)</span>
            <input type="number" class="text_pole" data-memory-reminder="manualMemoryReminderInterval" value="{{manualMemoryReminderInterval}}" min="1" step="1">
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_Reminder_ManualHelp">When auto-create is off, remind after this many unprocessed chat messages, then repeat every this many additional messages.</small>
        <small class="opacity50p" data-i18n="STMemoryBooks_Reminder_CommonHelp">Reminders stay visible until dismissed and work independently of Show notifications.</small>
    </div>
`;

export const generalSettingsTemplate = Handlebars.compile(`
    <h3 class="stmb-section-title" data-i18n="STMemoryBooks_Preferences">General Settings</h3>
    ${manualMemoryReminderSettingsFragment}

    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-always-use-default" {{#if alwaysUseDefault}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_AlwaysUseDefault">Always use default profile (no confirmation prompt)</span>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-show-memory-previews" {{#if showMemoryPreviews}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_ShowMemoryPreviews;[title]STMemoryBooks_ShowMemoryPreviewsTooltip" title="Shows previews for memories and side prompts returned from the AI.">Show memory previews</span>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-show-consolidation-previews" {{#if showConsolidationPreviews}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_ShowConsolidationPreviews;[title]STMemoryBooks_ShowConsolidationPreviewsTooltip" title="Shows previews for consolidation summaries returned from the AI.">Show consolidation previews</span>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-show-notifications" {{#if showNotifications}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_ShowNotifications">Show notifications</span>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-show-floating-clip-button" {{#if showFloatingClipButton}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_ShowFloatingClipButton">Show floating Clip button when text is highlighted</span>
        </label>
        <label for="stmb-memory-boundary-mode">
            <span data-i18n="STMemoryBooks_MemoryBoundaryMode">Memory boundary indicator</span>
            <small class="opacity50p" data-i18n="STMemoryBooks_MemoryBoundaryModeDesc">Show a chat divider, a jump button, or both at the Memory Books processed boundary.</small>
            <select id="stmb-memory-boundary-mode" class="text_pole">
                {{#each memoryBoundaryModeOptions}}
                    <option value="{{value}}" {{#if isSelected}}selected{{/if}}>{{label}}</option>
                {{/each}}
            </select>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-allow-scene-overlap" {{#if allowSceneOverlap}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_AllowSceneOverlap;[title]STMemoryBooks_AllowSceneOverlapTooltip" title="By default, STMB avoids message ID overlap between memories. Select this box to skip that check.">Allow scene overlap</span>
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_AllowSceneOverlapDesc">Check this box to skip checking for overlapping memories/scenes.</small>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-refresh-editor" {{#if refreshEditor}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_RefreshEditor">Refresh lorebook editor after adding memories</span>
        </label>
        <div id="stmb-legacy-rotation-settings" class="padding10 marginTop5 stmb-box" {{#unless slothModeActive}}hidden{{/unless}}>
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-nexus-scene-rotation" {{#if nexusSceneRotationEnabled}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_NexusRotationEnabled">🦥 Sloth · keep the three latest completed Scenes always on</span>
            </label>
            <small class="opacity50p" data-i18n="STMemoryBooks_NexusRotationHelp">For the original single-Scene tool. Manual collection with assigned Nexus and Memory roles always keeps the latest three completed Scenes active.</small>
            <label for="stmb-nexus-older-scene-mode">
                <span data-i18n="STMemoryBooks_NexusRecallMode">Older Scene recall</span>
                <select id="stmb-nexus-older-scene-mode" class="text_pole">
                    <option value="vector" {{#if (eq nexusOlderSceneMode "vector")}}selected{{/if}} data-i18n="STMemoryBooks_NexusRecallVector">Vector</option>
                    <option value="keyword" {{#if (eq nexusOlderSceneMode "keyword")}}selected{{/if}} data-i18n="STMemoryBooks_NexusRecallKeyword">Keywords (must already exist)</option>
                </select>
            </label>
        </div>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-copy-memory-books-on-branch" {{#if copyMemoryBooksOnBranch}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_CopyMemoryBooksOnBranch">Copy Memory Books when branching</span>
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_CopyMemoryBooksOnBranchDesc">When enabled, new chat branches receive independent copies of their active chat-bound or manual Memory Books.</small>
        <div class="padding10 marginTop5 stmb-box">
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-auto-rollback-enabled" {{#if autoRollbackEnabled}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_AutoRollbackEnabled">Auto-rollback after message deletion</span>
            </label>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoRollbackDesc">When deleted messages invalidate processed Memories, apply the selected rollback actions. Deleting Memories or consolidations is irreversible.</small>
            <div id="stmb-auto-rollback-options" class="padding10 {{#unless autoRollbackEnabled}}opacity50p{{/unless}}">
                <label class="checkbox_label">
                    <input type="checkbox" id="stmb-auto-rollback-update-last-processed" {{#if autoRollbackUpdateLastProcessed}}checked{{/if}} {{#unless autoRollbackEnabled}}disabled{{/unless}}>
                    <span data-i18n="STMemoryBooks_AutoRollbackUpdateLastProcessed">Update last message ID processed</span>
                </label>
                <label class="checkbox_label">
                    <input type="checkbox" id="stmb-auto-rollback-delete-last-memory" {{#if autoRollbackDeleteLastMemory}}checked{{/if}} {{#unless autoRollbackEnabled}}disabled{{/unless}}>
                    <span data-i18n="STMemoryBooks_AutoRollbackDeleteLastMemory">Delete last Memory</span>
                </label>
                <label class="checkbox_label">
                    <input type="checkbox" id="stmb-auto-rollback-restore-side-prompts" {{#if autoRollbackRestorePreviousSidePrompts}}checked{{/if}} {{#unless autoRollbackEnabled}}disabled{{/unless}}>
                    <span data-i18n="STMemoryBooks_AutoRollbackRestoreSidePrompts">Restore previous Side Prompts</span>
                </label>
                <label class="checkbox_label">
                    <input type="checkbox" id="stmb-auto-rollback-branches" {{#if autoRollbackApplyToBranches}}checked{{/if}} {{#unless autoRollbackEnabled}}disabled{{/unless}}>
                    <span data-i18n="STMemoryBooks_AutoRollbackBranches">Apply auto-rollback to branches/checkpoints</span>
                </label>
                <small class="opacity50p" data-i18n="STMemoryBooks_AutoRollbackBranchesDesc">When a branch or checkpoint is opened, roll back Memories beyond its retained messages. This requires independent Memory Book copies.</small>
                <small class="warning" data-i18n="STMemoryBooks_AutoRollbackSidePromptLimit">Side Prompts can be rolled back only once, to their latest exact saved state. Older rollback layers are not retained.</small>
            </div>
        </div>
    </div>

    <div class="world_entry_form_control">
        <h4 class="stmb-section-title" data-i18n="STMemoryBooks_GroupChatSettings">Group Chat</h4>
        <label class="checkbox_label" title="Filter group-chat memories to participating characters. When unchecked, use ordinary single-book processing without character filters, participant selection, character copies, or separate group/character prompts. Existing entries keep their filters until rewritten." data-i18n="[title]STMemoryBooks_CharacterAwareMemoriesTooltip">
            <input type="checkbox" id="stmb-character-aware-memories" {{#if characterAwareMemories}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_CharacterAwareMemories">character-aware memories</span>
        </label>
        <label class="checkbox_label" title="Use the group side-prompt default for automatic runs. When unchecked, inherit the solo default. Explicit per-chat selections still apply. Independent of character-aware memories." data-i18n="[title]STMemoryBooks_SeparateGroupSidePromptsTooltip">
            <input type="checkbox" id="stmb-use-separate-group-side-prompts" {{#if useSeparateGroupSidePrompts}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_SeparateGroupSidePrompts">Use separate group side prompts</span>
        </label>
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-auto-accept-group-participants" {{#if autoAcceptGroupParticipants}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_GroupParticipants_AutoAccept">Automatically accept detected participants in future</span>
        </label>
    </div>

    <div class="world_entry_form_control">
        <h4 data-i18n="STMemoryBooks_DefaultAfterMemorySidePromptSets">Default After-Memory Side Prompt Sets</h4>
        <small class="opacity50p" data-i18n="STMemoryBooks_DefaultAfterMemorySidePromptSetsHelp">Chats without a per-chat override inherit the matching default. An empty selection uses individually-enabled side prompts.</small>
        <label for="stmb-default-solo-side-prompt-set">
            <span data-i18n="STMemoryBooks_DefaultSoloSidePromptSet">Default for solo chats</span>
            <select id="stmb-default-solo-side-prompt-set" class="text_pole">
                {{#each defaultSoloSidePromptSetOptions}}
                    <option value="{{key}}" {{#if isSelected}}selected{{/if}}>{{name}}</option>
                {{/each}}
            </select>
        </label>
        <label for="stmb-default-group-side-prompt-set">
            <span data-i18n="STMemoryBooks_DefaultGroupSidePromptSet">Default for group chats</span>
            <select id="stmb-default-group-side-prompt-set" class="text_pole">
                {{#each defaultGroupSidePromptSetOptions}}
                    <option value="{{key}}" {{#if isSelected}}selected{{/if}}>{{name}}</option>
                {{/each}}
            </select>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-max-tokens">
            <h4 data-i18n="STMemoryBooks_MaxTokens">Max Response Tokens:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_MaxTokensDesc">Maximum number of tokens to use for memory summaries.</small>
            <input type="number" id="stmb-max-tokens" class="text_pole"
                value="{{maxTokens}}" min="0" step="1"
                placeholder="Example) 4000" data-i18n="[placeholder]STMemoryBooks_Example4000">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-token-warning-threshold">
            <h4 data-i18n="STMemoryBooks_TokenWarning">Token Warning Threshold:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_TokenWarningDesc">Show confirmation dialog when estimated input tokens exceed this threshold. Default: 30,000</small>
            <input type="number" id="stmb-token-warning-threshold" class="text_pole"
                value="{{tokenWarningThreshold}}" min="1000" max="200000" step="1000"
                placeholder="Example) 30000" data-i18n="[placeholder]STMemoryBooks_Example30000">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-default-memory-count">
            <h4 data-i18n="STMemoryBooks_DefaultMemoryCount">Default Previous Memories Count:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_DefaultMemoryCountDesc">Default number of previous memories to include as context when creating new memories.</small>
            <select id="stmb-default-memory-count" class="text_pole">
                <option value="0" {{#if (eq defaultMemoryCount 0)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount0">None (0 memories)</option>
                <option value="1" {{#if (eq defaultMemoryCount 1)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount1">Last 1 memory</option>
                <option value="2" {{#if (eq defaultMemoryCount 2)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount2">Last 2 memories</option>
                <option value="3" {{#if (eq defaultMemoryCount 3)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount3">Last 3 memories</option>
                <option value="4" {{#if (eq defaultMemoryCount 4)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount4">Last 4 memories</option>
                <option value="5" {{#if (eq defaultMemoryCount 5)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount5">Last 5 memories</option>
                <option value="6" {{#if (eq defaultMemoryCount 6)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount6">Last 6 memories</option>
                <option value="7" {{#if (eq defaultMemoryCount 7)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount7">Last 7 memories</option>
            </select>
        </label>
    </div>

    <hr class="marginTop10 marginBot10">

    <div class="world_entry_form_control">
        <button type="button" class="menu_button" data-stmb-prompt-order data-i18n="STMemoryBooks_PromptOrder_Title">Prompt block order</button>
    </div>
    <div class="world_entry_form_control flex-container">
        <div class="flex flexFlowRow alignItemsBaseline">
            <label class="checkbox_label">
                <input type="checkbox" id="stmb-use-regex" {{#if useRegex}}checked{{/if}}>
                <span data-i18n="STMemoryBooks_UseRegexAdvanced">Use regex (advanced)</span>
            </label>
        </div>
        <div class="flex flexFlowRow buttons_block marginTop5 justifyCenter gap10px whitespacenowrap">
            <button id="stmb-configure-regex" class="menu_button whitespacenowrap" style="{{#unless useRegex}}display:none;{{/unless}}" data-i18n="STMemoryBooks_ConfigureRegex">
                📐 Configure regex…
            </button>
        </div>
        <small class="opacity70p" data-i18n="STMemoryBooks_RegexSelection_Desc">Selecting a regex here will run it REGARDLESS of whether it is enabled or disabled.</small>
    </div>

    <h3 class="stmb-section-title" data-i18n="STMemoryBooks_TokenSaving">Token Saving (Hide/Unhide Messages)</h3>

    <div class="world_entry_form_control">
        <label for="stmb-auto-hide-mode">
            <h4 data-i18n="STMemoryBooks_AutoHideMode">Auto-hide messages after adding memory:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoHideModeDesc">Choose what messages to automatically hide after creating a memory.</small>
            <select id="stmb-auto-hide-mode" class="text_pole">
                <option value="none" {{#if (eq autoHideMode "none")}}selected{{/if}} data-i18n="STMemoryBooks_AutoHideNone">Do not auto-hide</option>
                <option value="all" {{#if (eq autoHideMode "all")}}selected{{/if}} data-i18n="STMemoryBooks_AutoHideAll">Auto-hide all messages up to the last memory</option>
                <option value="last" {{#if (eq autoHideMode "last")}}selected{{/if}} data-i18n="STMemoryBooks_AutoHideLast">Auto-hide only messages in the last memory</option>
            </select>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-unhidden-entries-count">
            <h4 data-i18n="STMemoryBooks_UnhiddenCount">Messages to leave unhidden:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_UnhiddenCountDesc">Number of recent messages to leave visible when auto-hiding (0 = hide all up to scene end)</small>
            <input type="number" id="stmb-unhidden-entries-count" class="text_pole"
                value="{{unhiddenEntriesCount}}" min="0" max="9999" step="1"
                placeholder="Example) 2" data-i18n="[placeholder]STMemoryBooks_Example2">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-unhide-before-memory" {{#if unhideBeforeMemory}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_UnhideBeforeMemory">Unhide hidden messages for memory generation (runs /unhide X-Y)</span>
        </label>
    </div>
    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-topical-clip-include-hidden-messages" {{#if topicalClipIncludeHiddenMessages}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_TopicalClip_IncludeHiddenMessages">Also use hidden messages</span>
        </label>
    </div>
`);

/**
 * Automatic memories settings popup template
 */
export const automaticMemoriesSettingsTemplate = Handlebars.compile(`
    <h3 class="stmb-section-title" data-i18n="STMemoryBooks_AutoMemory">Automatic Memories</h3>
    ${automaticMemoryReminderSettingsFragment}
    ${manualMemoryReminderSettingsFragment}

    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-auto-summary-enabled" {{#if autoSummaryEnabled}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_AutoSummaryEnabled">Auto-create memory summaries</span>
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_AutoSummaryDesc;[title]STMemoryBooks_AutoSummaryWarnTooltip" title="Warning: enabling Auto-Summary may create one large memory from the existing backlog. Use /stmb-set-highest &lt;N|none&gt; to control the baseline.">Automatically run /nextmemory after a specified number of messages.</small>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-auto-summary-trigger-mode">
            <h4 data-i18n="STMemoryBooks_AutoSummaryTriggerMode">Auto-Summary Trigger:</h4>
            <select id="stmb-auto-summary-trigger-mode" class="text_pole">
                <option value="messages" data-i18n="STMemoryBooks_Messages" {{#if autoSummaryTriggerMessages}}selected{{/if}}>Messages</option>
                <option value="tokens" data-i18n="STMemoryBooks_Tokens" {{#if autoSummaryTriggerTokens}}selected{{/if}}>Tokens</option>
            </select>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-auto-summary-token-threshold">
            <h4 data-i18n="STMemoryBooks_AutoSummaryTokenThreshold">Auto-Summary Token Threshold:</h4>
            <input type="number" id="stmb-auto-summary-token-threshold" class="text_pole" value="{{autoSummaryTokenThreshold}}" min="1" max="1000000" step="1">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-auto-summary-interval">
            <h4 data-i18n="STMemoryBooks_AutoSummaryInterval">Auto-Summary Interval:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoSummaryIntervalDesc">Number of messages after which to automatically create a memory summary.</small>
            <input type="number" id="stmb-auto-summary-interval" class="text_pole"
                value="{{autoSummaryInterval}}" min="1" max="9999" step="1"
                placeholder="Example) 50" data-i18n="[placeholder]STMemoryBooks_Example50">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-auto-summary-buffer">
            <h4 data-i18n="STMemoryBooks_AutoSummaryBuffer">Auto-Summary Buffer:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoSummaryBufferDesc">Delay auto-summary by X messages (belated generation). Default 2, max 50.</small>
            <input type="number" id="stmb-auto-summary-buffer" class="text_pole"
                value="{{autoSummaryBuffer}}" min="0" max="50" step="1" placeholder="Example) 0" data-i18n="[placeholder]STMemoryBooks_Example0">
        </label>
    </div>

    <div class="world_entry_form_control">
        <label class="checkbox_label">
            <input type="checkbox" id="stmb-auto-consolidation-prompt-enabled" {{#if autoConsolidationPromptEnabled}}checked{{/if}}>
            <span data-i18n="STMemoryBooks_AutoConsolidationEnabled">Prompt for consolidation when a tier is ready</span>
        </label>
        <small class="opacity50p" data-i18n="STMemoryBooks_AutoConsolidationDesc">Shows a yes/no prompt when any selected summary tier has enough eligible source entries. Uses each tier's saved minimum.</small>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-auto-consolidation-target-tier">
            <h4 data-i18n="STMemoryBooks_AutoConsolidationTier">Auto-Consolidation Tiers:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_AutoConsolidationTierDesc">Choose which summary tiers should trigger the confirmation prompt.</small>
        </label>
    </div>

    <select id="stmb-auto-consolidation-target-tier" class="text_pole" multiple size="6">
        {{#each autoConsolidationTierOptions}}
        <option value="{{value}}" {{#if isSelected}}selected{{/if}}>{{label}}</option>
        {{/each}}
    </select>
`);

/**
 * Simplified confirmation popup template
 */
export const simpleConfirmationTemplate = Handlebars.compile(`
    <h3 data-i18n="STMemoryBooks_CreateMemory">Create Memory</h3>
    <div id="stmb-scene" class="padding10 marginBot10">
        <div class="marginBot5" data-i18n="STMemoryBooks_ScenePreview">Scene Preview:</div>
        <div class="padding10 marginTop5 stmb-box">
            <pre><code id="stmb-scene-block"><span data-i18n="STMemoryBooks_Start">Start</span>: <span data-i18n="STMemoryBooks_Message">Message</span> #{{sceneStart}} ({{startSpeaker}})
{{startExcerpt}}

<span data-i18n="STMemoryBooks_End">End</span>: <span data-i18n="STMemoryBooks_Message">Message</span> #{{sceneEnd}} ({{endSpeaker}})
{{endExcerpt}}

<span data-i18n="STMemoryBooks_Messages">Messages</span>: {{messageCount}} | <span data-i18n="STMemoryBooks_EstimatedTokens">Estimated tokens</span>: {{estimatedTokens}}</code></pre>
        </div>
    </div>

    <div class="world_entry_form_control">
        <h5><span data-i18n="STMemoryBooks_UsingProfile">Using Profile</span>: <span class="success">{{profileName}}</span></h5>

        <div id="stmb-profile-summary" class="padding10 marginBot10">
            <div class="marginBot5" data-i18n="STMemoryBooks_ProfileSettings">Profile Settings:</div>
            <div><span data-i18n="STMemoryBooks_Model">Model</span>: <span id="stmb-summary-model">{{profileModel}}</span></div>
            <div><span data-i18n="STMemoryBooks_Temperature">Temperature</span>: <span id="stmb-summary-temp">{{profileTemperature}}</span></div>
            <details class="marginTop10">
                <summary data-i18n="STMemoryBooks_ViewPrompt">View Prompt</summary>
                <div class="padding10 marginTop5 stmb-box">
                    <pre><code id="stmb-summary-prompt">{{effectivePrompt}}</code></pre>
                </div>
            </details>
        </div>
    </div>

    {{#if showWarning}}
    <div class="info-block warning marginTop10">
        ⚠️ <span data-i18n="STMemoryBooks_LargeSceneWarning">Large scene</span> ({{estimatedTokens}} tokens) <span data-i18n="STMemoryBooks_MayTakeTime">may take some time to process.</span>
    </div>
    {{/if}}

    <div class="marginTop10 opacity50p fontsize90p" data-i18n="STMemoryBooks_AdvancedOptionsHint">
        Click "Advanced Options" to customize prompt, context memories, or API settings.
    </div>
`);

/**
 * Advanced options popup template
 */
export const advancedOptionsTemplate = Handlebars.compile(`
    <h3 data-i18n="STMemoryBooks_AdvancedOptions">Advanced Memory Options</h3>
    <div class="world_entry_form_control">
        <h4 data-i18n="STMemoryBooks_SceneInformation">Scene Information:</h4>
        <div class="padding10 marginBot15" style="background-color: var(--SmartThemeBlurTintColor); border-radius: 5px;">
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Messages">Messages</span> {{sceneStart}}-{{sceneEnd}} ({{messageCount}} <span data-i18n="STMemoryBooks_Total">total</span>)</div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_BaseTokens">Base tokens</span>: {{estimatedTokens}}</div>
            <div class="fontsize90p" id="stmb-total-tokens-display"><span data-i18n="STMemoryBooks_TotalTokens">Total tokens</span>: {{estimatedTokens}}</div>
        </div>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-profile-select-advanced">
            <h4 data-i18n="STMemoryBooks_Profile">Profile:</h4>
            <small data-i18n="STMemoryBooks_ChangeProfileDesc">Change the profile to use different base settings.</small>
            <select id="stmb-profile-select-advanced" class="text_pole">
                {{#each profiles}}
                <option value="{{@index}}" {{#if isSelected}}selected{{/if}}>{{name}}{{#if isDefault}} (Default){{/if}}</option>
                {{/each}}
            </select>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-effective-prompt-advanced">
            <h4 data-i18n="STMemoryBooks_MemoryCreationPrompt">Memory Creation Prompt:</h4>
            <small data-i18n="STMemoryBooks_CustomizePromptDesc">Customize the prompt used to generate this memory.</small>
            <i class="editor_maximize fa-solid fa-maximize right_menu_button" data-for="stmb-effective-prompt-advanced" title="Expand the editor" data-i18n="[title]STMemoryBooks_ExpandEditor"></i>
            <textarea id="stmb-effective-prompt-advanced" class="text_pole textarea_compact" rows="6" data-i18n="[placeholder]STMemoryBooks_MemoryPromptPlaceholder" placeholder="Memory creation prompt">{{effectivePrompt}}</textarea>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-context-memories-advanced">
            <h4 data-i18n="STMemoryBooks_IncludePreviousMemories">Include Previous Memories as Context:</h4>
            <small>
                <span data-i18n="STMemoryBooks_PreviousMemoriesDesc">Previous memories provide context for better continuity.</span>
                {{#if availableMemories}}
                <br><span data-i18n="STMemoryBooks_Found">Found</span> {{availableMemories}} {{#if (eq availableMemories 1)}}<span data-i18n="STMemoryBooks_ExistingMemorySingular">existing memory in lorebook.</span>{{else}}<span data-i18n="STMemoryBooks_ExistingMemoriesPlural">existing memories in lorebook.</span>{{/if}}
                {{else}}
                <br><span data-i18n="STMemoryBooks_NoMemoriesFound">No existing memories found in lorebook.</span>
                {{/if}}
            </small>
            <select id="stmb-context-memories-advanced" class="text_pole">
                <option value="0" {{#if (eq defaultMemoryCount 0)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount0">None (0 memories)</option>
                <option value="1" {{#if (eq defaultMemoryCount 1)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount1">Last 1 memory</option>
                <option value="2" {{#if (eq defaultMemoryCount 2)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount2">Last 2 memories</option>
                <option value="3" {{#if (eq defaultMemoryCount 3)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount3">Last 3 memories</option>
                <option value="4" {{#if (eq defaultMemoryCount 4)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount4">Last 4 memories</option>
                <option value="5" {{#if (eq defaultMemoryCount 5)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount5">Last 5 memories</option>
                <option value="6" {{#if (eq defaultMemoryCount 6)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount6">Last 6 memories</option>
                <option value="7" {{#if (eq defaultMemoryCount 7)}}selected{{/if}} data-i18n="STMemoryBooks_MemoryCount7">Last 7 memories</option>
            </select>
        </label>
    </div>

    <div class="world_entry_form_control">
        <h4 data-i18n="STMemoryBooks_APIOverride">API Override Settings:</h4>

        <div class="padding10 marginBot10" style="background-color: var(--SmartThemeBlurTintColor); border-radius: 5px; filter: brightness(1.2);">
            <div class="marginBot5" data-i18n="STMemoryBooks_ProfileSettings">Profile Settings:</div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Model">Model</span>: <span class="success" id="stmb-profile-model-display">{{profileModel}}</span></div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Temperature">Temperature</span>: <span class="success" id="stmb-profile-temp-display">{{profileTemperature}}</span></div>
        </div>

        <div class="padding10 marginBot10" style="background-color: var(--SmartThemeBlurTintColor); border-radius: 5px;">
            <div class="marginBot5" data-i18n="STMemoryBooks_CurrentSTSettings">Current SillyTavern Settings:</div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Model">Model</span>: <span style="color: var(--SmartThemeQuoteColor);">{{currentModel}}</span></div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Temperature">Temperature</span>: <span style="color: var(--SmartThemeQuoteColor);">{{currentTemperature}}</span></div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_API">API</span>: <span style="color: var(--SmartThemeQuoteColor);">{{currentApi}}</span></div>
        </div>

        <label class="checkbox_label">
            <input type="checkbox" id="stmb-override-settings-advanced">
            <span data-i18n="STMemoryBooks_UseCurrentSettings">Use current SillyTavern settings instead of profile settings</span>
        </label>
        <small class="opacity50p marginTop5" data-i18n="STMemoryBooks_OverrideDesc">
            Override the profile's model and temperature with your current SillyTavern settings.
        </small>
    </div>

    <div class="world_entry_form_control displayNone" id="stmb-save-profile-section-advanced">
        <h4 data-i18n="STMemoryBooks_SaveAsNewProfile">Save as New Profile:</h4>
        <label for="stmb-new-profile-name-advanced">
            <h4 data-i18n="STMemoryBooks_ProfileName">Profile Name:</h4>
            <small data-i18n="STMemoryBooks_SaveProfileDesc">Your current settings differ from the selected profile. Save them as a new profile.</small>
            <input type="text" id="stmb-new-profile-name-advanced" class="text_pole" data-i18n="[placeholder]STMemoryBooks_EnterProfileName" placeholder="Enter new profile name" value="{{suggestedProfileName}}">
        </label>
    </div>

    {{#if showWarning}}
    <div class="info-block warning marginTop10" id="stmb-token-warning-advanced">
        <span data-i18n="STMemoryBooks_LargeSceneWarningShort">⚠️ Large scene may take some time to process.</span>
    </div>
    {{/if}}
`);

/**
 * Memory preview dialog template
 */
export const memoryPreviewTemplate = Handlebars.compile(`
    <h3 data-i18n="STMemoryBooks_MemoryPreview">📖 Memory Preview</h3>
    <div class="world_entry_form_control">
        <small class="marginBot10" data-i18n="STMemoryBooks_MemoryPreviewDesc">Review the generated memory below. You can edit the content while preserving the structure.</small>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-preview-title">
            <h4 data-i18n="STMemoryBooks_MemoryTitle">Memory Title:</h4>
            <input type="text" id="stmb-preview-title" class="text_pole" value="{{#if title}}{{title}}{{else}}Memory{{/if}}" data-i18n="[placeholder]STMemoryBooks_MemoryTitlePlaceholder" placeholder="Memory title" {{#if titleReadonly}}readonly disabled{{/if}}>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-preview-content">
            <h4 data-i18n="STMemoryBooks_MemoryContent">Memory Content:</h4>
            <i class="editor_maximize fa-solid fa-maximize right_menu_button" data-for="stmb-preview-content" title="Expand the editor" data-i18n="[title]STMemoryBooks_ExpandEditor"></i>
            <textarea id="stmb-preview-content" class="text_pole textarea_compact" rows="8" data-i18n="[placeholder]STMemoryBooks_MemoryContentPlaceholder" placeholder="Memory content">{{#if content}}{{content}}{{else}}{{/if}}</textarea>
        </label>
    </div>

    <div class="world_entry_form_control">
        <label for="stmb-preview-keywords">
            <h4 data-i18n="STMemoryBooks_Keywords">Keywords:</h4>
            <small class="opacity50p" data-i18n="STMemoryBooks_KeywordsDesc">Separate keywords with commas</small>
            <input type="text" id="stmb-preview-keywords" class="text_pole" value="{{#if keywordsText}}{{keywordsText}}{{else}}{{/if}}" data-i18n="[placeholder]STMemoryBooks_KeywordsPlaceholder" placeholder="keyword1, keyword2, keyword3">
        </label>
    </div>

    <div class="world_entry_form_control">
        <h4 data-i18n="STMemoryBooks_SceneInformation">Scene Information:</h4>
        <div class="padding10 marginBot10 stmb-box">
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Messages">Messages</span>: {{#if sceneStart}}{{sceneStart}}{{else}}?{{/if}}-{{#if sceneEnd}}{{sceneEnd}}{{else}}?{{/if}} ({{#if messageCount}}{{messageCount}}{{else}}?{{/if}} <span data-i18n="STMemoryBooks_Total">total</span>)</div>
            <div class="fontsize90p"><span data-i18n="STMemoryBooks_Profile">Profile</span>: {{#if profileName}}{{profileName}}{{else}}<span data-i18n="STMemoryBooks_UnknownProfile">Unknown Profile</span>{{/if}}</div>
        </div>
    </div>
`);

/**
 * Consolidation preview dialog template
 */
export const consolidationPreviewTemplate = Handlebars.compile(`
    <h3 data-i18n="STMemoryBooks_ConsolidationPreview_Title">Consolidation Preview</h3>
    <div class="world_entry_form_control">
        <small class="marginBot10" data-i18n="STMemoryBooks_ConsolidationPreview_Desc">Review generated summaries before saving. You can edit title, summary, and keywords.</small>
    </div>

    {{#if ambiguousAssignments}}
    <div class="info-block warning marginBot10" data-i18n="STMemoryBooks_ConsolidationPreview_AmbiguousAssignments">
        Multiple consolidation returned more than one summary but the memory assignments were not clearly stated and it is not known which memories belong to which summary. Individual summary edit/accept is not available--the entire batch must be approved or rejected for regeneration.
    </div>
    {{/if}}

    {{#if lockedCount}}
    <div class="info-block marginBot10">
        <span data-i18n="STMemoryBooks_ConsolidationPreview_BankedCount">Already accepted summaries</span>: {{lockedCount}}
    </div>
    {{/if}}

    <div class="stmb-consolidation-preview-list">
        {{#each summaries}}
        <div class="world_entry_form_control stmb-consolidation-preview-card" data-summary-index="{{index}}">
            <h4>{{tierLabel}} {{displayNumber}}</h4>

            {{#if ../allowIndividualActions}}
            <div class="flex flexFlowRow gap10px marginBot10">
                <label class="checkbox_label">
                    <input type="radio" name="stmb-consolidation-action-{{index}}" value="accept" checked>
                    <span data-i18n="STMemoryBooks_ConsolidationPreview_AcceptSummary">Accept this summary</span>
                </label>
                <label class="checkbox_label">
                    <input type="radio" name="stmb-consolidation-action-{{index}}" value="reject">
                    <span data-i18n="STMemoryBooks_ConsolidationPreview_RegenerateSummary">Regenerate consolidation with the same memories</span>
                </label>
            </div>
            {{/if}}

            <label>
                <h4 data-i18n="STMemoryBooks_ConsolidationPreview_SummaryTitle">Summary Title:</h4>
                <input type="text" class="text_pole stmb-consolidation-preview-title" value="{{title}}" data-i18n="[placeholder]STMemoryBooks_ConsolidationPreview_TitlePlaceholder" placeholder="Summary title">
            </label>

            <label>
                <h4 data-i18n="STMemoryBooks_ConsolidationPreview_SummaryContent">Summary Content:</h4>
                <i class="editor_maximize fa-solid fa-maximize right_menu_button" data-for="stmb-consolidation-preview-content-{{index}}" title="Expand the editor" data-i18n="[title]STMemoryBooks_ExpandEditor"></i>
                <textarea id="stmb-consolidation-preview-content-{{index}}" class="text_pole textarea_compact stmb-consolidation-preview-content" rows="8" data-i18n="[placeholder]STMemoryBooks_ConsolidationPreview_ContentPlaceholder" placeholder="Summary content">{{summary}}</textarea>
            </label>

            <label>
                <h4 data-i18n="STMemoryBooks_Keywords">Keywords:</h4>
                <small class="opacity50p" data-i18n="STMemoryBooks_KeywordsDesc">Separate keywords with commas</small>
                <input type="text" class="text_pole stmb-consolidation-preview-keywords" value="{{keywordsText}}" data-i18n="[placeholder]STMemoryBooks_KeywordsPlaceholder" placeholder="keyword1, keyword2, keyword3">
            </label>

            <details class="marginTop10">
                <summary data-i18n="STMemoryBooks_ConsolidationPreview_AssignedMemories">Assigned source memories</summary>
                <div class="padding10 marginTop5 stmb-box">
                    {{#if sources.length}}
                    {{#each sources}}
                    <div class="marginBot10">
                        <strong>{{title}}</strong>
                        <div class="opacity70p fontsize90p">{{excerpt}}</div>
                    </div>
                    {{/each}}
                    {{else}}
                    <div class="opacity70p" data-i18n="STMemoryBooks_ConsolidationPreview_NoAssignedMemories">No assigned source memories found.</div>
                    {{/if}}
                </div>
            </details>
        </div>
        {{/each}}
    </div>

    {{#if pendingCount}}
    <div class="info-block marginTop10">
        <span data-i18n="STMemoryBooks_ConsolidationPreview_PendingCount">Pending source memories after this round</span>: {{pendingCount}}
    </div>
    {{/if}}
`);
