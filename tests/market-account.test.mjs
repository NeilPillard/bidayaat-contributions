import test from 'node:test';
import assert from 'node:assert/strict';
import {settleAccount,UNDO_MS} from '../lib/market-account.mjs';
import {localAccount} from '../lib/market-files.mjs';
import {mergeQuotes} from '../public/market-client.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {curriculumCases} from '../public/curriculum.js';
const start=1000000;
const read={action:'read'};
const action=(action,epoch=0)=>({action,epoch,id:crypto.randomUUID()});
test('account order replay, cost basis, delta candles and restore boundary',()=>{
 const initial=settleAccount(null,read,start);
 const c=initial.db.market.companies[0];
 const buy={...action('trade'),side:'buy',quantity:3,symbol:c.symbol,quote:c.ask,cash:1};
 const bought=settleAccount(initial.db,buy,start);
 assert.equal(bought.db.market.cash,1000000-c.ask*3);
 assert.equal(settleAccount(bought.db,buy,start).db.market.trades.length,1);
 const sell={...buy,id:crypto.randomUUID(),quantity:2,side:'sell',quote:c.bid};
 const sold=settleAccount(bought.db,sell,start);
 assert.equal(sold.db.market.realized,2*(c.bid-c.ask));
 assert.equal(sold.db.market.holdings[c.symbol].cost,c.ask);
 assert.throws(()=>settleAccount(sold.db,{...sell,id:crypto.randomUUID()},start),/only sell/);
 const next=settleAccount(sold.db,{...read,epoch:0,tick:0},start+2000);
 assert.deepEqual(mergeQuotes(sold.db.market,next.result).companies[0].candles,next.db.market.companies[0].candles);
 const reset=settleAccount(sold.db,action('reset'),start);
 assert.throws(()=>settleAccount(reset.db,{...buy,id:crypto.randomUUID()},start),/changed/);
 assert.throws(()=>settleAccount(reset.db,action('restore',1),start+UNDO_MS),/expired/);
 const restored=settleAccount(reset.db,action('restore',1),start+1000);
 assert.deepEqual(restored.db.market.holdings,sold.db.market.holdings);
 assert.deepEqual(restored.db.market.trades,sold.db.market.trades);
 assert.equal(restored.db.market.cash,sold.db.market.cash);
});

test('a confirmed quote remains the execution price while the simulated market moves',()=>{
 const initial=settleAccount(null,read,start);
 const company=initial.db.market.companies[0];
 const quoteTick=initial.db.market.tick;
 const confirmed=company.ask;
 const later=settleAccount(initial.db,{...read,epoch:0,tick:quoteTick},start+5000);
 const order={...action('trade'),side:'buy',quantity:1,symbol:company.symbol,quote:confirmed,quoteTick};
 const result=settleAccount(later.db,order,start+5000);
 assert.equal(result.result.trade.price,confirmed);
 assert.equal(result.db.market.cash,1000000-confirmed);
});
test('learning credits require a correct choice and are unique per round',()=>{
 const item=curriculumCases[0],grant={...action('reward'),slug:item.slug,choice:item.content.choices.find(c=>c.isCorrect).id};
 assert.throws(()=>settleAccount(null,{...grant,choice:'invalid'}));
 const first=settleAccount(null,grant);
 assert.equal(first.result.amount,50000);
 assert.equal(settleAccount(first.db,{...grant,id:crypto.randomUUID()}).result.amount,0);
});
test('concurrent duplicate order requests persist exactly once',async()=>{
 const dir=await mkdtemp(tmpdir()+'/bidayaat-');
 try{
 const run=cmd=>localAccount('demo',cmd,dir);
 const c=(await run(read)).market.companies[0];
 const buy={...action('trade'),side:'buy',quantity:1,symbol:c.symbol,quote:c.ask};
 await Promise.all(Array.from({length:12},()=>run(buy)));
 const {market}=await run(read);
 assert.equal(market.trades.length,1);
 assert.equal(market.cash+market.holdings[c.symbol].cost,1000000);
 }finally{await rm(dir,{recursive:true});}
});

test('a simulated trade after reset retires undo, stale quotes and forged balances never settle',()=>{
 const reset=settleAccount(settleAccount(null,read,start).db,action('reset'),start);
 const c=reset.db.market.companies[0];
 const trade={...action('trade',1),side:'buy',symbol:c.symbol,quantity:1,quote:c.ask};
 assert.throws(()=>settleAccount(reset.db,{...trade,quote:1},start),/Quote/);
 assert.throws(()=>settleAccount(reset.db,{...trade,quantity:100000,cash:1e15},start));
 const filled=settleAccount(reset.db,trade,start);
 assert.throws(()=>settleAccount(filled.db,action('restore',1),start+1),/expired/);
 assert.equal(filled.db.market.cash,1000000-c.ask);
});
