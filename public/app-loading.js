const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function appLoadingMarkup({heading='Getting your learning space ready',message='Loading your lessons and practice market…',extra=''}={}){
 return `<div class="app-loading" data-app-loading role="status" aria-live="polite" aria-busy="true"><section class="app-loading-card" aria-labelledby="app-loading-heading"><img class="app-loading-logo" src="/bidayaat-loading-logo.png" alt="Bidayaat" width="200" height="200"><h1 id="app-loading-heading">${esc(heading)}</h1><p class="app-loading-message" data-app-loading-message>${esc(message)}</p><span class="app-loading-spinner" aria-hidden="true"></span>${extra}</section></div>`;
}
