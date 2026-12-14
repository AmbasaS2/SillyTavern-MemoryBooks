// Sloth fork: brand only the extension's own notifications; never modify global toastr.
export function slothNotificationTitle(locale, title) {
    const name = /^ko(?:[-_]|$)/i.test(String(locale || '')) ? '메모리북' : 'STMemoryBooks';
    const raw = String(title ?? '').trim();
    if (raw.startsWith('🦥')) return raw;
    const ordinary = new Set(['', 'STMemoryBooks', 'Memory Books', 'MemoryBooks', '메모리북', '게으름뱅이의 메모리북', 'Memory Books (Sloth)', "Sloth's Memory Books"]);
    return '🦥 ' + name + (ordinary.has(raw) ? '' : ' · ' + raw);
}

export function createSlothToastr(getNative, getLocale) {
    const send = level => (message, title, ...options) => {
        const native = getNative();
        if (!native?.[level]) return undefined;
        let locale = '';
        try { locale = getLocale(); } catch { /* fall back to English */ }
        return native[level](message, slothNotificationTitle(locale, title), ...options);
    };
    return Object.freeze({
        error: send('error'),
        warning: send('warning'),
        info: send('info'),
        success: send('success'),
        clear: (...args) => {
            const native = getNative();
            return native?.clear?.(...args);
        },
    });
}


const localeKey=value=>String(value||'').trim().toLowerCase().replaceAll('_','-');
const escapePattern=value=>value.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');

// The registered locale is the one SillyTavern actually loaded, not a
// separate language setting. Only explicit exception presentation uses this.
export function createSlothExceptionFormatter(getLocale,translate,warn=()=>{}) {
    let catalog=null;
    const fallbackKey='STMemoryBooks_SlothOperationError';
    const fallbackText='The Memory Books operation could not be completed. Check the debug log in Memory Books under Advanced settings.';
    function register(locale, dictionary, english={}) {
        const exact=new Set(), patterns=[], fromEnglish=new Map();
        for(const [key,value] of Object.entries(dictionary||{})){
            if(typeof value!=='string'||!value.trim()||value.length>1000)continue;
            if(typeof english[key]==='string'&&english[key]!==value)fromEnglish.set(english[key],value);
            exact.add(value.trim());
            const pieces=value.split(/\{\{\s*\w+\s*\}\}|\$\{\d+\}/g);
            if(pieces.length>1&&pieces.join('').trim().length>=10&&value.length<=400){
                patterns.push(new RegExp('^'+pieces.map(escapePattern).join('[\\s\\S]*?')+'$','u'));
            }
        }
        catalog={locale:localeKey(locale),exact,patterns,fromEnglish};
    }
    function format(error,fallback) {
        const code=error?.code;
        if(code==='STMB_SLOTH_UNDO_BOOK')
            return translate('A lorebook changed or is missing. Restore the matching book or check the ranges in Register ranges to skip.','STMemoryBooks_SlothUndoBookChanged');
        if(code==='STMB_SLOTH_UNDO_BOUNDARY')
            return translate('The collection start changed. Restore the previous start or clear the new one, then try undo again.','STMemoryBooks_SlothUndoBoundary');
        if(['STMB_SLOTH_UNDO_HISTORY','STMB_SLOTH_UNDO_VISIBILITY','STMB_SLOTH_UNDO_SOURCE'].includes(code))
            return translate('The latest collection cannot be isolated safely. Check the messages and saved memories in Register ranges to skip.','STMemoryBooks_SlothUndoUnsafe');
        if(code==='STMB_SLOTH_OUTPUT_TRUNCATED')
            return translate('The provider cut off the AI response at its output limit. Increase Max response tokens in Advanced settings > AI settings, or choose a model with a higher output limit. Nothing was saved.','STMemoryBooks_SlothOutputTruncated');
        if(code==='STMB_SLOTH_OUTPUT_LIMIT_SUSPECTED')
            return translate('The unusable AI response reached the requested output limit and may have been cut off. Increase Max response tokens in Advanced settings > AI settings or reduce the collection range. Nothing was saved.','STMemoryBooks_SlothOutputLimitSuspected');
        if(code==='STMB_SLOTH_EMPTY_RESPONSE')
            return translate('The AI returned no usable text. Check the model output limit and connection. Nothing was saved.','STMemoryBooks_SlothEmptyResponse');
        const raw=String(error?.message??error??'').trim();
        const defaultMessage=()=>fallback||translate(fallbackText,fallbackKey);
        if(!raw)return defaultMessage();
        const locale=localeKey(getLocale());
        if(!catalog||locale!==catalog.locale||/^en(?:-|$)/.test(locale))return raw;
        if(catalog.exact.has(raw)||catalog.patterns.some(pattern=>pattern.test(raw)))return raw;
        const mapped=catalog.fromEnglish.get(raw)||translate(raw,raw);
        if(mapped&&mapped!==raw)return mapped;
        warn(error);
        // Never echo an arbitrary provider/host exception into a localized UI.
        // Retain its diagnostic in the console, including error cause/status.
        const status=Number(error?.status??error?.statusCode??raw.match(/\bHTTP\s+(\d{3})\b/i)?.[1]);
        return defaultMessage()+(Number.isInteger(status)&&status>=400&&status<=599?' (HTTP '+status+')':'');
    }
    return Object.freeze({register,format});
}
