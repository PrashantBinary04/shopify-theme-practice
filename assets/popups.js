/* Native dialog + local expiry; no library, tracking, or automatic mobile interstitial. */
(() => {
  'use strict';
  const editor = Boolean(window.Shopify && window.Shopify.designMode);
  const desktop = matchMedia('(min-width:750px)');
  const instances = new Map();
  const memory = new Map();
  const day = 86400000;
  const key = (root, type) => 'theme-popup:v1:' + type + ':' + root.dataset.popupId;
  function expiry(k) {
    try { return Number(localStorage.getItem(k)) || 0; }
    catch { return memory.get(k) || 0; }
  }
  function remember(k, days) {
    const until = Date.now() + Math.max(1, Number(days) || 1) * day;
    memory.set(k, until);
    try { localStorage.setItem(k, String(until)); } catch { /* Current document fallback. */ }
  }
  function locked() {
    document.documentElement.classList.toggle('theme-popup-lock', Boolean(document.querySelector('dialog.theme-popup[open]')));
  }
  function mountImage(root, isAge) {
    if (!isAge && !desktop.matches) return;
    const template = root.querySelector('[data-popup-image-template]');
    if (template) template.replaceWith(template.content.cloneNode(true));
  }
  function close(root, persist = false) {
    const state = instances.get(root);
    if (!state) return;
    state.persist = persist;
    if (state.dialog.open) state.dialog.close();
    else state.persist = false;
    locked();
  }
  function agePending() {
    return [...instances.values()].some(s => s.age && expiry(s.key) <= Date.now());
  }
  function open(root, force = false) {
    const state = instances.get(root);
    if (!state || state.dialog.open || (!force && !state.age && agePending())) return;
    if (typeof state.dialog.showModal !== 'function') return;
    if (document.querySelector('dialog.theme-popup[open]')) {
      if (!force) return;
      for (const other of instances.keys()) if (other !== root) close(other);
    }
    mountImage(root, state.age);
    state.lastFocus = document.activeElement;
    state.dialog.showModal();
    if (state.reminder) state.reminder.hidden = true;
    locked();
  }
  function schedule(state) {
    clearTimeout(state.timer);
    if (editor || state.age || state.dialog.open || state.success || agePending()) return;
    const suppressed = expiry(state.key) > Date.now();
    if (!desktop.matches) {
      if (state.reminder) state.reminder.hidden = state.root.dataset.mobile !== 'reminder';
      return;
    }
    if (suppressed) {
      if (state.reminder) state.reminder.hidden = false;
      return;
    }
    if (state.reminder) state.reminder.hidden = true;
    state.timer = setTimeout(() => open(state.root), Math.max(0, Number(state.root.dataset.delay) || 0) * 1000);
  }
  function scheduleAll() { for (const state of instances.values()) schedule(state); }
  function initialize(root) {
    if (instances.has(root)) return;
    const age = root.hasAttribute('data-age-popup');
    const dialog = root.querySelector('[data-popup-dialog]');
    if (!dialog) return;
    const state = {root,age,dialog,key:key(root, age?'age':'promotion'),reminder:root.querySelector('[data-popup-reminder]'),success:Boolean(root.querySelector('[data-popup-success]')),error:Boolean(root.querySelector('[data-popup-error]')),persist:false};
    instances.set(root,state);
    const toggleDenied = denied => {
      const question = root.querySelector('[data-age-question]');
      const answer = root.querySelector('[data-age-denied]');
      if (!question || !answer) return;
      question.hidden = denied;
      answer.hidden = !denied;
      const title = (denied?answer:question).querySelector('h2');
      dialog.setAttribute('aria-labelledby',title.id);
      if (denied) title.focus();
      else question.querySelector('[data-age-decline]').focus();
    };
    const click = event => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('button,a');
      if (!button) return;
      if (button.hasAttribute('data-popup-reminder')) open(root,editor);
      if (button.hasAttribute('data-popup-close')) close(root,!editor);
      if (button.hasAttribute('data-popup-cta') && !editor) remember(state.key,root.dataset.frequency);
      if (button.hasAttribute('data-age-decline')) toggleDenied(true);
      if (button.hasAttribute('data-age-retry')) toggleDenied(false);
      if (button.hasAttribute('data-age-approve')) {
        if (!editor) remember(state.key,root.dataset.remember);
        close(root);
        scheduleAll();
      }
    };
    const cancel = event => {
      event.preventDefault();
      if (!age || editor) close(root,!editor && !age);
    };
    const closed = () => {
      if (state.persist && !editor && !age) remember(state.key,root.dataset.frequency);
      state.persist = false;
      if (!age && state.reminder && !state.success && !agePending() && !editor) state.reminder.hidden = !desktop.matches && root.dataset.mobile !== 'reminder';
      locked();
      if (!document.querySelector('dialog.theme-popup[open]') && state.lastFocus instanceof HTMLElement && state.lastFocus.isConnected) state.lastFocus.focus({preventScroll:true});
    };
    const backdrop = event => { if (!age && event.target === dialog) { const b = dialog.getBoundingClientRect(); if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) close(root,!editor); } };
    root.addEventListener('click',click);
    dialog.addEventListener('cancel',cancel);
    dialog.addEventListener('close',closed);
    dialog.addEventListener('click',backdrop);
    state.reset = () => { if(age)toggleDenied(false); };
    state.dispose = () => {
      clearTimeout(state.timer);
      root.removeEventListener('click',click);
      dialog.removeEventListener('cancel',cancel);
      dialog.removeEventListener('close',closed);
      dialog.removeEventListener('click',backdrop);
      if(dialog.open)dialog.close();
      instances.delete(root);
      locked();
    };
  }
  function refresh() {
    document.querySelectorAll('[data-age-popup],[data-promotion-popup]').forEach(initialize);
    if (editor) return;
    for (const state of instances.values()) {
      if (state.age && expiry(state.key) <= Date.now()) open(state.root);
      if (!state.age && state.success) remember(state.key,state.root.dataset.frequency);
    }
    for (const state of instances.values()) {
      if (!state.age && (state.success || state.error) && !agePending()) open(state.root);
      else schedule(state);
    }
  }
  function selected(event) {
    if (!editor || !(event.target instanceof Element)) return;
    const root = event.target.closest('[data-age-popup],[data-promotion-popup]') || event.target.querySelector('[data-age-popup],[data-promotion-popup]');
    if (!root) return;
    initialize(root);
    const state = instances.get(root);
    if (event.type === 'shopify:block:select' && event.target.closest('[data-popup-reminder]')) {
      close(root); state.reminder.hidden = false;
    } else { state.reset(); open(root,true); }
  }
  document.addEventListener('shopify:section:load',refresh);
  document.addEventListener('shopify:section:select',selected);
  document.addEventListener('shopify:block:select',selected);
  document.addEventListener('shopify:section:deselect',event=>{for(const root of instances.keys())if(event.target.contains(root)){close(root);const s=instances.get(root);if(s.reminder)s.reminder.hidden=true;}});
  document.addEventListener('shopify:section:unload',event=>{for(const [root,state] of instances)if(event.target.contains(root))state.dispose();});
  desktop.addEventListener('change',scheduleAll);
  refresh();
})();
