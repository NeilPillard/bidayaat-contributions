import assert from 'node:assert/strict';
import test from 'node:test';
import {createMarket, advanceMarket, executeTrade, portfolioValue, validMarket, MARKET_INTERVAL, MARKET_START_CASH, MARKET_HISTORY} from '../public/market-engine.js';
const symbol='MVID';
test('the market has twenty parody companies and bounded catch-up',()=>{
 const initial=createMarket(1000,()=>.5), next=advanceMarket(initial,1000+MARKET_INTERVAL*1000,()=>.6);
 assert.ok(validMarket(initial));assert.ok(validMarket(next));
 assert.equal(new Set(initial.companies.map(c=>c.symbol)).size,20);
 assert.ok(initial.companies.every(c=>c.inspiration&&c.referenceAt&&c.referencePrice>0));
 assert.equal(initial.tick,0);assert.equal(next.tick,90);assert.equal(next.lastTickAt,1000+MARKET_INTERVAL*1000);
 assert.ok(next.news.length>initial.news.length&&next.news.length<=30);
 assert.ok(next.companies.every(c=>c.history.length<=MARKET_HISTORY&&c.candles.length===c.history.length));
 assert.equal(advanceMarket(next,next.lastTickAt+1),next);
});
test('buying at ask and selling at bid records the spread and cost basis',()=>{
 const initial=createMarket(0,()=>.5), c=initial.companies[0];
 const bought=executeTrade(initial,{symbol,side:'buy',quantity:3},1);
 assert.equal(initial.cash,MARKET_START_CASH);assert.equal(bought.cash,MARKET_START_CASH-3*c.ask);
 assert.equal(bought.trades[0].price,c.ask);
 assert.equal(portfolioValue(bought),MARKET_START_CASH-3*(c.ask-c.price));
 const sold=executeTrade(bought,{symbol,side:'sell',quantity:2},2);
 assert.equal(sold.holdings.MVID.quantity,1);assert.equal(sold.holdings.MVID.cost,c.ask);
 assert.equal(sold.realized,2*(c.bid-c.ask));assert.equal(sold.trades[0].price,c.bid);
 const closed=executeTrade(sold,{symbol,side:'sell',quantity:1},3);
 assert.equal(closed.cash,MARKET_START_CASH-3*(c.ask-c.bid));assert.deepEqual(closed.holdings.MVID,{quantity:0,cost:0});
});
test('invalid orders leave the portfolio intact',()=>{
 const initial=createMarket(0,()=>.5);
 for(const order of [{symbol,side:'buy',quantity:0},{symbol,side:'buy',quantity:1.5},{symbol,side:'buy',quantity:100000},{symbol,side:'sell',quantity:1},{symbol:'UNKNOWN',side:'buy',quantity:1}]) assert.throws(()=>executeTrade(initial,order));
 assert.equal(initial.cash,MARKET_START_CASH);assert.deepEqual(initial.holdings,{});
});
test('realized profit uses the sold shares actual purchase cost',()=>{
 const bought=executeTrade(createMarket(0,()=>.5),{symbol,side:'buy',quantity:2});
 const originalCost=bought.companies[0].ask;
 bought.companies[0].bid=originalCost+100;
 const sold=executeTrade(bought,{symbol,side:'sell',quantity:1});
 assert.equal(sold.realized,100);assert.equal(sold.holdings.MVID.cost,originalCost);assert.equal(sold.trades[0].realized,100);
});
test('seeded simulation has varied directions, changing conditions and valid candles',()=>{
 let seed=72;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 let state=createMarket(0,random);const prices=state.companies.map(c=>c.price), changes=[];
 for(let i=1;i<=180;i++){state=advanceMarket(state,i*MARKET_INTERVAL,random);changes.push(state.companies[0].price-state.companies[0].previous);}
 assert.ok(changes.some(v=>v>0)&&changes.some(v=>v<0));
 assert.ok(state.companies.some((c,i)=>c.price!==prices[i]));
 assert.ok(state.companies.every(c=>c.bid<c.ask&&c.volume>0&&c.candles.every(b=>b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close))));
 assert.equal(state.history,undefined);assert.ok(validMarket(state));
});

test('USD practice wallets convert to QAR without losing holdings or history',async()=>{
 const {migrateMarketToQar}=await import('../public/market-engine.js');const {usdCentsToQarCents}=await import('../public/currency.js');
 const old=createMarket(0,()=>.5);old.version=2;delete old.currency;old.cash=1000000;old.startingCash=1000000;old.holdings.MVID={quantity:2,cost:32000};old.realized=-100;
 const next=migrateMarketToQar(old);assert.ok(validMarket(next));assert.equal(next.cash,3640000);assert.equal(next.startingCash,3640000);assert.equal(next.holdings.MVID.quantity,2);assert.equal(next.holdings.MVID.cost,116480);assert.equal(next.companies[0].price,usdCentsToQarCents(old.companies[0].price));assert.equal(next.companies[0].volume,old.companies[0].volume);assert.equal(old.version,2);
});
test('company news changes each tick while prices remain valid',()=>{
 let state=createMarket(0,()=>.5);for(let tick=1;tick<5;tick++){const old=state.news[0].id;state=advanceMarket(state,tick*MARKET_INTERVAL,()=>.6);assert.notEqual(state.news[0].id,old);assert.ok(validMarket(state));}assert.equal(state.currency,'QAR');
});

