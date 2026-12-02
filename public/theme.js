(function(){
 const key='bidayaat-appearance-v2',root=document.documentElement;
 let theme='light';try{theme=localStorage.getItem(key)==='dark'?'dark':'light';}catch{}
 function apply(value){
  theme=value;root.dataset.theme=theme;root.style.colorScheme=theme;
  for(const button of document.querySelectorAll('[data-theme-toggle]')){
   button.setAttribute('aria-pressed',String(theme==='dark'));
   button.setAttribute('aria-label',theme==='dark'?'Switch to light mode':'Switch to dark mode');
   button.title=theme==='dark'?'Switch to light mode':'Switch to dark mode';
  }
 }
 apply(theme);
 document.addEventListener('DOMContentLoaded',()=>apply(theme));
 document.addEventListener('click',event=>{if(!event.target.closest('[data-theme-toggle]'))return;apply(theme==='light'?'dark':'light');try{localStorage.setItem(key,theme);}catch{}});
 window.addEventListener('storage',event=>{if(event.key===key)apply(event.newValue==='dark'?'dark':'light');});
 // The application replaces its header on navigation. Keep its toggle state accurate.
 new MutationObserver(()=>{for(const b of document.querySelectorAll('[data-theme-toggle]'))if(b.getAttribute('aria-pressed')!==String(theme==='dark'))apply(theme);}).observe(root,{childList:true,subtree:true});
})();
