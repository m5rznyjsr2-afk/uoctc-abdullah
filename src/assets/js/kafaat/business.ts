import { loopSet, loopStyle } from './stripLoop';

export function init() {
  const strips = document.querySelector('.biz-strips');
  if (!strips) return;

  const tracks = strips.querySelectorAll<HTMLElement>('.partner-track');
  for (const track of tracks) {
    const first = track.querySelector<HTMLElement>('.uo-partner-set');
    if (!first) continue;

    // Start from the server-rendered logos. Repetitions only fill the scrolling track.
    const entries = loopSet(Array.from(first.children));
    for (const { item, copy } of entries) {
      if (!copy) continue;
      const repeated = item.cloneNode(true) as Element;
      repeated.classList.add('uo-loop-copy');
      repeated.setAttribute('aria-hidden', 'true');
      first.append(repeated);
    }
    const next = first.cloneNode(true) as Element;
    next.setAttribute('aria-hidden', 'true');
    track.append(next);
    Object.assign(track.style, loopStyle(entries));
  }

  const button = strips.querySelector<HTMLButtonElement>('.biz-strips-control button');
  if (!button) return;
  let paused = false;
  button.addEventListener('click', () => {
    paused = !paused;
    tracks.forEach(track => track.classList.toggle('uo-paused', paused));
    button.textContent = (paused ? button.dataset.play : button.dataset.pause) ?? '';
  });
}
