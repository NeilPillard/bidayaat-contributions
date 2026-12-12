import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {curriculumCases} from '../public/curriculum.js';
import {createMarket,advanceMarket,executeTrade,setMarketCondition,marketConditions,marketRegime} from '../public/market-engine.js';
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
function roomFor(db,actor,id,teacher=false){const room=db.rooms.find(r=>r.id===id&&r.space===actor.space);if(!room)fail('Classroom not found.',404);room.members||=[];room.assignments||=[];if(teacher?room.ownerId!==actor.id:room.ownerId!==actor.id&&!room.members.some(m=>m.userId===actor.id))fail('You do not have access to this classroom.',403);return room;}
function assignmentFor(room,id){const a=room.assignments.find(a=>a.id===id);if(!a)fail('Assignment not found.',404);return a;}
function lessonFor(a){return a.custom||library.get(a.caseSlug);}
function safeLesson(lesson){const {attachment,...copy}=lesson;return {...copy,...(attachment?{attachment:{name:attachment.name,type:attachment.type}}:{})};}
function scoreRows(room,excludeCurrent=false){const totals=new Map();for(const member of room.members){totals.set(member.userId,{userId:member.userId,name:member.displayName,points:0,answered:0});}
 for(const [index,answers] of Object.entries(room.game?.answers||{})){if(excludeCurrent&&Number(index)===room.game.questionIndex)continue;for(const [userId,answer] of Object.entries(answers)){const row=totals.get(userId);if(row){row.points+=answer.points;row.answered++;}}}
 return [...totals.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));}
function memberMarketPortfolio(game,userId){return game.portfolios?.[userId]||{cash:game.startingCash,startingCash:game.startingCash,holdings:{},realized:0,trades:[]};}
function marketValue(market,portfolio){return market.companies.reduce((total,c)=>total+c.price*(portfolio.holdings[c.symbol]?.quantity||0),portfolio.cash);}
function marketRankings(room){const game=room.game;return room.members.filter(member=>game.portfolios?.[member.userId]).map(member=>{const portfolio=memberMarketPortfolio(game,member.userId),value=marketValue(game.market,portfolio);return{name:member.displayName,value,profitLoss:value-portfolio.startingCash,answered:portfolio.trades.length};}).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));}
function settleMarket(room,now){const game=room.game;if(game?.mode!=='market'||game.status!=='active')return;if(game.endAt<=now){game.market=advanceMarket(game.market,game.endAt);game.status='finished';game.finishedAt=game.endAt;}else game.market=advanceMarket(game.market,now);}
function publicMarketGame(room,actor,now){settleMarket(room,now);const game=room.game,teacher=room.ownerId===actor.id,portfolio=teacher?null:memberMarketPortfolio(game,actor.id),rankings=marketRankings(room);return{id:game.id,mode:'market',status:game.status,startedAt:game.startedAt,endAt:game.endAt,durationMinutes:game.durationMinutes,conditionMode:game.conditionMode,conditionLabel:marketConditions.find(c=>c.id===game.conditionMode)?.label||'Automatic',interestRatePercent:game.market.interestRatePercent,startingCash:game.startingCash,index:game.market.index,regime:marketRegime(game.market),companies:game.market.companies.map(c=>({symbol:c.symbol,name:c.name,sector:c.sector,price:c.price,bid:c.bid,ask:c.ask,changePercent:(c.price/c.referencePrice-1)*100,history:c.history.slice(-40)})),myPortfolio:portfolio?{cash:portfolio.cash,startingCash:portfolio.startingCash,totalValue:marketValue(game.market,portfolio),profitLoss:marketValue(game.market,portfolio)-portfolio.startingCash,holdings:portfolio.holdings,trades:portfolio.trades.slice(0,30)}:null,rankings,participantCount:room.members.length,isTeacher:teacher};}
function settleGame(room,now){const game=room.game;if(!game||game.status!=='question')return;
 const answers=game.answers?.[game.questionIndex]||{},allAnswered=room.members.length>0&&room.members.every(m=>answers[m.userId]);
 if(allAnswered||now>=game.deadline){game.status='revealed';game.revealedAt=now;}}
