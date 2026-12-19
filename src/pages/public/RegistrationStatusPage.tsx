import React, {useCallback, useEffect, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {Search} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatBytes, formatHkdFee, formatHktDateTime} from '../../lib/format';
import type {PaymentMethod} from '../../shared/types';
import {PageMeta} from '../../components/common/PageMeta';
import {ManualPaymentPanel} from '../../components/payments/ManualPaymentPanel';
import {Button} from '../../components/ui/button';
import {Input} from '../../components/ui/input';
import {Label} from '../../components/ui/controls';

interface StatusResponse {
  registration: {
    id: string;
    reference_code: string;
    registration_status: string;
    submitted_at: string;
    course_title_zh: string;
    course_title_en: string;
    fee_hkd: number;
    fee_note_zh: string;
    fee_note_en: string;
    student_name: string;
    payment_method: PaymentMethod;
    payment_status: string;
    payment_deadline_at: string | null;
    verified_at: string | null;
    admin_remarks: string;
  };
  receipts: Array<{
    id: string;
    original_filename: string;
    mime_type: string;
    file_size_bytes: number;
    uploaded_at: string;
  }>;
}

export function RegistrationStatusPage() {
  const {t} = useTranslation();
  const {lang} = useSite();
  const [searchParams] = useSearchParams();
  const [refCode, setRefCode] = useState(searchParams.get('ref') || '');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<StatusResponse | null>(null);

  const performLookup = useCallback(
    async (r: string, e: string) => {
      if (!r.trim() || !e.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<StatusResponse>(
          `/api/registrations/status?ref=${encodeURIComponent(r.trim())}&email=${encodeURIComponent(e.trim())}`,
        );
        setData(res);
      } catch {
        setData(null);
        setError(t('statusLookup.notFound'));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    const r = searchParams.get('ref');
    const e = searchParams.get('email');
    if (r && e) {
      void performLookup(r, e);
    }
  }, [searchParams, performLookup]);

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    void performLookup(refCode, email);
  };

  return (
    <>
      <PageMeta
        titleZh="查詢報名進度及補交收據｜李Sir教室"
        titleEn="Check Registration Status | Li Sir Classroom"
        descriptionZh="憑報名參考編號及家長電郵查詢李Sir教室報名及付款收據核實進度。"
        descriptionEn="Look up your Li Sir Classroom registration status and upload payment receipts."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl font-bold text-slate-900">
            {t('statusLookup.title')}
          </h1>
          <p className="text-slate-600">{t('statusLookup.subtitle')}</p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-slate-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <div className="sm:col-span-5 space-y-1.5">
            <Label htmlFor="lookup-ref">{t('statusLookup.refInput')}</Label>
            <Input
              id="lookup-ref"
              value={refCode}
              onChange={(e) => setRefCode(e.target.value)}
              placeholder="LSC-20261208-XXXXXX"
              required
            />
          </div>
          <div className="sm:col-span-5 space-y-1.5">
            <Label htmlFor="lookup-email">{t('statusLookup.emailInput')}</Label>
            <Input
              id="lookup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={loading} className="w-full">
              <Search className="h-4 w-4" />
              {t('statusLookup.searchBtn')}
            </Button>
          </div>
        </form>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">{t('register.refLabel')}</p>
                  <p className="font-mono-tabular text-lg font-bold text-slate-900">
                    {data.registration.reference_code}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">
                    {lang === 'zh-HK' ? '現時報名狀態' : 'Registration Status'}
                  </p>
                  <p className="font-semibold text-blue-900">
                    {t(`regStatus.${data.registration.registration_status}`)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">{t('register.selectCourse')}</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {lang === 'zh-HK'
                      ? data.registration.course_title_zh
                      : data.registration.course_title_en}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">{t('register.studentName')}</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">{data.registration.student_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">{t('courses.fee')}</dt>
                  <dd className="font-medium font-mono-tabular text-slate-900 mt-0.5">
                    {formatHkdFee(
                      data.registration.fee_hkd,
                      data.registration.fee_note_zh,
                      data.registration.fee_note_en,
                      lang,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {lang === 'zh-HK' ? '提交時間' : 'Submitted At'}
                  </dt>
                  <dd className="font-medium font-mono-tabular text-slate-900 mt-0.5">
                    {formatHktDateTime(data.registration.submitted_at, lang)}
                  </dd>
                </div>
              </dl>

              {data.registration.admin_remarks && (
                <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-sm">
                  <span className="font-semibold text-slate-800">{t('statusLookup.adminRemarks')}: </span>
                  <span className="text-slate-700">{data.registration.admin_remarks}</span>
                </div>
              )}

              {data.receipts.length > 0 && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    {t('statusLookup.uploadedReceipts')}
                  </p>
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                    {data.receipts.map((rf) => (
                      <li
                        key={rf.id}
                        className="px-3 py-2 text-xs flex items-center justify-between text-slate-700 font-mono-tabular"
                      >
                        <span className="truncate">{rf.original_filename}</span>
                        <span className="text-slate-500 shrink-0 ml-4">
                          {formatBytes(rf.file_size_bytes)} · {formatHktDateTime(rf.uploaded_at, lang)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {data.registration.registration_status !== 'confirmed' &&
              data.registration.registration_status !== 'cancelled' &&
              data.registration.registration_status !== 'waitlisted' && (
                <ManualPaymentPanel
                  referenceCode={data.registration.reference_code}
                  guardianEmail={email.trim()}
                  selectedMethod={data.registration.payment_method || 'fps'}
                  onUploaded={() => void performLookup(refCode, email)}
                />
              )}
          </div>
        )}
      </div>
    </>
  );
}
