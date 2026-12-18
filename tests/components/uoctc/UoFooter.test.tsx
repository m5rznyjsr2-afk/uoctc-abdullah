import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';
import twilight from '../../../twilight.json';
import { LEARN_URL, TIKTOK_URL } from '../../../app/components/uoctc/data/site';

/**
 * The store data the footer reads (`useStore()`), as the store settings API sends it
 * (`data.store.contacts` and `data.store.settings`). LIVE is the centre's store, whose data
 * matches what the footer showed before it read the store; REVIEW is the store Salla reviews
 * the theme on: its own e-mail, a toll-free number, a Telegram username, no WhatsApp, and no
 * commercial register or VAT number.
 */
const LIVE = {
  contacts: { whatsapp: '+966539402027', mobile: '+966539402027', email: 'uoctc@hotmail.com' },
  settings: {
    commercial_number: 7041858379,
    freelance_number: null,
    tax: { number: '310468354200003', certificate: null, taxable_prices_enabled: true },
  },
};
const REVIEW = {
  contacts: { mobile: '8001111210', phone: '8001111210', email: 'support@salla.dev', telegram: 'SallaDev' },
  settings: {
    commercial_number: null,
    freelance_number: null,
    tax: { number: null, certificate: null, taxable_prices_enabled: false },
  },
};

/** The page language, the theme settings and the store the mocked engine reports. */
const state = {
  locale: 'ar',
  settings: {} as Record<string, unknown>,
  store: LIVE as Record<string, unknown>,
};
const AR = ar as Record<string, string>;
const EN = en as Record<string, string>;

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({
  useStore: () => ({ ...state.store, refresh: async () => {} }),
}));
// As the engine does: the key in the page's language, else the Arabic text the code gives.
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: state.locale,
    t: (key: string, fallback?: string) => (state.locale === 'en' ? EN : AR)[key] ?? fallback ?? key,
  }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: `/${state.locale}`, search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { UoFooter, relatedLinks } = await import('../../../app/components/uoctc/UoFooter');

beforeEach(() => {
  state.locale = 'ar';
  state.settings = {};
  state.store = LIVE;
});

/** One related body as the theme editor saves it. */
const body = (n: number, link: unknown = { ar: `https://body${n}.example/ar`, en: `https://body${n}.example/en` }) => ({
  'footer_related_links.logo': `https://cdn.example/body-${n}.webp`,
  'footer_related_links.name': { ar: `الجهة ${n}`, en: `Body ${n}` },
  'footer_related_links.link': link,
});
const grid = () => document.querySelector<HTMLElement>('.footgrid')!;
const marks = () => [...document.querySelectorAll<HTMLElement>('.footer-mark')];

