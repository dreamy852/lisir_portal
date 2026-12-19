import React, {useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {useForm, Controller} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {useTranslation} from 'react-i18next';
import {CheckCircle2} from 'lucide-react';
import {toast} from 'sonner';
import {z} from 'zod';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHkdFee, formatHktDateTime} from '../../lib/format';
import type {Course, PaymentMethod} from '../../shared/types';
import {PageMeta} from '../../components/common/PageMeta';
import {TurnstileWidget} from '../../components/common/TurnstileWidget';
import {ManualPaymentPanel} from '../../components/payments/ManualPaymentPanel';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';

const formSchema = z.object({
  courseId: z.string().min(1),
  studentName: z.string().trim().min(2),
  schoolName: z.string().trim().min(2),
  levelId: z.string().min(1),
  guardianName: z.string().trim().min(2),
  guardianEmail: z.string().trim().email(),
  guardianPhone: z
    .string()
    .trim()
    .min(8)
    .regex(/^[+0-9\s()-]{8,24}$/),
  relationship: z.string().min(1),
  paymentMethod: z.enum(['fps', 'alipay', 'wechat_pay']),
  remarks: z.string().max(1000),
  privacyAcknowledged: z.boolean().refine((v) => v === true),
  guardianConsentAcknowledged: z.boolean().refine((v) => v === true),
  marketingOptIn: z.boolean(),
});

type RegFormValues = z.infer<typeof formSchema>;

interface RegistrationCreatedResult {
  registrationId: string;
  referenceCode: string;
  status: 'pending_payment' | 'waitlisted';
  paymentDeadlineAt: string;
  expectedAmountHkd: number;
  guardianEmail: string;
  paymentMethod: PaymentMethod;
}

