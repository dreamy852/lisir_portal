import React, {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {Copy, ExternalLink, Plus, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHkdFee} from '../../lib/format';
import type {Course, SchoolLevel, Subject} from '../../shared/types';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '../../components/ui/overlays';

const EMPTY_COURSE_FORM = {
  id: '',
  slug: '',
  subjectId: 'sub_math',
  levelId: 'lvl_s4',
  weekNumber: 1,
  sessionNumber: 1,
  courseType: 'regular' as 'regular' | 'special',
  seasonTag: '',
  titleZh: '',
  titleEn: '',
  descriptionZh: '',
  descriptionEn: '',
  rationaleZh: '',
  rationaleEn: '',
  objectivesZh: '',
  objectivesEn: '',
  durationMinutes: 90,
  venueZh: '[待填寫：課室地點]',
  venueEn: '[Placeholder: Classroom Venue]',
  teacherInfoZh: '',
  teacherInfoEn: '',
  feeHkd: 0,
  feeNoteZh: '[待設定學費]',
  feeNoteEn: '[Placeholder Fee]',
  maxCapacity: 16,
  waitlistEnabled: true,
  enrolmentStatus: 'open' as 'open' | 'full' | 'waitlist' | 'closed',
  isPublished: false,
  isArchived: false,
  imageR2Key: '',
  registrationDeadline: '',
  paymentDeadlineHours: 48,
};

export function AdminCoursesPage() {
  const {t} = useTranslation();
  const {lang, refreshBootstrap} = useSite();
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [levels, setLevels] = useState<SchoolLevel[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_COURSE_FORM);
  const [saving, setSaving] = useState(false);
  const [taxonomyOpen, setTaxonomyOpen] = useState(false);
  const [newSub, setNewSub] = useState({code: '', nameZh: '', nameEn: '', accentColor: '#1E3A8A'});
  const [newLvl, setNewLvl] = useState({code: '', nameZh: '', nameEn: ''});

  const load = useCallback(async () => {
    const [crsRes, taxRes] = await Promise.all([
      apiFetch<{courses: Course[]}>('/api/admin/courses'),
      apiFetch<{subjects: Subject[]; levels: SchoolLevel[]}>('/api/admin/taxonomies'),
    ]);
    setCourses(crsRes.courses);
    setSubjects(taxRes.subjects);
    setLevels(taxRes.levels);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setForm({
      ...EMPTY_COURSE_FORM,
      subjectId: subjects[0]?.id || 'sub_math',
      levelId: levels[0]?.id || 'lvl_s4',
    });
    setEditorOpen(true);
  };

  const openEdit = (c: Course) => {
    setForm({
      id: c.id,
      slug: c.slug,
      subjectId: c.subject_id,
      levelId: c.level_id,
      weekNumber: c.week_number,
      sessionNumber: c.session_number,
      courseType: c.course_type,
      seasonTag: c.season_tag || '',
      titleZh: c.title_zh,
      titleEn: c.title_en,
      descriptionZh: c.description_zh,
      descriptionEn: c.description_en,
      rationaleZh: c.rationale_zh,
      rationaleEn: c.rationale_en,
      objectivesZh: c.objectives_zh,
      objectivesEn: c.objectives_en,
      durationMinutes: c.duration_minutes,
      venueZh: c.venue_zh,
      venueEn: c.venue_en,
      teacherInfoZh: c.teacher_info_zh,
      teacherInfoEn: c.teacher_info_en,
      feeHkd: c.fee_hkd,
      feeNoteZh: c.fee_note_zh,
      feeNoteEn: c.fee_note_en,
      maxCapacity: c.max_capacity,
      waitlistEnabled: c.waitlist_enabled === 1,
      enrolmentStatus: c.enrolment_status,
      isPublished: c.is_published === 1,
      isArchived: c.is_archived === 1,
      imageR2Key: c.image_r2_key || '',
      registrationDeadline: c.registration_deadline || '',
      paymentDeadlineHours: c.payment_deadline_hours || 48,
    });
    setEditorOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        registrationDeadline: form.registrationDeadline || null,
      };
      if (form.id) {
        await apiFetch(`/api/admin/courses/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/courses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setEditorOpen(false);
      await load();
      await refreshBootstrap();
      toast.success(lang === 'zh-HK' ? '已儲存課程資料' : 'Course saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCourseImage = async (file: File) => {
    const fd = new FormData();
    fd.append('category', 'courses');
    fd.append('file', file);
    try {
      const res = await apiFetch<{r2Key: string}>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({...prev, imageR2Key: res.r2Key}));
      toast.success(lang === 'zh-HK' ? '課程圖片已上載至 R2' : 'Course image uploaded to R2');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const togglePublish = async (c: Course) => {
    await apiFetch(`/api/admin/courses/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({isPublished: c.is_published !== 1}),
    });
    await load();
  };

  const toggleArchive = async (c: Course) => {
    await apiFetch(`/api/admin/courses/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({isArchived: c.is_archived !== 1}),
    });
    await load();
  };

  const handleDuplicate = async (c: Course) => {
    await apiFetch(`/api/admin/courses/${c.id}/duplicate`, {method: 'POST'});
    await load();
    toast.success(lang === 'zh-HK' ? '已複製課程草稿' : 'Course duplicated as draft');
  };

  const handleDelete = async (c: Course) => {
    try {
      await apiFetch(`/api/admin/courses/${c.id}`, {method: 'DELETE'});
      await load();
      toast.success(lang === 'zh-HK' ? '已刪除課程' : 'Course deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cannot delete course');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({...newSub, sortOrder: subjects.length + 1, isActive: true}),
      });
      setNewSub({code: '', nameZh: '', nameEn: '', accentColor: '#1E3A8A'});
      await load();
      await refreshBootstrap();
      toast.success(lang === 'zh-HK' ? '已新增科目' : 'Subject added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/levels', {
        method: 'POST',
        body: JSON.stringify({...newLvl, sortOrder: levels.length + 1, isActive: true}),
      });
      setNewLvl({code: '', nameZh: '', nameEn: ''});
      await load();
      await refreshBootstrap();
      toast.success(lang === 'zh-HK' ? '已新增年級' : 'Level added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t('admin.nav.courses')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'zh-HK'
              ? '管理課程中英文內容、名額、收費、週次節數及擴展新科目／年級。'
              : 'Create, duplicate, publish, archive courses, upload images, and extend subjects/levels.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTaxonomyOpen(true)}>
            {lang === 'zh-HK' ? '管理科目與年級' : 'Subjects & Levels'}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {lang === 'zh-HK' ? '新增課程' : 'New Course'}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '課程名稱' : 'Course'}</th>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '分類' : 'Classification'}</th>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '名額／學費' : 'Seats / Fee'}</th>
              <th className="px-4 py-3 font-semibold">{lang === 'zh-HK' ? '發佈狀態' : 'State'}</th>
              <th className="px-4 py-3 font-semibold text-right">{lang === 'zh-HK' ? '操作' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {courses.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3.5">
                  <p className="font-semibold text-slate-900">{lang === 'zh-HK' ? c.title_zh : c.title_en}</p>
                  <p className="text-xs text-slate-500 font-mono-tabular">/{c.slug}</p>
                </td>
                <td className="px-4 py-3.5 text-xs text-slate-600">
                  <p>
                    {lang === 'zh-HK' ? c.subject_name_zh : c.subject_name_en} · {c.level_code}
                  </p>
                  <p>
                    W{c.week_number} / S{c.session_number} · {c.course_type}
                  </p>
                </td>
                <td className="px-4 py-3.5 text-xs font-mono-tabular">
                  <p>
                    {c.active_registrations_count ?? 0} / {c.max_capacity} ({c.enrolment_status})
                  </p>
                  <p className="text-slate-500">
                    {formatHkdFee(c.fee_hkd, c.fee_note_zh, c.fee_note_en, lang)}
                  </p>
                </td>
                <td className="px-4 py-3.5 text-xs">
                  {c.is_archived === 1 ? (
                    <span className="text-slate-500 font-medium">Archived</span>
                  ) : c.is_published === 1 ? (
                    <span className="text-emerald-700 font-semibold">Published</span>
                  ) : (
                    <span className="text-amber-700 font-semibold">Draft</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                      {t('common.edit')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void togglePublish(c)}>
                      {c.is_published === 1 ? t('common.unpublish') : t('common.publish')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void handleDuplicate(c)} title={t('common.duplicate')}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    {c.is_published === 1 && (
                      <Button asChild size="sm" variant="ghost" title={t('common.preview')}>
                        <Link to={`/courses/${c.slug}`} target="_blank">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => void toggleArchive(c)}>
                      {t('common.archive')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-700 hover:text-red-800"
                      onClick={() => void handleDelete(c)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Course Create / Edit Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {form.id ? (lang === 'zh-HK' ? '編輯課程' : 'Edit Course') : lang === 'zh-HK' ? '新增課程' : 'Create Course'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveCourse} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Slug (URL)</Label>
                <Input
                  value={form.slug}
                  onChange={(e) => setForm({...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')})}
                  placeholder="s4-math-w1-s1"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{t('courses.filterSubject')}</Label>
                <select
                  value={form.subjectId}
                  onChange={(e) => setForm({...form, subjectId: e.target.value})}
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_zh} ({s.name_en})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t('courses.filterLevel')}</Label>
                <select
                  value={form.levelId}
                  onChange={(e) => setForm({...form, levelId: e.target.value})}
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} — {l.name_zh}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label>Week #</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.weekNumber}
                  onChange={(e) => setForm({...form, weekNumber: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <Label>Session #</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.sessionNumber}
                  onChange={(e) => setForm({...form, sessionNumber: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={form.courseType}
                  onChange={(e) => setForm({...form, courseType: e.target.value as 'regular' | 'special'})}
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="regular">Regular</option>
                  <option value="special">Special / Seasonal</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Season Tag</Label>
                <Input
                  value={form.seasonTag}
                  onChange={(e) => setForm({...form, seasonTag: e.target.value})}
                  placeholder="Christmas / Easter"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>課程標題（繁體中文）*</Label>
                <Input value={form.titleZh} onChange={(e) => setForm({...form, titleZh: e.target.value})} required />
              </div>
              <div className="space-y-1">
                <Label>Course Title (English) *</Label>
                <Input value={form.titleEn} onChange={(e) => setForm({...form, titleEn: e.target.value})} required />
              </div>
              <div className="space-y-1">
                <Label>課程簡介（繁體中文）</Label>
                <Textarea rows={2} value={form.descriptionZh} onChange={(e) => setForm({...form, descriptionZh: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>Description (English)</Label>
                <Textarea rows={2} value={form.descriptionEn} onChange={(e) => setForm({...form, descriptionEn: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>設計理念（繁體中文）</Label>
                <Textarea rows={2} value={form.rationaleZh} onChange={(e) => setForm({...form, rationaleZh: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>Rationale (English)</Label>
                <Textarea rows={2} value={form.rationaleEn} onChange={(e) => setForm({...form, rationaleEn: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>學習目標（繁體中文）</Label>
                <Textarea rows={2} value={form.objectivesZh} onChange={(e) => setForm({...form, objectivesZh: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>Objectives (English)</Label>
                <Textarea rows={2} value={form.objectivesEn} onChange={(e) => setForm({...form, objectivesEn: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>上課地點（中文）</Label>
                <Input value={form.venueZh} onChange={(e) => setForm({...form, venueZh: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>Venue (English)</Label>
                <Input value={form.venueEn} onChange={(e) => setForm({...form, venueEn: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>導師資料（中文，選填）</Label>
                <Input value={form.teacherInfoZh} onChange={(e) => setForm({...form, teacherInfoZh: e.target.value})} />
              </div>
              <div className="space-y-1">
                <Label>Teacher Info (English, optional)</Label>
                <Input value={form.teacherInfoEn} onChange={(e) => setForm({...form, teacherInfoEn: e.target.value})} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label>Fee (HKD, 0 = placeholder)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.feeHkd}
                  onChange={(e) => setForm({...form, feeHkd: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <Label>Max Capacity</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.maxCapacity}
                  onChange={(e) => setForm({...form, maxCapacity: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <Label>Duration (mins)</Label>
                <Input
                  type="number"
                  min={30}
                  value={form.durationMinutes}
                  onChange={(e) => setForm({...form, durationMinutes: Number(e.target.value)})}
                />
              </div>
              <div className="space-y-1">
                <Label>Enrolment Status</Label>
                <select
                  value={form.enrolmentStatus}
                  onChange={(e) =>
                    setForm({...form, enrolmentStatus: e.target.value as 'open' | 'full' | 'waitlist' | 'closed'})
                  }
                  className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="open">Open</option>
                  <option value="waitlist">Waitlist</option>
                  <option value="full">Full</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <Label>Course Image (Upload to R2)</Label>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadCourseImage(f);
                  }}
                />
                {form.imageR2Key && (
                  <p className="text-xs text-slate-500 font-mono-tabular truncate">{form.imageR2Key}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-5 pt-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={form.isPublished}
                    onCheckedChange={(v) => setForm({...form, isPublished: v === true})}
                  />
                  <span>{t('common.publish')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={form.waitlistEnabled}
                    onCheckedChange={(v) => setForm({...form, waitlistEnabled: v === true})}
                  />
                  <span>Waitlist Enabled</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {t('common.save')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Extensible Subjects & Levels Dialog */}
      <Dialog open={taxonomyOpen} onOpenChange={setTaxonomyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {lang === 'zh-HK' ? '擴展科目與中學年級' : 'Manage Extensible Subjects & Levels'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 text-sm">
            <form onSubmit={handleAddSubject} className="space-y-3 border-b border-slate-200 pb-5">
              <p className="font-semibold text-slate-900">
                {lang === 'zh-HK' ? '新增科目（無須更改程式碼）' : 'Add Subject'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Input
                  placeholder="Code (CHEM)"
                  value={newSub.code}
                  onChange={(e) => setNewSub({...newSub, code: e.target.value})}
                  required
                />
                <Input
                  placeholder="中文名稱"
                  value={newSub.nameZh}
                  onChange={(e) => setNewSub({...newSub, nameZh: e.target.value})}
                  required
                />
                <Input
                  placeholder="English Name"
                  value={newSub.nameEn}
                  onChange={(e) => setNewSub({...newSub, nameEn: e.target.value})}
                  required
                />
                <Button type="submit" size="sm">
                  {t('common.create')}
                </Button>
              </div>
            </form>

            <form onSubmit={handleAddLevel} className="space-y-3">
              <p className="font-semibold text-slate-900">
                {lang === 'zh-HK' ? '新增年級（例：S1–S3）' : 'Add School Level (e.g. S3)'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Input
                  placeholder="Code (S3)"
                  value={newLvl.code}
                  onChange={(e) => setNewLvl({...newLvl, code: e.target.value})}
                  required
                />
                <Input
                  placeholder="中文名稱"
                  value={newLvl.nameZh}
                  onChange={(e) => setNewLvl({...newLvl, nameZh: e.target.value})}
                  required
                />
                <Input
                  placeholder="English Name"
                  value={newLvl.nameEn}
                  onChange={(e) => setNewLvl({...newLvl, nameEn: e.target.value})}
                  required
                />
                <Button type="submit" size="sm">
                  {t('common.create')}
                </Button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
