/* Optional enhancements to native disclosure hotspots. No cart writes. */
(() => {
  const selector = 'details[data-hero-hotspot]';
  const close = (hero, except) => hero.querySelectorAll(selector+'[open]').forEach(item => {
    if (item !== except) item.open = false;
  });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const spot = event.target.closest(selector);
    if (spot && event.target.closest('[data-hero-close]')) {
      spot.open = false;
      spot.querySelector('summary').focus();
      return;
    }
    const summary = event.target.closest('summary');
    if (spot && summary && summary.parentElement === spot && !spot.open) {
      close(spot.closest('[data-shoppable-hero]'), spot);
    }
    if (!spot) document.querySelectorAll('[data-shoppable-hero]').forEach(hero => close(hero));
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
    const spot = event.target.closest(selector+'[open]');
    if (spot) { spot.open = false; spot.querySelector('summary').focus(); }
  });
  document.addEventListener('shopify:block:select', event => {
    if (!(event.target instanceof Element)) return;
    const spot = event.target.closest(selector);
    if (spot) { close(spot.closest('[data-shoppable-hero]'), spot); spot.open = true; }
  });
  document.addEventListener('shopify:block:deselect', event => {
    if (!(event.target instanceof Element)) return;
    const spot = event.target.closest(selector);
    if (spot) spot.open = false;
  });
})();
