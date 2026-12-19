import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {apiFetch} from '../lib/api';
import {saveLanguagePreference} from '../lib/i18n';
import type {Announcement, FaqItem, Language, SchoolLevel, SiteSettingsBundle, Subject} from '../shared/types';

export interface CmsPageData {
  slug: string;
  titleZh: string;
  titleEn: string;
  sectionsZh: Record<string, unknown>;
  sectionsEn: Record<string, unknown>;
  updatedAt?: string;
}

interface BootstrapPayload {
  levels: SchoolLevel[];
  subjects: Subject[];
  settings: SiteSettingsBundle;
  announcements: Announcement[];
  faqs: FaqItem[];
  pages: Record<string, CmsPageData>;
}

interface SiteContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  loading: boolean;
  error: string | null;
  levels: SchoolLevel[];
  subjects: Subject[];
  settings: SiteSettingsBundle | null;
  announcements: Announcement[];
  faqs: FaqItem[];
  pages: Record<string, CmsPageData>;
  refreshBootstrap: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({children}: {children: React.ReactNode}) {
  const {i18n} = useTranslation();
  const [lang, setLangState] = useState<Language>(i18n.language === 'en' ? 'en' : 'zh-HK');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      void i18n.changeLanguage(next);
      saveLanguagePreference(next);
    },
    [i18n],
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'zh-HK' ? 'en' : 'zh-HK');
  }, [lang, setLang]);

  const refreshBootstrap = useCallback(async () => {
    try {
      setError(null);
      const res = await apiFetch<BootstrapPayload>('/api/public/bootstrap');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load site data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  return (
    <SiteContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        loading,
        error,
        levels: data?.levels ?? [],
        subjects: data?.subjects ?? [],
        settings: data?.settings ?? null,
        announcements: data?.announcements ?? [],
        faqs: data?.faqs ?? [],
        pages: data?.pages ?? {},
        refreshBootstrap,
      }}
    >
      {children}
    </SiteContext.Provider>
  );
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside SiteProvider');
  return ctx;
}
