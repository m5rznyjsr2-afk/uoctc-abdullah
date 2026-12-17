import { t } from './i18n';
import { routes } from './shared';
import { loopSet, loopStyle } from './stripLoop';
import { cssUrl, settingImageUrl } from './themeSettings';

function setupHero(track: HTMLElement) {
  const hero = track.querySelector<HTMLElement>('.hero')!;
  const copies = Array.from(hero.querySelectorAll<HTMLElement>('.hero-copy'));
  const number = hero.querySelector<HTMLElement>('.scene-num');
  if (copies.length < 2 || !number) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, current = 0;
  function update() {
    frame = 0;
    const range = track.offsetHeight - hero.offsetHeight;
    const p = reduced.matches || range <= 0 ? 0 :
      Math.max(0, Math.min(1, -track.getBoundingClientRect().top / range));
    hero.style.setProperty('--p', String(p));
    const next = p > 0.48 ? 1 : 0;
    if (current === next) return;
    copies[current].hidden = true;
    copies[next].hidden = false;
    hero.classList.toggle('scene-two', next === 1);
    number!.textContent = copies[next].dataset.scene ?? '';
    current = next;
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  update();
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
}

function setupPartners(strip: HTMLElement) {
  const track = strip.querySelector<HTMLElement>('.partner-track')!;
  const first = track.querySelector<HTMLElement>('.uo-partner-set')!;
  const entries = loopSet([...first.children]);
  function clone(item: Element) {
    const copy = item.cloneNode(true) as HTMLElement;
    copy.setAttribute('aria-hidden','true');
    copy.querySelectorAll('img').forEach(img => img.alt = '');
    if (copy.matches('a')) copy.tabIndex = -1;
    copy.querySelectorAll('a').forEach(link => link.tabIndex = -1);
    return copy;
  }
  for (const entry of entries) if (entry.copy) {
    const node = clone(entry.item);
    node.classList.add('uo-loop-copy');
    first.append(node);
  }
  track.append(clone(first));
  Object.assign(track.style, loopStyle(entries));
  const button = strip.querySelector('button')!;
  button.addEventListener('click', () => {
    const paused = track.classList.toggle('uo-paused');
    button.textContent = t(paused ? 'uoctc.partners.play' : 'uoctc.partners.pause');
  });
}

export function init() {
  document.querySelectorAll<HTMLElement>('[data-site-page="home"] [data-photo]').forEach(el => {
    const photo = settingImageUrl(el.dataset.photo);
    if (!photo) return;
    if (el.classList.contains('hero-img')) el.style.backgroundImage = cssUrl(photo);
    else {
      el.style.setProperty('--uo-section-photo', cssUrl(photo));
      el.classList.add('uo-photo');
    }
  });
  // Legacy paths entered in a home block's link picker also need Salla's real page URL.
  document.querySelectorAll<HTMLAnchorElement>('[data-site-page="home"] a[href]').forEach(a => {
    const match = /^\/(about|learning|business|resources|certifications|professional|training)\/?([?#].*)?$/.exec(a.getAttribute('href')!);
    if (!match) return;
    const mapped = routes[match[1]];
    if (mapped) a.href = mapped + (match[2] ?? '');
    else a.removeAttribute('href');
  });
  document.querySelectorAll<HTMLElement>('.uo .hero-track').forEach(setupHero);
  document.querySelectorAll<HTMLElement>('.uo .partner-strip').forEach(setupPartners);
}
