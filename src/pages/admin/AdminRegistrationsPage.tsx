import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Download, Search, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch, getAdminBearerToken} from '../../lib/api';
import {formatHktDateTime} from '../../lib/format';
import type {Course} from '../../shared/types';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Label} from '../../components/ui/controls';
import {Dialog, DialogContent, DialogHeader, DialogTitle, Tabs, TabsContent, TabsList, TabsTrigger} from '../../components/ui/overlays';

interface RegRow {
  id: string;
  reference_code: string;
  status: string;
  submitted_at: string;
  remarks: string;
  admin_notes: string;
  course_id: string;
  course_title_zh: string;
  course_title_en: string;
  student_name: string;
  school_name: string;
  level_code: string;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string;
  relationship: string;
  payment_method: string;
  payment_status: string;
  receipt_count: number;
}

interface StudentRecordRow {
  student_name: string;
  school_name: string;
  level_code: string;
  guardian_name: string;
  guardian_email: string;
  guardian_phone: string;
  relationship: string;
  total_registrations: number;
  confirmed_count: number;
  last_registration_at: string;
}

export function AdminRegistrationsPage() {
  const {t} = useTranslation();
  const {lang} = useSite();
  const [registrations, setRegistrations] = useState<RegRow[]>([]);
  const [students, setStudents] = useState<StudentRecordRow[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [q, setQ] = useState('');
  const [courseId, setCourseId] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<RegRow | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (courseId !== 'all') params.set('courseId', courseId);
    if (status !== 'all') params.set('status', status);

    const [regRes, stuRes, crsRes] = await Promise.all([
      apiFetch<{registrations: RegRow[]}>(`/api/admin/registrations?${params.toString()}`),
      apiFetch<{students: StudentRecordRow[]}>('/api/admin/students'),
      apiFetch<{courses: Course[]}>('/api/admin/courses'),
    ]);
    setRegistrations(regRes.registrations);
    setStudents(stuRes.students);
    setCourses(crsRes.courses);
  }, [q, courseId, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExportCsv = async () => {
    const params = new URLSearchParams();
    if (courseId !== 'all') params.set('courseId', courseId);
    if (status !== 'all') params.set('status', status);

    const headers = new Headers();
    const token = getAdminBearerToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const resp = await fetch(`/api/admin/registrations/export.csv?${params.toString()}`, {
      headers,
      credentials: 'same-origin',
    });
    if (!resp.ok) {
      toast.error('CSV export failed');
      return;
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `li-sir-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openEdit = (r: RegRow) => {
    setEditing(r);
    setEditStatus(r.status);
    setEditNotes(r.admin_notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await apiFetch(`/api/admin/registrations/${editing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({status: editStatus, adminNotes: editNotes}),
    });
    setEditing(null);
    await load();
    toast.success(lang === 'zh-HK' ? '已更新報名紀錄' : 'Registration updated');
  };

  const handleDeletePii = async (r: RegRow) => {
    await apiFetch(`/api/admin/registrations/${r.id}`, {method: 'DELETE'});
    await load();
    toast.success(lang === 'zh-HK' ? '已刪除該筆報名及相關個人資料' : 'Registration & PII deleted');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {t('admin.nav.registrations')}
        </h1>
        <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
          <Download className="h-4 w-4" />
          {lang === 'zh-HK' ? '匯出 CSV' : 'Export CSV'}
        </Button>
      </div>

      <Tabs defaultValue="registrations" className="space-y-4">
        <TabsList>
          <TabsTrigger value="registrations">
            {lang === 'zh-HK' ? '報名紀錄' : 'Registrations'} ({registrations.length})
          </TabsTrigger>
          <TabsTrigger value="students">
            {lang === 'zh-HK' ? '學生與家長名冊' : 'Student Records'} ({students.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="registrations" className="space-y-4">
          {/* Search & Filters */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={
                  lang === 'zh-HK'
                    ? '搜尋參考編號、學生、學校、家長或電郵'
                    : 'Search ref, student, school, guardian, email'
                }
                className="pl-9"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                aria-label="Filter by course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="all">{lang === 'zh-HK' ? '所有課程' : 'All Courses'}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'zh-HK' ? c.title_zh : c.title_en}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="all">{lang === 'zh-HK' ? '所有狀態' : 'All Statuses'}</option>
                {[
                  'pending_payment',
                  'awaiting_verification',
                  'confirmed',
                  'rejected',
                  'waitlisted',
                  'cancelled',
                ].map((s) => (
                  <option key={s} value={s}>
                    {t(`regStatus.${s}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('register.refLabel')}</th>
                  <th className="px-4 py-3 font-semibold">{t('register.studentSection')}</th>
                  <th className="px-4 py-3 font-semibold">{t('register.guardianSection')}</th>
                  <th className="px-4 py-3 font-semibold">{t('register.selectCourse')}</th>
                  <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '狀態' : 'Status'}</th>
                  <th className="px-4 py-3 font-semibold text-right">{lang === 'zh-HK' ? '操作' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {registrations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      {lang === 'zh-HK' ? '未有符合條件的報名紀錄。' : 'No registrations found.'}
                    </td>
                  </tr>
                ) : (
                  registrations.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5 text-xs font-mono-tabular">
                        <p className="font-semibold text-slate-900">{r.reference_code}</p>
                        <p className="text-slate-500">{formatHktDateTime(r.submitted_at, lang)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-slate-900">
                          {r.student_name} ({r.level_code})
                        </p>
                        <p className="text-slate-500">{r.school_name}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium text-slate-900">
                          {r.guardian_name} ({r.relationship})
                        </p>
                        <p className="text-slate-500 font-mono-tabular">
                          {r.guardian_email} · {r.guardian_phone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <p className="font-medium">{lang === 'zh-HK' ? r.course_title_zh : r.course_title_en}</p>
                        <p className="text-slate-500">
                          {r.payment_method.toUpperCase()} · {r.receipt_count} receipt(s)
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-blue-900">
                        {t(`regStatus.${r.status}`)}
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-1">
                        <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                          {t('common.edit')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-700"
                          title="Delete registration & PII"
                          onClick={() => void handleDeletePii(r)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="students">
          <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('register.studentName')}</th>
                  <th className="px-4 py-3 font-semibold">{t('register.schoolName')}</th>
                  <th className="px-4 py-3 font-semibold">{t('register.guardianName')}</th>
                  <th className="px-4 py-3 font-semibold">{t('contact.emailLabel')}</th>
                  <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '報名／確認次數' : 'Enrolments'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {students.map((s, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {s.student_name} ({s.level_code})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{s.school_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {s.guardian_name} ({s.relationship})
                    </td>
                    <td className="px-4 py-3 text-xs font-mono-tabular text-slate-600">
                      {s.guardian_email} · {s.guardian_phone}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono-tabular">
                      {s.confirmed_count} / {s.total_registrations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing?.reference_code} — {editing?.student_name}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
              {editing.remarks && (
                <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs">
                  <span className="font-semibold">Student/Guardian Remarks: </span>
                  {editing.remarks}
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  {[
                    'pending_payment',
                    'receipt_submitted',
                    'awaiting_verification',
                    'confirmed',
                    'rejected',
                    'waitlisted',
                    'cancelled',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {t(`regStatus.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Internal Admin Notes</Label>
                <Textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit">{t('common.save')}</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
