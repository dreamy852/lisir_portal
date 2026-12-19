import React, {useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {useTranslation} from 'react-i18next';
import {CheckCircle2, Clock, Mail, MapPin, Phone} from 'lucide-react';
import {toast} from 'sonner';
import {z} from 'zod';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {PageMeta} from '../../components/common/PageMeta';
import {TurnstileWidget} from '../../components/common/TurnstileWidget';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Label} from '../../components/ui/controls';

const contactFormSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim(),
  subject: z.string().trim().min(2),
  message: z.string().trim().min(5),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

export function ContactPage() {
  const {t} = useTranslation();
  const {lang, pages, settings} = useSite();
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const page = pages.contact;
  const sec = (lang === 'zh-HK' ? page?.sectionsZh : page?.sectionsEn) as
    | {intro?: string; mapNote?: string}
    | undefined;
  const contact = settings?.contact;

  const {
    register,
    handleSubmit,
    reset,
    formState: {errors, isSubmitting},
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      subject: '',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    if (!turnstileToken) {
      toast.error(lang === 'zh-HK' ? '請先完成人機驗證。' : 'Please complete verification first.');
      return;
    }
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          ...values,
          preferredLanguage: lang,
          turnstileToken,
        }),
      });
      setSubmitted(true);
      reset();
      toast.success(t('contact.sentSuccess'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    }
  };

  return (
    <>
      <PageMeta
        titleZh={page?.titleZh || '聯絡我們｜李Sir教室'}
        titleEn={page?.titleEn || 'Contact Us | Li Sir Classroom'}
        descriptionZh="聯絡李Sir教室查詢中四至中六數學及物理面授課程詳情與上課時間。"
        descriptionEn="Contact Li Sir Classroom for S4–S6 Mathematics and Physics face-to-face course enquiries."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
            {t('contact.title')}
          </h1>
          <p className="text-slate-600 max-w-2xl">{sec?.intro}</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('contact.infoTitle')}
              </h2>

              <div className="space-y-4 text-sm">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-800 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-900" />
                    {t('contact.addressLabel')}
                  </p>
                  <p className="text-slate-600">
                    {lang === 'zh-HK' ? contact?.addressZh : contact?.addressEn}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-semibold text-slate-800 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-blue-900" />
                    {t('contact.emailLabel')}
                  </p>
                  <p className="text-slate-600 font-mono-tabular">{contact?.email}</p>
                </div>

                <div className="space-y-1">
                  <p className="font-semibold text-slate-800 flex items-center gap-2">
                    <Phone className="h-4 w-4 text-blue-900" />
                    {t('contact.phoneLabel')}
                  </p>
                  <p className="text-slate-600 font-mono-tabular">{contact?.phone}</p>
                </div>

                <div className="space-y-1">
                  <p className="font-semibold text-slate-800 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-900" />
                    {t('contact.hoursLabel')}
                  </p>
                  <p className="text-slate-600">
                    {lang === 'zh-HK' ? contact?.hoursZh : contact?.hoursEn}
                  </p>
                </div>
              </div>

              {sec?.mapNote && (
                <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                  {sec.mapNote}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-slate-900 mb-6">
                {t('contact.formTitle')}
              </h2>

              {submitted ? (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3 text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="font-medium">{t('contact.sentSuccess')}</p>
                    <Button variant="outline" size="sm" onClick={() => setSubmitted(false)}>
                      {lang === 'zh-HK' ? '發送另一則查詢' : 'Send Another Enquiry'}
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="enquiry-name">{t('contact.name')} *</Label>
                      <Input id="enquiry-name" {...register('name')} />
                      {errors.name && (
                        <p className="text-xs text-red-700">
                          {lang === 'zh-HK' ? '請填寫姓名' : 'Please enter your name'}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="enquiry-email">{t('contact.email')} *</Label>
                      <Input id="enquiry-email" type="email" {...register('email')} />
                      {errors.email && (
                        <p className="text-xs text-red-700">
                          {lang === 'zh-HK' ? '請填寫有效電郵' : 'Enter a valid email address'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="enquiry-phone">{t('contact.phone')}</Label>
                      <Input id="enquiry-phone" {...register('phone')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="enquiry-subject">{t('contact.subject')} *</Label>
                      <Input id="enquiry-subject" {...register('subject')} />
                      {errors.subject && (
                        <p className="text-xs text-red-700">
                          {lang === 'zh-HK' ? '請填寫查詢主旨' : 'Please enter a subject'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="enquiry-message">{t('contact.message')} *</Label>
                    <Textarea id="enquiry-message" rows={5} {...register('message')} />
                    {errors.message && (
                      <p className="text-xs text-red-700">
                        {lang === 'zh-HK' ? '請填寫至少 5 個字元的查詢內容' : 'Please enter at least 5 characters'}
                      </p>
                    )}
                  </div>

                  <TurnstileWidget value={turnstileToken} onVerify={setTurnstileToken} />

                  <Button type="submit" disabled={isSubmitting}>
                    {t('contact.sendBtn')}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
