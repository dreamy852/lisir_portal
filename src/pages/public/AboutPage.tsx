import React from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useSite} from '../../context/SiteContext';
import {PageMeta} from '../../components/common/PageMeta';
import {BrandLogo} from '../../components/common/BrandLogo';
import {Button} from '../../components/ui/button';

export function AboutPage() {
  const {t} = useTranslation();
  const {lang, pages} = useSite();
  const page = pages.about;
  const sec = (lang === 'zh-HK' ? page?.sectionsZh : page?.sectionsEn) as
    | {
        intro?: string;
        background?: string;
        mission?: string;
        vision?: string;
        values?: string[];
        teacherPlaceholder?: string;
      }
    | undefined;

  return (
    <>
      <PageMeta
        titleZh={page?.titleZh || '關於我們｜李Sir教室'}
        titleEn={page?.titleEn || 'About Us | Li Sir Classroom'}
        descriptionZh="了解李Sir教室的創辦背景、教育使命、願景與核心價值。"
        descriptionEn="Learn about Li Sir Classroom's background, educational mission, vision, and values."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
        <header className="space-y-4 border-b border-slate-200 pb-8">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <span className="text-xs font-semibold text-blue-900">{t('brand.fullName')}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('nav.about')}
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">{sec?.intro}</p>
        </header>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {lang === 'zh-HK' ? '教室背景' : 'Background'}
          </h2>
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{sec?.background}</p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '教育使命' : 'Educational Mission'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec?.mission}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '教室願景' : 'Vision'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec?.vision}</p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {lang === 'zh-HK' ? '核心價值' : 'Core Values'}
          </h2>
          <div className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white rounded-lg border px-6">
            {(sec?.values ?? []).map((val, idx) => (
              <div key={idx} className="py-4 flex items-baseline gap-4">
                <span className="font-mono-tabular text-sm font-semibold text-blue-900">
                  0{idx + 1}.
                </span>
                <p className="text-slate-800 font-medium">{val}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {lang === 'zh-HK' ? '導師團隊資料' : 'Instructor Information'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{sec?.teacherPlaceholder}</p>
        </section>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild>
            <Link to="/philosophy">{t('nav.philosophy')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/calendar">{t('nav.calendar')}</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
