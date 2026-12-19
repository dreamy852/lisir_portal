import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {AlertTriangle, Bell, Send, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHktDateTime} from '../../lib/format';
import type {Announcement} from '../../shared/types';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';

interface EmailLogRow {
  id: string;
  recipient_email: string;
  template_key: string;
  language: string;
  subject: string;
  status: string;
  provider: string;
  error_message: string;
  created_at: string;
}

export function AdminAnnouncementsPage() {
  const {t} = useTranslation();
  const {lang, refreshBootstrap} = useSite();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRow[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [form, setForm] = useState({
    titleZh: '',
    titleEn: '',
    bodyZh: '',
    bodyEn: '',
    category: 'general' as 'general' | 'special_course' | 'schedule_change',
    isPublished: true,
  });

  const load = useCallback(async () => {
    const [annRes, emlRes] = await Promise.all([
      apiFetch<{announcements: Announcement[]}>('/api/admin/announcements'),
      apiFetch<{logs: EmailLogRow[]; emailConfigured: boolean}>('/api/admin/emails'),
    ]);
    setAnnouncements(annRes.announcements);
    setEmailLogs(emlRes.logs);
    setEmailConfigured(emlRes.emailConfigured);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    setForm({
      titleZh: '',
      titleEn: '',
      bodyZh: '',
      bodyEn: '',
      category: 'general',
      isPublished: true,
    });
    await load();
    await refreshBootstrap();
    toast.success(lang === 'zh-HK' ? '已建立公告' : 'Announcement created');
  };

  const handleBroadcast = async (id: string) => {
    const res = await apiFetch<{recipientCount: number}>(`/api/admin/announcements/${id}/broadcast`, {
      method: 'POST',
    });
    await load();
    toast.success(
      lang === 'zh-HK'
        ? `已處理 ${res.recipientCount} 位合資格收件人通知`
        : `Processed notification for ${res.recipientCount} eligible recipient(s)`,
    );
  };

  const handleRunReminders = async () => {
    const res = await apiFetch<{classRemindersProcessed: number; paymentRemindersProcessed: number}>(
      '/api/admin/reminders/run',
      {method: 'POST'},
    );
    await load();
    toast.success(
      `Reminders processed: ${res.classRemindersProcessed} class, ${res.paymentRemindersProcessed} payment`,
    );
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/announcements/${id}`, {method: 'DELETE'});
    await load();
    await refreshBootstrap();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {t('admin.nav.announcements')}
        </h1>
        <Button size="sm" variant="outline" onClick={() => void handleRunReminders()}>
          <Bell className="h-4 w-4" />
          {lang === 'zh-HK' ? '立即執行課堂／付款提示' : 'Run Scheduled Reminders Now'}
        </Button>
      </div>

      {!emailConfigured && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{t('admin.emailWarningTitle')}</p>
            <p className="text-xs leading-relaxed">{t('admin.emailWarningDesc')}</p>
          </div>
        </div>
      )}

      {/* Create Announcement */}
      <form onSubmit={handleCreate} className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-sm">
        <h2 className="font-display font-semibold text-base text-slate-900">
          {lang === 'zh-HK' ? '發佈新公告（中英文）' : 'Create Bilingual Announcement'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            placeholder="公告標題（繁體中文）"
            value={form.titleZh}
            onChange={(e) => setForm({...form, titleZh: e.target.value})}
            required
          />
          <Input
            placeholder="Announcement Title (English)"
            value={form.titleEn}
            onChange={(e) => setForm({...form, titleEn: e.target.value})}
            required
          />
          <Textarea
            rows={3}
            placeholder="公告內容（繁體中文）"
            value={form.bodyZh}
            onChange={(e) => setForm({...form, bodyZh: e.target.value})}
            required
          />
          <Textarea
            rows={3}
            placeholder="Announcement Body (English)"
            value={form.bodyEn}
            onChange={(e) => setForm({...form, bodyEn: e.target.value})}
            required
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Label>Category</Label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({...form, category: e.target.value as 'general' | 'special_course' | 'schedule_change'})
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="general">General</option>
              <option value="special_course">Special Course (Marketing opt-in only)</option>
              <option value="schedule_change">Schedule Change (Transactional)</option>
            </select>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={form.isPublished}
                onCheckedChange={(v) => setForm({...form, isPublished: v === true})}
              />
              <span>{t('common.publish')}</span>
            </label>
          </div>
          <Button type="submit" size="sm">
            {t('common.create')}
          </Button>
        </div>
      </form>

      {/* Announcements List */}
      <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
        {announcements.map((a) => (
          <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-blue-900">
                {a.category} · {a.is_published === 1 ? 'Published' : 'Draft'}
              </p>
              <p className="font-semibold text-slate-900">{lang === 'zh-HK' ? a.title_zh : a.title_en}</p>
              <p className="text-xs text-slate-600">{lang === 'zh-HK' ? a.body_zh : a.body_en}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="outline" onClick={() => void handleBroadcast(a.id)}>
                <Send className="h-3.5 w-3.5" />
                {lang === 'zh-HK' ? '電郵通知' : 'Send Email Notice'}
              </Button>
              <Button size="sm" variant="ghost" className="text-red-700" onClick={() => void handleDelete(a.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Email Delivery Logs */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display font-semibold text-base text-slate-900">
            {lang === 'zh-HK' ? '電郵發送及記錄日誌' : 'Email Delivery Logs'}
          </h2>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Time (HKT)</th>
              <th className="px-4 py-3 font-semibold">Recipient</th>
              <th className="px-4 py-3 font-semibold">Template</th>
              <th className="px-4 py-3 font-semibold">Subject</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {emailLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No email logs recorded yet.
                </td>
              </tr>
            ) : (
              emailLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                    {formatHktDateTime(log.created_at, lang)}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular">{log.recipient_email}</td>
                  <td className="px-4 py-3">{log.template_key}</td>
                  <td className="px-4 py-3">{log.subject}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        log.status === 'sent'
                          ? 'text-emerald-700'
                          : log.status === 'failed'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {log.status}
                    </span>
                    {log.error_message && <p className="text-slate-500 mt-0.5">{log.error_message}</p>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
