// Copyright (C) 2024–2026 Aiko Hanasaki
// SPDX-License-Identifier: AGPL-3.0-only

import Handlebars from 'handlebars';
import { runInNewContext } from 'node:vm';

export function precompileSettingsTemplate(source) {
    // Keep the editable template in templates.js and leave other initializers alone.
    const pattern = /^export const settingsTemplate = Handlebars\.compile\((`[\s\S]*?^`)\);/m;
    const match = source.match(pattern);
    if (!match || match[1].includes('${')) {
        throw new Error('Expected a static settingsTemplate literal in templates.js');
    }

    // Apply JavaScript string escapes exactly as the unbundled template does.
    const html = runInNewContext(match[1], Object.create(null));
    const spec = Handlebars.precompile(html);
    return source.replace(pattern, () => `export const settingsTemplate = Handlebars.template(${spec});`);
}
