import { onReady } from './domReady';

export interface HorizontalGalleryOptions {
  sectionId: string;
  trackId: string;
  progressBarId: string;
  windowId: string;
}

function attachHorizontalGallery(
  { sectionId, trackId, progressBarId, windowId }: HorizontalGalleryOptions,
  signal: AbortSignal
): void {
  const section = document.getElementById(sectionId);
  const track = document.getElementById(trackId);
  const progressBar = document.getElementById(progressBarId);
  const sliderWindow = document.getElementById(windowId);
  if (!section || !track || !progressBar || !sliderWindow) return;

  let sectionTop = 0;
  let sectionHeight = 0;
  let windowHeight = 0;
  let totalDistance = 1;
  let maxScrollX = 0;
  let isTicking = false;

  function getCurrentScroll(): number {
    return window.__lenis ? window.__lenis.scroll : window.scrollY;
  }

  function updateMetrics() {
    if (signal.aborted || !section || !track || !sliderWindow) return;
    const rect = section.getBoundingClientRect();
    windowHeight = window.innerHeight;
    sectionTop = getCurrentScroll() + rect.top;
    sectionHeight = section.offsetHeight;
    totalDistance = Math.max(1, sectionHeight - windowHeight);

    const trackWidth = track.scrollWidth;
    const windowWidth = sliderWindow.offsetWidth;
    maxScrollX = Math.max(0, trackWidth - windowWidth + 64);
  }

  function renderGallery(currentScroll: number) {
    if (signal.aborted || !track || !progressBar) return;
    const scrolled = currentScroll - sectionTop;

    if (scrolled < -windowHeight || scrolled > totalDistance + windowHeight) {
      return;
    }

    const progress = Math.max(0, Math.min(1, scrolled / totalDistance));
    const translateX = progress * maxScrollX;

    track.style.transform = `translate3d(-${translateX.toFixed(1)}px, 0, 0)`;
    progressBar.style.transform = `scaleX(${(0.15 + progress * 0.85).toFixed(4)})`;
  }

  function onScrollNative() {
    if (!isTicking) {
      requestAnimationFrame(() => {
        renderGallery(getCurrentScroll());
        isTicking = false;
      });
      isTicking = true;
    }
  }

  let checkLenis: ReturnType<typeof setInterval> | undefined;
  let stopCheckTimer: ReturnType<typeof setTimeout> | undefined;

  if (window.__lenis) {
    window.__lenis.on('scroll', (e) => {
      if (!signal.aborted) {
        renderGallery(typeof e.scroll === 'number' ? e.scroll : window.scrollY);
      }
    });
  } else {
    window.addEventListener('scroll', onScrollNative, { passive: true, signal });
    checkLenis = setInterval(() => {
      if (signal.aborted) {
        clearInterval(checkLenis);
        return;
      }
      if (window.__lenis) {
        window.removeEventListener('scroll', onScrollNative);
        window.__lenis.on('scroll', (e) => {
          if (!signal.aborted) {
            renderGallery(typeof e.scroll === 'number' ? e.scroll : window.scrollY);
          }
        });
        clearInterval(checkLenis);
      }
    }, 150);
    stopCheckTimer = setTimeout(() => clearInterval(checkLenis), 3000);
  }

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        updateMetrics();
        renderGallery(getCurrentScroll());
      }, 100);
    },
    { passive: true, signal }
  );

  if (typeof ResizeObserver !== 'undefined') {
    const trackObs = new ResizeObserver(() => {
      if (!signal.aborted) {
        updateMetrics();
        renderGallery(getCurrentScroll());
      }
    });
    trackObs.observe(track);
    signal.addEventListener('abort', () => trackObs.disconnect(), { once: true });
  }

  signal.addEventListener(
    'abort',
    () => {
      clearInterval(checkLenis);
      clearTimeout(stopCheckTimer);
      clearTimeout(resizeTimer);
    },
    { once: true }
  );

  updateMetrics();
  renderGallery(getCurrentScroll());

  if (document.readyState !== 'complete') {
    window.addEventListener(
      'load',
      () => {
        updateMetrics();
        renderGallery(getCurrentScroll());
      },
      { once: true, signal }
    );
  }
}

/** Sticky vertical-to-horizontal scroll gallery synced with Lenis when available. */
export function initHorizontalGallery(options: HorizontalGalleryOptions): void {
  onReady((signal) => {
    attachHorizontalGallery(options, signal);
  });
}

/** Scans and initializes all `[data-horizontal-gallery]` sections on every View Transition load. */
export function initAllHorizontalGalleries(): void {
  onReady((signal) => {
    document.querySelectorAll<HTMLElement>('[data-horizontal-gallery]').forEach((el) => {
      const sectionId = el.id;
      const trackId = el.dataset.trackId;
      const progressBarId = el.dataset.progressId;
      const windowId = el.dataset.windowId;
      if (sectionId && trackId && progressBarId && windowId) {
        attachHorizontalGallery({ sectionId, trackId, progressBarId, windowId }, signal);
      }
    });
  });
}
