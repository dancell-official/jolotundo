type FlipDirection = 'to-detail' | 'to-listing';

interface PendingFlipMatch {
  key: string;
  direction: FlipDirection;
}

interface ActiveFlipState {
  id: number;
  key: string;
  direction: FlipDirection;
  fromRect: DOMRect;
  stageEl: HTMLElement;
  backdropEl: HTMLElement;
  outerEl: HTMLElement;
  innerImg: HTMLImageElement;
  hiddenTargetEl: HTMLElement | null;
  resolveDone: () => void;
  animations: Animation[];
}

const HOME_CAMP_KEYS = new Set([
  'media-camp-deluxe-camp',
  'media-camp-river-camp',
  'media-camp-korean-glamping',
  'media-camp-pinus-camp',
]);

let flightSeq = 0;
let pendingMatch: PendingFlipMatch | null = null;
let activeFlip: ActiveFlipState | null = null;

function resolveDetailMediaKey(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/akomodasi/') && clean !== '/akomodasi') {
    const slug = clean.slice('/akomodasi/'.length);
    if (!slug) return null;
    return slug === 'pinus-camp-plus' ? 'media-camp-pinus-camp' : `media-camp-${slug}`;
  }
  if (clean.startsWith('/wahana/') && clean !== '/wahana') {
    const slug = clean.slice('/wahana/'.length);
    return slug ? `media-wahana-${slug}` : null;
  }
  if (clean.startsWith('/event/') && clean !== '/event') {
    const slug = clean.slice('/event/'.length);
    return slug ? `media-event-${slug}` : null;
  }
  return null;
}

function isVisibleInViewport(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  if (
    rect.bottom <= 0 ||
    rect.top >= window.innerHeight ||
    rect.right <= 0 ||
    rect.left >= window.innerWidth
  ) {
    return false;
  }
  const opacity = parseFloat(window.getComputedStyle(el).opacity || '1');
  return opacity > 0.05;
}

function computeFlipMatch(toPath: string, fromPath: string): PendingFlipMatch | null {
  const fromKey = resolveDetailMediaKey(fromPath);
  const toKey = resolveDetailMediaKey(toPath);
  const cleanTo = toPath.replace(/\/+$/, '') || '/';

  if (toKey && !fromKey) {
    const el = document.querySelector<HTMLElement>(`[data-vt-media="${toKey}"]`);
    return isVisibleInViewport(el) ? { key: toKey, direction: 'to-detail' } : null;
  }

  if (fromKey && !toKey) {
    const fromEl = document.querySelector<HTMLElement>(`[data-vt-media="${fromKey}"]`);
    if (!isVisibleInViewport(fromEl)) return null;
    if (
      (cleanTo === '/' && (HOME_CAMP_KEYS.has(fromKey) || fromKey === 'media-wahana-atv-adventure')) ||
      (cleanTo === '/akomodasi' && fromKey.startsWith('media-camp-')) ||
      (cleanTo === '/wahana' && fromKey.startsWith('media-wahana-')) ||
      (cleanTo === '/event' && fromKey.startsWith('media-event-'))
    ) {
      return { key: fromKey, direction: 'to-listing' };
    }
  }

  return null;
}

function cleanupActiveFlip(): void {
  if (!activeFlip) return;
  const state = activeFlip;
  activeFlip = null;

  state.animations.forEach((anim) => {
    try {
      anim.cancel();
    } catch {
      // ignore
    }
  });

  if (state.hiddenTargetEl) {
    state.hiddenTargetEl.style.visibility = '';
    state.hiddenTargetEl = null;
  }

  state.stageEl.classList.add('hidden');
  state.stageEl.style.opacity = '';
  state.stageEl.replaceChildren();
  state.resolveDone();
}

export function prepareSharedFlip(fromPath: string, toPath: string): boolean {
  cleanupActiveFlip();

  if (
    typeof window === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    pendingMatch = null;
    return false;
  }

  pendingMatch = computeFlipMatch(toPath, fromPath);
  return pendingMatch !== null;
}

export function abortSharedFlip(): void {
  pendingMatch = null;
  cleanupActiveFlip();
}

export function beforeSwapSharedFlip(ev: any): Promise<void> | null {
  const match = pendingMatch;
  pendingMatch = null;
  if (!match) return null;

  const sourceEl = document.querySelector<HTMLElement>(`[data-vt-media="${match.key}"]`);
  if (!isVisibleInViewport(sourceEl)) return null;

  const sourceImg = sourceEl.querySelector<HTMLImageElement>('img');
  const imgSrc = sourceImg?.currentSrc || sourceImg?.src || '';
  if (!imgSrc) return null;

  const stageEl = document.getElementById('vt-flip-stage');
  if (!stageEl) return null;

  const fromRect = sourceEl.getBoundingClientRect();

  // Cancel native ::view-transition overlay so the live GPU FLIP stage stays visible
  try {
    ev?.viewTransition?.skipTransition?.();
  } catch {
    // ignore
  }

  const backdropEl = document.createElement('div');
  backdropEl.id = 'vt-flip-backdrop';
  backdropEl.style.cssText =
    'position:absolute;inset:0;background:#0b130e;opacity:0;will-change:opacity;pointer-events:none;';

  const outerEl = document.createElement('div');
  outerEl.style.cssText = [
    'position:absolute',
    `left:${fromRect.left}px`,
    `top:${fromRect.top}px`,
    `width:${fromRect.width}px`,
    `height:${fromRect.height}px`,
    'overflow:hidden',
    'transform-origin:0 0',
    'will-change:transform',
    'pointer-events:none',
  ].join(';');

  const innerImg = document.createElement('img');
  innerImg.src = imgSrc;
  innerImg.alt = '';
  innerImg.decoding = 'sync';
  innerImg.style.cssText =
    'width:100%;height:100%;object-fit:cover;object-position:center;transform-origin:50% 50%;will-change:transform;display:block;';

  const scrimEl = document.createElement('div');
  scrimEl.style.cssText =
    'position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,0.62) 0%,rgba(0,0,0,0.25) 45%,rgba(0,0,0,0.85) 100%);pointer-events:none;';

  outerEl.append(innerImg, scrimEl);
  stageEl.replaceChildren(backdropEl, outerEl);
  stageEl.style.opacity = '1';
  stageEl.classList.remove('hidden');

  let resolveDone!: () => void;
  const donePromise = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  flightSeq += 1;
  activeFlip = {
    id: flightSeq,
    key: match.key,
    direction: match.direction,
    fromRect,
    stageEl,
    backdropEl,
    outerEl,
    innerImg,
    hiddenTargetEl: null,
    resolveDone,
    animations: [],
  };

  return donePromise;
}

