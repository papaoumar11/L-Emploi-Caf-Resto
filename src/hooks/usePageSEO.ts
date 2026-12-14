import { useEffect } from 'react';

interface PageSEOOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

export function usePageSEO({
  title,
  description,
  canonicalPath,
  noIndex = false,
  jsonLd = null,
}: PageSEOOptions) {
  useEffect(() => {
    const fullTitle = title.includes("L'Emploi Café & Resto")
      ? title
      : `${title} | L'Emploi Café & Resto`;
    document.title = fullTitle;

    const setMeta = (selector: string, attrName: string, attrValue: string, content: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    if (noIndex) {
      setMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow');
    } else {
      setMeta('meta[name="robots"]', 'name', 'robots', 'index, follow');
    }

    const origin = window.location.origin;
    const href = `${origin}${canonicalPath ?? window.location.pathname}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', href);

    const scriptId = 'dynamic-jsonld-schema';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
    }

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      const ld = document.getElementById(scriptId);
      if (ld) ld.remove();
    };
  }, [title, description, canonicalPath, noIndex, jsonLd]);
}
