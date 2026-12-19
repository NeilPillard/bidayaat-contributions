(function(){
 const key='bidayaat-appearance-v2',root=document.documentElement;
 const device=matchMedia('(prefers-color-scheme: dark)');
 const valid=v=>v==='dark'||v==='light'?v:null;
 let override=null,theme;
 try{override=valid(localStorage.getItem(key));}catch{}
 const current=()=>override||(device.matches?'dark':'light');
 function apply(value){
  theme=value;root.dataset.theme=theme;root.style.colorScheme=theme;
  for(const button of document.querySelectorAll('[data-theme-toggle]')){
   button.setAttribute('aria-pressed',String(theme==='dark'));
   button.setAttribute('aria-label',theme==='dark'?'Switch to light mode':'Switch to dark mode');
   button.title=theme==='dark'?'Switch to light mode':'Switch to dark mode';
  }
 }
 apply(current());
 document.addEventListener('DOMContentLoaded',()=>apply(current()));
 device.addEventListener('change',()=>apply(current()));
 document.addEventListener('click',event=>{
  if(event.target.closest('[data-use-system]'))override=null;
  else if(event.target.closest('[data-theme-toggle]'))override=theme==='dark'?'light':'dark';
  else return;
  try{if(override)localStorage.setItem(key,override);else localStorage.removeItem(key);}catch{}
  apply(current());
 });
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){override=valid(event.newValue);apply(current());}
 });
 // The application replaces its header on navigation. Keep its toggle state accurate.
 new MutationObserver(()=>{for(const b of document.querySelectorAll('[data-theme-toggle]'))if(b.getAttribute('aria-pressed')!==String(theme==='dark'))apply(theme);}).observe(root,{childList:true,subtree:true});
})();
