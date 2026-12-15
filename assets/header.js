/* Native details work without JS; this adds mutual exclusion and Escape. */
(() => {
  'use strict';
  const close = (header, except) => {
    header.querySelectorAll('details[data-header-disclosure][open]').forEach(item => {
      if (item !== except && !(except && item.contains(except))) item.open = false;
    });
  };
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const header = event.target.closest('[data-site-header]');
    if (!header) {
      document.querySelectorAll('[data-site-header]').forEach(item => close(item));
      return;
    }
    const summary = event.target.closest('summary');
    if (summary && summary.parentElement.matches('details[data-header-disclosure]') && !summary.parentElement.open) close(header, summary.parentElement);
  });
  let hoverTimer;
  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse' || !matchMedia('(hover:hover) and (min-width:990px)').matches || !(event.target instanceof Element)) return;
    if (event.target.closest('.site-header__desktop details')) clearTimeout(hoverTimer);
    const summary = event.target.closest('.site-header__desktop summary');
    const header = summary?.closest('[data-hover-menu]');
    if (header && !summary.parentElement.open) {
      close(header, summary.parentElement);
      summary.parentElement.open = true;
    }
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const details = event.target.closest('.site-header__desktop details');
    if (details?.closest('[data-hover-menu]') && !details.contains(event.relatedTarget) && !details.contains(document.activeElement)) {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (!details.matches(':hover') && !details.contains(document.activeElement)) details.open = false; }, 180);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
    const header = event.target.closest('[data-site-header]');
    if (!header) return;
    const active = event.target.closest('details[data-header-disclosure][open]') || header.querySelector('details[data-header-disclosure][open]');
    if (active) {
      active.open = false;
      const summary = active.querySelector('summary');
      if (summary) summary.focus();
    }
  });
})();
