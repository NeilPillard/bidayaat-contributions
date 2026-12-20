import test from 'node:test';
import assert from 'node:assert/strict';
import {classroomCommand,withClassroomStore} from '../lib/classrooms-store.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const actor=id=>({id,name:id,space:'accounts'});
function setup(mode){
 const db={rooms:[]};
 const {room}=classroomCommand(db,actor('host'),{action:'create',name:'Workshop',mode},0);
 const run=(id,action,now,rest={})=>classroomCommand(db,actor(id),{action,roomId:room.id,code:room.code,...rest},now);
 for(const id of ['a','b','c','d'])run(id,'join',1);
 return {run,room,db};
}
const question={prompt:'What is one plus two?',points:1000,topic:'Math',choices:[{title:'3',isCorrect:true},{title:'1'}]};
test('countdown, concurrent locks, server clock, ties, reveal, extended time and retained scores',async()=>{
 const {run,room,db}=setup('quiz');
 const game=run('host','start-game',1000,{questions:[question],timerSeconds:10,timeScale:2,liveVersion:2}).room.liveGame;
 assert.equal(game.status,'countdown');assert.equal(game.deadline,24000);
 const answer={gameId:game.id,index:0,choiceId:'option-1'};
 assert.throws(()=>run('a','answer',3999,answer));
 const dir=await mkdtemp(tmpdir()+'/round-');
 try{
 const file=dir+'/db.json';
 await withClassroomStore(file,d=>Object.assign(d,db));
 const submit=()=>withClassroomStore(file,d=>classroomCommand(d,actor('a'),{action:'answer',roomId:room.id,...answer},4000));
 const attempts=await Promise.allSettled(Array.from({length:15},submit));
 assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
 await withClassroomStore(file,d=>Object.assign(db,d));
 }finally{await rm(dir,{recursive:true});}
 run('b','answer',4000,answer);run('c','answer',14000,answer);run('late','join',15000);
 assert.throws(()=>run('late','answer',16000,answer));
 run('d','answer',23999,{...answer,choiceId:'option-2'});
 const get=id=>run(id,'list',24000).rooms[0].liveGame;
 assert.equal(get('a').status,'locked');assert.equal(get('a').myAnswer.points,undefined);
 assert.equal(get('a').question.correctChoiceId,undefined);
 assert.throws(()=>run('a','reveal',24001));
 run('host','reveal',24001);
 assert.deepEqual(get('a').rankings.map(r=>r.rank),[1,1,3,4,4]);
 assert.deepEqual(get('c').rankings.map(r=>r.points),[1000,1000,850,0,0]);
 run('host','next-question',25000);
 assert.equal(get('c').summary.average,10);
 run('host','reset-game',26000);
 assert.equal(run('host','list',27000).rooms[0].results[0].rows[2].score,850);
});
test('all scenarios reproduce after disconnect, enforce price freshness and keep results',()=>{
 for(const conditionMode of ['auto','rally','selloff','rates','oil','news']){
  const {run,room,db}=setup('market');
  const g=run('host','start-market',1000,{liveVersion:2,conditionMode,interestRatePercent:4,startingCash:1000000,durationMinutes:3,symbols:['MVID','EXXO']}).room.liveGame;
  const order={gameId:g.id,quote:g.companies[0].ask,sequence:0,requestId:'sample',tick:0,side:'buy',symbol:'MVID',quantity:1};
  run('a','market-trade',1001,order);run('a','market-trade',1002,order);
  assert.equal(db.rooms[0].game.portfolios.a.trades.length,1);
  const copy=structuredClone(db);
  assert.throws(()=>run('b','market-trade',9000,order),/expired/);
  run('late','join',10000);
  assert.throws(()=>run('late','market-trade',11000,order),/before/);
  const event=run('a','list',16000).rooms[0].liveGame.events[0];
  assert.equal(event.tick,15);
  assert.ok(event.impacts.some(x=>x.after!==x.before));
  for(let n=17;n<181;n++)run('b','list',n*1000);
  const end=run('a','list',181000).rooms[0].liveGame;
  const reconnect=classroomCommand(copy,actor('a'),{action:'list'},300000).rooms[0].liveGame;
  assert.deepEqual(end.events,reconnect.events);assert.deepEqual(end.analysis,reconnect.analysis);
  assert.equal(end.analysis.value,1000000-order.quote+end.companies[0].price);
  assert.equal(end.analysis.sectors,1);assert.ok(end.analysis.drawdown>=0);
  assert.throws(()=>run('a','market-trade',181001,order),/ended/);
  assert.equal(run('host','list',190000).rooms[0].results.length,1);
 }
});

test('pause freezes time and trades, only the host can schedule news and compare positions',()=>{
 const {run}=setup('market');
 const game=run('host','start-market',1000,{liveVersion:2,conditionMode:'rally',interestRatePercent:4,startingCash:1000000,durationMinutes:3,symbols:['MVID','EXXO']}).room.liveGame;
 const args={gameId:game.id};
 const student=now=>run('a','list',now).rooms[0].liveGame;
 for(const action of ['pause-market','resume-market','send-news'])assert.throws(()=>run('a',action,1100,args));
 assert.throws(()=>run('host','pause-market',1200,{gameId:'stale'}));
 const pause=run('host','pause-market',3000,args).room.liveGame;
 assert.equal(pause.strategies.length,4);
 assert.equal(student(5000).strategies,undefined);
 assert.throws(()=>run('a','market-trade',6000,args),/paused/);
 assert.deepEqual(student(200000).companies,pause.companies);
 const after=run('host','resume-market',203000,args).room.liveGame;
 assert.equal(after.endAt,381000);assert.equal(after.tick,2);
 run('host','send-news',203001,args);
 assert.throws(()=>run('host','send-news',203002,args));
 assert.equal(student(204000).events[0].tick,3);
 assert.equal(student(216000).events[0].tick,15);
 assert.equal(student(380999).status,'active');
 assert.equal(student(381000).status,'finished');
 assert.throws(()=>run('host','resume-market',381001,args));
});
test('response distribution is teacher-only after the reveal',()=>{
 const {run}=setup('quiz');
 const game=run('host','start-game',1000,{questions:[question],timerSeconds:10,liveVersion:2}).room.liveGame;
 run('a','answer',5000,{gameId:game.id,index:0,choiceId:'option-1'});
 assert.equal(run('host','list',5100).rooms[0].liveGame.distribution,undefined);
 assert.throws(()=>run('host','reveal',6000),/locked/);const reveal=run('host','reveal',14001).room.liveGame;
 assert.deepEqual(reveal.distribution,[1,0]);assert.equal(reveal.revisit,false);
 assert.equal(run('a','list',14002).rooms[0].liveGame.distribution,undefined);
});
