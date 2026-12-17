// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only
import * as worldInfo from '../../../world-info.js';

export const usesFilterRules = worldInfo.newWorldInfoEntryDefinition?.characterFilter?.type === 'array';

// ST excludes the field from its template, then migrates missing fields on
// reload. Initialise new records before the save and recovery snapshots.
export function createWorldInfoEntry(name, data) {
    const entry = worldInfo.createWorldInfoEntry(name, data);
    if (entry && usesFilterRules) entry.characterFilter ??= [];
    return entry;
}
