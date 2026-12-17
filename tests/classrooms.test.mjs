import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {classroomCommand,validateLesson,withClassroomStore} from '../lib/classrooms-store.mjs';
const teacher={id:'teacher-1',name:'Teacher One',space:'accounts'},student={id:'student-1',name:'Student One',space:'accounts'},stranger={id:'other',name:'Other person',space:'accounts'};
const input=()=>({title:'A careful first investment',level:3,content:{story:'You have 100 QAR and want to reduce dependence on any one company before investing.',prompt:'Which action reduces concentration?',skills:['Diversification'],facts:[['Budget','100 QAR'],['Goal','Reduce concentration']],choices:[{title:'Spread the investment',isCorrect:true,explanation:'Spreading across businesses reduces dependence on a single company.'},{title:'Put it all in one company',isCorrect:false,explanation:'A single company leaves the entire investment exposed to its business.'}],lesson:'Consider the underlying business exposures when spreading an investment.'}});
const create=(db)=>classroomCommand(db,teacher,{action:'create',name:'Year 12 Finance'}).room;
test('create, join, assign, attempt and teacher participation work end to end',()=>{
 const db={rooms:[]},room=create(db);assert.match(room.code,/^BD[A-F0-9]{10}$/);
 classroomCommand(db,student,{action:'join',code:room.code.toLowerCase()});classroomCommand(db,student,{action:'join',code:room.code});assert.equal(db.rooms[0].members.length,1);
 classroomCommand(db,teacher,{action:'assign',roomId:room.id,caseSlug:'enron-diversification'});
 const joined=classroomCommand(db,student,{action:'list'}).rooms[0],a=joined.assignments[0];assert.equal(a.lesson.learningLevel,1);assert.ok(a.lesson.slug.startsWith('classroom-'));assert.equal(joined.members,undefined);
 classroomCommand(db,student,{action:'start',roomId:room.id,assignmentId:a.id},100);
 const wrong=a.lesson.content.choices.find(c=>!c.isCorrect),right=a.lesson.content.choices.find(c=>c.isCorrect);
 assert.equal(classroomCommand(db,student,{action:'attempt',roomId:room.id,assignmentId:a.id,choiceId:wrong.id},200).progress.completed,false);
 const result=classroomCommand(db,student,{action:'attempt',roomId:room.id,assignmentId:a.id,choiceId:right.id},300);assert.equal(result.progress.completed,true);assert.equal(result.progress.attempts,2);
 const staff=classroomCommand(db,teacher,{action:'list'}).rooms[0];assert.equal(staff.members[0].displayName,'Student One');assert.equal(staff.progress[student.id+':'+a.id].completedAt,300);
});

