# Project Directives

## Sloth's Memory Books fork — current source of truth

- Read `manifest.json` and `readme.md` first. Resolve the actual target branch and HEAD before making changes.
- The fork automates the Sloth Nexus/Memory workflow inside SillyTavern; keep Original mode intact. Preserve existing memory content, character/AU boundaries, original message ranges, special Outlets and activation settings except for intended recent-scene rotation. Never infer that legacy ranges are verified solely from numeric metadata.
- Separate model-quality checks from deterministic storage, rotation and Hide checks. A valid JSON response does not prove a completed event or faithful summary. Before a runtime release, build and test the changed code and report unverified environments. Documentation-only corrections do not require a version bump or bundle rebuild.


- Prioritize correctness and data fidelity. 
- Bugfix code edits should try to be as surgical as possible with the least effect on adjacent code or non-pipeline imports/exports.
- If a better solution exists but requires more code change, you should propose it. Always present the pros and cons of your proposals. 
- After code edits, do a line-by-line code walk through affected/touched functions as well as imports/exports to ensure no unintended semantic regressions.
- Always ignore all en*.json files.
- ignore edits to changelog.md and manifest.json unless you are specifically requested to review them.
- Before finishing, add any new localization keys to locales/*.json (except ignored files) and ensure translation is done.

# Style Guide

- Strongly prefer reusing existing functions and CSS styles (including from ST base) whenever possible.
- Translations must use consistent translated vocabulary for key phrases such as "Memory Books", "lorebook", "side prompt", etc. Always review and locate the important phrases as translated elsewhere in the locales/*.json file in order to identify translation for the key phrases. 

# Documentation

- For the current fork workflow, use `readme.md`. `userguides/1 Memory_Books_AI_Reference_Manual.md` primarily documents the upstream/Original workflow; update relevant sections without rewriting unrelated upstream features. 


Resolve the actual SillyTavern checkout and installed extension when testing.

## Public documentation

Keep README and changelog focused on features, usage, changes and required attribution. Do not publish internal work logs, private workspace links, local machine paths, comparison experiments or approval records. Preserve licenses, copyright notices, necessary technical contracts and regression tests.
