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
test('competition fills the quoted price after a tick and rejects an altered quote',()=>{
 const {run,db}=setup('market');
 const g=run('host','start-market',1000,{liveVersion:2,conditionMode:'rally',interestRatePercent:4,startingCash:1000000,durationMinutes:3,symbols:['MVID','EXXO']}).room.liveGame;
 const buy={gameId:g.id,quote:g.companies[0].ask,sequence:0,requestId:'buy',tick:0,side:'buy',symbol:'MVID',quantity:1};
 assert.throws(()=>run('a','market-trade',2800,{...buy,quote:buy.quote-1}),/expired/);
 const after=run('a','market-trade',3050,buy).room.liveGame;
 const sell={...buy,sequence:1,requestId:'sell',tick:after.tick,quote:after.companies[0].bid,side:'sell'};
 run('a','market-trade',4500,sell);
 const portfolio=db.rooms[0].game.portfolios.a;
 assert.equal(portfolio.cash,1000000-buy.quote+sell.quote);
 assert.deepEqual(portfolio.trades.map(t=>t.price),[sell.quote,buy.quote]);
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

test('closed quiz excludes later joins, preserves export and forbids stale controls',()=>{
 const {run}=setup('quiz');
 const config={liveVersion:2,readyOnly:true,questions:[question]};
 const g=run('host','start-game',100,config).room.liveGame;
 assert.throws(()=>run('host','reset-game',101),/Finish/);
 run('a','answer',4100,{gameId:g.id,index:0,choiceId:'option-1'});
 run('late','join',4200);
 const final=run('host','finish-game',5000).room;
 assert.equal(final.liveGame.topThree.length,1);
 assert.equal(final.results[0].rows.length,4);
 const after=run('new','join',5100).room.liveGame;
 assert.equal(after.myRank,0);
 assert.equal(after.summary,null);
 assert.deepEqual(after.rankings,final.liveGame.rankings);
 run('host','reset-game',5200,{gameId:g.id});
 assert.throws(()=>run('host','start-game',5300,config),/check in/);
 run('b','ready',5400);run('b','ready',5401);
 const next=run('host','start-game',5500,config).room.liveGame;
 assert.equal(next.participantCount,1);
 assert.throws(()=>run('host','finish-game',5600,{gameId:g.id}),/changed/);
 assert.equal(run('a','list',5700).rooms[0].liveGame.needsCheckIn,true);
 assert.equal(run('a','join',5800).room.liveGame.participantCount,2);
 assert.equal(run('host','finish-game',5900).room.liveGame.topThree.length,0);
});

test('duplicate student names stay distinct through a profile change and export',()=>{
 const {db,run,room}=setup('quiz');
 for(const id of ['e','f']) classroomCommand(db,{...actor(id),name:'Alex'},{action:'join',code:room.code},2);
 run('host','start-game',100,{liveVersion:2,questions:[question]});
 const final=run('host','finish-game',5000).room;
 assert.deepEqual(final.results[0].rows.slice(-2).map(r=>r.name),['Alex','Alex (2)']);
 assert.deepEqual(run('e','list',6000).rooms[0].liveGame.rankings.map(r=>r.name),final.results[0].rows.map(r=>r.name));
});

test('quiz pause blocks answers without losing time, per-question durations scale and reports exclude skips from mean',()=>{
 const {run}=setup('quiz');
 const config={liveVersion:2,questions:[{...question,seconds:'10'},{...question,seconds:20}],timeScale:1.5};
 const game=run('host','start-game',0,config).room.liveGame;
 const ref={gameId:game.id,index:0};
 assert.equal(game.deadline,18000);
 assert.throws(()=>run('a','pause-quiz',5000,ref));
 run('host','pause-quiz',5000,ref);
 assert.throws(()=>run('a','answer',6000,{...ref,choiceId:'option-1'}));
 assert.equal(run('host','resume-quiz',25000,ref).room.liveGame.deadline,38000);
 run('a','answer',26000,{...ref,choiceId:'option-1'});
 run('host','reveal',39000,ref);
 const next=run('host','next-question',40000,ref).room.liveGame;
 assert.equal(next.timerSeconds,30);
 assert.throws(()=>run('host','pause-quiz',45000,ref));
 const result=run('host','finish-game',46000).room.results[0];
 assert.deepEqual(result.questions[0].counts,[1,0]);
 assert.equal(result.questions[0].skipped,3);
 assert.equal(result.questions[0].mean,3);
 assert.equal(result.questions[1].mean,null);
 assert.equal(run('a','list',47000).rooms[0].results,undefined);
});

test('only the owner can rotate invites, rename or adjust readiness before a launch',()=>{
 const {run,room}=setup('quiz');
 for(const action of ['mark-away','rename-room','rotate-invite'])assert.throws(()=>run('a',action,10,{name:'Changed',memberId:'b'}),/access/);
 assert.throws(()=>run('host','mark-away',10,{memberId:'host'}));
 assert.equal(run('host','rename-room',10,{name:'Finance 101'}).room.name,'Finance 101');
 const replacement=run('host','rotate-invite',11).room.code;
 assert.notEqual(replacement,room.code);
 assert.throws(()=>run('next','join',12),/not found/);
 run('next','join',13,{code:replacement});
 run('host','mark-away',14,{memberId:'a'});
 const g=run('host','start-game',15,{questions:[question],liveVersion:2,readyOnly:true}).room.liveGame;
 assert.equal(g.participantCount,4);
 assert.throws(()=>run('host','rotate-invite',16));
 const finish=run('host','finish-game',4100).room;
 assert.ok(finish.liveGame.rankings.every(r=>r.rank===null));
});

test('teacher backups preserve incomplete drafts, block stale saves and never enter student snapshots',()=>{
 const {run}=setup('quiz');
 const draft={setupMode:'custom',questions:[{...question,prompt:'private unfinished draft',exhibits:[{type:'chart',rows:[{label:'January',value:'10'}]}]}],timer:30,slugs:[],timeScale:1,bankPoints:1000};
 const save=(id,revision)=>run(id,'save-quiz-copy',100,{draft,revision});
 assert.equal(save('host',0).revision,1);
 assert.throws(()=>save('host',0),/Another copy/);
 assert.throws(()=>save('a',1),/access/);
 assert.throws(()=>run('a','load-quiz-copy',110),/access/);
 assert.ok(!JSON.stringify(run('a','list',115)).includes('private unfinished'));
 const restored=run('host','load-quiz-copy',120).backup;
 assert.equal(restored.draft.questions[0].exhibits[0].rows[0].value,'10');
 assert.equal(save('host',restored.revision).revision,2);
 draft.questions[0].exhibits[0].type='unknown';
 assert.throws(()=>save('host',2),/draft/);
 assert.equal(run('host','load-quiz-copy',125).backup.revision,2);
});
