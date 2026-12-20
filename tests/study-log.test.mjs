import test from 'node:test';
import assert from 'node:assert/strict';
import {studyLog} from '../public/study-log.js';
import {breakdown} from '../public/portfolio-guide.js';
import {challengeResult,settleChallenge} from '../public/landing-market.js';
test('study records separate students, keep first responses and count distinct cases',()=>{
 const m=new Map(),storage={getItem:key=>m.get(key),setItem:(k,v)=>m.set(k,v)};
 const cases=[{slug:'a',topic:'Risk'}];
 const log=studyLog('test',storage,1);
 log.toggle('a');log.record('a',false);log.record('a',true);
 const current=studyLog('test',storage,100).report(cases);
 assert.equal(current.saved.length,1);assert.equal(current.review.length,1);
 assert.deepEqual(current.topics.get('Risk'),{right:0,total:1});assert.equal(current.week,1);
 assert.equal(studyLog('other',storage).saved('a'),false);
 assert.equal(studyLog('test',storage,8*86400000).report(cases).week,0);
});
test('portfolio weights include cash and distinguish unrealised losses',()=>{
 const p=breakdown({companies:[{symbol:'A',price:100}],holdings:{A:{quantity:3,cost:345}},cash:700,realized:10});
 assert.equal(p.open,-45);assert.equal(p.realized,10);assert.equal(p.total,1000);
 assert.deepEqual(p.weights.map(w=>w.pct),[30,70]);
});
test('alternate company always uses the same entry and horizon',()=>{
 for(const id of ['a','b'])for(let day=1;day<=20;day++){
  const alt=settleChallenge(id==='a'?'b':'a',day);
  assert.ok(challengeResult(id,day).includes('would have become <strong>'+(alt.final/100).toFixed(2)+' QAR'));
 }
});
