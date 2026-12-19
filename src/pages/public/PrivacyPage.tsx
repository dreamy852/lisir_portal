import React from 'react';
import {useTranslation} from 'react-i18next';
import {AlertTriangle} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {PageMeta} from '../../components/common/PageMeta';

export function PrivacyPage() {
  const {t} = useTranslation();
  const {lang, pages} = useSite();
  const page = pages.privacy;
  const sec = (lang === 'zh-HK' ? page?.sectionsZh : page?.sectionsEn) as
    | {
        draftNotice?: string;
        purpose?: string;
        minors?: string;
        receipts?: string;
        retention?: string;
        rights?: string;
      }
    | undefined;

  return (
    <>
      <PageMeta
        titleZh={page?.titleZh || '私隱政策及收集個人資料聲明｜李Sir教室'}
        titleEn={page?.titleEn || 'Privacy Policy & PICS | Li Sir Classroom'}
        descriptionZh="李Sir教室個人資料收集聲明、未成年學生家長同意規定及付款收據私隱保障。"
        descriptionEn="Li Sir Classroom privacy policy, personal information collection statement, minor consent rules, and receipt security."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('nav.privacy')}
          </h1>
        </header>

        {sec?.draftNotice && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">{sec.draftNotice}</p>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-6 text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '1. 收集個人資料之目的' : '1. Purpose of Data Collection'}
            </h2>
            <p className="text-sm sm:text-base">{sec?.purpose}</p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '2. 未成年學生與家長／監護人同意' : '2. Minors & Parent/Guardian Consent'}
            </h2>
            <p className="text-sm sm:text-base">{sec?.minors}</p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '3. 付款收據檔案保密處理' : '3. Payment Receipt Confidentiality'}
            </h2>
            <p className="text-sm sm:text-base">{sec?.receipts}</p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '4. 資料保留期限' : '4. Data Retention Policy'}
            </h2>
            <p className="text-sm sm:text-base">{sec?.retention}</p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'zh-HK' ? '5. 查閱、更正及刪除資料權利' : '5. Data Access, Correction & Deletion Enquiries'}
            </h2>
            <p className="text-sm sm:text-base">{sec?.rights}</p>
          </section>
        </div>
      </div>
    </>
  );
}
