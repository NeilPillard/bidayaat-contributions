import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {syncStudy} from '../lib/study-store.mjs';
import {mergeStudy} from '../public/study-merge.js';
import {studyLog} from '../public/study-log.js';
import {curriculumCases} from '../public/curriculum.js';

test('concurrent study writes merge by case, separate accounts and persist removal',async()=>{
 const dir=await mkdtemp(tmpdir()+'/study-');
 try{
  const sync=records=>syncStudy('first',records,dir);
  await Promise.all(curriculumCases.map(({slug},i)=>sync({['case:'+slug]:{saved:true,savedAt:i+1}})));
  const records=await sync({});
  assert.equal(Object.keys(records).length,150);
  const key=Object.keys(records)[0];
  await sync({[key]:{saved:false,savedAt:200}});
  assert.equal((await sync(records))[key].saved,false);
  assert.deepEqual(await syncStudy('second',{},dir),{});
 }finally{await rm(dir,{force:true,recursive:true});}
});
test('offline bookmark, first attempt, later recovery and in-flight changes survive',()=>{
 const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 const first=studyLog('test',storage,10);
 first.record('risk',false);
 const response=first.snapshot();
 const offline=studyLog('test',storage,50);
 offline.toggle('risk');offline.record('risk',true);
 const merged=first.reconcile(response);
 assert.deepEqual(merged['case:risk'],{first:false,firstAt:10,solved:true,missed:true,last:50,stage:1,due:86400050,saved:true,savedAt:50});
 assert.deepEqual(mergeStudy(merged,response),merged);
});
test('study payloads exclude arbitrary content, identities, and rewards',()=>{
 assert.throws(()=>mergeStudy({}, {other:{}}));
 assert.deepEqual(mergeStudy({}, {'case:a':{saved:true,name:'ignored',points:999}}),{'case:a':{saved:true,savedAt:0}});
});

import {orderImpact,portfolioLesson} from '../public/portfolio-guide.js';
import {executeTrade} from '../public/market-engine.js';
test('order projections include the spread and distinguish invested weights from total value',()=>{
 const market={revision:1,cash:10000,companies:[{symbol:'A',sector:'Tech',price:1000,ask:1001,bid:999}],holdings:{},trades:[],realized:0};
 const buy=executeTrade(market,{symbol:'A',quantity:5,side:'buy'});
 assert.deepEqual(orderImpact(buy,'A'),{cash:4995,count:5,pct:500000/9995,spread:2});
 assert.equal(market.cash,10000);
 assert.equal(portfolioLesson(buy).sectorShare,100);
 assert.equal(portfolioLesson(buy).driver.gain,-5);
 const sold=executeTrade(buy,{symbol:'A',quantity:5,side:'sell'});
 assert.equal(portfolioLesson(sold).invested,0);
 assert.equal(orderImpact(sold,'A').pct,0);
 assert.equal(sold.cash,9990);
});
