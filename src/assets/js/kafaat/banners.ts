import { parseSlideVideo, youtubeEmbedUrl } from './slideVideo';

/** Keep the original still image until the embed reports playback. */
function mountYouTube(layer: HTMLElement, id: string) {
  const frame = document.createElement('iframe');
  frame.src = youtubeEmbedUrl(id, location.origin);
  frame.className = 'enhanced-slider__video enhanced-slider__video--embed';
  frame.dataset.state = 'loading';
  frame.title = '';
  frame.loading = 'lazy';
  frame.allow = 'autoplay; encrypted-media';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  const origin = new URL(frame.src).origin;
  let timer = 0;
  const dispose = () => {
    clearInterval(timer);
    window.removeEventListener('message', receive);
    frame.remove();
  };
  function receive(event: MessageEvent) {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    try {
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      if (data?.event === 'onError') return dispose();
      if ((data?.event === 'onStateChange' ? data.info : data?.info?.playerState) === 1) {
        frame.dataset.state = 'playing';
        clearInterval(timer);
      }
    } catch { /* Other messages do not affect the poster. */ }
  }
  window.addEventListener('message', receive);
  frame.addEventListener('load', () => {
    let tries = 0;
    const listen = () => {
      if (++tries > 20 || !frame.isConnected || frame.dataset.state === 'playing') {
        clearInterval(timer);
        return;
      }
      frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id,channel:'widget'}), origin);
    };
    clearInterval(timer);
    timer = window.setInterval(listen, 500);
    listen();
  });
  layer.append(frame);
  return dispose;
}

/** Support Swiper's cloned slides, keeping offscreen media paused. */
export function init() {
  const sliders = [...document.querySelectorAll('.enhanced-slider')].filter(el => el.querySelector('[data-slide-video]'));
  if (!sliders.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mounted = new Map<HTMLElement, () => void>();
  const observer = typeof IntersectionObserver === 'undefined' ? null :
    new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (!entry.isIntersecting || reduced.matches) video.pause();
        else void video.play().catch(() => undefined);
      }
    }, {threshold: 0.5});
  let interacted = false;
  function refresh() {
    for (const [layer, dispose] of mounted) {
      if (reduced.matches || !layer.isConnected) {
        dispose();
        mounted.delete(layer);
      }
    }
    if (reduced.matches) return;
    for (const slider of sliders) {
      for (const layer of slider.querySelectorAll<HTMLElement>('[data-slide-video]')) {
        if (mounted.has(layer)) continue;
        const item = parseSlideVideo(layer.dataset.slideVideo);
        if (!item) continue;
        layer.querySelector('.enhanced-slider__video')?.remove();
        if (item.kind === 'youtube') {
          if (interacted) mounted.set(layer, mountYouTube(layer, item.id));
          continue;
        }
        const video = document.createElement('video');
        video.className = 'enhanced-slider__video';
        video.preload = 'none';
        video.src = item.src;
        const poster = layer.querySelector('img')?.src;
        if (poster) video.poster = poster;
        video.muted = video.defaultMuted = video.loop = video.playsInline = true;
        video.disablePictureInPicture = true;
        video.setAttribute('aria-hidden', 'true');
        video.tabIndex = -1;
        layer.append(video);
        if (observer) observer.observe(video);
        else void video.play().catch(() => undefined);
        mounted.set(layer, () => { observer?.unobserve(video); video.pause(); video.remove(); });
      }
    }
  }
  const events = ['pointerdown', 'pointermove', 'touchstart', 'keydown', 'scroll', 'wheel'];
  function activate() {
    interacted = true;
    for (const event of events) window.removeEventListener(event, activate);
    refresh();
  }
  for (const event of events) window.addEventListener(event, activate, {passive:true});
  reduced.addEventListener?.('change', refresh);
  const changes = new MutationObserver(refresh);
  for (const slider of sliders) changes.observe(slider, {childList:true, subtree:true});
  refresh();
}
