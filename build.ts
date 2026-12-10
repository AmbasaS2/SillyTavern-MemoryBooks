// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import { precompileSettingsTemplate } from './bin/precompile-settings-template.js';

const COPYRIGHT_BANNER = `/*
 * Copyright (C) 2024–2026 Aiko Hanasaki
 * SPDX-License-Identifier: AGPL-3.0-only
 */`;

export {};

const result = await Bun.build({
  entrypoints: ['./index.js', './style.css'],
  outdir: './',
  naming: "[dir]/[name].build.[ext]",
  minify: true,
  sourcemap: 'external',
  target: 'browser',
  format: 'esm',
  splitting: false,
  banner: COPYRIGHT_BANNER,

  // Plugin to mark all parent directory imports as external
  // This ensures SillyTavern imports aren't bundled
  plugins: [
    {
      name: 'precompile-settings-template',
      setup(build) {
        build.onLoad({ filter: /[\\/]templates\.js$/ }, async ({ path }) => ({
          contents: precompileSettingsTemplate(await Bun.file(path).text()),
          loader: 'js',
        }));
      },
    },
    {
      name: 'externalize-sillytavern-imports',
      setup(build) {
        // Match any import that goes to parent directories (../)
        build.onResolve({ filter: /^\.\.\/.*/ }, (args) => {
          return {
            path: args.path,
            external: true,
          };
        });
      },
    },
  ],
});

if (!result.success) {
  console.error('❌ Build failed:');
  for (const message of result.logs) {
    console.error(message);
  }
  process.exit(1);
}

// Retain embedded transformed and third-party sources, but do not duplicate
// unchanged source files already shipped alongside this external source map.
const mapPath = new URL('./index.build.js.map', import.meta.url);
const map = await Bun.file(mapPath).json();
map.sourcesContent = await Promise.all(map.sourcesContent.map(async (content, index) => {
  const source = map.sources[index];
  if (source === 'templates.js' || source.startsWith('node_modules/')) return content;
  const file = Bun.file(new URL(source, mapPath));
  return await file.exists() && await file.text() === content ? null : content;
}));
await Bun.write(mapPath, JSON.stringify(map));

console.log('✓ Build complete: index.build.js');
console.log('  Note: SillyTavern imports are marked as external and will be resolved at runtime');
