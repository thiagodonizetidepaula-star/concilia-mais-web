/* Mobile-only navigation helpers. No storage, network or accounting changes. */
(() => {
 const nav=document.getElementById('nav');
 const company=document.getElementById('companySelect');
 const name=document.getElementById('mobileCompanyName');
 const mobile=window.matchMedia('(max-width:720px)');
 const reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
 if(nav){
  let lastActive=null;
  const revealActive=()=>{
   if(!mobile.matches||!nav.clientWidth){lastActive=null;return;}
   const active=nav.querySelector('button.active');
   if(!active||active===lastActive)return;
   lastActive=active;
   const bar=nav.getBoundingClientRect(),item=active.getBoundingClientRect();
   const delta=item.left<bar.left+12?item.left-bar.left-12:
     item.right>bar.right-12?item.right-bar.right+12:0;
   if(delta)nav.scrollBy({left:delta,behavior:reduced.matches?'auto':'smooth'});
  };
  new MutationObserver(revealActive).observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  new ResizeObserver(revealActive).observe(nav);
  mobile.addEventListener('change',()=>{lastActive=null;revealActive();});
  revealActive();
 }
 if(company&&name){
  const sync=()=>{const label=company.selectedOptions[0]?.textContent?.trim()||'';if(name.textContent!==label)name.textContent=label;name.hidden=!label;};
  company.addEventListener('change',sync);
  new MutationObserver(sync).observe(company,{childList:true,subtree:true,characterData:true,attributes:true});
  sync();
 }
})();