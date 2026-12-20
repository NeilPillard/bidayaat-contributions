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