function publicGame(room,actor,now){const game=room.game;if(!game)return null;if(game.mode==='market')return publicMarketGame(room,actor,now);settleGame(room,now);
 const teacher=room.ownerId===actor.id,custom=game.questions?.[game.questionIndex],slug=game.caseSlugs?.[game.questionIndex],lesson=custom?null:library.get(slug),answers=game.answers?.[game.questionIndex]||{},choices=custom?.choices||lesson?.content?.choices||[];
 const currentAnswers=Object.values(answers),correctChoice=choices.find(choice=>choice.isCorrect===true);
 const score=scoreRows(room,game.status==='question'),myAnswer=answers[actor.id]||null;
 return {id:game.id,mode:'quiz',status:game.status,caseSlug:slug,questionIndex:game.questionIndex,totalQuestions:game.questions?.length||game.caseSlugs?.length||0,timerSeconds:game.timerSeconds,startedAt:game.startedAt,deadline:game.deadline,
 question:custom?{title:custom.prompt,prompt:custom.prompt,points:custom.points,exhibits:custom.exhibits||[],choices:choices.map(c=>({id:c.id,title:c.title,detail:''})),...(teacher||game.status!=='question'?{correctChoiceId:correctChoice?.id||null,explanation:custom.explanation||''}:{})}:lesson?{title:lesson.title,prompt:lesson.content?.prompt||lesson.title,choices:choices.map(c=>({id:c.id,title:c.title,detail:c.detail||''})),...(teacher||game.status!=='question'?{correctChoiceId:correctChoice?.id||null,explanation:correctChoice?.explanation||''}:{})}:null,
 answeredCount:currentAnswers.length,participantCount:room.members.length,myAnswer:myAnswer?{choiceId:myAnswer.choiceId,...(teacher||game.status!=='question'?{points:myAnswer.points,correct:myAnswer.correct}:{})}:null,
 rankings:score,topThree:game.status==='finished'?score.slice(0,3):[],isTeacher:teacher};}
function publicRoom(room,actor,now){const teacher=room.ownerId===actor.id;room.members||=[];room.assignments||=[];room.progress||={};room.challengeMode||='quiz';return {id:room.id,name:room.name,teacherName:room.teacherName,role:teacher?'teacher':'student',code:room.code,createdAt:room.createdAt,challengeMode:room.challengeMode,
 members:teacher?room.members:undefined,liveGame:publicGame(room,actor,now),assignments:room.assignments.filter(a=>teacher||a.published).map(a=>({...a,custom:undefined,lesson:{...safeLesson(lessonFor(a)),originalSlug:lessonFor(a).slug,slug:'classroom-'+room.id+'-'+a.id,is_published:a.published,classroom:true,classroomId:room.id,assignmentId:a.id}})),
 progress:teacher?room.progress:Object.fromEntries(Object.entries(room.progress).filter(([,p])=>p.userId===actor.id))};}
