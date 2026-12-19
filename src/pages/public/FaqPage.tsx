import React from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useSite} from '../../context/SiteContext';
import {PageMeta} from '../../components/common/PageMeta';
import {Button} from '../../components/ui/button';

export function FaqPage() {
  const {t} = useTranslation();
  const {lang, faqs} = useSite();

  return (
    <>
      <PageMeta
        titleZh="常見問題｜李Sir教室"
        titleEn="Frequently Asked Questions | Li Sir Classroom"
        descriptionZh="有關李Sir教室面授課堂、報名流程、FPS/Alipay/WeChat Pay 收據核實及候補名單安排之常見問題。"
        descriptionEn="Frequently asked questions about Li Sir Classroom face-to-face classes, registration, manual receipt verification, and waitlist policy."
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: lang === 'zh-HK' ? f.question_zh : f.question_en,
            acceptedAnswer: {
              '@type': 'Answer',
              text: lang === 'zh-HK' ? f.answer_zh : f.answer_en,
            },
          })),
        }}
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('nav.faq')}
          </h1>
          <p className="text-slate-600">
            {lang === 'zh-HK'
              ? '以下整理家長及學生對面授課堂、報名及人手核實收據的常見問題。'
              : 'Answers to common questions from parents and students regarding in-person lessons, registration, and manual payment verification.'}
          </p>
        </header>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {faqs.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              {lang === 'zh-HK' ? '暫無常見問題。' : 'No FAQs published yet.'}
            </p>
          ) : (
            faqs.map((faq, idx) => (
              <div key={faq.id} className="p-6 space-y-2">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  <span className="font-mono-tabular text-blue-900 mr-2">Q{idx + 1}.</span>
                  {lang === 'zh-HK' ? faq.question_zh : faq.question_en}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {lang === 'zh-HK' ? faq.answer_zh : faq.answer_en}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/contact">{t('nav.contact')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/calendar">{t('nav.calendar')}</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
