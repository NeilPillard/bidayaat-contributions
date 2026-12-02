import {ensureStoryState,storyRandom,chooseStoryCompany,createMarketStory} from './market-stories.js';
// A teaching aid: these are scheduled simulation events, never real forecasts.
export function ensureFutureEvents(state){
 ensureStoryState(state);
 // Honour every event already revealed by an older market save.
 if(!Array.isArray(state.futureEvents)){state.futureEvents=[];state.futureSequence=0;}
 state.futureVersion=2;
 state.futureEvents=state.futureEvents.filter(e=>e.tick>state.tick);
 let next=Math.max(state.tick,state.futureEvents.at(-1)?.tick||state.tick);
 while(next<state.tick+300){
  next+=16+Math.floor(storyRandom(state)*30);
  const sequence=state.futureSequence++,company=chooseStoryCompany(state,true);
  const story=createMarketStory(state,company,{planned:true});
  const magnitude=(8+Math.floor(storyRandom(state)*16))/100;
  const shock=story.positive?magnitude:-magnitude;
  state.futureEvents.push({id:'planned-'+sequence,tick:next,symbol:company.symbol,company:company.name,shock,
   headline:story.headline,explanation:story.explanation+' In this scheduled lesson event, the price '+(shock>0?'rises.':'drops.')});
 }
 return state;
}
export function upcomingEvents(state,hours=5){return (state.futureEvents||[]).filter(e=>e.tick>state.tick&&e.tick<=state.tick+Math.max(1,Math.min(5,Number(hours)||5))*60);}
export function futureWindowEvents(state,hours=1){
 const end=[1,3,5].includes(Number(hours))?Number(hours):1;
 const start=end===5?3:end===3?1:0;
 return upcomingEvents(state,end).filter(e=>e.tick>state.tick+start*60);
}
export function futureWindowLabel(hours){return Number(hours)===5?'Events in 3–5 market hours':Number(hours)===3?'Events in 1–3 market hours':'Events in the next market hour';}
export function countdownLabel(minutes){minutes=Math.max(0,minutes);return minutes>=60?`${Math.floor(minutes/60)}h${minutes%60?' '+minutes%60+'m':''}`:`${minutes}m`;}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderFutureEvents(state,hours=1){
 const events=futureWindowEvents(state,hours);
 return events.map(event=>{const owned=state.holdings[event.symbol]?.quantity||0,up=event.shock>0;
  return `<article class="market-future-card"><div class="market-future-card-top"><span class="future-countdown" data-future-countdown="${event.id}">In ${countdownLabel(event.tick-state.tick)} market time</span><span class="future-direction" data-direction="${up?'up':'down'}">${up?'↑ Rise':'↓ Drop'} · ${Math.abs(Math.round(event.shock*100))}% event effect</span></div><h3>${esc(event.company)} <small>${esc(event.symbol)}</small></h3><p class="future-event-title">${esc(event.headline)}</p><p>${esc(event.explanation)}</p><div class="future-position"><span data-future-position="${event.symbol}">${owned?'You hold '+owned+' '+(owned===1?'share':'shares'):'You don’t hold this stock'}</span><span data-future-current="${event.symbol}">Now ${(state.companies.find(c=>c.symbol===event.symbol).price/100).toFixed(2)} QAR</span></div><button class="btn btn-outline btn-small" data-market-action="future-company" data-symbol="${event.symbol}" data-future-direction="${up?'up':'down'}">${!up&&owned?'Review selling':up?'Review buying':'View company'}</button></article>`;
 }).join('')||'<p class="market-future-empty">No scheduled events in this window. Try another time window.</p>';
}
