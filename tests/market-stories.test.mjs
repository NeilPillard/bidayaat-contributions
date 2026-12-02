import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarket,advanceMarket,upgradeMarketCompanies,MARKET_INTERVAL,validMarket} from '../public/market-engine.js';
import {createMarketStory,chooseStoryCompany} from '../public/market-stories.js';
test('procedural news avoids recent company/headline repeats and develops follow-ups',()=>{
 const state=createMarket(0,()=>.5),seen=new Set(),companies=[],phases=new Set();
 for(let i=0;i<500;i++){
  const company=chooseStoryCompany(state);assert.ok(!companies.slice(-5).includes(company.symbol));companies.push(company.symbol);
  const story=createMarketStory(state,company);seen.add(story.headline);phases.add(story.stage);
 }
 assert.ok(seen.size>470);assert.ok(phases.has('follow-up'));assert.equal(new Set(companies).size,20);
 assert.ok(state.storyState.recentHeadlines.length<=120);
});
test('saved narrative resumes identically and does not reroll revealed future events',()=>{
 let state=createMarket(0,()=>.3);state=advanceMarket(state,10*MARKET_INTERVAL,()=>.5);
 const saved=JSON.parse(JSON.stringify(state)),restored=upgradeMarketCompanies(saved);
 assert.deepEqual(restored.futureEvents,state.futureEvents);
 const a=advanceMarket(state,11*MARKET_INTERVAL,()=>.5),b=advanceMarket(restored,11*MARKET_INTERVAL,()=>.5);
 assert.deepEqual(a,b);assert.ok(validMarket(a));
});
test('cost and credit-loss headlines give learners an unambiguous direction',()=>{
 const state=createMarket(0,()=>.5);let checked=0;
 for(let i=0;i<3000;i++){
  const company=state.companies[i%state.companies.length];
  const story=createMarketStory(state,company,{planned:true,positive:i%2===0});
  if(/^(Delivery costs|Licensing costs|Credit losses|Refining costs|Packaging costs|Inventory costs|Insurance costs|Production costs) /.test(story.headline)){
   assert.match(story.headline,story.positive?/ fall /:/ rise /);checked++;
  }
 }
 assert.ok(checked>30);
});
test('future schedule varies companies, intervals, direction runs, and impact sizes',()=>{
 const state=createMarket(0,()=>.45);const events=[...state.futureEvents];
 let current=state;
 for(let i=1;i<=10;i++){current=advanceMarket(current,i*90*MARKET_INTERVAL,()=>.5);for(const e of current.futureEvents)if(!events.some(old=>old.id===e.id))events.push(e);}
 assert.ok(new Set(events.map(e=>e.symbol)).size>=15);
 assert.ok(new Set(events.map(e=>e.shock)).size>=10);
 assert.ok(new Set(events.slice(1).map((e,i)=>e.tick-events[i].tick)).size>=8);
 assert.ok(events.some((e,i)=>i&&Math.sign(e.shock)===Math.sign(events[i-1].shock)));
 assert.ok(current.storyState.regimeUntil>current.tick);
});

test('candle order-flow stories are varied, deterministic and industry-aware',async()=>{
 const {describeTapeMove}=await import('../public/market-tape.js');
 const state=createMarket(0,()=>.5),company=state.companies[0],before=JSON.stringify(state.storyState);
 const stories=Array.from({length:120},(_,i)=>describeTapeMove(company,i,'flow',i%2?.01:-.01,54000));
 assert.ok(new Set(stories.map(s=>s.title)).size>35);
 assert.ok(new Set(stories.map(s=>s.detail)).size>35);
 assert.deepEqual(describeTapeMove(company,10,'flow',-.01,54000),stories[10]);
 assert.equal(JSON.stringify(state.storyState),before);
 assert.match(describeTapeMove(company,10,'sector',-.01,54000).title,/AI chips/);
 assert.ok(stories.every(s=>s.detail.includes('What to notice:')));
});

test('detailed candle histories fit storage and round-trip without changing portfolios',async()=>{
 const {encodeMarket,decodeMarket}=await import('../public/market-storage.js');
 let market=createMarket(0,()=>.5);
 for(let i=1;i<=3;i++)market=advanceMarket(market,90*i*MARKET_INTERVAL,()=>.5);
 const raw=JSON.stringify(market),compact=encodeMarket(market);
 assert.ok(compact.length<raw.length*.65,`${compact.length} vs ${raw.length}`);
 assert.ok(compact.length<4000000);
 assert.deepEqual(decodeMarket(compact),JSON.parse(raw));
 assert.deepEqual(decodeMarket(raw),JSON.parse(raw));
 assert.equal(decodeMarket(null),null);
});
