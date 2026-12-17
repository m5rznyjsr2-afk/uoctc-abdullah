// The layout emits only this theme's settings. Attribute escaping keeps merchant text inert.
const root = document.getElementById('kafaat-config')?.dataset ?? {};
export const settings: Record<string, unknown> = JSON.parse(root.settings || '{}');
export const routes: Record<string, string> = JSON.parse(root.routes || '{}');

export function safeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (!url || /[\\\u0000-\u001f\u007f]/.test(url)) return '';
  if (/^\/(?!\/)/.test(url)) return url;
  if (!/^https?:\/\//i.test(url)) return '';
  try { return new URL(url).href; } catch { return ''; }
}

export function asset(filename: string) {
  // Use a real asset as the base so CDN subdirectories are preserved.
  return new URL(filename, new URL(root.asset || '/', document.baseURI)).href;
}

const entities: Record<string, string> = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => entities[c]);
}

let sdk: Promise<any> | undefined;
export function ready(): Promise<any> {
  return sdk ??= new Promise((resolve) => {
    const salla = (window as any).salla;
    if (salla?.onReady) salla.onReady(() => resolve(salla));
    else if (salla || document.readyState === 'complete') resolve(salla ?? null);
    else window.addEventListener('load', () => {
      const api = (window as any).salla;
      if (api?.onReady) api.onReady(() => resolve(api));
      else resolve(api ?? null);
    }, {once:true});
  });
}

const observer = typeof IntersectionObserver === 'undefined' ? undefined :
  new IntersectionObserver((entries, io) => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('seen');
      io.unobserve(entry.target);
    }
  }, {threshold:0.05});

export function reveal() {
  document.querySelectorAll('.uo .reveal:not(.seen)').forEach((el) => {
    if (observer) observer.observe(el);
    else el.classList.add('seen');
  });
}
