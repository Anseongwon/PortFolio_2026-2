export const homeIntroStorageKey = "portfolio:home-intro:v1";

export const homeIntroRipple = { radius: 0, strength: 0 };

export const homeIntroBootstrap = `
  try {
    if (location.pathname === '/' && !document.hidden &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches &&
        !sessionStorage.getItem(${JSON.stringify(homeIntroStorageKey)})) {
      sessionStorage.setItem(${JSON.stringify(homeIntroStorageKey)}, '1');
      const root = document.documentElement;
      root.dataset.homeIntro = 'pending';
      setTimeout(() => {
        if (root.dataset.homeIntro === 'pending') delete root.dataset.homeIntro;
      }, 900);
    }
  } catch {}
`;
