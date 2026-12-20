import test from 'node:test';
import assert from 'node:assert/strict';
import {classroomCommand} from '../lib/classrooms-store.mjs';
import {eligibleMarketStudents} from '../public/live-classroom.js';

const teacher={id:'teacher',name:'Teacher',space:'accounts'};
const students=Array.from({length:12},(_,i)=>({id:`student-${i+1}`,name:`Learner ${i+1}`,email:`student${i+1}@example.test`,space:'accounts'}));
const guest={id:'guest-demo',name:'',space:'accounts',isGuest:true};
const run=(db,actor,action,now=1000)=>classroomCommand(db,actor,action,now);
const room=(db,name)=>run(db,teacher,{action:'create',name}).room;

test('guest quiz invitation and twelve learners complete custom questions with a speed leaderboard',()=>{
 const db={rooms:[]},quiz=room(db,'Quiz flow');
 run(db,guest,{action:'join',code:quiz.code,name:'Guest learner'});
 students.forEach(actor=>run(db,actor,{action:'join',code:quiz.code}));
 const questions=[{prompt:'Which choice protects a cash reserve?',points:1000,choices:[{title:'Keep some cash',isCorrect:true},{title:'Invest every riyal',isCorrect:false}],explanation:'Reserve cash for upcoming needs.',exhibits:[
  {type:'chart',title:'Prices',unit:'QAR',rows:[{label:'A',value:10},{label:'B',value:20}]},
  {type:'table',title:'Returns',unit:'%',rows:[{label:'A',value:2},{label:'B',value:-3}]},
  {type:'market',title:'Today',rows:[{company:'Example Co',symbol:'EX',price:25,changePercent:-2}]}]},
  {prompt:'Which option spreads company risk?',points:700,choices:[{title:'One company',isCorrect:false},{title:'Several businesses',isCorrect:true}]}];
 const started=run(db,teacher,{action:'start-game',roomId:quiz.id,questions,timerSeconds:30},1000).room.liveGame;
 assert.equal(started.status,'question');assert.equal(started.totalQuestions,2);assert.equal(started.question.exhibits.length,3);
 const studentView=run(db,students[0],{action:'list'},1001).rooms[0].liveGame;
 assert.equal(studentView.question.correctChoiceId,undefined);
 run(db,guest,{action:'answer',roomId:quiz.id,choiceId:'option-1'},2000);
 students.forEach((actor,i)=>run(db,actor,{action:'answer',roomId:quiz.id,choiceId:'option-1'},2500+i*1400));
 const revealed=run(db,teacher,{action:'list'},20000).rooms[0].liveGame;
 assert.equal(revealed.status,'revealed');assert.equal(revealed.rankings.length,13);
 assert.ok(revealed.rankings.find(x=>x.name==='Learner 1').points>revealed.rankings.find(x=>x.name==='Learner 12').points);
 assert.throws(()=>run(db,students[0],{action:'answer',roomId:quiz.id,choiceId:'option-1'},20001),/closed/);
 run(db,teacher,{action:'next-question',roomId:quiz.id},21000);
 run(db,students[0],{action:'answer',roomId:quiz.id,choiceId:'option-2'},22000);
 run(db,teacher,{action:'list'},52000);
 const final=run(db,teacher,{action:'next-question',roomId:quiz.id},52001).room.liveGame;
 assert.equal(final.status,'finished');assert.equal(final.topThree.length,3);
 run(db,teacher,{action:'reset-game',roomId:quiz.id});
 assert.equal(run(db,teacher,{action:'list'}).rooms[0].liveGame,null);
});

test('market competition accepts signed-in students, trades, ranks, and closes cleanly',()=>{
 const db={rooms:[]},market=room(db,'Market flow');
 run(db,teacher,{action:'set-game-mode',roomId:market.id,mode:'market'});
 assert.equal(run(db,guest,{action:'inspect',code:market.code}).invitation.mode,'market');
 assert.throws(()=>run(db,guest,{action:'join',code:market.code,name:'Guest learner'}),/Sign in with your email/);
 students.forEach(actor=>run(db,actor,{action:'join',code:market.code}));
 const teacherRoom=run(db,teacher,{action:'list'}).rooms[0];
 assert.equal(eligibleMarketStudents(teacherRoom),12);
 const started=run(db,teacher,{action:'start-market',roomId:market.id,conditionMode:'auto',interestRatePercent:4,startingCash:1000000,durationMinutes:3},1000).room.liveGame;
 assert.equal(started.status,'active');assert.equal(started.participantCount,12);
 assert.throws(()=>run(db,guest,{action:'market-trade',roomId:market.id,symbol:'MVID',side:'buy',quantity:1},2000),/access|Sign in/);
 const traded=run(db,students[0],{action:'market-trade',roomId:market.id,symbol:'MVID',side:'buy',quantity:1},2000).room.liveGame;
 assert.equal(traded.myPortfolio.holdings.MVID.quantity,1);
 assert.equal(traded.rankings.length,12);
 assert.throws(()=>run(db,students[1],{action:'market-trade',roomId:market.id,symbol:'MVID',side:'buy',quantity:0},2001),/whole number|at least one|quantity/i);
 const ended=run(db,teacher,{action:'finish-game',roomId:market.id},3000).room.liveGame;
 assert.equal(ended.status,'finished');
 assert.throws(()=>run(db,students[0],{action:'market-trade',roomId:market.id,symbol:'MVID',side:'buy',quantity:1},3001),/ended/);
 run(db,teacher,{action:'reset-game',roomId:market.id});
 assert.equal(run(db,teacher,{action:'list'}).rooms[0].liveGame,null);
});

