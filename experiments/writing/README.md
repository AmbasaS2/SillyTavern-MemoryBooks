# Offline writing request fixtures

These synthetic test fixtures exercise the existing writing prompt wrapper. They are not runtime defaults. R07 remains the installed default. Do not import fixture presets into an operational profile.

Run the offline request assembler from the repository root:

```sh
node experiments/writing/assemble-requests.mjs experiments/writing/fixtures.json requests.json
```

The script creates requests for the supplied synthetic cases without contacting a provider or modifying settings. It refuses to overwrite an existing output. The regression suite checks that the common runtime wrapper and source remain unchanged across fixture variants.
