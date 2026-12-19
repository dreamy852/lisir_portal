import React from 'react';
import {useSite} from '../../context/SiteContext';

export function BrandLogo({size = 'md'}: {size?: 'sm' | 'md' | 'lg'}) {
  const {settings} = useSite();
  const logoKey = settings?.branding?.logoR2Key;
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-9 w-9';

  if (logoKey) {
    return (
      <img
        src={`/api/media/${logoKey}`}
        alt="Li Sir Classroom 李Sir教室 Logo"
        referrerPolicy="no-referrer"
        className={`${dim} rounded-md object-contain bg-white border border-slate-200 p-0.5 shrink-0`}
      />
    );
  }

  // Temporary editable geometric crest placeholder until the supplied logo is uploaded in Admin Settings
  return (
    <svg
      viewBox="0 0 40 40"
      aria-label="Li Sir Classroom Logo Placeholder"
      className={`${dim} shrink-0`}
      fill="none"
    >
      <rect width="40" height="40" rx="6" fill="#1E3A8A" />
      <path d="M10 28V12H14.2V24.5H21.5V28H10Z" fill="#FFFFFF" />
      <path d="M23.5 22.5C26.2 22.5 28.5 18.8 30.5 12" stroke="#93C5FD" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="30.5" cy="12" r="2.2" fill="#FBBF24" />
      <line x1="23" y1="27" x2="31" y2="27" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
