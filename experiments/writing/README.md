# Sloth writing benchmark — isolated candidates

These are experimental writing-only presets, NOT runtime defaults. R07 remains the
installed default. Do not import these into an operational profile (the UI import
can activate its result). Use cloned settings and synthetic source only.

- R07: exact current writing guidance, control. Use the common test wrapper for
  writing-only comparison, plus a real R07 runtime request as a separate control.
- B: exact prior Recall-first candidate (previously compared with A/C).
- B2: targeted expansion to preserve completed causal incidents, unresolved
  source, reported versus confirmed facts, conditions and verbatim quotations.
- B3: shorter comparator with the same goals and fewer explicit examples.

Use identical source, initial Nexus, prior Scenes, character context, model,
temperature, max output, JSON/source/Nexus contract and source formatting for
each writing-only comparison. Do not change code, wrappers or model parameters
between candidates in the same case. Record exact requests, raw responses,
tokens, finish reason, latency, provider-reported usage/cost, parser output,
held edits, and retained source IDs. Use only user-approved subscription/free
models and explicit spending limits; do not assume an API call is free.

Cases: repeat prior synthetic everyday/humor and search/discovery fixtures;
include extended ordinary life, adventure, interpersonal negotiation, mixed
completed/open incidents, source-boundary overlap, reports and asymmetric
knowledge, multiple conditions/quantities, repeated but distinct occasions,
and NPC create/update separately. Preserve the same source across candidates.
Run staged comparisons across at least two available model families; repeat
close/unstable results under matched conditions.

Hard failures: fabricated/altered quote, unsupported fact or knowledge transfer,
changed agency/negation/conditions/unit, false completion, dropped open source,
lost independent completed event, duplicate storage, wrong UID or protected
entry mutation, invalid/truncated JSON. Audit quotes as literal substrings even
if the runtime's selective evidence guard accepts the operation. Do not mistake
a quote match for proof of semantic truth.

Quality: compare narrative recall value, specific details and humor, scene
coherence and causal completeness, voice/attribution, meaningful ordinary
events, genre balance, and needless repetition. Track input/output tokens but
do not reward brevity at the expense of fidelity. Report examples of retained
and omitted details, not only numeric scores. Keep actual host replay/save
results separate from model quality. No candidate is automatically promoted;
a user decision follows the experiment.

## Ready-to-run offline request assembly

Each candidate JSON now includes `writingMode: "r07"` to reuse the same
production wrapper and reading-section layout. The writing text alone changes.
Do not import them into an operational profile. The R07 built-in remains the
control; the prior B wording is identical to the earlier Notion benchmark.

Run from the repository root (no provider call and no ST installation needed):

```sh
node experiments/writing/assemble-requests.mjs experiments/writing/fixtures.json requests.json
```

The output contains 12 exact production prompt strings (3 new synthetic cases,
4 candidates), using each fixture's initial book and source. The script refuses
to overwrite an existing output. Reuse the earlier 8/16-message synthetic
fixtures from the prior benchmark by converting only their container shape to
the same case schema, without changing a message, source ID or baseline.
For a real-host trial select the built-in R07, or import B/B2/B3 into isolated
settings, and compare the actual sent request against the offline assembly.
The common runtime wrapper still contains its existing continuity instructions;
this comparison does not claim to remove those instructions. No candidate is
promoted until the user selects it after evaluation.
