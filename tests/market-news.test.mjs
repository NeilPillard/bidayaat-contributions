import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarket,advanceMarket} from '../public/market-engine.js';
import {companyMarketNews} from '../public/market-news.js';
test('each recorded candle has the exact same headline and story in company news',()=>{
 const state=advanceMarket(createMarket(0,()=>.5),6000,()=>.6);
 for(const c of state.companies){
  const news=companyMarketNews(state,c.symbol);
  assert.ok(news.every(n=>n.symbol===c.symbol));
  for(const bar of c.candles.filter(b=>b.move)){
   const item=news.find(n=>n.id===`candle-${c.symbol}-${bar.move.tick}`);
   assert.equal(item.headline,bar.move.title);assert.equal(item.body,bar.move.detail);
  }
 }
 assert.ok(new Set(companyMarketNews(state).map(n=>n.symbol)).size>1);
});
