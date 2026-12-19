import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {AlertTriangle} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import {formatHktDateTime} from '../../lib/format';
import {Button} from '../../components/ui/button';

interface OverviewPayload {
  metrics: {
    totalRegistrations: number;
    pendingRegistrations: number;
    awaitingVerificationReceipts: number;
    confirmedRegistrations: number;
    upcomingClasses: number;
    upcomingSpecialCourses: number;
  };
  recentEnquiries: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
    created_at: string;
  }>;
  recentActivity: Array<{
    id: string;
    actor_email: string;
    action: string;
    entity_type: string;
    entity_id: string;
    created_at: string;
  }>;
  emailConfigured: boolean;
}

export function AdminOverviewPage() {
  const {t} = useTranslation();
  const {lang} = useSite();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch<OverviewPayload>('/api/admin/overview')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateEnquiryStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/admin/enquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      toast.success(lang === 'zh-HK' ? '已更新查詢狀態' : 'Enquiry updated');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500">{t('common.loading')}</div>;
  }

  const m = data?.metrics;

  const statCards = [
    {
      label: lang === 'zh-HK' ? '總報名人數' : 'Total Registrations',
      value: m?.totalRegistrations ?? 0,
      to: '/admin/registrations',
    },
    {
      label: lang === 'zh-HK' ? '待付款／候補報名' : 'Pending / Waitlist',
      value: m?.pendingRegistrations ?? 0,
      to: '/admin/registrations',
    },
    {
      label: lang === 'zh-HK' ? '待核實付款收據' : 'Receipts Awaiting Verification',
      value: m?.awaitingVerificationReceipts ?? 0,
      to: '/admin/payments',
    },
    {
      label: lang === 'zh-HK' ? '已確認報名' : 'Confirmed Registrations',
      value: m?.confirmedRegistrations ?? 0,
      to: '/admin/registrations',
    },
    {
      label: lang === 'zh-HK' ? '即將上課節數' : 'Upcoming Sessions',
      value: m?.upcomingClasses ?? 0,
      to: '/admin/calendar',
    },
    {
      label: lang === 'zh-HK' ? '即將舉行特別課程' : 'Upcoming Special Courses',
      value: m?.upcomingSpecialCourses ?? 0,
      to: '/admin/courses',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {t('admin.nav.overview')}
        </h1>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/payments">
              {lang === 'zh-HK' ? '前往核實收據' : 'Verify Receipts'}
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/admin/courses">
              {lang === 'zh-HK' ? '管理課程' : 'Manage Courses'}
            </Link>
          </Button>
        </div>
      </div>

      {!data?.emailConfigured && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-950">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{t('admin.emailWarningTitle')}</p>
            <p className="text-xs leading-relaxed">{t('admin.emailWarningDesc')}</p>
          </div>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="font-display text-3xl font-bold text-slate-900 font-mono-tabular mt-2">
              {card.value}
            </p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Enquiries */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-slate-900">
              {lang === 'zh-HK' ? '最新網站查詢' : 'Recent Enquiries'}
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {(data?.recentEnquiries ?? []).length === 0 ? (
              <p className="p-5 text-sm text-slate-500">
                {lang === 'zh-HK' ? '暫無查詢紀錄。' : 'No enquiries yet.'}
              </p>
            ) : (
              data?.recentEnquiries.map((enq) => (
                <div key={enq.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900">{enq.subject}</p>
                    <select
                      aria-label="Enquiry status"
                      value={enq.status}
                      onChange={(e) => void updateEnquiryStatus(enq.id, e.target.value)}
                      className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="replied">Replied</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    {enq.name} · {enq.email} · {formatHktDateTime(enq.created_at, lang)}
                  </p>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{enq.message}</p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent Audit Activity */}
        <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display font-semibold text-base text-slate-900">
              {lang === 'zh-HK' ? '近期管理操作紀錄' : 'Recent System Activity'}
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {(data?.recentActivity ?? []).length === 0 ? (
              <p className="p-5 text-sm text-slate-500">
                {lang === 'zh-HK' ? '暫無管理操作紀錄。' : 'No activity logged yet.'}
              </p>
            ) : (
              data?.recentActivity.map((act) => (
                <div key={act.id} className="px-5 py-3.5 text-xs space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    {act.action} · {act.entity_type}
                  </p>
                  <p className="text-slate-500 font-mono-tabular">
                    {act.actor_email} · {formatHktDateTime(act.created_at, lang)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