export function RegisterPage() {
  const {t} = useTranslation();
  const {lang, levels} = useSite();
  const [searchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || '';

  const [courses, setCourses] = useState<Course[]>([]);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [result, setResult] = useState<RegistrationCreatedResult | null>(null);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: {errors, isSubmitting},
  } = useForm<RegFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      courseId: initialCourseId,
      studentName: '',
      schoolName: '',
      levelId: 'lvl_s4',
      guardianName: '',
      guardianEmail: '',
      guardianPhone: '',
      relationship: 'mother',
      paymentMethod: 'fps',
      remarks: '',
      privacyAcknowledged: false,
      guardianConsentAcknowledged: false,
      marketingOptIn: false,
    },
  });

  useEffect(() => {
    apiFetch<{courses: Course[]}>('/api/public/courses')
      .then((res) => {
        const openOnes = res.courses.filter((c) => c.enrolment_status !== 'closed');
        setCourses(openOnes);
        if (initialCourseId) {
          const found = openOnes.find((c) => c.id === initialCourseId);
          if (found) {
            setValue('courseId', found.id);
            setValue('levelId', found.level_id);
          }
        } else if (openOnes[0]) {
          setValue('courseId', openOnes[0].id);
          setValue('levelId', openOnes[0].level_id);
        }
      })
      .catch(() => {});
  }, [initialCourseId, setValue]);

  const selectedCourseId = watch('courseId');
  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  const onSubmit = async (values: RegFormValues) => {
    if (!turnstileToken) {
      toast.error(lang === 'zh-HK' ? '請先完成人機驗證。' : 'Please complete human verification.');
      return;
    }

    try {
      const resp = await apiFetch<{
        registrationId: string;
        referenceCode: string;
        status: 'pending_payment' | 'waitlisted';
        paymentDeadlineAt: string;
        expectedAmountHkd: number;
      }>('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({
          ...values,
          preferredLanguage: lang,
          turnstileToken,
        }),
      });

      setResult({
        ...resp,
        guardianEmail: values.guardianEmail,
        paymentMethod: values.paymentMethod,
      });
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (err) {
      const e = err as Error & {code?: string; data?: {referenceCode?: string}};
      if (e.code === 'duplicate_registration' && e.data?.referenceCode) {
        toast.error(t('register.duplicateError', {ref: e.data.referenceCode}));
      } else {
        toast.error(e.message || t('common.error'));
      }
    }
  };

  return (
    <>
      <PageMeta
        titleZh="課程報名及收據提交｜李Sir教室"
        titleEn="Course Registration | Li Sir Classroom"
        descriptionZh="網上報讀李Sir教室中四至中六數學及物理面授課程，並透過轉數快、AlipayHK 或 WeChat Pay 上載付款收據。"
        descriptionEn="Register for S4–S6 Mathematics and Physics face-to-face classes at Li Sir Classroom and upload your payment receipt."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <header className="space-y-2 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl font-bold text-slate-900">{t('register.title')}</h1>
          <p className="text-slate-600">{t('register.subtitle')}</p>
        </header>

        {result ? (
          <div className="space-y-8">
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-6 space-y-3 text-emerald-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                <h2 className="font-display text-xl font-bold">
                  {result.status === 'waitlisted'
                    ? t('register.waitlistTitle')
                    : t('register.successTitle')}
                </h2>
              </div>
              <div className="rounded-md bg-white border border-emerald-200 p-4 space-y-1">
                <p className="text-xs text-slate-500">{t('register.refLabel')}</p>
                <p className="font-mono-tabular text-xl font-bold text-slate-900 select-all">
                  {result.referenceCode}
                </p>
                <p className="text-xs text-slate-600 pt-1">{t('register.refHint')}</p>
                {result.status !== 'waitlisted' && (
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    {lang === 'zh-HK' ? '建議付款期限：' : 'Suggested Payment Deadline: '}
                    {formatHktDateTime(result.paymentDeadlineAt, lang)}
                  </p>
                )}
              </div>
            </div>

            {result.status === 'waitlisted' ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-700 space-y-2">
                <p>
                  {lang === 'zh-HK'
                    ? '此課程目前名額已滿，我們已將學生加入候補名單。如釋出名額，管理員會透過電郵或電話通知您繳費。'
                    : 'This course is currently at capacity and the student has been placed on the waitlist. We will contact you if a seat opens.'}
                </p>
              </div>
            ) : (
              <ManualPaymentPanel
                referenceCode={result.referenceCode}
                guardianEmail={result.guardianEmail}
                selectedMethod={result.paymentMethod}
              />
            )}

            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link
                  to={`/registration-status?ref=${encodeURIComponent(result.referenceCode)}&email=${encodeURIComponent(result.guardianEmail)}`}
                >
                  {t('nav.statusCheck')}
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/calendar">{t('nav.calendar')}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            {/* Course Selection */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('register.selectCourse')}
              </h2>
              <select
                aria-label={t('register.selectCourse')}
                {...register('courseId')}
                className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.level_code}] {lang === 'zh-HK' ? c.title_zh : c.title_en}
                  </option>
                ))}
              </select>
              {selectedCourse && (
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <span>
                    {t('courses.fee')}:{' '}
                    <strong className="font-mono-tabular text-slate-900">
                      {formatHkdFee(
                        selectedCourse.fee_hkd,
                        selectedCourse.fee_note_zh,
                        selectedCourse.fee_note_en,
                        lang,
                      )}
                    </strong>
                  </span>
                  <span>
                    {t('courses.venue')}:{' '}
                    {lang === 'zh-HK' ? selectedCourse.venue_zh : selectedCourse.venue_en}
                  </span>
                </div>
              )}
            </section>

            {/* Student Details */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('register.studentSection')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="studentName">{t('register.studentName')} *</Label>
                  <Input id="studentName" {...register('studentName')} />
                  {errors.studentName && (
                    <p className="text-xs text-red-700">
                      {lang === 'zh-HK' ? '請輸入學生姓名（至少 2 字元）' : 'Enter student name (min 2 chars)'}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="levelId">{t('register.studentLevel')} *</Label>
                  <select
                    id="levelId"
                    {...register('levelId')}
                    className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {levels.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lang === 'zh-HK' ? lvl.name_zh : lvl.name_en} ({lvl.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="schoolName">{t('register.schoolName')} *</Label>
                  <Input id="schoolName" {...register('schoolName')} />
                  {errors.schoolName && (
                    <p className="text-xs text-red-700">
                      {lang === 'zh-HK' ? '請填寫就讀中學名稱' : 'Enter secondary school name'}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Guardian Details */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('register.guardianSection')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="guardianName">{t('register.guardianName')} *</Label>
                  <Input id="guardianName" {...register('guardianName')} />
                  {errors.guardianName && (
                    <p className="text-xs text-red-700">
                      {lang === 'zh-HK' ? '請輸入家長／監護人姓名' : 'Enter parent/guardian name'}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="relationship">{t('register.relationship')} *</Label>
                  <select
                    id="relationship"
                    {...register('relationship')}
                    className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="mother">{t('register.relationshipOptions.mother')}</option>
                    <option value="father">{t('register.relationshipOptions.father')}</option>
                    <option value="guardian">{t('register.relationshipOptions.guardian')}</option>
                    <option value="self_18plus">{t('register.relationshipOptions.self18')}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="guardianEmail">{t('register.guardianEmail')} *</Label>
                  <Input id="guardianEmail" type="email" {...register('guardianEmail')} />
                  {errors.guardianEmail && (
                    <p className="text-xs text-red-700">
                      {lang === 'zh-HK' ? '請輸入有效電郵地址' : 'Enter a valid email address'}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="guardianPhone">{t('register.guardianPhone')} *</Label>
                  <Input id="guardianPhone" type="tel" {...register('guardianPhone')} />
                  {errors.guardianPhone && (
                    <p className="text-xs text-red-700">
                      {lang === 'zh-HK' ? '請輸入有效電話號碼（至少 8 位數字）' : 'Enter a valid phone number'}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Payment Method & Remarks */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('register.paymentSection')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['fps', 'alipay', 'wechat_pay'] as const).map((method) => (
                  <label
                    key={method}
                    className={`flex items-center gap-2.5 rounded-md border p-3.5 text-sm font-medium cursor-pointer ${
                      watch('paymentMethod') === method
                        ? 'border-blue-900 bg-blue-50/50 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input type="radio" value={method} {...register('paymentMethod')} />
                    <span>{t(`paymentMethod.${method}`)}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-2">
                <Label htmlFor="remarks">{t('register.remarks')}</Label>
                <Textarea id="remarks" rows={3} {...register('remarks')} />
              </div>
            </section>

            {/* Privacy & Consent */}
            <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('register.consentSection')}
              </h2>

              <div className="space-y-3">
                <Controller
                  name="privacyAcknowledged"
                  control={control}
                  render={({field}) => (
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="privacyAck"
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                      />
                      <Label htmlFor="privacyAck" className="text-sm font-normal leading-relaxed cursor-pointer">
                        {t('register.privacyAck')}{' '}
                        <Link to="/privacy" target="_blank" className="text-blue-900 underline">
                          ({t('nav.privacy')})
                        </Link>
                      </Label>
                    </div>
                  )}
                />
                {errors.privacyAcknowledged && (
                  <p className="text-xs text-red-700">
                    {lang === 'zh-HK' ? '必須確認私隱政策聲明' : 'Privacy acknowledgement is required'}
                  </p>
                )}

                <Controller
                  name="guardianConsentAcknowledged"
                  control={control}
                  render={({field}) => (
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="guardianConsentAck"
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                      />
                      <Label
                        htmlFor="guardianConsentAck"
                        className="text-sm font-normal leading-relaxed cursor-pointer"
                      >
                        {t('register.guardianConsentAck')}
                      </Label>
                    </div>
                  )}
                />
                {errors.guardianConsentAcknowledged && (
                  <p className="text-xs text-red-700">
                    {lang === 'zh-HK'
                      ? '必須確認家長／監護人同意'
                      : 'Parent/guardian consent acknowledgement is required'}
                  </p>
                )}

                <Controller
                  name="marketingOptIn"
                  control={control}
                  render={({field}) => (
                    <div className="flex items-start gap-3 pt-1">
                      <Checkbox
                        id="marketingOptIn"
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                      />
                      <Label
                        htmlFor="marketingOptIn"
                        className="text-sm font-normal text-slate-600 leading-relaxed cursor-pointer"
                      >
                        {t('register.marketingOptIn')}
                      </Label>
                    </div>
                  )}
                />
              </div>

              <div className="pt-2">
                <TurnstileWidget value={turnstileToken} onVerify={setTurnstileToken} />
              </div>

              <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting ? t('register.submitting') : t('register.submitBtn')}
              </Button>
            </section>
          </form>
        )}
      </div>
    </>
  );
}
