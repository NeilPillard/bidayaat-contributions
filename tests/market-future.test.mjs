import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarket,advanceMarket,upgradeMarketCompanies,executeTrade,MARKET_INTERVAL} from '../public/market-engine.js';
import {upcomingEvents,renderFutureEvents,futureWindowEvents} from '../public/market-future.js';
test('look ahead offers persistent events within one, three and five market hours',()=>{
 const state=createMarket(0,()=>.5);
 const one=upcomingEvents(state,1),three=upcomingEvents(state,3),five=upcomingEvents(state,5);
 assert.ok(one.length>0&&three.length>one.length&&five.length>three.length);
 assert.ok(five.every(e=>e.tick>state.tick&&e.tick<=state.tick+300));
 const copy=JSON.parse(JSON.stringify(state));assert.deepEqual(upgradeMarketCompanies(copy).futureEvents,state.futureEvents);
 const old=JSON.parse(JSON.stringify(state));delete old.futureEvents;delete old.futureVersion;
 const migrated=upgradeMarketCompanies(old);assert.equal(migrated.cash,old.cash);assert.ok(migrated.futureEvents.length);
 assert.equal(old.futureEvents,undefined);
});
test('announced direction happens at the scheduled tick and appears in company news once',()=>{
 let state=createMarket(0,()=>.5);
 const first=state.futureEvents[0],start=state.tick;
 state=advanceMarket(state,(first.tick-1)*MARKET_INTERVAL,()=>.5);
 assert.equal(state.tick,first.tick-1);assert.ok(!state.news.some(n=>n.id===first.id));
 const before=state.companies.find(c=>c.symbol===first.symbol).price;
 state=advanceMarket(state,first.tick*MARKET_INTERVAL,()=>.5);
 const after=state.companies.find(c=>c.symbol===first.symbol).price;
 assert.ok(first.shock<0?after<before:after>before);
 assert.equal(state.news.filter(n=>n.id===first.id).length,1);
 assert.equal(upcomingEvents(state,5).some(e=>e.id===first.id),false);
 assert.ok(state.futureEvents.at(-1).tick>=state.tick+300);
 assert.equal(start,0);
 state=advanceMarket(state,(first.tick+1)*MARKET_INTERVAL,()=>.5);
 assert.equal(state.news.filter(n=>n.id===first.id).length,1);
});
test('future guidance shows holdings, clear simulated context and no automatic order',()=>{
 const state=createMarket(0,()=>.5),event=state.futureEvents[0];
 const held=executeTrade(state,{symbol:event.symbol,side:'buy',quantity:1});
 held.futureEvents[0].shock=-Math.abs(held.futureEvents[0].shock);
 const html=renderFutureEvents(held,1);
 assert.match(html,/Review selling/);assert.match(html,/You hold 1 share/);assert.match(html,/event effect/);
 assert.equal(held.trades.length,1);assert.equal(state.trades.length,0);
});
test('taking money out before an announced drop avoids that stock exposure',()=>{
 let state=createMarket(0,()=>.5);const event=state.futureEvents[0];
 state=executeTrade(state,{symbol:event.symbol,side:'buy',quantity:1});
 const sold=executeTrade(state,{symbol:event.symbol,side:'sell',quantity:1});
 const cash=sold.cash,next=advanceMarket(sold,event.tick*MARKET_INTERVAL,()=>.5);
 assert.equal(next.cash,cash);assert.equal(next.holdings[event.symbol].quantity,0);
});

test('look-ahead tabs cover separate windows rather than repeating near-term events',()=>{
 const state=createMarket(0,()=>.5),a=futureWindowEvents(state,1),b=futureWindowEvents(state,3),c=futureWindowEvents(state,5);
 assert.ok(a.length&&b.length&&c.length);
 const all=[...a,...b,...c];assert.equal(new Set(all.map(e=>e.id)).size,all.length);
 assert.ok(a.every(e=>e.tick<=60));assert.ok(b.every(e=>e.tick>60&&e.tick<=180));assert.ok(c.every(e=>e.tick>180&&e.tick<=300));
 const edge={tick:0,futureEvents:[{id:'one',tick:60},{id:'three',tick:180},{id:'five',tick:300}]};
 assert.deepEqual(futureWindowEvents(edge,1).map(e=>e.id),['one']);assert.deepEqual(futureWindowEvents(edge,3).map(e=>e.id),['three']);assert.deepEqual(futureWindowEvents(edge,5).map(e=>e.id),['five']);
});
