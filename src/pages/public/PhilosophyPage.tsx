import React from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useSite} from '../../context/SiteContext';
import {PageMeta} from '../../components/common/PageMeta';
import {Button} from '../../components/ui/button';

export function PhilosophyPage() {
  const {t} = useTranslation();
  const {lang, pages} = useSite();
  const page = pages.philosophy;
  const sec = (lang === 'zh-HK' ? page?.sectionsZh : page?.sectionsEn) as
    | {
        rationale?: string;
        methodology?: string;
        objectives?: string[];
        lessonStructure?: string;
        whyValuable?: string;
      }
    | undefined;

  return (
    <>
      <PageMeta
        titleZh={page?.titleZh || '教學理念｜李Sir教室'}
        titleEn={page?.titleEn || 'Teaching Philosophy | Li Sir Classroom'}
        descriptionZh="李Sir教室的教育原理、四階段面授教學法、學習目標及課堂結構。"
        descriptionEn="Explore Li Sir Classroom's educational rationale, teaching methodology, learning objectives, and face-to-face lesson structure."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <header className="space-y-3 border-b border-slate-200 pb-8">
          <p className="text-xs font-semibold text-blue-900">{t('common.inPersonNotice')}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('nav.philosophy')}
          </h1>
        </header>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {lang === 'zh-HK' ? '教育原理與起點' : 'Educational Rationale'}
          </h2>
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{sec?.rationale}</p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {lang === 'zh-HK' ? '面授教學方法' : 'Teaching Methodology'}
          </h2>
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{sec?.methodology}</p>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {lang === 'zh-HK' ? '核心學習目標' : 'Learning Objectives'}
          </h2>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-6">
            {(sec?.objectives ?? []).map((obj, idx) => (
              <div key={idx} className="py-4 flex items-baseline gap-4">
                <span className="font-mono-tabular text-sm font-semibold text-blue-900">
                  0{idx + 1}.
                </span>
                <p className="text-slate-800">{obj}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '課堂編排與結構' : 'How Lessons Are Structured'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec?.lessonStructure}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '為何面授教學不可替代' : 'Why Face-to-Face Matters'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{sec?.whyValuable}</p>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/courses">{t('nav.courses')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/calendar">{t('nav.calendar')}</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
