import test from 'node:test';
import assert from 'node:assert/strict';
import {nextStory,settleChallenge,challengeResult,allocationValue} from '../public/landing-market.js';
for(const company of ['a','b'])for(let day=1;day<=20;day++){
 test(company+' day '+day+' settles at day + 10',()=>{
  const r=settleChallenge(company,day);
  assert.equal(r.values.length,11);
  assert.equal(r.values[0],10000);
  assert.equal(r.final,Math.round(10000*r.exit/r.entry));
  assert.deepEqual(r,settleChallenge(company,day));
  const html=challengeResult(company,day);
  assert.ok(html.includes(((r.final-10000)/100).toFixed(2)+'%'));
  const dots=[...html.matchAll(/cy="([^"]+)"/g)];
  assert.equal(dots.length,11);
  for(const [,y] of dots)assert.ok(+y>=13.99&&+y<=110);
 });
}
test('entry range, total loss and break-even',()=>{
 for(const d of [0,21,1.5,NaN])assert.throws(()=>settleChallenge('a',d));
 assert.equal(allocationValue(50,32),6400);
 assert.equal(allocationValue(50,0),0);
 assert.equal(allocationValue(50,50),10000);
});

test('each company cycles seven explanations without changing the trade',()=>{
 for(const id of ['a','b'])for(const day of [1,20]){
  const messages=Array.from({length:8},()=>{
   const index=nextStory(id,day);
   assert.equal(nextStory(id,day,false),index);
   return challengeResult(id,day,index);
  });
  assert.equal(new Set(messages).size,7);
  assert.equal(messages[7],messages[0]);
 }
});
