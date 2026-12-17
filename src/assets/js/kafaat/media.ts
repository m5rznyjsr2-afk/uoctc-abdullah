import { parseSlideVideo, youtubeEmbedUrl } from './slideVideo';
/**
 * Helpers for blog articles picked in a home block (`source: blog_articles`).
 * The saved value is an id, or an object with at least an `id`, depending on
 * where it was picked; articles themselves come from `blog/articles/<id>`.
 */

/** An article as the blog API sends it: `author` is a name or `{ name, url }`. */
export interface BlogArticleData {
  id?: string | number;
  name?: string;
  url?: string;
  image?: string;
  promotion_title?: string;
  summary?: string;
  description?: string;
  author?: string | { name?: string; url?: string };
  created_at?: string | number | { date: string; timezone_type: number; timezone: string };
}

/**
 * The id `blog/articles/<id>` answers to: the number at the end of the id
 * (`-/a-1673272609` → `1673272609`), or the id as is when it has none.
 */
export function blogArticleId(item: unknown): string | undefined {
  const raw = item && typeof item === 'object' ? (item as { id?: unknown }).id : item;
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : undefined;
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  return raw.match(/(\d+)\s*$/)?.[1] ?? raw.trim();
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** HTML as plain text: tags dropped, common entities decoded, spaces collapsed. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (entity, code: string) => {
      if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? entity;
      const hex = code[1] === 'x' || code[1] === 'X';
      const point = hex ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      // fromCodePoint throws past the last code point.
      return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** The short text under an article's title: its summary, or the start of its body. */
export function blogArticleExcerpt(article: BlogArticleData): string {
  const summary = article.promotion_title?.trim() || article.summary?.trim();
  if (summary) return summary;
  return article.description ? plainText(article.description) : '';
}

/** The author's name, whether the API sends a name or an author object. */
export function blogArticleAuthor(article: BlogArticleData): string {
  const { author } = article;
  return (typeof author === 'string' ? author : author?.name)?.trim() ?? '';
}

import { ready, safeUrl } from './shared';
import { locale, t } from './i18n';

async function articles(root: HTMLElement) {
  const band = root.closest<HTMLElement>('.s-blog')!;
  const background = band.dataset.background?.trim();
  if (background && CSS.supports('color', background)) band.style.setProperty('--blog-bg', background);
  const api = (await ready())?.api;
  const template = root.querySelector('template')!;
  const slots = root.querySelectorAll<HTMLElement>('[data-post]');
  await Promise.all(Array.from(slots, async slot => {
    const saved = JSON.parse(slot.dataset.post || 'null');
    const id = blogArticleId(saved);
    if (!id || id === '.' || id === '..') return slot.remove();
    let data: BlogArticleData = saved;
    try {
      if (api?.request) {
        const response = await api.request('blog/articles/' + encodeURIComponent(id), {}, 'get');
        data = response?.data?.data ?? response?.data ?? saved;
      }
    } catch { /* Keep the saved card if this article is unavailable. */ }
    if (!data?.name) return slot.remove();
    const card = template.content.cloneNode(true) as DocumentFragment;
    const href = safeUrl(data.url);
    if (href) card.querySelectorAll('a').forEach(a => a.href = href);
    const image = card.querySelector('img')!;
    const src = safeUrl(data.image);
    if (src) image.src = src;
    else image.remove();
    card.querySelector('h3 a')!.textContent = data.name;
    const excerpt = blogArticleExcerpt(data);
    const paragraph = card.querySelector('p')!;
    if (excerpt) paragraph.textContent = excerpt;
    else paragraph.remove();
    const author = blogArticleAuthor(data);
    const raw = typeof data.created_at === 'object' ? data.created_at?.date : data.created_at;
    const date = raw && new Date(raw);
    const written = date instanceof Date && !isNaN(+date)
      ? date.toLocaleDateString(locale, {day:'numeric',month:'long',year:'numeric',calendar:'gregory'})
      : String(raw ?? '');
    for (const [key, value] of [['date', written], ['author', author]]) {
      const label = card.querySelector('[data-' + key + ']')!;
      if (value) label.append(value);
      else label.remove();
    }
    if (!written && !author) card.querySelector('.s-blog-card__meta')!.remove();
    slot.replaceChildren(card);
    slot.classList.remove('is-loading');
  }));
  if (!root.querySelector('[data-post]')) band.parentElement!.hidden = true;
}

function videos(root: HTMLElement, reduced: MediaQueryList) {
  let active: AbortController | undefined;
  let interacted = false;
  function mount() {
    active?.abort();
    root.querySelectorAll('.enhanced-slider__video').forEach(el => el.remove());
    if (reduced.matches) return;
    active = new AbortController();
    const { signal } = active;
    const visibility = typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(entries => {
      for (const entry of entries) {
        const player = entry.target as HTMLVideoElement;
        if (entry.isIntersecting) player.play().catch(() => {});
        else player.pause();
      }
    }, { threshold: 0.5 });
    signal.addEventListener('abort', () => { if (visibility) visibility.disconnect(); });
    root.querySelectorAll<HTMLElement>('[data-video]').forEach(slide => {
      const parsed = parseSlideVideo(slide.dataset.video);
      if (!parsed) return;
      const poster = slide.querySelector('img')!;
      if (parsed.kind === 'file') {
        const player = document.createElement('video');
        Object.assign(player, {src:parsed.src, poster:poster.src, muted:true, loop:true, playsInline:true,
          preload:'none', disablePictureInPicture:true, tabIndex:-1, className:'enhanced-slider__video'});
        player.setAttribute('aria-hidden','true');
        poster.after(player);
        if (visibility) visibility.observe(player);
        else player.play().catch(() => {});
        return;
      }

      const embed = () => {
        if (slide.querySelector('iframe') || signal.aborted) return;
        interacted = true;
        const frame = document.createElement('iframe');
        const src = youtubeEmbedUrl(parsed.id, location.origin);
        const origin = new URL(src).origin;
        Object.assign(frame, {src, loading:'lazy', tabIndex:-1, allow:'autoplay; encrypted-media',
          referrerPolicy:'strict-origin-when-cross-origin', className:'enhanced-slider__video enhanced-slider__video--embed'});
        frame.setAttribute('aria-hidden','true');
        let timer: number;
        window.addEventListener('message', event => {
          if (event.source !== frame.contentWindow || event.origin !== origin) return;
          try {
            const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
            if (data?.event === 'onError') frame.remove();
            if ((data?.event === 'onStateChange' ? data.info : data?.info?.playerState) === 1) {
              frame.dataset.state = 'playing';
              clearInterval(timer);
            }
          } catch { /* Ignore unrelated player messages. */ }
        }, { signal });
        frame.addEventListener('load', () => {
          let count = 0;
          const send = () => {
            if (++count > 20 || !frame.isConnected) return clearInterval(timer);
            frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:parsed.id,channel:'widget'}), origin);
          };
          send();
          timer = window.setInterval(send, 500);
        }, { once:true, signal });
        signal.addEventListener('abort', () => clearInterval(timer));
        poster.after(frame);
      };
      if (interacted) embed();
      else for (const event of ['pointerdown','scroll','keydown','touchstart']) {
        window.addEventListener(event, embed, {once:true, passive:true, signal});
      }
    });
  }
  mount();
  reduced.addEventListener('change',mount);
}