describe('UoFooter: «روابط ذات صلة»', () => {
  it('shows no column, heading included, while the setting is empty', () => {
    render(<UoFooter />);
    expect(screen.queryByText('روابط ذات صلة')).toBeNull();
    expect(marks()).toHaveLength(0);
    expect(grid().classList.contains('footer-no-related')).toBe(true);
    // The logo and the contact column stay.
    expect(grid().children).toHaveLength(2);
    expect(screen.getByText('تواصل معنا')).toBeTruthy();
    expect(screen.getByAltText('شعار مركز اتحاد الكفاءات للتدريب')).toBeTruthy();
  });

  it("lists the merchant's bodies: logo, name and the address for the page's language", () => {
    state.settings = { footer_related_links: [body(1), body(2), body(3)] };
    render(<UoFooter />);
    expect(screen.getByRole('heading', { name: 'روابط ذات صلة' })).toBeTruthy();
    expect(grid().classList.contains('footer-no-related')).toBe(false);
    expect(grid().children).toHaveLength(3);
    const links = marks().map((m) => [m.tagName, m.getAttribute('href'), m.getAttribute('target')]);
    expect(links).toEqual([
      ['A', 'https://body1.example/ar', '_blank'],
      ['A', 'https://body2.example/ar', '_blank'],
      ['A', 'https://body3.example/ar', '_blank'],
    ]);
    const first = marks()[0];
    expect(first.querySelector('.footer-mark-label')!.textContent).toBe('الجهة 1 ↗');
    const logo = first.querySelector('img')!;
    expect(logo.getAttribute('src')).toBe('https://cdn.example/body-1.webp');
    expect(logo.alt).toBe('شعار الجهة 1');
    expect(logo.getAttribute('width')).toBe('130');
    expect(logo.getAttribute('height')).toBe('60');
  });

  it('reads the English name and address on the English page', () => {
    state.locale = 'en';
    state.settings = { footer_related_links: [body(1)] };
    render(<UoFooter />);
    expect(screen.getByRole('heading', { name: 'Related links' })).toBeTruthy();
    expect(marks()[0].getAttribute('href')).toBe('https://body1.example/en');
    expect(screen.getByAltText('Body 1 logo')).toBeTruthy();
    expect(marks()[0].textContent).toBe('Body 1 ↗');
  });

  it('keeps a body whose address is not a web address, without a link', () => {
    state.settings = {
      footer_related_links: [body(1, 'javascript:alert(1)'), body(2, ''), body(3, 'body3.example')],
    };
    render(<UoFooter />);
    expect(marks().map((m) => m.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN']);
    expect(document.querySelector('.footer-logo-row a')).toBeNull();
    expect(marks()[0].textContent).toBe('الجهة 1');
  });
});

describe('relatedLinks', () => {
  it('leaves out rows without a logo or a name, and reads Arabic when a language is missing', () => {
    expect(
      relatedLinks(
        [
          body(1, 'https://one.example/'),
          { 'footer_related_links.logo': '', 'footer_related_links.name': 'بلا شعار' },
          { logo: 'https://cdn.example/x.webp' },
          { logo: 'https://cdn.example/y.webp', name: { ar: 'جهة', en: '' }, link: { ar: 'https://y.example' } },
        ],
        'en'
      )
    ).toEqual([
      { logo: 'https://cdn.example/body-1.webp', name: 'Body 1', href: 'https://one.example/' },
      { logo: 'https://cdn.example/y.webp', name: 'جهة', href: 'https://y.example/' },
    ]);
    expect(relatedLinks(undefined, 'ar')).toEqual([]);
    expect(relatedLinks('x', 'ar')).toEqual([]);
  });
});

const LEARN = 'https://learn.uoctc.com';
/** The contact column's links: what each reads, and where it leads. */
const contactLinks = () =>
  [...document.querySelectorAll<HTMLAnchorElement>('.footer-contact-links a')].map((a) => [
    a.textContent,
    a.getAttribute('href'),
  ]);
const legalLine = () => document.querySelector('.footer-legal-line');
const legalParts = () =>
  [...document.querySelectorAll('.footer-legal-line > span')].map((s) => s.textContent);

describe("UoFooter: the store's contacts and legal numbers", () => {
  it("shows the live store's own data exactly as the footer showed it before", () => {
    render(<UoFooter />);
    expect(contactLinks()).toEqual([
      ['uoctc@hotmail.com', 'mailto:uoctc@hotmail.com'],
      ['+966 53 940 2027', 'tel:+966539402027'],
      ['واتساب ↗', 'https://wa.me/966539402027'],
      ['منصة التعلم ↗', LEARN],
    ]);
    const [email, phone, whatsapp, learn] = document.querySelectorAll<HTMLElement>(
      '.footer-contact-links a'
    );
    expect(email.className).toBe('footer-email-aligned');
    expect([email.dir, phone.dir]).toEqual(['ltr', 'ltr']);
    expect([email.style.textAlign, phone.style.textAlign]).toEqual(['right', 'right']);
    for (const outside of [whatsapp, learn]) {
      expect([outside.getAttribute('target'), outside.getAttribute('rel')]).toEqual(['_blank', 'noopener']);
    }
    expect(legalParts()).toEqual([
      'الرياض، حي الشهداء، طريق الإمام عبدالله بن سعود',
      'السجل التجاري: 7041858379',
      'الرقم الضريبي: 310468354200003',
    ]);
    expect([...legalLine()!.querySelectorAll('bdi')].map((b) => [b.dir, b.textContent])).toEqual([
      ['ltr', '7041858379'],
      ['ltr', '310468354200003'],
    ]);
  });

  it("shows the review store's own contacts and no commercial register or VAT number", () => {
    state.store = REVIEW;
    render(<UoFooter />);
    expect(contactLinks()).toEqual([
      ['support@salla.dev', 'mailto:support@salla.dev'],
      ['8001111210', 'tel:8001111210'],
      ['تليجرام ↗', 'https://t.me/SallaDev'],
      ['منصة التعلم ↗', LEARN],
    ]);
    expect(screen.queryByText('واتساب ↗')).toBeNull();
    expect(document.body.textContent).not.toMatch(/uoctc@hotmail\.com|539402027|7041858379|310468354200003/);
    // Only the address is left on the legal line: the theme setting was never saved.
    expect(legalParts()).toEqual(['الرياض، حي الشهداء، طريق الإمام عبدالله بن سعود']);
  });

  it('leaves out each contact the store has not set, and copes with no contacts at all', () => {
    state.store = { ...LIVE, contacts: { email: 'hello@store.example' } };
    render(<UoFooter />);
    expect(contactLinks()).toEqual([
      ['hello@store.example', 'mailto:hello@store.example'],
      ['منصة التعلم ↗', LEARN],
    ]);
    cleanup();
    state.store = { settings: {} };
    render(<UoFooter />);
    expect(contactLinks()).toEqual([['منصة التعلم ↗', LEARN]]);
    expect(screen.getByRole('heading', { name: 'تواصل معنا' })).toBeTruthy();
    expect(legalParts()).toEqual(['الرياض، حي الشهداء، طريق الإمام عبدالله بن سعود']);
  });

  it('calls the phone number when the store has no mobile, and writes a Saudi mobile in full', () => {
    state.store = { contacts: { phone: '011 000 0000' } };
    render(<UoFooter />);
    expect(contactLinks()[0]).toEqual(['011 000 0000', 'tel:0110000000']);
    cleanup();
    state.store = { contacts: { mobile: '', phone: '0539402027', whatsapp: '0539402027' } };
    render(<UoFooter />);
    expect(contactLinks().slice(0, 2)).toEqual([
      ['+966 53 940 2027', 'tel:+966539402027'],
      ['واتساب ↗', 'https://wa.me/966539402027'],
    ]);
  });

  it('keeps WhatsApp and Telegram web addresses and refuses any other kind of link', () => {
    state.store = {
      contacts: { whatsapp: 'https://wa.me/966500000000', telegram: 'https://t.me/acme_store' },
    };
    render(<UoFooter />);
    expect(contactLinks().slice(0, 2)).toEqual([
      ['واتساب ↗', 'https://wa.me/966500000000'],
      ['تليجرام ↗', 'https://t.me/acme_store'],
    ]);
    cleanup();
    state.store = {
      contacts: { whatsapp: 'javascript:alert(1)', telegram: 'javascript:alert(1)', email: 'x' },
    };
    render(<UoFooter />);
    expect(contactLinks()).toEqual([['منصة التعلم ↗', LEARN]]);
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
  });

  it('shows the freelance document when the store has no commercial register', () => {
    state.store = { ...LIVE, settings: { commercial_number: null, freelance_number: '123456789' } };
    render(<UoFooter />);
    expect(legalParts()).toEqual([
      'الرياض، حي الشهداء، طريق الإمام عبدالله بن سعود',
      'وثيقة العمل الحر: 123456789',
    ]);
  });

  it('reads the English labels on the English page', () => {
    state.locale = 'en';
    state.store = { ...LIVE, contacts: { ...LIVE.contacts, telegram: '@acme_store' } };
    render(<UoFooter />);
    expect(contactLinks()).toEqual([
      ['uoctc@hotmail.com', 'mailto:uoctc@hotmail.com'],
      ['+966 53 940 2027', 'tel:+966539402027'],
      ['WhatsApp ↗', 'https://wa.me/966539402027'],
      ['Telegram ↗', 'https://t.me/acme_store'],
      ['Learning Platform ↗', LEARN],
    ]);
    expect(document.querySelector<HTMLElement>('.footer-email-aligned')!.style.textAlign).toBe('left');
    expect(legalParts()).toEqual([
      EN['uoctc.footer.address'],
      'Commercial Registration: 7041858379',
      'VAT number: 310468354200003',
    ]);
    cleanup();
    state.store = { settings: { freelance_number: 'FL-1' } };
    render(<UoFooter />);
    expect(legalParts()).toEqual([EN['uoctc.footer.address'], 'Freelance Document: FL-1']);
  });
});

describe('UoFooter: the address and the learning platform from the theme settings', () => {
  it('shows the saved address in the page language', () => {
    state.settings = { footer_address: { ar: 'جدة، حي الروضة', en: 'Al Rawdah, Jeddah' } };
    render(<UoFooter />);
    expect(legalParts()[0]).toBe('جدة، حي الروضة');
    cleanup();
    state.locale = 'en';
    render(<UoFooter />);
    expect(legalParts()[0]).toBe('Al Rawdah, Jeddah');
  });

  it('hides the address saved empty, and the whole line once nothing is left on it', () => {
    for (const empty of [{ ar: '', en: '' }, '', '  ', null]) {
      state.store = LIVE;
      state.settings = { footer_address: empty };
      render(<UoFooter />);
      expect(legalParts(), JSON.stringify(empty)).toEqual([
        'السجل التجاري: 7041858379',
        'الرقم الضريبي: 310468354200003',
      ]);
      cleanup();
      state.store = REVIEW;
      render(<UoFooter />);
      expect(legalLine(), JSON.stringify(empty)).toBeNull();
      // The payment methods stay.
      expect(document.querySelector('.footer-legal .footer-pay')).toBeTruthy();
      cleanup();
    }
  });

  it('opens the saved learning platform, and leaves the link out when saved empty or unsafe', () => {
    state.settings = { learning_platform_url: 'https://learn.example.com/start' };
    render(<UoFooter />);
    expect(contactLinks().at(-1)).toEqual(['منصة التعلم ↗', 'https://learn.example.com/start']);
    for (const value of ['', null, { ar: '', en: '' }, 'javascript:alert(1)', 'learn.example.com']) {
      cleanup();
      state.settings = { learning_platform_url: value };
      render(<UoFooter />);
      expect(screen.queryByText('منصة التعلم ↗'), JSON.stringify(value)).toBeNull();
      expect(contactLinks(), JSON.stringify(value)).toHaveLength(3);
    }
  });
});

describe('twilight.json: the settings that replace fixed contents', () => {
  type Setting = Record<string, unknown>;
  const settings = (twilight as unknown as { settings: Setting[] }).settings;
  const ids = settings.map((s) => s.id as string);
  const setting = (id: string) => settings.find((s) => s.id === id)!;

  it("declares the address, the learning platform and the videos as plain texts, with the theme's links", () => {
    // The dashboard fills a field with its default, so a first save keeps the theme's links;
    // the address has none, as one text would stand for both languages.
    const defaults: Record<string, unknown> = {
      footer_address: null,
      learning_platform_url: LEARN_URL,
      certifications_videos_url: TIKTOK_URL,
    };
    for (const [id, value] of Object.entries(defaults)) {
      expect(setting(id), id).toMatchObject({ type: 'string', format: 'text', required: false, value });
      for (const key of ['label', 'description']) {
        const text = setting(id)[key] as string;
        expect(text, `${id} ${key}`).toMatch(/[؀-ۿ]/);
        expect(text, `${id} ${key}`).not.toMatch(/<[a-z/!]/i);
      }
    }
    expect(setting('footer_address').multilanguage).toBe(true);
    expect(setting('learning_platform_url').placeholder).toBe('https://');
    expect(setting('certifications_videos_url').placeholder).toBe('https://');
  });

  it('puts them in the groups of the places they change', () => {
    const footer = ids.indexOf('static-label-uoctc-footer');
    expect(ids.slice(footer + 1)).toEqual(['footer_related_links', 'learning_platform_url', 'footer_address']);
    const certificates = ids.indexOf('static-label-uoctc-certifications');
    expect(ids.slice(certificates + 1, certificates + 3)).toEqual([
      'certifications_issuers',
      'certifications_videos_url',
    ]);
  });
});
