import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import {en} from './locales/en';
import {zhHK} from './locales/zh-HK';

const STORAGE_KEY = 'li_sir_lang';

export function getSavedLanguage(): 'zh-HK' | 'en' {
  if (typeof window === 'undefined') return 'zh-HK';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'en' ? 'en' : 'zh-HK';
}

export function saveLanguagePreference(lang: 'zh-HK' | 'en') {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    'zh-HK': {translation: zhHK},
    en: {translation: en},
  },
  lng: getSavedLanguage(),
  fallbackLng: 'zh-HK',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language;
}

export default i18n;
