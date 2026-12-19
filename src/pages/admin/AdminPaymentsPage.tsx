import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {CheckCircle2, Download, Eye, XCircle} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch, fetchAdminReceiptBlob} from '../../lib/api';
import {formatBytes, formatHktDateTime} from '../../lib/format';
import {Button} from '../../components/ui/button';
import {Textarea} from '../../components/ui/input';
import {Label} from '../../components/ui/controls';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '../../components/ui/overlays';

interface PaymentRow {
  id: string;
  registration_id: string;
  reference_code: string;
  registration_status: string;
  payment_method: string;
  expected_amount_hkd: number;
  payment_status: string;
  verified_at: string | null;
  verified_by: string | null;
  admin_remarks: string;
  course_title_zh: string;
  course_title_en: string;
  student_name: string;
  guardian_name: string;
  guardian_email: string;
  receipts: Array<{
    id: string;
    original_filename: string;
    mime_type: string;
    file_size_bytes: number;
    uploaded_at: string;
  }>;
}

export function AdminPaymentsPage() {
  const {t} = useTranslation();
  const {lang} = useSite();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [previewState, setPreviewState] = useState<{
    filename: string;
    mimeType: string;
    objectUrl: string;
  } | null>(null);
  const [verifying, setVerifying] = useState<PaymentRow | null>(null);
  const [remarks, setRemarks] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<{payments: PaymentRow[]}>('/api/admin/payments');
    setPayments(res.payments);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePreviewReceipt = async (receipt: PaymentRow['receipts'][number]) => {
    try {
      const blob = await fetchAdminReceiptBlob(receipt.id, false);
      const objectUrl = URL.createObjectURL(blob);
      setPreviewState({
        filename: receipt.original_filename,
        mimeType: receipt.mime_type,
        objectUrl,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to preview receipt');
    }
  };

  const handleDownloadReceipt = async (receipt: PaymentRow['receipts'][number]) => {
    try {
      const blob = await fetchAdminReceiptBlob(receipt.id, true);
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = receipt.original_filename;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to download receipt');
    }
  };

  const handleDecision = async (decision: 'confirmed' | 'rejected') => {
    if (!verifying) return;
    try {
      await apiFetch(`/api/admin/payments/${verifying.id}/verify`, {
        method: 'POST',
        body: JSON.stringify({decision, adminRemarks: remarks, sendEmail: true}),
      });
      setVerifying(null);
      setRemarks('');
      await load();
      toast.success(
        decision === 'confirmed'
          ? lang === 'zh-HK'
            ? '已核實付款並確認報名'
            : 'Payment confirmed'
          : lang === 'zh-HK'
            ? '已標記為未能核實並通知家長'
            : 'Payment marked as rejected',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {t('admin.nav.payments')}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {lang === 'zh-HK'
            ? '所有收據均儲存於私人 R2 空間，只限授權管理員預覽及下載。請人手核實後批核或拒絕。'
            : 'Receipts are stored privately in R2 with zero public URLs. Review securely and verify manually.'}
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
        {payments.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            {lang === 'zh-HK' ? '暫無付款及收據紀錄。' : 'No payment records yet.'}
          </p>
        ) : (
          payments.map((p) => (
            <div key={p.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular font-bold text-slate-900">{p.reference_code}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-blue-900">{p.payment_method.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      p.payment_status === 'confirmed'
                        ? 'text-emerald-700'
                        : p.payment_status === 'rejected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {p.payment_status}
                  </span>
                </div>

                <p className="font-semibold text-slate-900">
                  {p.student_name} — {lang === 'zh-HK' ? p.course_title_zh : p.course_title_en}
                </p>
                <p className="text-xs text-slate-500">
                  {p.guardian_name} ({p.guardian_email})
                  {p.verified_at ? ` · Verified: ${formatHktDateTime(p.verified_at, lang)}` : ''}
                </p>
                {p.admin_remarks && (
                  <p className="text-xs text-slate-600">Remarks: {p.admin_remarks}</p>
                )}

                {p.receipts.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {p.receipts.map((rf) => (
                      <div
                        key={rf.id}
                        className="inline-flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                      >
                        <span className="font-mono-tabular">
                          {rf.original_filename} ({formatBytes(rf.file_size_bytes)})
                        </span>
                        <button
                          type="button"
                          onClick={() => void handlePreviewReceipt(rf)}
                          className="text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t('common.preview')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadReceipt(rf)}
                          className="text-slate-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t('common.download')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  onClick={() => {
                    setVerifying(p);
                    setRemarks(p.admin_remarks || '');
                  }}
                >
                  {lang === 'zh-HK' ? '核實／處理' : 'Verify / Review'}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Private Receipt Preview Modal */}
      <Dialog
        open={Boolean(previewState)}
        onOpenChange={(open) => {
          if (!open && previewState) {
            URL.revokeObjectURL(previewState.objectUrl);
            setPreviewState(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewState?.filename}</DialogTitle>
          </DialogHeader>
          {previewState && (
            <div className="rounded border border-slate-200 bg-slate-50 p-2 max-h-[70vh] overflow-auto">
              {previewState.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewState.objectUrl}
                  title={previewState.filename}
                  className="w-full h-[65vh]"
                />
              ) : (
                <img
                  src={previewState.objectUrl}
                  alt={previewState.filename}
                  className="max-w-full mx-auto object-contain"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Approval / Rejection Dialog */}
      <Dialog open={Boolean(verifying)} onOpenChange={(o) => !o && setVerifying(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {verifying?.reference_code} — {verifying?.student_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <Label>{lang === 'zh-HK' ? '核實備註／拒絕原因' : 'Verification Remarks'}</Label>
              <Textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={
                  lang === 'zh-HK'
                    ? '例如：已核實轉數快收據 / 收據影像模糊，請重新上載'
                    : 'e.g. FPS reference matched / Receipt blurry, please re-upload'
                }
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="destructive" onClick={() => void handleDecision('rejected')}>
                <XCircle className="h-4 w-4" />
                {lang === 'zh-HK' ? '拒絕付款收據' : 'Reject Payment'}
              </Button>
              <Button onClick={() => void handleDecision('confirmed')}>
                <CheckCircle2 className="h-4 w-4" />
                {lang === 'zh-HK' ? '批核並確認報名' : 'Approve & Confirm'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