export function classroomCommand(db,actor,command,now=Date.now()) {
 if(!actor?.id||!actor.space)fail('Sign in to use classrooms.',401);
 db.rooms||=[];const action=command?.action;
 // Refresh only this authenticated member's name; private profile details never enter classrooms.
 if(!actor.isGuest)for(const room of db.rooms.filter(r=>r.space===actor.space)){if(room.ownerId===actor.id)room.teacherName=actor.name;const member=room.members.find(m=>m.userId===actor.id);if(member){member.displayName=actor.name;if(actor.email)member.email=actor.email;}}
 if(!action||action==='list')return {rooms:db.rooms.filter(r=>r.space===actor.space&&(r.ownerId===actor.id||r.members.some(m=>m.userId===actor.id))).map(r=>publicRoom(r,actor,now)),actor:{id:actor.id,name:actor.name},preview:actor.space!=='accounts',guest:Boolean(actor.isGuest)};
 if(action==='create'){
  if(actor.previewRole==='student')fail('Switch to the educator preview to create a classroom.',403);if(actor.isGuest)fail('Create an account to create a classroom.',401);
  const name=text(command.name,'a classroom name',2,100), code='BD'+randomBytes(5).toString('hex').toUpperCase();
  const room={id:randomUUID(),space:actor.space,name,ownerId:actor.id,teacherName:actor.name,code,createdAt:now,members:[],assignments:[],progress:{},challengeMode:'quiz',game:null};db.rooms.push(room);return{room:publicRoom(room,actor,now)};
 }
 if(action==='inspect'){
  const code=cleanCode(command.code);if(code.length<6||code.length>32)fail('Enter the classroom code your teacher shared.');
  const room=db.rooms.find(r=>r.space===actor.space&&cleanCode(r.code)===code);if(!room)fail('That classroom code was not found. Check it with your teacher.',404);
  return{invitation:{name:room.name,mode:room.game?.mode==='market'?'market':room.challengeMode||'quiz',active:room.game?.status==='active'}};
 }
 if(action==='set-game-mode'){
  const room=roomFor(db,actor,command.roomId,true),mode=command.mode;
  if(!['quiz','market'].includes(mode))fail('Choose a quiz or market competition.');
  if(room.game&&room.game.status!=='finished')fail('Finish the current game before changing its type.');
  if(mode==='market'&&room.members.some(member=>member.isGuest))fail('A market competition needs student accounts. Create a new classroom for account-based participants, or keep this room as a quiz.');
  room.challengeMode=mode;return{room:publicRoom(room,actor,now)};
 }
 if(action==='join'){
  const code=cleanCode(command.code);if(code.length<6||code.length>32)fail('Enter the classroom code your teacher shared.');
  const room=db.rooms.find(r=>r.space===actor.space&&cleanCode(r.code)===code);if(!room)fail('That classroom code was not found. Check it with your teacher.',404);
  if(room.ownerId===actor.id)fail('You own this classroom. Use a student account or student preview to test joining.');
  room.members||=[];if(room.game&&['question','revealed','active'].includes(room.game.status))fail('This classroom game has already started. Ask your teacher to invite you to the next game.',409);
  if(room.challengeMode==='market'&&actor.isGuest)fail('This Bidayaat Market competition requires a verified student account. Sign in with your email, then join again.',401);
  if(room.challengeMode==='market'&&!actor.email)fail('Sign in with a verified email account to join this Bidayaat Market competition.',401);
  if(actor.isGuest&&db.rooms.some(r=>r.members?.some(m=>m.userId===actor.id)&&r.id!==room.id))fail('Guest access is limited to one classroom. Create an account to join multiple classrooms.',403);
  if(!room.members.some(m=>m.userId===actor.id)){const displayName=actor.isGuest?text(command.name,'your name',1,80):text(actor.name,'your name',1,100);room.members.push({userId:actor.id,displayName,...(!actor.isGuest&&actor.email?{email:text(actor.email,'your verified account email',3,254)}:{}),joinedAt:now,isGuest:Boolean(actor.isGuest)});}
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='delete'){
  const room=roomFor(db,actor,command.roomId,true);
  const index=db.rooms.findIndex(item=>item.id===room.id&&item.space===actor.space);
  db.rooms.splice(index,1);
  return{deleted:true,roomId:room.id};
 }
 if(action==='start-game'){
  const room=roomFor(db,actor,command.roomId,true),caseSlugs=[...new Set(Array.isArray(command.caseSlugs)?command.caseSlugs:[])],rawQuestions=Array.isArray(command.questions)?command.questions:[];
  if(room.challengeMode==='market')fail('This classroom is set up for a Bidayaat Market competition. Choose market settings to start it.');
  if(Boolean(caseSlugs.length)===Boolean(rawQuestions.length))fail('Choose existing cases or create your own questions.');
  if(rawQuestions.length>30)fail('Add no more than thirty custom questions.');
  if(caseSlugs.some(slug=>!library.has(slug)))fail('One or more selected cases are unavailable.');
  const questions=rawQuestions.map((q,index)=>{
   const prompt=text(q?.prompt,`question ${index+1}`,5,500),points=Number(q?.points),choices=q?.choices;
   if(!Number.isInteger(points)||points<1||points>10000)fail(`Set question ${index+1} points between 1 and 10,000.`);
   if(!Array.isArray(choices)||choices.length<2||choices.length>5)fail(`Add between two and five options to question ${index+1}.`);
   const normalized=choices.map((choice,i)=>({id:`option-${i+1}`,title:text(choice?.title,`option ${i+1} for question ${index+1}`,1,200),isCorrect:choice?.isCorrect===true}));
   if(normalized.filter(choice=>choice.isCorrect).length!==1)fail(`Choose one correct option for question ${index+1}.`);
   const rawExhibits=Array.isArray(q.exhibits)?q.exhibits:[];if(rawExhibits.length>6)fail(`Use no more than six question materials on question ${index+1}.`);
   const exhibits=rawExhibits.map((exhibit,exhibitIndex)=>{const type=exhibit?.type;if(!['chart','table','market'].includes(type))fail(`Choose chart, table, or market data for material ${exhibitIndex+1}.`);const title=text(exhibit.title,`a title for material ${exhibitIndex+1}`,2,100),rows=exhibit.rows;if(!Array.isArray(rows)||rows.length<1||rows.length>12)fail(`Add one to twelve rows to material ${exhibitIndex+1}.`);if(type==='market'){return{type,title,rows:rows.map((row,rowIndex)=>{const company=text(row?.company,`company name in market row ${rowIndex+1}`,1,100),symbol=text(row?.symbol||'N/A',`symbol in market row ${rowIndex+1}`,1,12),price=Number(row?.price),changePercent=Number(row?.changePercent);if(String(row?.price??'').trim()===''||String(row?.changePercent??'').trim()===''||!Number.isFinite(price)||price<0||price>1e9||!Number.isFinite(changePercent)||Math.abs(changePercent)>10000)fail(`Enter valid price and percentage values in market row ${rowIndex+1}.`);return{company,symbol,price,changePercent};})};}
    if(rows.length<2)fail(`${type==='chart'?'A chart':'A table'} needs at least two rows.`);const unit=typeof exhibit.unit==='string'?exhibit.unit.trim().slice(0,24):'';return{type,title,...(type!=='market'?{unit}:{}),rows:rows.map((row,rowIndex)=>{const label=text(row?.label,`label in ${type} row ${rowIndex+1}`,1,80),value=Number(row?.value);if(String(row?.value??'').trim()===''||!Number.isFinite(value)||Math.abs(value)>1e9)fail(`Enter a valid number in ${type} row ${rowIndex+1}.`);return{label,value};})};});
   return{prompt,points,choices:normalized,explanation:typeof q.explanation==='string'?q.explanation.trim().slice(0,1000):'',exhibits};
  });
  const timerSeconds=Number(command.timerSeconds??10);if(!Number.isInteger(timerSeconds)||timerSeconds<5||timerSeconds>120)fail('Choose a timer from 5 to 120 seconds.');
  if(room.game&&room.game.status!=='finished')fail('Finish the current game before starting another one.');
  room.challengeMode='quiz';room.game={id:randomUUID(),mode:'quiz',status:'question',caseSlugs,questions:questions.length?questions:null,questionIndex:0,timerSeconds,startedAt:now,deadline:now+timerSeconds*1000,answers:{}};
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='start-market'){
  const room=roomFor(db,actor,command.roomId,true);if(room.challengeMode!=='market')fail('Choose market competition before setting it up.');
  if(room.members.length<1)fail('At least one student needs to join before the competition starts.');
  if(room.members.some(member=>member.isGuest))fail('Every market competition participant must use a verified student account.');
  if(room.game&&room.game.status!=='finished')fail('Finish the current game before starting another one.');
  const conditionMode=String(command.conditionMode||'auto');if(!marketConditions.some(c=>c.id===conditionMode))fail('Choose a valid market direction.');
  const interestRatePercent=Number(command.interestRatePercent),startingCash=Number(command.startingCash),durationMinutes=Number(command.durationMinutes);
  if(!Number.isFinite(interestRatePercent)||interestRatePercent<0||interestRatePercent>15||interestRatePercent%1!==0)fail('Choose an interest rate from 0% to 15%.');
  if(![500000,1000000,2500000,5000000].includes(startingCash))fail('Choose a starting balance from the available options.');
  if(![3,5,10,15,30].includes(durationMinutes))fail('Choose a duration from 3 to 30 minutes.');
  let market=setMarketCondition(createMarket(now),conditionMode);market.interestRatePercent=interestRatePercent;
  room.game={id:randomUUID(),mode:'market',status:'active',conditionMode,interestRatePercent,startingCash,durationMinutes,startedAt:now,endAt:now+durationMinutes*60_000,market,portfolios:Object.fromEntries(room.members.map(member=>[member.userId,{cash:startingCash,startingCash,holdings:{},realized:0,trades:[]}]))};
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='market-trade'){
  const room=roomFor(db,actor,command.roomId),game=room.game;if(room.ownerId===actor.id)fail('Teachers cannot trade in a student competition.',403);if(actor.isGuest)fail('Sign in with your verified student account to trade in this competition.',401);if(game?.mode!=='market')fail('There is no market competition in this classroom.',404);settleMarket(room,now);if(game.status!=='active')fail('The market competition has ended.');
  const portfolio=memberMarketPortfolio(game,actor.id);if(!game.portfolios?.[actor.id])fail('Join this classroom before the competition starts.');
  const current={...game.market,cash:portfolio.cash,startingCash:portfolio.startingCash,holdings:portfolio.holdings,realized:portfolio.realized,trades:portfolio.trades};
  const updated=executeTrade(current,{symbol:String(command.symbol||''),side:String(command.side||''),quantity:Number(command.quantity)},now);
  game.portfolios[actor.id]={cash:updated.cash,startingCash:portfolio.startingCash,holdings:updated.holdings,realized:updated.realized,trades:updated.trades};
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='answer'){
  const room=roomFor(db,actor,command.roomId),game=room.game;if(room.ownerId===actor.id)fail('Teachers cannot submit student answers.',403);if(!game)fail('There is no live game in this classroom.',404);
  settleGame(room,now);if(game.status!=='question')fail('This question is closed. Wait for the next one.',409);
  const choices=game.questions?.[game.questionIndex]?.choices||library.get(game.caseSlugs?.[game.questionIndex])?.content?.choices||[],choice=choices.find(c=>c.id===command.choiceId);if(!choice)fail('Choose one of the answers on screen.');
  game.answers[game.questionIndex]||={};if(game.answers[game.questionIndex][actor.id])fail('Your answer has already been recorded.',409);
  const remaining=Math.max(0,game.deadline-now),base=game.questions?.[game.questionIndex]?.points||1000,points=choice.isCorrect===true?Math.max(1,Math.round(base*(.5+remaining/(game.timerSeconds*1000)))):0;
  game.answers[game.questionIndex][actor.id]={choiceId:choice.id,correct:choice.isCorrect===true,points,answeredAt:now};settleGame(room,now);
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='next-question'){
  const room=roomFor(db,actor,command.roomId,true),game=room.game;if(!game||game.status!=='revealed')fail('Wait until the question has ended before continuing.');
  if(game.questionIndex+1>=(game.questions?.length||game.caseSlugs?.length||0)){game.status='finished';game.finishedAt=now;}
  else{game.questionIndex++;game.status='question';game.deadline=now+game.timerSeconds*1000;game.revealedAt=null;}
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='finish-game'){
  const room=roomFor(db,actor,command.roomId,true);if(!room.game)fail('There is no game to finish.',404);room.game.status='finished';room.game.finishedAt=now;return{room:publicRoom(room,actor,now)};
 }
 if(action==='reset-game'){
  const room=roomFor(db,actor,command.roomId,true);room.game=null;return{room:publicRoom(room,actor,now)};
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
