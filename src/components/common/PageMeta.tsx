import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {useSite} from '../../context/SiteContext';

interface PageMetaProps {
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  structuredData?: Record<string, unknown>;
}

export function PageMeta({
  titleZh,
  titleEn,
  descriptionZh,
  descriptionEn,
  structuredData,
}: PageMetaProps) {
  const {lang} = useSite();
  const location = useLocation();

  useEffect(() => {
    const title = lang === 'zh-HK' ? titleZh : titleEn;
    const desc = lang === 'zh-HK' ? descriptionZh : descriptionEn;
    document.title = title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', desc);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', desc);

    const canonicalUrl = `${window.location.origin}${location.pathname}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const ldId = 'page-json-ld';
    let scriptEl = document.getElementById(ldId) as HTMLScriptElement | null;
    if (structuredData) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = ldId;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(structuredData);
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [lang, titleZh, titleEn, descriptionZh, descriptionEn, location.pathname, structuredData]);

  return null;
}
