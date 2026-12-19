import React, {useEffect, useRef} from 'react';
import {ShieldCheck} from 'lucide-react';
import {useSite} from '../../context/SiteContext';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  value?: string;
}

export function TurnstileWidget({onVerify, value}: TurnstileWidgetProps) {
  const {lang} = useSite();
  const containerRef = useRef<HTMLDivElement>(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

  useEffect(() => {
    if (!siteKey) return;

    const renderWidget = () => {
      if (!containerRef.current || !window.turnstile) return;
      containerRef.current.innerHTML = '';
      window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token) => onVerify(token),
        'expired-callback': () => onVerify(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    } else {
      existing.addEventListener('load', renderWidget);
    }
  }, [siteKey, onVerify]);

  if (siteKey) {
    return <div ref={containerRef} className="my-2 min-h-[65px]" />;
  }

  // Local development / preview verification check when VITE_TURNSTILE_SITE_KEY is not configured yet
  const verified = value === 'dev-local-pass';
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5 text-sm text-slate-700">
        <ShieldCheck className="h-4 w-4 text-blue-900 shrink-0" />
        <span>
          {lang === 'zh-HK'
            ? '人機驗證（開發預覽模式；正式部署將啟用 Cloudflare Turnstile）'
            : 'Human Verification (Local preview mode; Cloudflare Turnstile active in production)'}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onVerify(verified ? '' : 'dev-local-pass')}
        className={`px-3 py-1.5 rounded text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          verified
            ? 'bg-blue-900 text-white border-blue-900'
            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
        }`}
      >
        {verified
          ? lang === 'zh-HK'
            ? '已通過驗證'
            : 'Verified'
          : lang === 'zh-HK'
            ? '點擊完成驗證'
            : 'Verify'}
      </button>
    </div>
  );
}