function carousel(root: HTMLElement, reduced: MediaQueryList) {
  const track = root.querySelector<HTMLElement>('.scroll-carousel__track')!;
  let navWrapper = root.querySelector<HTMLElement>('.scroll-carousel__head');
  const dots = document.createElement('div');
  dots.className = 'carousel-dots';
  track.after(dots);
  if (!navWrapper) {
    navWrapper = document.createElement('div');
    navWrapper.className = 'scroll-carousel__foot';
    root.append(navWrapper);
  }
  const nav = document.createElement('div');
  nav.className = 'scroll-carousel__nav';
  navWrapper.append(nav);
  const count = document.createElement('span');
  count.className = 'scroll-carousel__count';
  nav.append(count);
  const sign = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
  const metrics = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = Math.max(1, ((track.firstElementChild as HTMLElement)?.offsetWidth || 0) + gap);
    const per = Math.max(1, Math.floor((track.clientWidth + gap + 1) / step));
    return {step,per,max:track.scrollWidth-track.clientWidth,pos:Math.abs(track.scrollLeft)};
  };
  const buttons = ['reviews_prev','reviews_next'].map((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',t('blocks.home.'+label));
    const path = index ? 'M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18' : 'M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    button.onclick = () => {
      const {per,step} = metrics();
      track.scrollBy({left:sign * (index ? 1 : -1) * per * step,behavior:'smooth'});
    };
    nav.append(button);
    return button;
  });
  const sync = () => {
    const {step,per,max,pos} = metrics();
    const total = track.children.length;
    const first = Math.min(Math.round(pos/step),total-per) + 1;
    nav.hidden = max <= 2;
    if (navWrapper.classList.contains('scroll-carousel__foot')) navWrapper.hidden = nav.hidden;
    buttons[0].disabled = pos <= 2;
    buttons[1].disabled = pos >= max-2;
    count.textContent = (per === 1 ? first : first + '–' + (first+per-1)) + ' ' + t('blocks.home.count_of') + ' ' + total;
    const pages = !track.clientWidth || max <= 2 ? 0 : Math.ceil(track.scrollWidth/track.clientWidth - 0.05);
    if (pages < 2) return dots.replaceChildren();
    if (dots.childElementCount !== pages) {
      dots.replaceChildren();
      for (let i=0;i<pages;i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'carousel-dots__dot';
        dot.setAttribute('aria-label',t('blocks.home.slider_page')+' '+(i+1));
        dot.onclick = () => track.scrollTo({left:sign * i/(pages-1) * metrics().max,behavior:'smooth'});
        dots.append(dot);
      }
    }
    Array.from(dots.children).forEach((dot,i) => {
      const active = i === Math.round(pos/max*(pages-1));
      dot.classList.toggle('is-active',active);
      if (active) dot.setAttribute('aria-current','true');
      else dot.removeAttribute('aria-current');
    });
  };
  sync();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(sync).observe(track);
  track.addEventListener('scroll',sync,{passive:true});
  let down = false, moved = false, x = 0, start = 0, touched = 0;
  root.addEventListener('pointerdown', () => touched = Date.now());
  track.addEventListener('pointerdown', event => {
    moved = false;
    if (event.button || event.pointerType === 'touch') return;
    down = true;
    x = event.clientX;
    start = track.scrollLeft;
  });
  track.addEventListener('pointermove', event => {
    const delta = event.clientX-x;
    if (!down || !event.buttons || (!moved && Math.abs(delta)<=3)) return;
    if (!moved) track.setPointerCapture(event.pointerId);
    moved = true;
    track.classList.add('is-dragging');
    track.scrollLeft = start-delta;
  });
  const end = () => { down=false; track.classList.remove('is-dragging'); };
  track.addEventListener('pointerup',end);
  track.addEventListener('pointercancel',end);
  track.addEventListener('dragstart', event => event.preventDefault());
  track.addEventListener('click', event => {
    if (moved) { moved=false; event.preventDefault(); event.stopPropagation(); }
  },true);
  if (root.dataset.play === '1' && track.childElementCount>1) {
    const timer = window.setInterval(() => {
      if (!root.isConnected) return clearInterval(timer);
      if (document.hidden || reduced.matches || root.matches(':hover,:focus-within') || Date.now()-touched < 10000) return;
      const {step,max,pos} = metrics();
      if (max<=0) return;
      if (pos>=max-2) track.scrollTo({left:0,behavior:'smooth'});
      else track.scrollBy({left:sign*step,behavior:'smooth'});
    },5000);
  }
}

export function init() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll<HTMLElement>('[data-kafaat-media]').forEach(async root => {
    if (root.dataset.kafaatMedia === 'blog') await articles(root);
    else videos(root,reduced);
    if (root.querySelector('.scroll-carousel__track > *')) carousel(root,reduced);
  });
}
