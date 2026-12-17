import { useCopy } from './i18n';

interface IssuerCopy {
  name: string;
  field: string;
  notes?: string[];
}

export function init() {
  const guide = document.querySelector('[data-site-page="resources"] #guide');
  if (!guide) return;
  const grid = guide.querySelector<HTMLElement>('.issuer-grid')!;
  const query = guide.querySelector<HTMLInputElement>('.guide-search input')!;
  const empty = grid.querySelector<HTMLElement>('[role="status"]')!;
  const arabic = useCopy<Record<string, IssuerCopy>>('uoctc.issuers', 'ar');

  const entries = Array.from(grid.querySelectorAll<HTMLElement>('.issuer-entry'), entry => {
    const button = entry.querySelector<HTMLButtonElement>('.issuer-disclosure')!;
    const label = button.querySelector<HTMLElement>('.issuer-toggle-label')!;
    const panel = entry.querySelector<HTMLElement>('.issuer-expanded')!;

    function toggle(show: boolean) {
      button.setAttribute('aria-expanded', String(show));
      label.textContent = (show ? grid.dataset.hide : grid.dataset.show) ?? '';
      panel.hidden = !show;
    }

    button.addEventListener('click', () => toggle(Boolean(panel.hidden)));
    entry.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        toggle(false);
        button.focus();
      }
    });

    // The source matches both the displayed translation and the Arabic directory.
    const ar = arabic[entry.dataset.issuer!];
    const fields = entry.querySelectorAll('.issuer-title, .issuer-field, .issuer-expanded p');
    const terms = [
      entry.dataset.short,
      ...Array.from(fields, el => el.textContent),
      ar?.name, ar?.field, ...(ar?.notes ?? [])
    ].map(term => (term ?? '').toLowerCase());
    return { entry, terms };
  });

  function filter() {
    const term = query.value.trim().toLowerCase();
    let any = false;
    for (const { entry, terms } of entries) {
      entry.hidden = !terms.some(value => value.includes(term));
      if (!entry.hidden) any = true;
    }
    empty.hidden = any;
  }

  query.addEventListener('input', filter);
  filter();
}