test('market standings settle at the closing tick and stay frozen after later requests',()=>{
 for(const closeAt of [65000,201000]){
  const db={rooms:[]},market=room(db,'Closing prices');
  run(db,teacher,{action:'set-game-mode',roomId:market.id,mode:'market'});
  run(db,students[0],{action:'join',code:market.code});
  run(db,teacher,{action:'start-market',roomId:market.id,conditionMode:'rally',interestRatePercent:4,startingCash:1000000,durationMinutes:3});
  run(db,students[0],{action:'market-trade',roomId:market.id,symbol:'MVID',side:'buy',quantity:2},2000);
  const initialTick=db.rooms[0].game.market.lastTickAt;
  const end=run(db,teacher,{action:'finish-game',roomId:market.id},closeAt).room.liveGame;
  assert.equal(end.finishedAt,Math.min(closeAt,end.endAt));
  const {market:prices,portfolios}=db.rooms[0].game;
  assert.ok(prices.lastTickAt>initialTick && prices.lastTickAt<=end.finishedAt);
  assert.equal(end.rankings[0].value,portfolios[students[0].id].cash+2*prices.companies.find(c=>c.symbol==='MVID').price);
  assert.deepEqual(run(db,students[0],{action:'list'},300000).rooms[0].liveGame.rankings,end.rankings);
 }
});

test('personal rank stays separate from shared standings even with duplicate names',()=>{
 const db={rooms:[]},market=room(db,'Personal rank');
 run(db,teacher,{action:'set-game-mode',roomId:market.id,mode:'market'});
 const actors=students.slice(0,5).map(actor=>({...actor,name:'Alex'}));
 for(const actor of actors)run(db,actor,{action:'join',code:market.code});
 run(db,teacher,{action:'start-market',roomId:market.id,conditionMode:'auto',interestRatePercent:4,startingCash:1000000,durationMinutes:3});
 const view=actor=>run(db,actor,{action:'list'}).rooms[0].liveGame;
 const shared=view(teacher);
 assert.equal(shared.myRank,0);
 assert.deepEqual(actors.map(actor=>view(actor).myRank),[1,1,1,1,1]);
 assert.deepEqual(actors.map(actor=>view(actor).myIndex),[0,1,2,3,4]);
 for(const actor of actors)assert.deepEqual(view(actor).rankings,shared.rankings);
});

test('five teacher questions with a fifth choice, twelve participants, no duplicate seats or early answer leaks',()=>{
 const db={rooms:[]},quiz=room(db,'Investing principles'),roomId=quiz.id;
 for(const actor of students)for(let i=0;i<2;i++)run(db,actor,{action:'join',code:quiz.code});
 assert.equal(db.rooms[0].members.length,12);
 const questions=Array.from({length:5},(_,i)=>({
  prompt:'What is '+(i+1)+'% of 100 QAR?',points:100+i,explanation:'One percent of 100 is one.',
  choices:Array.from({length:5},(_,j)=>({title:(j+1)+' QAR',isCorrect:j===i}))
 }));
 const start={action:'start-game',roomId,questions,timerSeconds:30};
 assert.throws(()=>run(db,students[1],start));
 run(db,teacher,start);
 let now=1000,game;
 for(const [i,q] of questions.entries()){
  const current=run(db,students[0],{action:'list'},++now).rooms[0].liveGame;
  assert.equal(current.question.prompt,q.prompt);
  assert.equal(current.question.correctChoiceId,undefined);
  for(const actor of students)run(db,actor,{action:'answer',roomId,choiceId:'option-'+(i+1)},now+=100);
  game=run(db,teacher,{action:'next-question',roomId},++now).room.liveGame;
 }
 assert.equal(game.status,'finished');
 assert.equal(game.rankings.length,12);
 assert.ok(game.rankings[0].points>game.rankings[11].points);
});

test('bank points are validated and scored using the configured base',async()=>{
 const db={rooms:[]},quiz=room(db,'Bank'),roomId=quiz.id;
 const {curriculumCases}=await import('../public/curriculum.js');
 const item=curriculumCases[0];
 run(db,students[0],{action:'join',code:quiz.code});
 const start={action:'start-game',roomId,caseSlugs:[item.slug],timerSeconds:30};
 assert.throws(()=>run(db,teacher,{...start,bankPoints:-1}),/points/);
 run(db,teacher,{...start,bankPoints:400});
 const {room:answered}=run(db,students[0],{action:'answer',roomId,choiceId:item.content.choices.find(c=>c.isCorrect).id},16000);
 assert.equal(answered.liveGame.rankings[0].points,340);
});

test('a market invitation requires an account from the instant the room is created',()=>{
 const db={rooms:[]};
 const {room}=run(db,teacher,{action:'create',name:'Market lab',mode:'market'});
 assert.equal(run(db,guest,{action:'inspect',code:room.code}).invitation.mode,'market');
 assert.throws(()=>run(db,guest,{action:'join',code:room.code,name:'Guest'}),/Sign in/);
 assert.equal(run(db,students[0],{action:'join',code:room.code}).room.challengeMode,'market');
});
