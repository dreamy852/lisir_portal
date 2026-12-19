import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Plus, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import type {FaqItem} from '../../shared/types';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '../../components/ui/overlays';

interface CmsPageRecord {
  id: string;
  slug: string;
  titleZh: string;
  titleEn: string;
  sectionsZh: Record<string, unknown>;
  sectionsEn: Record<string, unknown>;
}

export function AdminCmsPage() {
  const {t} = useTranslation();
  const {lang, refreshBootstrap} = useSite();
  const [pages, setPages] = useState<CmsPageRecord[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('home');
  const [titleZh, setTitleZh] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [jsonZh, setJsonZh] = useState('{}');
  const [jsonEn, setJsonEn] = useState('{}');
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [newFaq, setNewFaq] = useState({
    questionZh: '',
    questionEn: '',
    answerZh: '',
    answerEn: '',
    sortOrder: 0,
    isPublished: true,
  });

  const load = useCallback(async () => {
    const [cmsRes, faqRes] = await Promise.all([
      apiFetch<{pages: CmsPageRecord[]}>('/api/admin/cms'),
      apiFetch<{faqs: FaqItem[]}>('/api/admin/faqs'),
    ]);
    setPages(cmsRes.pages);
    setFaqs(faqRes.faqs);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const p = pages.find((item) => item.slug === selectedSlug);
    if (p) {
      setTitleZh(p.titleZh);
      setTitleEn(p.titleEn);
      setJsonZh(JSON.stringify(p.sectionsZh, null, 2));
      setJsonEn(JSON.stringify(p.sectionsEn, null, 2));
    }
  }, [pages, selectedSlug]);

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const sectionsZh = JSON.parse(jsonZh) as Record<string, unknown>;
      const sectionsEn = JSON.parse(jsonEn) as Record<string, unknown>;
      await apiFetch(`/api/admin/cms/${selectedSlug}`, {
        method: 'PUT',
        body: JSON.stringify({titleZh, titleEn, sectionsZh, sectionsEn}),
      });
      await load();
      await refreshBootstrap();
      toast.success(lang === 'zh-HK' ? '已儲存頁面中英文內容' : 'CMS page saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid JSON or save error');
    }
  };

  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/faqs', {
      method: 'POST',
      body: JSON.stringify({...newFaq, sortOrder: faqs.length + 1}),
    });
    setNewFaq({
      questionZh: '',
      questionEn: '',
      answerZh: '',
      answerEn: '',
      sortOrder: 0,
      isPublished: true,
    });
    await load();
    await refreshBootstrap();
    toast.success(lang === 'zh-HK' ? '已新增常見問題' : 'FAQ added');
  };

  const handleDeleteFaq = async (id: string) => {
    await apiFetch(`/api/admin/faqs/${id}`, {method: 'DELETE'});
    await load();
    await refreshBootstrap();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('admin.nav.cms')}</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {lang === 'zh-HK'
            ? '繁體中文與英文內容分開獨立編輯，系統永不會以自動翻譯覆蓋您手動編寫的內容。'
            : 'Traditional Chinese and English content are stored and edited independently without automatic overwriting.'}
        </p>
      </div>

      <Tabs defaultValue="pages" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pages">{lang === 'zh-HK' ? '頁面內容' : 'Website Pages'}</TabsTrigger>
          <TabsTrigger value="faqs">{t('nav.faq')}</TabsTrigger>
        </TabsList>

        <TabsContent value="pages" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setSelectedSlug(p.slug)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                  selectedSlug === p.slug
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {p.slug.toUpperCase()}
              </button>
            ))}
          </div>

          <form onSubmit={handleSavePage} className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>頁面標題（繁體中文）</Label>
                <Input value={titleZh} onChange={(e) => setTitleZh(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Page Title (English)</Label>
                <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>繁體中文區塊內容（JSON）</Label>
                <Textarea
                  rows={14}
                  value={jsonZh}
                  onChange={(e) => setJsonZh(e.target.value)}
                  className="font-mono-tabular text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label>English Sections Content (JSON)</Label>
                <Textarea
                  rows={14}
                  value={jsonEn}
                  onChange={(e) => setJsonEn(e.target.value)}
                  className="font-mono-tabular text-xs"
                />
              </div>
            </div>
            <Button type="submit">{t('common.save')}</Button>
          </form>
        </TabsContent>

        <TabsContent value="faqs" className="space-y-6">
          <form onSubmit={handleCreateFaq} className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display font-semibold text-base text-slate-900">
              {lang === 'zh-HK' ? '新增常見問題' : 'Add FAQ'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                placeholder="問題（繁體中文）"
                value={newFaq.questionZh}
                onChange={(e) => setNewFaq({...newFaq, questionZh: e.target.value})}
                required
              />
              <Input
                placeholder="Question (English)"
                value={newFaq.questionEn}
                onChange={(e) => setNewFaq({...newFaq, questionEn: e.target.value})}
                required
              />
              <Textarea
                rows={3}
                placeholder="解答（繁體中文）"
                value={newFaq.answerZh}
                onChange={(e) => setNewFaq({...newFaq, answerZh: e.target.value})}
                required
              />
              <Textarea
                rows={3}
                placeholder="Answer (English)"
                value={newFaq.answerEn}
                onChange={(e) => setNewFaq({...newFaq, answerEn: e.target.value})}
                required
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={newFaq.isPublished}
                  onCheckedChange={(v) => setNewFaq({...newFaq, isPublished: v === true})}
                />
                <span>{t('common.publish')}</span>
              </label>
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                {t('common.create')}
              </Button>
            </div>
          </form>

          <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
            {faqs.map((faq) => (
              <div key={faq.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-slate-900">
                    {lang === 'zh-HK' ? faq.question_zh : faq.question_en}
                  </p>
                  <p className="text-slate-600 text-xs">
                    {lang === 'zh-HK' ? faq.answer_zh : faq.answer_en}
                  </p>
                </div>
                <Button size="sm" variant="ghost" className="text-red-700" onClick={() => void handleDeleteFaq(faq.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
