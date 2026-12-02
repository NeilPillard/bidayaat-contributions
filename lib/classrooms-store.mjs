import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {curriculumCases} from '../public/curriculum.js';
const library=new Map(curriculumCases.map(c=>[c.slug,c]));
export class ClassroomError extends Error {constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status)=>{throw new ClassroomError(message,status);};
const text=(v,name,min=1,max=2400)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(`Enter ${name} (${min}–${max} characters).`);return v.trim();};
export function validateLesson(input) {
 if(!input||typeof input!=='object')fail('Choose a valid case-study file.');
 const source=input.content||input, level=Number(input.learningLevel||input.level);
 if(!Number.isInteger(level)||level<1||level>10)fail('Choose a level from 1 to 10.');
 const choices=source.choices;
 if(!Array.isArray(choices)||choices.length<2||choices.length>5)fail('Add between two and five decision options.');
 if(choices.filter(c=>c.isCorrect===true).length!==1)fail('Mark exactly one option as the correct decision.');
 const skills=(source.skills||[]).map(v=>text(v,'a skill',1,80));if(skills.length<1||skills.length>6)fail('Add one to six skills.');
 const facts=(source.facts||[]).map(pair=>{if(!Array.isArray(pair)||pair.length!==2)fail('Facts need a label and a value.');return[text(pair[0],'a fact label',1,100),text(pair[1],'a fact value',1,500)];});
 if(facts.length<1||facts.length>12)fail('Add one to twelve useful facts.');
 const lesson={slug:input.slug?.startsWith('class-')?input.slug:`class-${randomUUID()}`,title:text(input.title,'a case title',2,120),topic:skills[0],learningLevel:level,difficulty:level<4?'beginner':level<7?'intermediate':'advanced',order_index:1,is_published:false,classroom:true,
 content:{kind:'historical',scenarioType:'practice',company:text(source.company||'Classroom case','a company or context',1,100),year:'Teacher-created case',minutes:Math.max(1,Math.min(30,Number(source.minutes)||5)),story:text(source.story,'the situation',20,5000),prompt:text(source.prompt,'the decision question',5,300),skills,facts,
 choices:choices.map((c,i)=>({id:`option-${i+1}`,title:text(c.title,'an option',1,180),detail:String(c.detail||'').slice(0,300),isCorrect:c.isCorrect===true,explanation:text(c.explanation,'each answer explanation',15,2400)})),lesson:text(source.lesson,'a takeaway',15,1500),sources:[]}};
 if(source.sources){if(!Array.isArray(source.sources)||source.sources.length>10)fail('Use at most ten sources.');lesson.content.sources=source.sources.map(s=>{let u;try{u=new URL(s.url);}catch{fail('Use a valid https source URL.');}if(u.protocol!=='https:')fail('Source links must use https.');return{label:text(s.label,'a source name',1,160),url:u.href};});}
 if(source.graph){const g=source.graph;if(!Array.isArray(g.labels)||!Array.isArray(g.values)||g.labels.length<2||g.labels.length>20||g.labels.length!==g.values.length||!g.values.every(Number.isFinite))fail('Chart labels and values must match (2–20 numbers).');lesson.content.graph={kind:g.kind==='line'?'line':'bar',title:text(g.title||'Case figures','a chart title',1,100),unit:text(g.unit||'QAR','chart units',1,80),labels:g.labels.map(v=>text(v,'a chart label',1,60)),values:g.values,note:'Figures supplied by your teacher.',read:'Read these figures alongside the case facts.'};}
 return lesson;
}
const cleanCode=v=>String(v||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
function roomFor(db,actor,id,teacher=false){const room=db.rooms.find(r=>r.id===id&&r.space===actor.space);if(!room)fail('Classroom not found.',404);if(teacher?room.ownerId!==actor.id:room.ownerId!==actor.id&&!room.members.some(m=>m.userId===actor.id))fail('You do not have access to this classroom.',403);return room;}
function assignmentFor(room,id){const a=room.assignments.find(a=>a.id===id);if(!a)fail('Assignment not found.',404);return a;}
function lessonFor(a){return a.custom||library.get(a.caseSlug);}
function safeLesson(lesson){const {attachment,...copy}=lesson;return {...copy,...(attachment?{attachment:{name:attachment.name,type:attachment.type}}:{})};}
function publicRoom(room,actor){const teacher=room.ownerId===actor.id;return {id:room.id,name:room.name,teacherName:room.teacherName,role:teacher?'teacher':'student',code:room.code,createdAt:room.createdAt,
 members:teacher?room.members:undefined,assignments:room.assignments.filter(a=>teacher||a.published).map(a=>({...a,custom:undefined,lesson:{...safeLesson(lessonFor(a)),originalSlug:lessonFor(a).slug,slug:'classroom-'+room.id+'-'+a.id,is_published:a.published,classroom:true,classroomId:room.id,assignmentId:a.id}})),
 progress:teacher?room.progress:Object.fromEntries(Object.entries(room.progress).filter(([,p])=>p.userId===actor.id))};}
export function classroomCommand(db,actor,command,now=Date.now()) {
 if(!actor?.id||!actor.space)fail('Sign in to use classrooms.',401);
 db.rooms||=[];const action=command?.action;
 // Refresh only this authenticated member's name; private profile details never enter classrooms.
 for(const room of db.rooms.filter(r=>r.space===actor.space)){if(room.ownerId===actor.id)room.teacherName=actor.name;const member=room.members.find(m=>m.userId===actor.id);if(member)member.displayName=actor.name;}
 if(!action||action==='list')return {rooms:db.rooms.filter(r=>r.space===actor.space&&(r.ownerId===actor.id||r.members.some(m=>m.userId===actor.id))).map(r=>publicRoom(r,actor)),actor:{id:actor.id,name:actor.name},preview:actor.space!=='accounts'};
 if(action==='create'){
  if(actor.previewRole==='student')fail('Switch to the educator preview to create a classroom.',403);
  const name=text(command.name,'a classroom name',2,100), code='BD'+randomBytes(5).toString('hex').toUpperCase();
  const room={id:randomUUID(),space:actor.space,name,ownerId:actor.id,teacherName:actor.name,code,createdAt:now,members:[],assignments:[],progress:{}};db.rooms.push(room);return{room:publicRoom(room,actor)};
 }
 if(action==='join'){
  const code=cleanCode(command.code);if(code.length<6||code.length>32)fail('Enter the classroom code your teacher shared.');
  const room=db.rooms.find(r=>r.space===actor.space&&cleanCode(r.code)===code);if(!room)fail('That classroom code was not found. Check it with your teacher.',404);
  if(room.ownerId===actor.id)fail('You own this classroom. Use a student account or student preview to test joining.');
  if(!room.members.some(m=>m.userId===actor.id))room.members.push({userId:actor.id,displayName:actor.name,joinedAt:now});return{room:publicRoom(room,actor)};
 }
 if(action==='assign'){
  const room=roomFor(db,actor,command.roomId,true);if(!library.has(command.caseSlug))fail('Choose a case from the library.');
  if(room.assignments.some(a=>a.caseSlug===command.caseSlug))fail('That case is already assigned.');
  room.assignments.push({id:randomUUID(),caseSlug:command.caseSlug,published:true,createdAt:now});return{room:publicRoom(room,actor)};
 }
 if(action==='save-case'){
  const room=roomFor(db,actor,command.roomId,true),lesson=validateLesson(command.lesson);
  if(command.attachment){const a=command.attachment;if(!['application/pdf','text/plain'].includes(a.type)||typeof a.data!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(a.data)||a.data.length>2800000)fail('Attach a PDF or text file under 2 MB.');lesson.attachment={name:text(a.name,'a filename',1,120),type:a.type,data:a.data};}
  let a=command.assignmentId?assignmentFor(room,command.assignmentId):null;
  if(a&&!a.custom)fail('Library cases cannot be edited. Create your own version instead.');
  if(a&&Object.values(room.progress).some(p=>p.assignmentId===a.id))fail('Students have already started this case. Create a new version to preserve their work.');
  if(a){lesson.slug=a.custom.slug;lesson.attachment||=a.custom.attachment;a.custom=lesson;}else{a={id:randomUUID(),custom:lesson,published:false,createdAt:now};room.assignments.push(a);}
  return{room:publicRoom(room,actor),assignmentId:a.id};
 }
 if(action==='publish'){
  const room=roomFor(db,actor,command.roomId,true),a=assignmentFor(room,command.assignmentId);a.published=command.published===true;return{room:publicRoom(room,actor)};
 }
 if(action==='start'||action==='attempt'){
  const room=roomFor(db,actor,command.roomId);if(room.ownerId===actor.id)fail('Teacher previews do not count as student participation.');
  const a=assignmentFor(room,command.assignmentId);if(!a.published)fail('This case is no longer assigned.',404);
  const key=actor.id+':'+a.id,prev=room.progress[key];const record=prev||{userId:actor.id,assignmentId:a.id,startedAt:now,attempts:0,completed:false};
  if(action==='attempt'){
   const choice=lessonFor(a).content.choices.find(c=>c.id===command.choiceId);if(!choice)fail('Choose an option from this case.');
   if(record.completed)return {progress:record};
   record.attempts++;record.selectedChoice=choice.id;record.completed||=choice.isCorrect===true;if(record.completed)record.completedAt||=now;
  }
  record.updatedAt=now;room.progress[key]=record;return{progress:record};
 }
 if(action==='attachment'){
  const room=roomFor(db,actor,command.roomId),a=assignmentFor(room,command.assignmentId);if(!a.published&&room.ownerId!==actor.id)fail('This case is not assigned.',404);
  if(!a.custom?.attachment)fail('No attachment is available.',404);return{attachment:a.custom.attachment};
 }
 fail('Unknown classroom action.');
}
const locks=new Map();
export async function withClassroomStore(file,operation){
 const previous=locks.get(file)||Promise.resolve();let release;const pending=new Promise(r=>{release=r;});locks.set(file,pending);await previous;
 try{let db;try{db=JSON.parse(await readFile(file,'utf8'));if(!Array.isArray(db.rooms))throw new Error('Invalid classroom data.');}catch(error){if(error.code!=='ENOENT')throw error;db={version:1,rooms:[]};}
 const result=await operation(db);await mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';await writeFile(temp,JSON.stringify(db),{mode:0o600});await rename(temp,file);return result;
 }finally{release();if(locks.get(file)===pending)locks.delete(file);}
}