test('guests join quiz and market classrooms by name, including after a game starts',()=>{
 const db={rooms:[]},first=create(db),market=classroomCommand(db,teacher,{action:'create',name:'Market class'}).room;
 classroomCommand(db,teacher,{action:'set-game-mode',roomId:market.id,mode:'market'});
 const guest={id:'guest-shared-browser',name:'',space:'accounts',isGuest:true};
 const joinedMarket=classroomCommand(db,guest,{action:'join',code:market.code,name:'Guest learner'},10).room;
 assert.equal(joinedMarket.role,'student');assert.equal(db.rooms.find(r=>r.id===market.id).members[0].isGuest,true);
 const quiz=classroomCommand(db,teacher,{action:'create',name:'Quiz class'}).room;
 classroomCommand(db,teacher,{action:'start-game',roomId:quiz.id,caseSlugs:['enron-diversification'],timerSeconds:30},20);
 const joinedLive=classroomCommand(db,guest,{action:'join',code:quiz.code,name:'Guest learner'},21).room;
 assert.equal(joinedLive.liveGame.status,'question');
 assert.equal(classroomCommand(db,guest,{action:'list'}).rooms.length,2);
 assert.throws(()=>classroomCommand(db,guest,{action:'market-trade',roomId:market.id,symbol:'QE',side:'buy',quantity:1}),/Sign in/);
});
test('drafts and attachments stay private; publishing exposes only safe file metadata',()=>{
 const db={rooms:[]},room=create(db);classroomCommand(db,student,{action:'join',code:room.code});
 const {assignmentId}=classroomCommand(db,teacher,{action:'save-case',roomId:room.id,lesson:input(),attachment:{name:'notes.txt',type:'text/plain',data:Buffer.from('Class notes').toString('base64')}});
 assert.equal(classroomCommand(db,student,{action:'list'}).rooms[0].assignments.length,0);
 assert.throws(()=>classroomCommand(db,student,{action:'start',roomId:room.id,assignmentId}));
 classroomCommand(db,teacher,{action:'publish',roomId:room.id,assignmentId,published:true});
 const a=classroomCommand(db,student,{action:'list'}).rooms[0].assignments[0];assert.equal(a.lesson.attachment.name,'notes.txt');assert.equal(a.lesson.attachment.data,undefined);
 assert.equal(Buffer.from(classroomCommand(db,student,{action:'attachment',roomId:room.id,assignmentId}).attachment.data,'base64').toString(),'Class notes');
});
test('cross-user editing, classroom enumeration and cross-preview joins are rejected',()=>{
 const db={rooms:[]},room=create(db);assert.deepEqual(classroomCommand(db,stranger,{action:'list'}).rooms,[]);
 assert.throws(()=>classroomCommand(db,stranger,{action:'assign',roomId:room.id,caseSlug:'apple-stock-split'}),/access/);
 assert.throws(()=>classroomCommand(db,stranger,{action:'attempt',roomId:room.id,assignmentId:'unknown',choiceId:'anything'}),/access/);
 assert.throws(()=>classroomCommand(db,{...student,space:'preview-123'},{action:'join',code:room.code}),/not found/);
 assert.throws(()=>classroomCommand(db,null,{action:'list'}),/Sign in/);
});
test('teacher edits cannot erase work after a student starts',()=>{
 const db={rooms:[]},room=create(db);classroomCommand(db,student,{action:'join',code:room.code});
 const {assignmentId}=classroomCommand(db,teacher,{action:'save-case',roomId:room.id,lesson:input()});classroomCommand(db,teacher,{action:'publish',roomId:room.id,assignmentId,published:true});classroomCommand(db,student,{action:'start',roomId:room.id,assignmentId});
 assert.throws(()=>classroomCommand(db,teacher,{action:'save-case',roomId:room.id,assignmentId,lesson:input()}),/new version/);
});
test('invalid lesson imports cannot publish malformed decisions or unsafe sources',()=>{
 for(const change of [c=>c.level=11,c=>c.content.choices.forEach(ch=>ch.isCorrect=true),c=>c.content.choices[0].explanation='',c=>c.content.sources=[{label:'Bad source',url:'javascript:alert(1)'}],c=>c.content.graph={labels:['a','b'],values:[1,NaN]}]){const c=input();change(c);assert.throws(()=>validateLesson(c));}
 const c=validateLesson(input());assert.equal(c.content.choices[0].isCorrect,true);assert.equal(c.is_published,false);
});
test('server records persist across requests and concurrent joins do not lose students',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'bidayaat-classrooms-')),file=path.join(dir,'classrooms.json');
 try{const {room}=await withClassroomStore(file,db=>classroomCommand(db,teacher,{action:'create',name:'Saved class'}));await Promise.all(Array.from({length:50},(_,i)=>withClassroomStore(file,db=>classroomCommand(db,{...student,id:'student-'+i},{action:'join',code:room.code}))));const stored=JSON.parse(await readFile(file,'utf8'));assert.equal(stored.rooms[0].members.length,50);const list=await withClassroomStore(file,db=>classroomCommand(db,teacher,{action:'list'}));assert.equal(list.rooms[0].members.length,50);}finally{await rm(dir,{recursive:true,force:true});}
});

test('teacher form preserves imported options and validates the selected right answer',async()=>{
 const {classroomLessonFromFields}=await import('../public/classroom-form.js');
 const fields={title:'A complete imported decision',level:'6',skills:'Allocation, Risk',story:'A portfolio has several positions with different business exposures.',prompt:'Which action addresses concentration?',facts:'Budget | 100 QAR\nGoal | Reduce concentration',option0:'Buy one company',explanation0:'One company concentrates all the money in one business.',option1:'Spread across businesses',explanation1:'Different businesses reduce dependence on one company.',option2:'Choose by ticker length',explanation2:'Ticker length does not establish business diversification.',correct:'1',lesson:'Examine the businesses and the size of each portfolio exposure.',chartLabels:'First, Second',chartValues:'60, 40',chartTitle:'Allocation',chartUnit:'QAR'};
 const output=classroomLessonFromFields(fields,{sources:[{label:'Investor guide',url:'https://www.investor.gov/'}],graph:{kind:'line'}});
 assert.equal(output.content.choices.length,3);assert.equal(output.content.choices[1].isCorrect,true);assert.equal(output.level,6);assert.equal(output.content.sources.length,1);assert.equal(output.content.graph.kind,'line');assert.equal(validateLesson(output).content.choices.length,3);
});

test('local request origin uses the incoming host rather than Next internal localhost URL',async()=>{
 const {hasSameRequestOrigin}=await import('../lib/request-origin.mjs');
 const request=(origin,host)=>({url:'http://localhost:4173/api/classrooms/',headers:new Headers({origin,host})});
 assert.equal(hasSameRequestOrigin(request('http://127.0.0.1:4173','127.0.0.1:4173')),true);
 assert.equal(hasSameRequestOrigin(request('http://localhost:4173','localhost:4173')),true);
 assert.equal(hasSameRequestOrigin(request('https://elsewhere.example','127.0.0.1:4173')),false);
 assert.equal(hasSameRequestOrigin(request('null','127.0.0.1:4173')),false);
});

test('teacher facts use separate label/value fields and ignore empty optional rows',async()=>{
 const {classroomLessonFromFields}=await import('../public/classroom-form.js');
 const result=classroomLessonFromFields({factLabel0:'Budget',factValue0:'100 QAR',factLabel1:'',factValue1:'',factLabel2:'Goal',factValue2:'Reduce concentration'});
 assert.deepEqual(result.content.facts,[['Budget','100 QAR'],['Goal','Reduce concentration']]);
});
