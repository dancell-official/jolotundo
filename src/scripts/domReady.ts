export type ReadyCallback = (signal: AbortSignal) => void;

const callbacks = new Set<ReadyCallback>();
const ranInCurrentCycle = new Set<ReadyCallback>();
let activeController = new AbortController();
let bootstrapped = false;
let deferredFlushScheduled = false;

function invokeCallback(cb: ReadyCallback): void {
  if (ranInCurrentCycle.has(cb) || activeController.signal.aborted) return;
  ranInCurrentCycle.add(cb);
  cb(activeController.signal);
}

function runPendingCallbacks(): void {
  callbacks.forEach((cb) => invokeCallback(cb));
}

function schedulePendingCallbacks(): void {
  const activeTransition =
    typeof window !== 'undefined' ? window.__activeViewTransitionFinished : null;

  if (activeTransition && typeof activeTransition.finally === 'function') {
    if (deferredFlushScheduled) return;
    deferredFlushScheduled = true;
    const cycleSignal = activeController.signal;
    activeTransition.finally(() => {
      deferredFlushScheduled = false;
      if (!cycleSignal.aborted) {
        runPendingCallbacks();
      }
    });
    return;
  }

  runPendingCallbacks();
}

function ensureLifecycleHooks(): void {
  if (bootstrapped || typeof document === 'undefined') return;
  bootstrapped = true;

  document.addEventListener('astro:before-swap', () => {
    activeController.abort();
    activeController = new AbortController();
    ranInCurrentCycle.clear();
    deferredFlushScheduled = false;
  });

  document.addEventListener('astro:page-load', schedulePendingCallbacks);
  document.addEventListener('DOMContentLoaded', schedulePendingCallbacks);
}

/**
 * Run initialization callback on initial DOM ready AND after every Astro ClientRouter swap,
 * automatically deferring past any active View Transition animation so the main thread
 * stays 100% free during shared-element image morphing.
 */
export function onReady(callback: ReadyCallback): void {
  ensureLifecycleHooks();
  callbacks.add(callback);

  if (typeof document !== 'undefined' && document.readyState !== 'loading') {
    schedulePendingCallbacks();
  }
}
