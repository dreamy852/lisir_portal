import type {Language} from '../shared/types';

export const HKT_TIMEZONE = 'Asia/Hong_Kong';

export function formatHktDate(iso: string | null | undefined, lang: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
    timeZone: HKT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatHktTimeRange(startIso: string, endIso: string, lang: Language): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
  const fmt = new Intl.DateTimeFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
    timeZone: HKT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${fmt.format(start)}–${fmt.format(end)} (HKT)`;
}

export function formatHktDateTime(iso: string | null | undefined, lang: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
    timeZone: HKT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatHkdFee(
  amount: number,
  noteZh: string,
  noteEn: string,
  lang: Language,
): string {
  if (amount > 0) {
    return new Intl.NumberFormat(lang === 'zh-HK' ? 'zh-HK' : 'en-HK', {
      style: 'currency',
      currency: 'HKD',
      maximumFractionDigits: 0,
    }).format(amount);
  }
  if (lang === 'zh-HK' && noteZh) return noteZh;
  if (lang === 'en' && noteEn) return noteEn;
  return lang === 'zh-HK' ? '[待設定學費]' : '[Fee Placeholder — Set in Admin]';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