export function afterSwapSharedFlip(): void {
  const state = activeFlip;
  if (!state) return;
  const currentFlightId = state.id;

  const targetEl = document.querySelector<HTMLElement>(`[data-vt-media="${state.key}"]`);
  if (!isVisibleInViewport(targetEl)) {
    cleanupActiveFlip();
    return;
  }

  const toRect = targetEl.getBoundingClientRect();
  if (toRect.width <= 0 || toRect.height <= 0) {
    cleanupActiveFlip();
    return;
  }

  const { fromRect, outerEl, innerImg, backdropEl, stageEl, direction } = state;

  state.hiddenTargetEl = targetEl;
  targetEl.style.visibility = 'hidden';

  // Lock outer layout geometry ONCE to final target rect; animate ONLY GPU transform
  outerEl.style.left = `${toRect.left}px`;
  outerEl.style.top = `${toRect.top}px`;
  outerEl.style.width = `${toRect.width}px`;
  outerEl.style.height = `${toRect.height}px`;

  const sx0 = fromRect.width / toRect.width;
  const sy0 = fromRect.height / toRect.height;
  const dx0 = fromRect.left - toRect.left;
  const dy0 = fromRect.top - toRect.top;

  const STEPS = 16;
  const outerFrames: Keyframe[] = [];
  const innerFrames: Keyframe[] = [];

  for (let i = 0; i <= STEPS; i += 1) {
    const t = i / STEPS;
    const p = 1 - Math.pow(1 - t, 3.6);
    const curX = dx0 * (1 - p);
    const curY = dy0 * (1 - p);
    const curSx = sx0 + (1 - sx0) * p;
    const curSy = sy0 + (1 - sy0) * p;
    const u = Math.max(curSx, curSy);
    const invX = curSx > 0 ? u / curSx : 1;
    const invY = curSy > 0 ? u / curSy : 1;

    outerFrames.push({
      transform: `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale3d(${curSx.toFixed(5)}, ${curSy.toFixed(5)}, 1)`,
      offset: t,
    });
    innerFrames.push({
      transform: `scale3d(${invX.toFixed(5)}, ${invY.toFixed(5)}, 1)`,
      offset: t,
    });
  }

  const duration = direction === 'to-detail' ? 400 : 350;

  const outerAnim = outerEl.animate(outerFrames, {
    duration,
    easing: 'linear',
    fill: 'forwards',
  });
  const innerAnim = innerImg.animate(innerFrames, {
    duration,
    easing: 'linear',
    fill: 'forwards',
  });

  const backdropFrames: Keyframe[] =
    direction === 'to-detail'
      ? [
          { opacity: 0, offset: 0 },
          { opacity: 0.72, offset: 0.35 },
          { opacity: 0, offset: 1 },
        ]
      : [
          { opacity: 0.45, offset: 0 },
          { opacity: 0, offset: 1 },
        ];

  const backdropAnim = backdropEl.animate(backdropFrames, {
    duration: direction === 'to-detail' ? duration : 260,
    easing: 'ease-out',
    fill: 'forwards',
  });

  state.animations.push(outerAnim, innerAnim, backdropAnim);

  if (direction === 'to-detail') {
    document.querySelectorAll<HTMLElement>('[data-vt-hero-copy]').forEach((heroCopyEl) => {
      const copyAnim = heroCopyEl.animate(
        [
          { opacity: 0, transform: 'translate3d(0, 18px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: 280,
          delay: Math.max(0, duration - 100),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        }
      );
      state.animations.push(copyAnim);
    });
  }

  outerAnim.finished
    .catch(() => undefined)
    .finally(() => {
      if (!activeFlip || activeFlip.id !== currentFlightId) return;

      if (activeFlip.hiddenTargetEl) {
        activeFlip.hiddenTargetEl.style.visibility = '';
        activeFlip.hiddenTargetEl = null;
      }

      const fadeOutAnim = stageEl.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        {
          duration: 90,
          easing: 'ease-out',
          fill: 'forwards',
        }
      );
      activeFlip.animations.push(fadeOutAnim);

      fadeOutAnim.finished
        .catch(() => undefined)
        .finally(() => {
          if (!activeFlip || activeFlip.id !== currentFlightId) return;
          cleanupActiveFlip();
        });
    });
}
