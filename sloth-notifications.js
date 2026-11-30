import { getCurrentLocale, translate } from '../../../i18n.js';
import { createSlothToastr, createSlothExceptionFormatter } from './sloth-notification-policy.js';

export const slothToastr = createSlothToastr(() => globalThis.toastr, getCurrentLocale);

const exceptionFormatter=createSlothExceptionFormatter(getCurrentLocale,translate,error=>console.warn('🦥 STMemoryBooks: untranslated exception',error));
export const formatSlothException=exceptionFormatter.format;
export const registerSlothExceptionLocale=exceptionFormatter.register;
