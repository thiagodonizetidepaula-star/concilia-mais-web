/* Mobile-only navigation helpers. No storage, network or accounting changes. */
(() => {
 const toggle=document.getElementById('mobileNavToggle');
 const nav=document.getElementById('nav');
 const company=document.getElementById('companySelect');
 const name=document.getElementById('mobileCompanyName');
 const mobile=window.matchMedia('(max-width:720px)');
 if(toggle&&nav){
  nav.addEventListener('click',e=>{if(mobile.matches&&e.target.closest('button'))toggle.checked=false;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobile.matches&&toggle.checked){toggle.checked=false;toggle.focus();}});
 }
 if(company&&name){
  const sync=()=>{const label=company.selectedOptions[0]?.textContent?.trim()||'';if(name.textContent!==label)name.textContent=label;name.hidden=!label;};
  company.addEventListener('change',sync);
  new MutationObserver(sync).observe(company,{childList:true,subtree:true,characterData:true,attributes:true});
  sync();
 }
})();