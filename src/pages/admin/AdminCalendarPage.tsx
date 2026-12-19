import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Plus, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHktDate, formatHktTimeRange} from '../../lib/format';
import type {Course} from '../../shared/types';
import {Button} from '../../components/ui/button';
import {Input} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '../../components/ui/overlays';

interface AdminSessionRow {
  id: string;
  course_id: string;
  course_title_zh: string;
  course_title_en: string;
  session_label_zh: string;
  session_label_en: string;
  start_at: string;
  end_at: string;
  timezone: string;
  status: 'scheduled' | 'cancelled' | 'rescheduled';
  venue_override_zh: string;
  venue_override_en: string;
  notes_zh: string;
  notes_en: string;
}

function toHktDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hktMs = d.getTime() + 8 * 3600 * 1000;
  return new Date(hktMs).toISOString().slice(0, 16);
}

function fromHktDatetimeLocal(localStr: string): string {
  // Treats YYYY-MM-DDTHH:mm as +08:00 Asia/Hong_Kong
  return new Date(`${localStr}:00+08:00`).toISOString();
}

export function AdminCalendarPage() {
  const {t} = useTranslation();
  const {lang} = useSite();
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    id: '',
    courseId: '',
    sessionLabelZh: '',
    sessionLabelEn: '',
    startLocal: '2026-12-26T10:00',
    endLocal: '2026-12-26T11:30',
    status: 'scheduled' as 'scheduled' | 'cancelled' | 'rescheduled',
    venueOverrideZh: '',
    venueOverrideEn: '',
    notesZh: '',
    notesEn: '',
    notifyEnrolled: false,
  });

  const load = useCallback(async () => {
    const [sesRes, crsRes] = await Promise.all([
      apiFetch<{sessions: AdminSessionRow[]}>('/api/admin/sessions'),
      apiFetch<{courses: Course[]}>('/api/admin/courses'),
    ]);
    setSessions(sesRes.sessions);
    setCourses(crsRes.courses);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setForm({
      id: '',
      courseId: courses[0]?.id || '',
      sessionLabelZh: '',
      sessionLabelEn: '',
      startLocal: '2026-12-26T10:00',
      endLocal: '2026-12-26T11:30',
      status: 'scheduled',
      venueOverrideZh: '',
      venueOverrideEn: '',
      notesZh: '',
      notesEn: '',
      notifyEnrolled: false,
    });
    setOpen(true);
  };

  const openEdit = (s: AdminSessionRow) => {
    setForm({
      id: s.id,
      courseId: s.course_id,
      sessionLabelZh: s.session_label_zh,
      sessionLabelEn: s.session_label_en,
      startLocal: toHktDatetimeLocal(s.start_at),
      endLocal: toHktDatetimeLocal(s.end_at),
      status: s.status,
      venueOverrideZh: s.venue_override_zh || '',
      venueOverrideEn: s.venue_override_en || '',
      notesZh: s.notes_zh || '',
      notesEn: s.notes_en || '',
      notifyEnrolled: false,
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        courseId: form.courseId,
        sessionLabelZh: form.sessionLabelZh,
        sessionLabelEn: form.sessionLabelEn,
        startAt: fromHktDatetimeLocal(form.startLocal),
        endAt: fromHktDatetimeLocal(form.endLocal),
        timezone: 'Asia/Hong_Kong',
        status: form.status,
        venueOverrideZh: form.venueOverrideZh,
        venueOverrideEn: form.venueOverrideEn,
        notesZh: form.notesZh,
        notesEn: form.notesEn,
        notifyEnrolled: form.notifyEnrolled,
      };
      if (form.id) {
        await apiFetch(`/api/admin/sessions/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/sessions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setOpen(false);
      await load();
      toast.success(lang === 'zh-HK' ? '已儲存課堂時間' : 'Session saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/sessions/${id}`, {method: 'DELETE'});
    await load();
    toast.success(lang === 'zh-HK' ? '已刪除課堂' : 'Session deleted');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t('admin.nav.calendar')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'zh-HK'
              ? '管理各課程面授課堂日期與香港時間（Asia/Hong_Kong），調動時間時可同時通知已報名家長。'
              : 'Schedule, edit, cancel, and notify enrolled families of physical class sessions (HKT).'}
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {lang === 'zh-HK' ? '新增課堂日期' : 'Schedule Session'}
        </Button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '課程與課節' : 'Course & Session'}</th>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '日期及香港時間' : 'Date & HKT Time'}</th>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '狀態' : 'Status'}</th>
              <th className="px-4 py-3 font-semibold text-right">{lang === 'zh-HK' ? '操作' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {sessions.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-4 py-3.5">
                  <p className="font-semibold text-slate-900">
                    {lang === 'zh-HK' ? s.course_title_zh : s.course_title_en}
                  </p>
                  <p className="text-xs text-slate-500">
                    {lang === 'zh-HK' ? s.session_label_zh : s.session_label_en}
                  </p>
                </td>
                <td className="px-4 py-3.5 text-xs font-mono-tabular text-slate-700">
                  <p>{formatHktDate(s.start_at, lang)}</p>
                  <p>{formatHktTimeRange(s.start_at, s.end_at, lang)}</p>
                </td>
                <td className="px-4 py-3.5 text-xs">
                  <span
                    className={`font-semibold ${
                      s.status === 'cancelled'
                        ? 'text-red-700'
                        : s.status === 'rescheduled'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-right space-x-1">
                  <Button size="sm" variant="outline" onClick={() => openEdit(s)}>
                    {t('common.edit')}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-red-700" onClick={() => void handleDelete(s.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {form.id ? (lang === 'zh-HK' ? '編輯課堂時間' : 'Edit Session') : lang === 'zh-HK' ? '新增課堂時間' : 'New Session'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 text-sm">
            <div className="space-y-1">
              <Label>{t('register.selectCourse')}</Label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({...form, courseId: e.target.value})}
                className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                required
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'zh-HK' ? c.title_zh : c.title_en}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>課節名稱（中文）</Label>
                <Input
                  value={form.sessionLabelZh}
                  onChange={(e) => setForm({...form, sessionLabelZh: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <Label>Session Label (EN)</Label>
                <Input
                  value={form.sessionLabelEn}
                  onChange={(e) => setForm({...form, sessionLabelEn: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <Label>Start (Hong Kong Time)</Label>
                <Input
                  type="datetime-local"
                  value={form.startLocal}
                  onChange={(e) => setForm({...form, startLocal: e.target.value})}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>End (Hong Kong Time)</Label>
                <Input
                  type="datetime-local"
                  value={form.endLocal}
                  onChange={(e) => setForm({...form, endLocal: e.target.value})}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({...form, status: e.target.value as 'scheduled' | 'cancelled' | 'rescheduled'})}
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="rescheduled">Rescheduled</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {form.id && (
              <label className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 cursor-pointer">
                <Checkbox
                  checked={form.notifyEnrolled}
                  onCheckedChange={(v) => setForm({...form, notifyEnrolled: v === true})}
                />
                <span className="text-xs text-slate-700">
                  {lang === 'zh-HK'
                    ? '儲存時同時向已報名家長發送時間調動通知（如已設定電郵服務）'
                    : 'Notify enrolled parents/guardians of schedule update upon saving'}
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit">{t('common.save')}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
