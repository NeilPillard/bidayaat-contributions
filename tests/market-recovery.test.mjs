import assert from 'node:assert/strict';
import test from 'node:test';
import {settleAccount} from '../lib/market-account.mjs';
import {marketRequest} from '../public/market-client.js';
import {challengeResult,settleChallenge} from '../public/landing-market.js';

test('interrupted receipt is replayed with the same identifier and one fill',async t=>{
 const now=1234567;
 let {db}=settleAccount(null,{action:'read'},now);
 const {symbol,ask}=db.market.companies[0];
 const cash=db.market.cash;
 const bodies=[];
 t.mock.method(globalThis,'fetch',async(_url,{body})=>{
  bodies.push(body);
  const settled=settleAccount(db,JSON.parse(body),now+1000*bodies.length);
  db=settled.db;
  if(bodies.length===1)throw new TypeError('Failed to fetch');
  return Response.json(settled.result);
 });
 const receipt=await marketRequest('fixture',{id:crypto.randomUUID(),action:'trade',side:'buy',symbol,quantity:2,epoch:0,quote:ask,quoteTick:db.market.tick});
 assert.equal(bodies.length,2);
 assert.equal(bodies[0],bodies[1]);
 assert.equal(receipt.trade.price,ask);
 assert.equal(db.market.trades.length,1);
 assert.equal(db.market.cash,cash-2*ask);
});

test('offline, gateway and malformed responses all give actionable recovery',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('Failed to fetch');});
 await assert.rejects(marketRequest('fixture',{action:'trade',id:crypto.randomUUID()}),e=>e.connectionLost&&/Check Orders/.test(e.message));
 assert.equal(mock.mock.callCount(),2);
 for(const response of [new Response('bad gateway',{status:503}),new Response('invalid JSON'),Response.json({}),Response.json({error:'TypeError: Failed to fetch'},{status:409})]){
  mock.mock.mockImplementation(async()=>response);
  await assert.rejects(marketRequest('fixture',{action:'read'}),e=>e.connectionLost&&/Check your connection/.test(e.message));
 }
});

test('a rejected order preserves validation and is never retried',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({error:'Quote expired.'},{status:409}));
 await assert.rejects(marketRequest('fixture',{action:'trade',id:crypto.randomUUID()}),/Quote expired/);
 assert.equal(mock.mock.callCount(),1);
});

test('only losses get a reason, with the exact entry and exit prices and one next step',()=>{
 let losses=0;
 for(const id of ['a','b'])for(let day=1;day<=20;day++){
  const result=challengeResult(id,day);
  const {entry,exit,final}=settleChallenge(id,day);
  assert.equal(result.includes('Why did I lose money?'),final<10000);
  if(final<10000){
   assert.ok(result.includes('fell from '+entry.toFixed(2)+' QAR to '+exit.toFixed(2)+' QAR'));
   losses++;
  }
  assert.equal(result.match(/<button/g)?.length,1);
  assert.match(result,/Continue learning/);
 }
 assert.ok(losses>0);
});
