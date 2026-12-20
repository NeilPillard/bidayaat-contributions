import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activityClock} from '../public/activity-clock.js';

function fixture(){
 const state={time:0,game:null,opened:0,hidden:false,matches:false};
 const label={textContent:''},bar={style:{}};
 const root={ownerDocument:state,querySelector:key=>key.includes('progress')?bar:label};
 const pending=new Map();
 let id=0;
 function add(fn,delay){pending.set(++id,{fn,delay});return id;}
 const clear=key=>pending.delete(key);
 const clock=activityClock(root,()=>state.game,()=>state.time,state,()=>state.opened++,{
  setTimeout:add,requestAnimationFrame:fn=>add(fn,'frame'),cancelAnimationFrame:clear,clearTimeout:clear
 });
 return {state,label,bar,pending,clock,next:()=>pending.values().next().value};
}
test('lobby, hidden rooms, results and disposed clocks schedule no animation',()=>{
 const {state,pending,clock,next,bar}=fixture();
 clock.sync();assert.equal(pending.size,0);
 state.game={status:'question',timerSeconds:10,deadline:10000};
 clock.sync();clock.sync();assert.equal(pending.size,1);assert.equal(next().delay,'frame');
 state.time=5000;next().fn();assert.equal(bar.style.transform,'scaleX(0.5)');
 state.hidden=true;clock.sync();assert.equal(pending.size,0);
 state.hidden=false;state.game.status='finished';clock.sync();assert.equal(pending.size,0);
 state.game.status='question';clock.sync();clock.stop();clock.sync();assert.equal(pending.size,0);
});
test('reduced motion and countdown use server boundaries and handle delayed callbacks',()=>{
 const {state,clock,next,label,pending}=fixture();
 state.game={status:'countdown',opensAt:2300};clock.sync();
 assert.equal(next().delay,300);state.time=2500;next().fn();
 assert.equal(label.textContent,'Go');assert.equal(state.opened,1);
 state.matches=true;state.game={status:'question',deadline:12300,timerSeconds:10};clock.sync();
 assert.equal(next().delay,800);state.time=15000;next().fn();
 assert.equal(label.textContent,'0s');assert.equal(pending.size,0);
});
test('market pauses without polling the clock and resumes with adjusted deadline',()=>{
 const {state,clock,next,label,pending}=fixture();
 state.game={status:'active',mode:'market',endAt:62000,pausedAt:1500};state.time=11500;
 clock.sync();assert.equal(label.textContent,'1:01');assert.equal(pending.size,0);
 state.game.pausedAt=null;state.game.endAt+=10000;clock.sync();assert.equal(next().delay,500);
 state.time=12000;next().fn();assert.equal(label.textContent,'1:00');
});