test('expanding an existing ten-stock market preserves portfolio, trades, and quote history',async()=>{
 const {upgradeMarketCompanies}=await import('../public/market-engine.js');
 const old=executeTrade(createMarket(1000,()=>.5),{symbol:'MVID',side:'buy',quantity:2},1001);
 old.companies=old.companies.slice(0,10);
 const upgraded=upgradeMarketCompanies(old,2000,()=>.6);
 assert.ok(validMarket(upgraded));assert.equal(upgraded.companies.length,20);
 for(const key of ['cash','holdings','trades','realized','tick','revision'])assert.deepEqual(upgraded[key],old[key],key);
 assert.deepEqual(upgraded.companies.slice(0,10),old.companies);
 assert.equal(old.companies.length,10);assert.equal(upgradeMarketCompanies(upgraded),upgraded);
 const traded=executeTrade(upgraded,{symbol:'COLA',side:'buy',quantity:1});
 assert.equal(traded.holdings.COLA.quantity,1);
 assert.ok(advanceMarket(traded,3000,()=>.6).companies.every(c=>c.bid<c.ask));
});

test('manual conditions remain selected and switching back to automatic resumes changes',async()=>{
 const {setMarketCondition}=await import('../public/market-engine.js');
 const initial=createMarket(0,()=>.5),events=initial.futureEvents;
 for(const [mode,regime]of [['balanced',0],['rally',1],['selloff',2],['volatile',3]]){
  const chosen=setMarketCondition(initial,mode),next=advanceMarket(chosen,90*MARKET_INTERVAL,()=>.5);
  assert.equal(next.conditionMode,mode);assert.equal(next.regime,regime);
  assert.equal(chosen.cash,initial.cash);assert.deepEqual(chosen.futureEvents,events);
 }
 const manual=setMarketCondition(initial,'rally'),automatic=setMarketCondition(manual,'auto');
 assert.equal(advanceMarket(automatic,MARKET_INTERVAL,()=>.5).conditionMode,'auto');
 assert.notEqual(advanceMarket(automatic,MARKET_INTERVAL,()=>.5).regime,1);
 assert.throws(()=>setMarketCondition(initial,'unknown'));assert.equal(initial.conditionMode,'auto');
});
test('reset restarts the entire simulation with exactly 10,000 QAR and automatic conditions',async()=>{
 const {resetPracticeMarket,setMarketCondition}=await import('../public/market-engine.js');
 let old=executeTrade(createMarket(0,()=>.5),{symbol:'MVID',side:'buy',quantity:2});
 old=advanceMarket(setMarketCondition(old,'volatile'),80*MARKET_INTERVAL,()=>.5);
 const before=structuredClone(old),fresh=resetPracticeMarket(old,500000,()=>.4);
 assert.equal(fresh.cash,1000000);assert.equal(fresh.startingCash,1000000);assert.equal(fresh.conditionMode,'auto');
 assert.equal(fresh.tick,0);assert.equal(fresh.realized,0);assert.deepEqual(fresh.holdings,{});assert.deepEqual(fresh.trades,[]);
 assert.equal(fresh.regime,0);assert.equal(fresh.lastTickAt,500000);assert.ok(fresh.futureEvents.every(e=>e.tick>0));
 assert.ok(fresh.revision>old.revision);assert.ok(validMarket(fresh));assert.deepEqual(old,before);
});

test('chart explanations retain the cause of scheduled shocks after news expires',()=>{
 const initial=createMarket(0,()=>.5);
 initial.futureEvents=[{id:'test-drop',tick:1,symbol:'MVID',company:'Mvidia',shock:-.2,headline:'Chip orders cancelled',explanation:'A customer cancelled a large chip order.'}];
 const next=advanceMarket(initial,MARKET_INTERVAL,()=>.5);
 const bar=next.companies[0].candles.at(-1);
 assert.equal(bar.move.title,'Chip orders cancelled');
 assert.ok(bar.move.detail.startsWith('A customer cancelled a large chip order.'));
 assert.equal(bar.move.drivers[0].value,-.2);
 assert.match(bar.move.detail,/price fell/);
 assert.equal(bar.move.scheduled,true);
 assert.equal(bar.move.change,(bar.close/bar.open-1)*100);
 assert.ok(bar.close<bar.open);
 const later=advanceMarket(next,MARKET_INTERVAL*40,()=>.5);
 const saved=JSON.parse(JSON.stringify(later)).companies[0].candles.find(c=>c.move?.tick===1);
 assert.equal(saved.move.title,bar.move.title);
 assert.ok(later.companies.every(c=>c.candles.at(-1).move.detail));
 assert.equal(initial.companies[0].candles.at(-1).move,undefined);
});
