import React, {useState} from 'react';
import {Link, NavLink, Outlet} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {Menu, X} from 'lucide-react';
import {useSite} from '../../context/SiteContext';
import {BrandLogo} from '../common/BrandLogo';
import {Button} from '../ui/button';

export function PublicLayout() {
  const {t} = useTranslation();
  const {lang, toggleLang, settings} = useSite();
  const [mobileOpen, setMobileOpen] = useState(false);

  const brandName =
    lang === 'zh-HK'
      ? settings?.branding?.brandNameZh || t('brand.name')
      : settings?.branding?.brandNameEn || t('brand.name');

  const navLinks = [
    {to: '/about', label: t('nav.about')},
    {to: '/philosophy', label: t('nav.philosophy')},
    {to: '/courses', label: t('nav.courses')},
    {to: '/calendar', label: t('nav.calendar')},
    {to: '/contact', label: t('nav.contact')},
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
          {/* Zone 1: Single-line Brand Title */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            <BrandLogo size="sm" />
            <span>{brandName}</span>
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({isActive}) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'border-blue-900 text-blue-900 font-semibold'
                      : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Language Switch + 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language"
              className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {lang === 'zh-HK' ? '繁體 / EN' : 'EN / 繁中'}
            </button>

            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/calendar">{t('nav.registerCta')}</Link>
            </Button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="lg:hidden p-2 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <nav className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({isActive}) =>
                  `block rounded-md px-3 py-2.5 text-sm font-medium ${
                    isActive ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              <Link
                to="/faq"
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                {t('nav.faq')}
              </Link>
              <Link
                to="/registration-status"
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                {t('nav.statusCheck')}
              </Link>
              <Button asChild className="w-full mt-1">
                <Link to="/calendar" onClick={() => setMobileOpen(false)}>
                  {t('nav.registerCta')}
                </Link>
              </Button>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Quiet Academic Footer */}
      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" />
                <span className="font-display font-bold text-base text-slate-900">
                  {t('brand.fullName')}
                </span>
              </div>
              <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                {t('common.inPersonNotice')} · {t('common.timezoneNotice')}
              </p>
              <p className="text-xs text-slate-500 max-w-lg">{t('common.placeholderBanner')}</p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-slate-900">
                {lang === 'zh-HK' ? '教室資訊' : 'Centre'}
              </p>
              <ul className="space-y-2 text-slate-600">
                <li>
                  <Link to="/about" className="hover:text-blue-900 transition-colors">
                    {t('nav.about')}
                  </Link>
                </li>
                <li>
                  <Link to="/philosophy" className="hover:text-blue-900 transition-colors">
                    {t('nav.philosophy')}
                  </Link>
                </li>
                <li>
                  <Link to="/courses" className="hover:text-blue-900 transition-colors">
                    {t('nav.courses')}
                  </Link>
                </li>
                <li>
                  <Link to="/calendar" className="hover:text-blue-900 transition-colors">
                    {t('nav.calendar')}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-slate-900">
                {lang === 'zh-HK' ? '報名與支援' : 'Enrolment & Support'}
              </p>
              <ul className="space-y-2 text-slate-600">
                <li>
                  <Link to="/registration-status" className="hover:text-blue-900 transition-colors">
                    {t('nav.statusCheck')}
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-blue-900 transition-colors">
                    {t('nav.faq')}
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-blue-900 transition-colors">
                    {t('nav.contact')}
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-blue-900 transition-colors">
                    {t('nav.privacy')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} Li Sir Classroom 李Sir教室. All rights reserved.</p>
            <Link to="/admin" className="hover:text-slate-800 transition-colors">
              {t('nav.admin')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
