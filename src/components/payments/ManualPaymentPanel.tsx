import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {AlertCircle, CheckCircle2, FileUp, QrCode} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatBytes} from '../../lib/format';
import type {PaymentMethod} from '../../shared/types';
import {Button} from '../ui/button';
import {Input} from '../ui/input';
import {Label} from '../ui/controls';

interface ManualPaymentPanelProps {
  referenceCode: string;
  guardianEmail: string;
  selectedMethod: PaymentMethod;
  onUploaded?: () => void;
}

export function ManualPaymentPanel({
  referenceCode,
  guardianEmail,
  selectedMethod,
  onUploaded,
}: ManualPaymentPanelProps) {
  const {t} = useTranslation();
  const {lang, settings} = useSite();
  const [method, setMethod] = useState<PaymentMethod>(selectedMethod);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  const paymentsConfig = settings?.payments;
  const enabledMethods: Array<{key: PaymentMethod; label: string}> = [
    {key: 'fps' as const, label: t('paymentMethod.fps')},
    {key: 'alipay' as const, label: t('paymentMethod.alipay')},
    {key: 'wechat_pay' as const, label: t('paymentMethod.wechat_pay')},
  ].filter((m) => paymentsConfig?.[m.key]?.enabled !== false);

  const activeConfig = paymentsConfig?.[method];

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error(lang === 'zh-HK' ? '請選擇收據檔案。' : 'Please select a receipt file.');
      return;
    }
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      toast.error(
        lang === 'zh-HK'
          ? '只接受 JPG、PNG 或 PDF 格式檔案。'
          : 'Only JPG, PNG, or PDF files are accepted.',
      );
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(lang === 'zh-HK' ? '檔案大小不可超過 8 MB。' : 'File size must not exceed 8 MB.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('email', guardianEmail);
      formData.append('paymentMethod', method);
      formData.append('file', file);

      const res = await apiFetch<{uploadedFilename: string}>(
        `/api/registrations/${encodeURIComponent(referenceCode)}/receipt`,
        {
          method: 'POST',
          body: formData,
        },
      );
      setUploadedName(res.uploadedFilename);
      setFile(null);
      toast.success(t('register.uploadSuccess'));
      onUploaded?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
        <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{t('register.manualVerifyNotice')}</p>
      </div>

      {/* Method Selector */}
      <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-900">
          {t('register.paymentInstructionsTitle')}
        </p>
        <div className="flex flex-wrap gap-2">
          {enabledMethods.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMethod(m.key)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                method === m.key
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Payment Method Details */}
      {activeConfig && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 space-y-2 text-sm">
            <p className="font-semibold text-slate-900">{t(`paymentMethod.${method}`)}</p>
            <p className="text-slate-700">
              <span className="text-slate-500">
                {lang === 'zh-HK' ? '收款賬戶名稱：' : 'Account Name: '}
              </span>
              <span className="font-medium">{activeConfig.accountName}</span>
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">
                {lang === 'zh-HK' ? '賬戶號碼／識別代號：' : 'Account ID / Phone: '}
              </span>
              <span className="font-mono-tabular font-semibold">{activeConfig.accountId}</span>
            </p>
            <p className="text-slate-600 leading-relaxed pt-1">
              {lang === 'zh-HK' ? activeConfig.instructionsZh : activeConfig.instructionsEn}
            </p>
          </div>

          <div className="md:col-span-4 flex flex-col items-center justify-center rounded-md border border-slate-200 bg-white p-4 min-h-[150px]">
            {activeConfig.qrR2Key ? (
              <img
                src={`/api/media/${activeConfig.qrR2Key}`}
                alt={`${t(`paymentMethod.${method}`)} QR Code`}
                referrerPolicy="no-referrer"
                className="h-32 w-32 object-contain"
              />
            ) : (
              <div className="text-center space-y-1.5 text-slate-400">
                <QrCode className="h-10 w-10 mx-auto" />
                <p className="text-xs">
                  {lang === 'zh-HK'
                    ? '[管理員尚未上載此付款二維碼]'
                    : '[QR Code Placeholder — Upload in Admin]'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Receipt Upload Form */}
      <form onSubmit={handleUpload} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <Label htmlFor="receipt-file" className="text-base font-semibold text-slate-900 block">
          {t('register.uploadReceiptTitle')}
        </Label>
        <p className="text-xs text-slate-500">
          {lang === 'zh-HK'
            ? '收據檔案會儲存於受嚴格存取控制的私人空間，不設公開連結，只供管理員核對之用。'
            : 'Receipts are stored in private access-controlled storage with no public URLs, accessible solely to the administrator.'}
        </p>

        <Input
          id="receipt-file"
          type="file"
          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="cursor-pointer"
        />

        {file && (
          <p className="text-xs text-slate-600 font-mono-tabular">
            {file.name} ({formatBytes(file.size)})
          </p>
        )}

        {uploadedName && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {t('register.uploadSuccess')} ({uploadedName})
            </span>
          </div>
        )}

        <Button type="submit" disabled={uploading || !file}>
          <FileUp className="h-4 w-4" />
          {uploading ? t('register.uploading') : t('register.uploadBtn')}
        </Button>
      </form>
    </div>
  );
}
