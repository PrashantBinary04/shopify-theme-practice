/* Shopify locale-aware Cart API and bundled server-rendered sections. */
(() => {
  const drawer = () => document.querySelector('[data-cart-drawer]');
  const endpoint = name => (window.Shopify?.routes?.root || '/') + name;
  let busy=false, opener=null;
  const error = () => {const el=drawer()?.querySelector('[data-cart-error]');if(el)el.hidden=false;};
  const setBusy = value => {
    busy=value;
    const d=drawer();if(!d)return;
    d.setAttribute('aria-busy',String(value));
    d.querySelectorAll('[data-cart-content] button,[data-cart-quantity],[data-cart-note]').forEach(el=>{el.disabled=value;});
  };
  function render(html) {
    if(!html)throw Error('Missing cart section');
    const parsed=new DOMParser().parseFromString(html,'text/html');
    const incoming=parsed.querySelector('[data-cart-content]');
    const current=drawer()?.querySelector('[data-cart-content]');
    if(!incoming||!current)throw Error('Cart section unavailable');
    const count=Number(incoming.dataset.count);
    if(!Number.isInteger(count)||count<0)throw Error('Invalid cart count');
    const active=document.activeElement;
    const line=active?.closest('[data-line-key]')?.dataset.lineKey;
    const attr=['data-cart-step','data-cart-remove','data-cart-quantity'].find(a=>active?.hasAttribute(a));
    const val=attr&&active.getAttribute(attr);
    const draft=current.querySelector('[data-cart-note]');
    const saved=incoming.querySelector('[data-cart-note]');
    if(draft&&saved&&draft.dataset.dirty==='true'){saved.value=draft.value;saved.dataset.dirty='true';}
    current.replaceWith(incoming);
    document.querySelectorAll('[data-cart-count]').forEach(el=>{el.textContent=String(count);el.hidden=count===0;});
    document.querySelectorAll('[data-cart-link]').forEach(el=>el.setAttribute('aria-label',(el.dataset.cartLabel||'Cart')+' ('+count+')'));
    if(line&&attr){
      const row=[...incoming.querySelectorAll('[data-line-key]')].find(el=>el.dataset.lineKey===line);
      const next=row&&[...row.querySelectorAll('['+attr+']')].find(el=>el.getAttribute(attr)===val);
      (next||drawer().querySelector('[data-cart-close]'))?.focus({preventScroll:true});
    }
    drawer().querySelector('[data-cart-error]').hidden=true;
  }
  async function refresh(){
    const url=new URL(location.href);url.searchParams.set('section_id','cart-drawer');
    const res=await fetch(url,{credentials:'same-origin',cache:'no-store'});
    if(!res.ok)throw Error('Cart section request failed');
    render(await res.text());
  }
  function open(trigger){
    const d=drawer();if(!d||typeof d.showModal!=='function')return false;
    if(!d.open){
      if(document.querySelector('dialog[open]'))return false;
      opener=trigger;d.showModal();d.querySelector('[data-cart-close]')?.focus();
    }return true;
  }
  async function mutate(action,body,trigger,shouldOpen){
    if(busy)return;
    setBusy(true);
    try{
      const form=body instanceof FormData;
      if(form){body.set('sections','cart-drawer');body.set('sections_url',location.pathname+location.search);}
      else{body.sections=['cart-drawer'];body.sections_url=location.pathname+location.search;}
      const res=await fetch(endpoint('cart/'+action+'.js'),{method:'POST',credentials:'same-origin',headers:form?{'Accept':'application/json'}:{'Accept':'application/json','Content-Type':'application/json'},body:form?body:JSON.stringify(body)});
      const data=await res.json();
      if(!res.ok||data.status>=400)throw Error('Cart mutation rejected');
      if(action==='update'){const note=drawer()?.querySelector('[data-cart-note]');if(note)delete note.dataset.dirty;}
      try{render(data.sections?.['cart-drawer']);}catch{await refresh();}
      if(action==='add'&&(!shouldOpen||!open(trigger))){location.assign(endpoint('cart'));return;}
      drawer().querySelector('[data-cart-status]').textContent=drawer().dataset.updated;
      document.dispatchEvent(new CustomEvent('theme:cart-updated',{detail:{action}}));
    }catch{
      // Never repeat an uncertain mutation; refresh authoritative cart instead.
      if(action==='add'){if(!open(trigger)){location.assign(endpoint('cart'));return;}}
      try{await refresh();}catch{}
      error();
    }finally{setBusy(false);}
  }
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    const link=event.target.closest('[data-cart-link]');
    if(link&&drawer()&&!event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
      if(!open(link))return;
      event.preventDefault();
      if(!busy){setBusy(true);refresh().catch(error).finally(()=>setBusy(false));}
      return;
    }
    const d=drawer();if(!d||!d.open)return;
    if(event.target===d){const b=d.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)d.close();return;}
    if(event.target.closest('[data-cart-close]')){d.close();return;}
    if(busy)return;
    const row=event.target.closest('[data-line-key]');
    const step=event.target.closest('[data-cart-step]');
    const remove=event.target.closest('[data-cart-remove]');
    if(row&&(step||remove)){
      const qty=Number(row.querySelector('[data-cart-quantity]').value);
      mutate('change',{id:row.dataset.lineKey,quantity:remove?0:Math.max(0,(Number.isInteger(qty)?qty:1)+Number(step.dataset.cartStep))},event.target,false);
    }
    if(event.target.closest('[data-cart-save-note]'))mutate('update',{note:d.querySelector('[data-cart-note]').value},event.target,false);
  });
  document.addEventListener('input',event=>{if(event.target.matches?.('[data-cart-note]'))event.target.dataset.dirty='true';});
  document.addEventListener('change',event=>{
    if(!event.target.matches?.('[data-cart-quantity]')||busy)return;
    const qty=Number(event.target.value);
    if(event.target.value!==''&&Number.isInteger(qty)&&qty>=0)mutate('change',{id:event.target.closest('[data-line-key]').dataset.lineKey,quantity:qty},event.target,false);
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
    if(!form.matches?.('form.theme-product-form')||!drawer()||typeof drawer().showModal!=='function'||event.submitter?.name!=='add')return;
    event.preventDefault();if(busy)return;
    const submit=event.submitter;submit.disabled=true;
    mutate('add',new FormData(form),submit,drawer().dataset.autoOpen==='true').finally(()=>{submit.disabled=false;});
  });
  document.addEventListener('close',event=>{if(event.target.matches?.('[data-cart-drawer]')&&opener?.isConnected)opener.focus({preventScroll:true});},true);
})();
