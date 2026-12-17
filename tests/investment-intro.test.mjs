import test from 'node:test';
import assert from 'node:assert/strict';
import {investmentIntroFrame,INVESTMENT_INTRO_DURATION} from '../public/investment-intro.js';
test('the introductory investment resolves in 2.64 seconds and counts up before revealing the loss',()=>{
 assert.equal(INVESTMENT_INTRO_DURATION,2640);
 assert.equal(investmentIntroFrame(0).amount,1);assert.equal(investmentIntroFrame(0).progress,0);assert.equal(investmentIntroFrame(0).done,false);
 assert.equal(investmentIntroFrame(1056).amount,40);
 assert.equal(investmentIntroFrame(1735.8).stage,'Placing your practice investment');
 assert.equal(investmentIntroFrame(2639).done,false);
 assert.equal(investmentIntroFrame(2640).amount,100);assert.equal(investmentIntroFrame(2640).done,true);
 assert.equal(investmentIntroFrame(3000).amount,100);
});

test('the shared animation accelerates after 40 percent and slows for the final ten percent',()=>{
 const checkpoints=[[.1,.1],[.4,.4],[.55,.6625],[.7,.9],[.85,.975],[1,1]];
 for(const [time,progress] of checkpoints){const frame=investmentIntroFrame(time*INVESTMENT_INTRO_DURATION);assert.ok(Math.abs(frame.progress-progress)<1e-10);assert.equal(frame.amount,Math.round(progress*100));}
 assert.notEqual(investmentIntroFrame(0,'a').detail,investmentIntroFrame(0,'b').detail);
 assert.equal(new Set([0,1056,1584,1848].map(t=>investmentIntroFrame(t).detail)).size,4);
 assert.equal(investmentIntroFrame(2420).stage,'Checking one last thing');
});

test('acceleration boundaries have continuous speed and progress never reverses',()=>{
 const p=t=>investmentIntroFrame(t*INVESTMENT_INTRO_DURATION).progress,eps=.000001;
 for(const boundary of [.4,.7]){const left=(p(boundary)-p(boundary-eps))/eps,right=(p(boundary+eps)-p(boundary))/eps;assert.ok(Math.abs(left-right)<.001);}
 let previous=0;for(let i=0;i<=1000;i++){const value=p(i/1000);assert.ok(value>=previous&&value<=1);previous=value;}
});
