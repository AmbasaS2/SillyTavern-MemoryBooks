// Copyright (C) 2026 AmbasaS2
// SPDX-License-Identifier: AGPL-3.0-only

const quoteVariants = new Map([
    ['"', '["“”]'], ['“', '["“”]'], ['”', '["“”]'],
    ["'", "['‘’]"], ['‘', "['‘’]"], ['’', "['‘’]"],
]);

// Return the actual source substring, preserving its typography. Match only
// whitespace and equivalent quotation marks. Negation, words and numbers
// must still match, in the original order, within the same message.
export function findSlothSourceQuote(source, quote) {
    if (typeof source !== 'string' || typeof quote !== 'string' || !quote) return '';
    if (source.includes(quote)) return quote;
    if (quote.length > 400) return '';
    const pattern = quote.match(/\s+|[^\s]/gu).map(char => /^\s/u.test(char) ? '\\s+' :
        (quoteVariants.get(char) ?? char.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))).join('');
    return source.match(new RegExp(pattern, 'u'))?.[0] ?? '';
}
