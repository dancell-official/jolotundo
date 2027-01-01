/**
 * Expanding floating pill navbar, submenu accordion, outside-click & Lenis anchor routing.
 * Persists across View Transitions via `transition:persist="site-navbar"`.
 */
export function initNavbar(): void {
  const setup = () => {
    const navContainer = document.getElementById('nav-pill-container');
    if (!navContainer || navContainer.dataset.navBound === 'true') return;
    navContainer.dataset.navBound = 'true';

    const navTopRow = document.getElementById('nav-top-row');
    const toggleBtn = document.getElementById('menu-toggle-btn');
    const labelText = document.getElementById('menu-label-text');
    const labelIcon = document.getElementById('menu-label-icon');
    const expandedBody = document.getElementById('nav-expanded-body');
    const scrollContent = document.getElementById('nav-scroll-content');
    const navBackdrop = document.getElementById('nav-backdrop');
    const links = document.querySelectorAll<HTMLAnchorElement>('.menu-row-link');
    const ctaBtn = document.getElementById('nav-booking-cta-btn');

    const fasilitasToggleBtn = document.getElementById('nav-fasilitas-toggle-btn');
    const fasilitasDropdown = document.getElementById('nav-fasilitas-dropdown');
    const fasilitasArrow = document.getElementById('nav-fasilitas-arrow');

    let isMenuOpen = false;
    let openScrollY = 0;
    let isFasilitasOpen = false;

    function setFasilitasDropdown(open: boolean) {
      isFasilitasOpen = open;
      fasilitasToggleBtn?.setAttribute('aria-expanded', String(open));
      if (open) {
        fasilitasDropdown?.classList.remove('grid-rows-[0fr]', 'opacity-0');
        fasilitasDropdown?.classList.add('grid-rows-[1fr]', 'opacity-100');
        fasilitasArrow?.classList.add('rotate-180', 'text-[#d8c39e]');
      } else {
        fasilitasDropdown?.classList.remove('grid-rows-[1fr]', 'opacity-100');
        fasilitasDropdown?.classList.add('grid-rows-[0fr]', 'opacity-0');
        fasilitasArrow?.classList.remove('rotate-180', 'text-[#d8c39e]');
      }
    }

    fasilitasToggleBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setFasilitasDropdown(!isFasilitasOpen);
    });

    function setMenuState(open: boolean, instant = false) {
      if (isMenuOpen === open && !instant) return;
      isMenuOpen = open;
      toggleBtn?.setAttribute('aria-expanded', String(open));

      if (instant) {
        expandedBody?.classList.add('!duration-0');
        navBackdrop?.classList.add('!duration-0');
      }

      if (open) {
        openScrollY = window.scrollY;

        expandedBody?.classList.remove('grid-rows-[0fr]', 'opacity-0');
        expandedBody?.classList.add('grid-rows-[1fr]', 'opacity-100');
        navTopRow?.classList.add('border-white/10');
        if (labelText) labelText.innerText = 'CLOSE';
        if (labelIcon) {
          labelIcon.innerText = '✕';
          labelIcon.classList.add('text-[#d8c39e]', 'rotate-90');
        }

        if (navBackdrop) {
          navBackdrop.classList.remove('opacity-0', 'pointer-events-none');
          navBackdrop.classList.add('opacity-100', 'pointer-events-auto');
        }
      } else {
        expandedBody?.classList.remove('grid-rows-[1fr]', 'opacity-100');
        expandedBody?.classList.add('grid-rows-[0fr]', 'opacity-0');
        navTopRow?.classList.remove('border-white/10');
        if (labelText) labelText.innerText = 'MENU';
        if (labelIcon) {
          labelIcon.innerText = '↓';
          labelIcon.classList.remove('text-[#d8c39e]', 'rotate-90');
        }

        if (navBackdrop) {
          navBackdrop.classList.remove('opacity-100', 'pointer-events-auto');
          navBackdrop.classList.add('opacity-0', 'pointer-events-none');
        }

        setFasilitasDropdown(false);
      }

      if (instant) {
        requestAnimationFrame(() => {
          expandedBody?.classList.remove('!duration-0');
          navBackdrop?.classList.remove('!duration-0');
        });
      }
    }

    toggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      setMenuState(!isMenuOpen);
    });

    if (navBackdrop) {
      navBackdrop.addEventListener('click', () => setMenuState(false));
      navBackdrop.addEventListener('pointerdown', () => setMenuState(false));
    }

    window.addEventListener(
      'scroll',
      () => {
        if (isMenuOpen && Math.abs(window.scrollY - openScrollY) > 35) {
          setMenuState(false);
        }
      },
      { passive: true }
    );

    scrollContent?.addEventListener(
      'wheel',
      (e) => {
        e.stopPropagation();
      },
      { passive: true }
    );

    ctaBtn?.addEventListener('click', () => {
      setMenuState(false, true);
    });

    function scrollToHashTarget(targetHash: string) {
      const lenis = window.__lenis;
      if (lenis) {
        if (targetHash === '#hero-section' || targetHash === '#' || targetHash === '') {
          lenis.scrollTo(0, { duration: 1.6 });
        } else {
          lenis.scrollTo(targetHash, { offset: -30, duration: 1.6 });
        }
      } else {
        const el = document.querySelector(targetHash);
        el?.scrollIntoView({ behavior: 'smooth' });
      }
    }

    links.forEach((link) => {
      link.addEventListener('click', (e) => {
        const targetHref = link.getAttribute('href');
        if (!targetHref) {
          setMenuState(false);
          return;
        }

        const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
        const [linkPath, linkHash] = targetHref.split('#');
        const normalizedLinkPath = (linkPath || '').replace(/\/$/, '') || '/';

        if (linkHash && (normalizedLinkPath === currentPath || normalizedLinkPath === '')) {
          e.preventDefault();
          setMenuState(false);
          scrollToHashTarget(`#${linkHash}`);
          return;
        }

        const isHome = currentPath === '/';

        if (targetHref.startsWith('#') || targetHref.startsWith('/#')) {
          if (isHome) {
            e.preventDefault();
            setMenuState(false);
            scrollToHashTarget(targetHref.replace('/', ''));
            return;
          }
        } else if (isHome && targetHref === '/') {
          e.preventDefault();
          setMenuState(false);
          const lenis = window.__lenis;
          if (lenis) lenis.scrollTo(0, { duration: 1.6 });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }

        setMenuState(false, true);
      });
    });

    document.addEventListener('click', (e) => {
      const target = e.target as Node | null;
      if (isMenuOpen && navContainer && target && !navContainer.contains(target)) {
        setMenuState(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isMenuOpen) {
        setMenuState(false);
      }
    });

    // Ensure menu backdrop & drawer collapse cleanly before View Transition snapshots are captured
    document.addEventListener('astro:before-preparation', () => {
      if (isMenuOpen) setMenuState(false, true);
    });
    document.addEventListener('astro:before-swap', () => {
      if (isMenuOpen) setMenuState(false, true);
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }
  document.addEventListener('astro:page-load', setup);
}
