/* Progressive announcement enhancement; no external dependencies. */
(() => {
  const instances = new Map();
  function offset() {
    let height = 0;
    document.querySelectorAll('[data-announcement]').forEach(el => {
      const sticky = matchMedia('(min-width:990px)').matches ? el.dataset.stickyDesktop : el.dataset.stickyMobile;
      if (sticky === 'true') height += el.getBoundingClientRect().height;
    });
    document.documentElement.style.setProperty('--announcement-sticky-height',height+'px');
  }
  function init(el) {
    if (instances.has(el)) return;
    const messages = [...el.querySelectorAll('[data-ann-message]')];
    const controls = el.querySelector('[data-ann-controls]');
    let index = 0, timer, paused = false;
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(offset) : null;
    if (observer) observer.observe(el);
    const show = i => {
      index = (i + messages.length) % messages.length;
      messages.forEach((m,j)=>{m.classList.toggle("announcement__message--inactive",j !== index);m.setAttribute("aria-hidden",String(j !== index));});
      offset();
    };
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      if (!paused && !el.matches(':hover') && !el.contains(document.activeElement) && el.dataset.rotate === 'true' && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches && !window.Shopify?.designMode && messages.length>1) {
        timer=setInterval(()=>show(index+1),Number(el.dataset.interval)*1000);
      }
    };
    const click = e => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-ann-step')) show(index+Number(button.dataset.annStep));
      if (button.hasAttribute('data-ann-pause')) {paused=!paused;button.setAttribute('aria-pressed',String(paused));}
      start();
    };
    const select = e => {const i=messages.indexOf(e.target.closest('[data-ann-message]'));if(i>=0)show(i);};
    if(messages.length>1 && controls){controls.classList.add("is-ready");show(0);el.addEventListener('click',click);el.addEventListener('mouseenter',stop);el.addEventListener('mouseleave',start);el.addEventListener('focusin',stop);el.addEventListener('focusout',start);document.addEventListener('visibilitychange',start);el.addEventListener('shopify:block:select',select);start();}
    instances.set(el,()=>{stop();observer?.disconnect();document.removeEventListener('visibilitychange',start);el.removeEventListener('click',click);el.removeEventListener('mouseenter',stop);el.removeEventListener('mouseleave',start);el.removeEventListener('focusin',stop);el.removeEventListener('focusout',start);el.removeEventListener('shopify:block:select',select);});
  }
  function refresh(){document.querySelectorAll('[data-announcement]').forEach(init);offset();}
  document.addEventListener('shopify:section:load',refresh);
  document.addEventListener('shopify:section:unload',e=>{for(const [el,dispose] of instances){if(e.target.contains(el)){dispose();instances.delete(el);}}offset();});
  window.addEventListener('resize',offset,{passive:true});
  refresh();
})();
