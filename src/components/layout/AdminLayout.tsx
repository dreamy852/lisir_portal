import React, {useCallback, useEffect, useState} from 'react';
import {Link, NavLink, Outlet} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {
  BookOpen,
  Calendar,
  CreditCard,
  FileEdit,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Settings,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch, setAdminBearerToken} from '../../lib/api';
import {BrandLogo} from '../common/BrandLogo';
import {Button} from '../ui/button';
import {Input} from '../ui/input';
import {Label} from '../ui/controls';

interface AuthStatus {
  authenticated: boolean;
  email?: string;
  authMethod?: string;
  cfAccessEnabled: boolean;
  needsSetup: boolean;
  environment?: string;
}

export function AdminLayout() {
  const {t} = useTranslation();
  const {lang, toggleLang} = useSite();
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkAuth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AuthStatus>('/api/admin/auth/status');
      setAuth(res);
    } catch {
      setAuth({authenticated: false, cfAccessEnabled: false, needsSetup: false});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const handleDevSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{token: string; email: string}>('/api/admin/auth/dev-setup', {
        method: 'POST',
        body: JSON.stringify({email: emailInput, passcode: passcodeInput}),
      });
      setAdminBearerToken(res.token);
      setPasscodeInput('');
      await checkAuth();
      toast.success(lang === 'zh-HK' ? '已建立管理員密碼並登入' : 'Passcode set & signed in');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{token: string; email: string}>('/api/admin/auth/dev-login', {
        method: 'POST',
        body: JSON.stringify({passcode: passcodeInput}),
      });
      setAdminBearerToken(res.token);
      setPasscodeInput('');
      await checkAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAdminBearerToken(null);
    void checkAuth();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        {t('common.loading')}
      </div>
    );
  }

  if (!auth?.authenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="font-display font-bold text-slate-900">{t('admin.portalTitle')}</span>
            </div>
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded cursor-pointer"
            >
              {lang === 'zh-HK' ? 'EN' : '繁中'}
            </button>
          </div>

          <div className="rounded-md bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-2.5 text-xs text-slate-600">
            <Lock className="h-4 w-4 text-blue-900 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-slate-800">{t('admin.ownerOnly')}</p>
              <p>{t('admin.cfAccessNotice')}</p>
            </div>
          </div>

          {auth?.cfAccessEnabled || auth?.environment === 'production' ? (
            <div className="space-y-3 text-sm text-slate-700">
              <p>
                {lang === 'zh-HK'
                  ? '未能驗證 Cloudflare Access 身份權杖。請確認您已透過授權電郵完成 Cloudflare Access 登入及雙重認證。'
                  : 'Cloudflare Access identity token could not be verified. Please sign in through Cloudflare Access with your allowlisted owner email and MFA.'}
              </p>
              <Button asChild variant="outline" className="w-full">
                <Link to="/">{t('admin.backToSite')}</Link>
              </Button>
            </div>
          ) : auth?.needsSetup ? (
            <form onSubmit={handleDevSetup} className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-slate-900">
                  {t('admin.devSetupTitle')}
                </h1>
                <p className="text-xs text-slate-600 leading-relaxed">{t('admin.devSetupDesc')}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-email">{t('admin.ownerEmail')}</Label>
                <Input
                  id="setup-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="owner@example.com"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="setup-passcode">{t('admin.passcode')}</Label>
                <Input
                  id="setup-passcode"
                  type="password"
                  minLength={8}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {t('admin.setupBtn')}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleDevLogin} className="space-y-4">
              <h1 className="font-display text-lg font-bold text-slate-900">
                {t('admin.devGateTitle')}
              </h1>
              <div className="space-y-1.5">
                <Label htmlFor="login-passcode">{t('admin.passcode')}</Label>
                <Input
                  id="login-passcode"
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {t('admin.loginBtn')}
              </Button>
            </form>
          )}

          <div className="pt-2 border-t border-slate-100 text-center">
            <Link to="/" className="text-xs text-slate-500 hover:text-slate-900">
              {t('admin.backToSite')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    {to: '/admin', end: true, icon: LayoutDashboard, label: t('admin.nav.overview')},
    {to: '/admin/courses', icon: BookOpen, label: t('admin.nav.courses')},
    {to: '/admin/calendar', icon: Calendar, label: t('admin.nav.calendar')},
    {to: '/admin/registrations', icon: Users, label: t('admin.nav.registrations')},
    {to: '/admin/payments', icon: CreditCard, label: t('admin.nav.payments')},
    {to: '/admin/cms', icon: FileEdit, label: t('admin.nav.cms')},
    {to: '/admin/announcements', icon: Megaphone, label: t('admin.nav.announcements')},
    {to: '/admin/settings', icon: Settings, label: t('admin.nav.settings')},
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex flex-col">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <Link to="/admin" className="flex items-center gap-2.5 font-display font-bold text-slate-900">
            <BrandLogo size="sm" />
            <span className="text-sm">{t('admin.portalTitle')}</span>
          </Link>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({isActive}) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto hidden lg:block p-4 border-t border-slate-200 space-y-2 text-xs">
          <p className="text-slate-500 truncate" title={auth.email}>
            {auth.email}
          </p>
          <div className="flex items-center gap-2">
            <Link to="/" className="text-blue-900 hover:underline">
              {t('admin.backToSite')}
            </Link>
            {auth.authMethod === 'local_dev_session' && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-slate-600 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  {t('admin.logout')}
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <p className="text-sm text-slate-500 truncate">
            {t('brand.fullName')} / {t('admin.portalTitle')}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'zh-HK' ? '繁體 / EN' : 'EN / 繁中'}
            </button>
            <Button asChild variant="outline" size="sm" className="lg:hidden">
              <Link to="/">{t('admin.backToSite')}</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
