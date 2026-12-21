import {quizBackup} from './quiz-backup.mjs';
import {scenarios,scenarioMarket,measure,advanceScenario,reflection} from './scenario.mjs';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {curriculumCases} from '../public/curriculum.js';
import {marketCompanies,advanceMarket,executeTrade,marketRegime} from '../public/market-engine.js';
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
function rank(rows,key){
 let place=0;
 rows.forEach((row,i)=>{if(!i||row[key]!==rows[i-1][key])place=i+1;row.rank=place;});
 return rows;
}
function diagnostics(game,id){
 const topics=new Map();let correct=0,elapsed=0,submitted=0,total=0;
 for(let i=game.first?.[id]??0;i<=game.questionIndex;i++){
  if(i===game.questionIndex&&game.finishedAt<game.opensAt)break;
  const answer=game.answers[i]?.[id],topic=game.questions?.[i]?.topic||library.get(game.caseSlugs[i])?.topic||'Custom questions';
  total++;
  const item=topics.get(topic)||{topic,count:0,right:0};
  item.count++;
  if(answer){submitted++;elapsed+=answer.elapsed||0;if(answer.correct){correct++;item.right++;}}
  topics.set(topic,item);
 }
 const sorted=[...topics.values()].sort((a,b)=>b.right/b.count-a.right/a.count);
 return {correct,total,accuracy:total?Math.round(100*correct/total):0,average:submitted?Number((elapsed/submitted/1000).toFixed(2)):null,strongest:sorted.find(x=>x.right)?.topic,review:sorted.reverse().find(x=>x.right<x.count)?.topic};
}
function namedMembers(members){
 const used=new Set(),counts=new Map();
 return members.map(({userId,displayName})=>{
  const key=displayName.trim().toLowerCase();
  let name=displayName,n=counts.get(key)||1;
  while(used.has(name.trim().toLowerCase()))name=displayName+' ('+(++n)+')';
  counts.set(key,n);used.add(name.trim().toLowerCase());
  return {userId,displayName:name};
 });
}
function participants(room){
 const game=room.game;
 const members=game.roster||room.members;
 if(game.mode==='market'||game.status!=='finished')return members;
 return members.filter(m=>(game.first?.[m.userId]||0)<=game.questionIndex);
}
function scoreRows(room,excludeCurrent=false){const totals=new Map();for(const member of participants(room)){totals.set(member.userId,{userId:member.userId,name:member.displayName,points:0,answered:0});}
 for(const [index,answers] of Object.entries(room.game?.answers||{})){if(excludeCurrent&&Number(index)===room.game.questionIndex)continue;for(const [userId,answer] of Object.entries(answers)){const row=totals.get(userId);if(row){row.points+=answer.points;row.answered++;}}}
 const rows=rank([...totals.values()].sort((a,b)=>b.points-a.points),'points');
 if(room.game.status==='finished')for(const row of rows)if(!row.answered)row.rank=null;
 return rows;
}
function memberMarketPortfolio(game,userId){return game.portfolios?.[userId]||{cash:game.startingCash,startingCash:game.startingCash,holdings:{},realized:0,trades:[]};}
function marketValue(market,portfolio){return market.companies.reduce((total,c)=>total+c.price*(portfolio.holdings[c.symbol]?.quantity||0),portfolio.cash);}
function marketRankings(room,viewer){
 const game=room.game,rows=[];
 const prices=new Map(game.market.companies.map(c=>[c.symbol,c.price]));
 for(const member of participants(room)){
  const userId=member.userId,portfolio=game.portfolios?.[userId];
  if(!portfolio)continue;
  let value=portfolio.cash;
  for(const symbol of Object.keys(portfolio.holdings)){
   const price=prices.get(symbol);
   if(price!==undefined)value+=price*portfolio.holdings[symbol].quantity;
  }
  rows.push({userId,isMe:userId===viewer,name:member.displayName,value,profitLoss:value-portfolio.startingCash,answered:portfolio.trades.length});
 }
 return rank(rows.sort((a,b)=>b.value-a.value),'value');
}
function settleMarket(room,now){const game=room.game;if(game?.mode!=='market'||game.status!=='active'||game.pausedAt!=null)return;if(game.engine===2){
 advanceScenario(game,now);
 if(now>=game.endAt){game.status='finished';game.finishedAt=game.endAt;}
 return;
 }if(game.endAt<=now){game.market=advanceMarket(game.market,game.endAt);game.status='finished';game.finishedAt=game.endAt;}else game.market=advanceMarket(game.market,now);}
function publicMarketGame(room,actor,now){settleMarket(room,now);const game=room.game,teacher=room.ownerId===actor.id,portfolio=game.portfolios?.[actor.id],rows=marketRankings(room,actor.id),rankings=rows.map(({name,value,profitLoss,answered,rank})=>({name,value,profitLoss,answered,rank}));return{id:game.id,mode:'market',serverNow:now,pausedAt:game.pausedAt??null,
 ...(teacher?{strategies:rows.map(({userId,name,value,rank})=>{
   const p=game.portfolios[userId],stats=reflection(game.market,p);
   return {name,value,rank,sectors:stats.sectors,effectiveSectors:stats.effectiveSectors,drawdown:stats.drawdown,cash:p.cash,
    positions:Object.entries(p.holdings).filter(([,h])=>h.quantity>0).map(([symbol,h])=>({symbol,quantity:h.quantity}))};
 })}:{}),tick:game.market.tick,objective:game.objective,events:game.market.events?.slice(0,3),analysis:portfolio&&game.status==='finished'?reflection(game.market,portfolio):null,status:game.status,startedAt:game.startedAt,endAt:game.endAt,finishedAt:game.finishedAt,durationMinutes:game.durationMinutes,conditionMode:game.conditionMode,conditionLabel:scenarios[game.conditionMode]?.[0]||'Automatic',interestRatePercent:game.market.interestRatePercent,startingCash:game.startingCash,index:game.market.index,regime:marketRegime(game.market),companies:game.market.companies.map(c=>({symbol:c.symbol,name:c.name,sector:c.sector,price:c.price,bid:c.bid,ask:c.ask,changePercent:(c.price/c.referencePrice-1)*100,history:c.history.slice(-40)})),myPortfolio:portfolio?{sequence:portfolio.sequence||0,cash:portfolio.cash,startingCash:portfolio.startingCash,totalValue:marketValue(game.market,portfolio),profitLoss:marketValue(game.market,portfolio)-portfolio.startingCash,holdings:portfolio.holdings,trades:portfolio.trades.slice(0,30)}:null,myIndex:rows.findIndex(row=>row.isMe),myRank:rows.find(row=>row.isMe)?.rank||0,rankings,participantCount:rankings.length,isTeacher:teacher};}
function settleGame(room,now){const game=room.game;if(game?.status==='countdown'&&now>=game.opensAt)game.status='question';
 if(!game||game.status!=='question')return;
 const answers=game.answers?.[game.questionIndex]||{},allAnswered=participants(room).some(m=>(game.first?.[m.userId]||0)<=game.questionIndex)&&participants(room).every(m=>answers[m.userId]||(game.first?.[m.userId]||0)>game.questionIndex);
 if(allAnswered||now>=game.deadline){game.status=game.manual?'locked':'revealed';game.revealedAt=now;}}
function publicGame(room,actor,now){const game=room.game;if(!game)return null;if(game.mode==='market')return publicMarketGame(room,actor,now);settleGame(room,now);
 const teacher=room.ownerId===actor.id,custom=game.questions?.[game.questionIndex],slug=game.caseSlugs?.[game.questionIndex],lesson=custom?null:library.get(slug),answers=game.answers?.[game.questionIndex]||{},choices=custom?.choices||lesson?.content?.choices||[];
 const currentAnswers=Object.values(answers),correctChoice=choices.find(choice=>choice.isCorrect===true);
 const visible=['revealed','finished'].includes(game.status);
 const prior=scoreRows(room,true),places=new Map(prior.map(x=>[x.userId,x.rank])),score=visible?scoreRows(room):prior,myAnswer=answers[actor.id]||null;
 for(const row of score){row.isMe=row.userId===actor.id;row.delta=visible&&row.rank&&places.get(row.userId)?places.get(row.userId)-row.rank:0;}
 const self=score.find(r=>r.isMe);
 for(const row of score)row.userId=undefined;
 const extra=game.status==='finished'?diagnostics(game,actor.id):null;
 return {id:game.id,mode:'quiz',serverNow:now,opensAt:game.opensAt,needsCheckIn:!teacher&&!self&&game.status!=='finished',late:(game.first?.[actor.id]||0)>game.questionIndex,summary:teacher||!self?null:extra,status:game.status,caseSlug:slug,questionIndex:game.questionIndex,totalQuestions:game.questions?.length||game.caseSlugs?.length||0,timerSeconds:game.timerSeconds,startedAt:game.startedAt,deadline:game.deadline,
 question:game.status==='countdown'?null:custom?{title:custom.prompt,prompt:custom.prompt,points:custom.points,exhibits:custom.exhibits||[],choices:choices.map(c=>({id:c.id,title:c.title,detail:''})),...(teacher||visible?{correctChoiceId:correctChoice?.id||null,explanation:custom.explanation||''}:{})}:lesson?{points:game.bankPoints||1000,title:lesson.title,prompt:lesson.content?.prompt||lesson.title,choices:choices.map(c=>({id:c.id,title:c.title,detail:c.detail||''})),...(teacher||visible?{correctChoiceId:correctChoice?.id||null,explanation:correctChoice?.explanation||''}:{})}:null,
 eligibleCount:participants(room).filter(m=>(game.first?.[m.userId]||0)<=game.questionIndex).length,
 ...(teacher&&visible?{distribution:choices.map(c=>currentAnswers.filter(a=>a.choiceId===c.id).length),
 revisit:currentAnswers.length===0||currentAnswers.filter(a=>a.correct).length/currentAnswers.length<.7}:{}),
 answeredCount:currentAnswers.length,participantCount:participants(room).length,myAnswer:myAnswer?{choiceId:myAnswer.choiceId,...(teacher||visible?{points:myAnswer.points,correct:myAnswer.correct,accuracy:myAnswer.accuracy,speed:myAnswer.speed}:{})}:null,
 myRank:self?.rank||0,delta:self?.delta||0,rankings:score,topThree:game.status==='finished'?score.filter(r=>r.rank<=3&&r.points>0&&r.answered):[],isTeacher:teacher};}
function questionReport(room){
 const game=room.game;
 const count=game.questionIndex+(game.finishedAt<game.opensAt?0:1);
 return Array.from({length:count},(_,i)=>{
  const lesson=library.get(game.caseSlugs[i]);
  const question=game.questions?.[i]||lesson?.content;
  const answers=Object.values(game.answers[i]||{});
  const eligible=participants(room).filter(m=>(game.first?.[m.userId]||0)<=i).length;
  return {prompt:question?.prompt||lesson?.title||'Question '+(i+1),topic:question?.topic||lesson?.topic||'Custom questions',
   eligible,skipped:eligible-answers.length,correct:answers.filter(a=>a.correct).length,
   mean:answers.length?Number((answers.reduce((n,a)=>n+a.elapsed,0)/answers.length/1000).toFixed(2)):null,
   counts:(question?.choices||[]).map(c=>answers.filter(a=>a.choiceId===c.id).length)};
 });
}
function archive(room,now){
 const g=room.game;
 if(!g||g.status!=='finished'||room.results?.[0]?.id===g.id)return;
 g.roster??=namedMembers(room.members);
 const rows=g.mode==='market'?marketRankings(room,null):scoreRows(room);
 room.results=[{id:g.id,mode:g.mode,questions:g.mode==='quiz'?questionReport(room):undefined,finishedAt:g.finishedAt,rows:rows.map(r=>({name:r.name,rank:r.rank,score:r.points??r.value,...(g.mode==='market'?reflection(g.market,g.portfolios[r.userId]):diagnostics(g,r.userId))}))},...(room.results||[])].slice(0,20);
}
function publicRoom(room,actor,now){settleMarket(room,now);archive(room,now);const teacher=room.ownerId===actor.id;room.members||=[];room.assignments||=[];room.progress||={};room.challengeMode||='quiz';return {id:room.id,name:room.name,teacherName:room.teacherName,role:teacher?'teacher':'student',code:room.code,createdAt:room.createdAt,challengeMode:room.challengeMode,memberCount:room.members.length,
 ready:room.members.some(m=>m.userId===actor.id&&m.ready===true),results:teacher?room.results:undefined,
 members:teacher?namedMembers(room.members).map((m,i)=>({...m,joinedAt:room.members[i].joinedAt,isGuest:room.members[i].isGuest,ready:!!room.members[i].ready})):undefined,liveGame:publicGame(room,actor,now),assignments:room.assignments.filter(a=>teacher||a.published).map(a=>({...a,custom:undefined,lesson:{...safeLesson(lessonFor(a)),originalSlug:lessonFor(a).slug,slug:'classroom-'+room.id+'-'+a.id,is_published:a.published,classroom:true,classroomId:room.id,assignmentId:a.id}})),
 progress:teacher?room.progress:Object.fromEntries(Object.entries(room.progress).filter(([,p])=>p.userId===actor.id))};}
export function classroomCommand(db,actor,command,now=Date.now()) {
 if(!actor?.id||!actor.space)fail('Sign in to use classrooms.',401);
 db.rooms||=[];const action=command?.action;
 if(action==='save-quiz-copy'||action==='load-quiz-copy'){
  const room=roomFor(db,actor,command.roomId,true);
  if(action==='load-quiz-copy')return {backup:room.quizBackup??null};
  if(room.game)fail('Return to the waiting room before saving.',409);
  const revision=room.quizBackup?.revision??0;
  if(command.revision!==revision)fail('Another copy exists. Save your local quiz as a template, then open the account copy.',409);
  let draft;
  try{draft=quizBackup(command.draft);}catch{fail('Check your draft size, timer and question fields.');}
  room.quizBackup={draft,revision:revision+1,savedAt:now};
  return {revision:revision+1,savedAt:now};
 }
 // Refresh only this authenticated member's name; private profile details never enter classrooms.
 if(!actor.isGuest)for(const room of db.rooms.filter(r=>r.space===actor.space)){if(room.ownerId===actor.id)room.teacherName=actor.name;const member=room.members.find(m=>m.userId===actor.id);if(member)member.displayName=actor.name;}
 if(!action||action==='list')return {rooms:db.rooms.filter(r=>r.space===actor.space&&(r.ownerId===actor.id||r.members.some(m=>m.userId===actor.id))).map(r=>publicRoom(r,actor,now)),actor:{id:actor.id,name:actor.name},preview:actor.space!=='accounts',guest:Boolean(actor.isGuest)};
 if(action==='create'){
  if(actor.previewRole==='student')fail('Switch to the educator preview to create a classroom.',403);if(actor.isGuest)fail('Create an account to create a classroom.',401);
  const mode=command.mode??'quiz';
  if(!['quiz','market'].includes(mode))fail('Choose a quiz or market competition.');
  const name=text(command.name,'a classroom name',2,100), code='BD'+randomBytes(5).toString('hex').toUpperCase();
  const room={id:randomUUID(),space:actor.space,name,ownerId:actor.id,teacherName:actor.name,code,createdAt:now,members:[],assignments:[],progress:{},challengeMode:mode,game:null};db.rooms.push(room);return{room:publicRoom(room,actor,now)};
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
  room.challengeMode=mode;return{room:publicRoom(room,actor,now)};
 }
 if(['rename-room','rotate-invite','mark-away'].includes(action)){
  const room=roomFor(db,actor,command.roomId,true);
  if(room.game)fail('Return to the waiting room first.',409);
  if(action==='rename-room')room.name=text(command.name,'a classroom name',2,100);
  if(action==='rotate-invite')room.code='BD'+randomBytes(5).toString('hex').toUpperCase();
  if(action==='mark-away'){
   room.checkInRequired=true;
   const member=room.members.find(m=>m.userId===command.memberId);
   if(!member)fail('Student not found in this classroom.',404);
   member.ready=false;
  }
  return {room:publicRoom(room,actor,now)};
 }
 if(action==='ready'){
  const room=roomFor(db,actor,command.roomId);
  const member=room.members.find(m=>m.userId===actor.id);
  if(!member)fail('Only students can check in.',403);
  if(room.game)fail('The activity already started. Use the classroom code to join.');
  member.ready=true;
  return {room:publicRoom(room,actor,now)};
 }
 if(['finish-game','reset-game','next-question','reveal'].includes(action)&&command.gameId!==undefined){
  const game=roomFor(db,actor,command.roomId,true).game;
  if(!game||game.id!==command.gameId||command.index!=null&&command.index!==game.questionIndex)fail('Activity changed. Refresh before continuing.',409);
 }
 if(action==='join'){
  const code=cleanCode(command.code);if(code.length<6||code.length>32)fail('Enter the classroom code your teacher shared.');
  const room=db.rooms.find(r=>r.space===actor.space&&cleanCode(r.code)===code);if(!room)fail('That classroom code was not found. Check it with your teacher.',404);
  if(actor.isGuest&&(room.challengeMode==='market'||room.game?.mode==='market'))fail('Sign in with your email to join this market competition.',401);
  if(room.ownerId===actor.id)fail('You own this classroom. Use a student account or student preview to test joining.');
  room.members||=[];
  if(!room.members.some(m=>m.userId===actor.id)){const displayName=actor.isGuest?text(command.name,'your name',1,80):text(actor.name,'your name',1,100);
   room.members.push({userId:actor.id,displayName,joinedAt:now,isGuest:Boolean(actor.isGuest)});
  }
  const member=room.members.find(m=>m.userId===actor.id);
  const game=room.game;
  if(!game)member.ready=true;
  if(game?.mode==='quiz'&&game.status!=='finished'&&game.roster&&!game.roster.some(m=>m.userId===actor.id)){
   settleGame(room,now);
   if(game.manual)game.first[actor.id]=game.questionIndex+(game.status==='countdown'?0:1);
   game.roster=namedMembers([...game.roster,member]);
  }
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
  const bankPoints=Number(command.bankPoints??1000);
  if(!Number.isInteger(bankPoints)||bankPoints<1||bankPoints>10000)fail('Choose between 1 and 10,000 points.');
  const questions=rawQuestions.map((q,index)=>{
   const prompt=text(q?.prompt,`question ${index+1}`,5,500),points=Number(q?.points),choices=q?.choices;
   if(!Number.isInteger(points)||points<1||points>10000)fail(`Set question ${index+1} points between 1 and 10,000.`);
   if(!Array.isArray(choices)||choices.length<2||choices.length>5)fail(`Add between two and five options to question ${index+1}.`);
   const normalized=choices.map((choice,i)=>({id:`option-${i+1}`,title:text(choice?.title,`option ${i+1} for question ${index+1}`,1,200),isCorrect:choice?.isCorrect===true}));
   if(normalized.filter(choice=>choice.isCorrect).length!==1)fail(`Choose one correct option for question ${index+1}.`);
   const rawExhibits=Array.isArray(q.exhibits)?q.exhibits:[];if(rawExhibits.length>6)fail(`Use no more than six question materials on question ${index+1}.`);
   const exhibits=rawExhibits.map((exhibit,exhibitIndex)=>{const type=exhibit?.type;if(!['chart','table','market'].includes(type))fail(`Choose chart, table, or market data for material ${exhibitIndex+1}.`);const title=text(exhibit.title,`a title for material ${exhibitIndex+1}`,2,100),rows=exhibit.rows;if(!Array.isArray(rows)||rows.length<1||rows.length>12)fail(`Add one to twelve rows to material ${exhibitIndex+1}.`);if(type==='market'){return{type,title,rows:rows.map((row,rowIndex)=>{const company=text(row?.company,`company name in market row ${rowIndex+1}`,1,100),symbol=text(row?.symbol||'N/A',`symbol in market row ${rowIndex+1}`,1,12),price=Number(row?.price),changePercent=Number(row?.changePercent);if(String(row?.price??'').trim()===''||String(row?.changePercent??'').trim()===''||!Number.isFinite(price)||price<0||price>1e9||!Number.isFinite(changePercent)||Math.abs(changePercent)>10000)fail(`Enter valid price and percentage values in market row ${rowIndex+1}.`);return{company,symbol,price,changePercent};})};}
    if(rows.length<2)fail(`${type==='chart'?'A chart':'A table'} needs at least two rows.`);const unit=typeof exhibit.unit==='string'?exhibit.unit.trim().slice(0,24):'';return{type,title,...(type!=='market'?{unit}:{}),rows:rows.map((row,rowIndex)=>{const label=text(row?.label,`label in ${type} row ${rowIndex+1}`,1,80),value=Number(row?.value);if(String(row?.value??'').trim()===''||!Number.isFinite(value)||Math.abs(value)>1e9)fail(`Enter a valid number in ${type} row ${rowIndex+1}.`);return{label,value};})};});
   const seconds=q.seconds==null||q.seconds===''?null:Number(q.seconds);
   if(seconds!==null&&(!Number.isInteger(seconds)||seconds<5||seconds>120))fail(`Set question ${index+1} to 5–120 seconds.`);
   return{prompt,seconds,topic:String(q.topic||'').trim().slice(0,80),points,choices:normalized,explanation:typeof q.explanation==='string'?q.explanation.trim().slice(0,1000):'',exhibits};
  });
  const timerSeconds=Number(command.timerSeconds??30);if(!Number.isInteger(timerSeconds)||timerSeconds<5||timerSeconds>120)fail('Choose a timer from 5 to 120 seconds.');
  if(room.game&&room.game.status!=='finished')fail('Finish the current game before starting another one.');
  const manual=command.liveVersion===2,scale=Number(command.timeScale??1);
  if(![1,1.5,2].includes(scale))fail('Choose a valid time adjustment.');
  const opensAt=now+(manual?3000:0);
  const roster=namedMembers(room.members.filter(m=>!(room.checkInRequired||command.readyOnly)||m.ready));
  if((command.readyOnly||room.checkInRequired)&&!roster.length)fail('Wait for a student to check in.');
  const durations=questions.map(q=>(q.seconds??timerSeconds)*scale);
  const firstDuration=durations[0]??timerSeconds*scale;
  room.challengeMode='quiz';room.game={checkInRequired:!!(command.readyOnly||room.checkInRequired),durations,roster,id:randomUUID(),mode:'quiz',status:manual?'countdown':'question',manual,opensAt,first:{},caseSlugs,bankPoints,questions:questions.length?questions:null,questionIndex:0,timerSeconds:firstDuration,startedAt:now,deadline:opensAt+firstDuration*1000,answers:{}};
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='start-market'){
  const room=roomFor(db,actor,command.roomId,true);if(room.challengeMode!=='market')fail('Choose market competition before setting it up.');
  const participants=room.members.filter(member=>!member.isGuest&&(!(room.checkInRequired||command.readyOnly)||member.ready));
  if(!participants.length)fail('A student must join with a verified email before you start the competition.');
  if(room.game&&room.game.status!=='finished')fail('Finish the current game before starting another one.');
  const conditionMode=String(command.conditionMode||'auto');if(!Object.hasOwn(scenarios,conditionMode))fail('Choose a valid market direction.');
  const interestRatePercent=Number(command.interestRatePercent),startingCash=Number(command.startingCash),durationMinutes=Number(command.durationMinutes);
  if(!Number.isFinite(interestRatePercent)||interestRatePercent<0||interestRatePercent>15||interestRatePercent%1!==0)fail('Choose an interest rate from 0% to 15%.');
  if(![500000,1000000,2500000,5000000].includes(startingCash))fail('Choose a starting balance from the available options.');
  if(![3,5,10,15,30].includes(durationMinutes))fail('Choose a duration from 3 to 30 minutes.');
  const symbols=command.symbols??marketCompanies.map(c=>c.symbol),volatility=Number(command.volatility??1);
  if(!Array.isArray(symbols)||symbols.length<2||symbols.length>marketCompanies.length||![.5,1,2].includes(volatility))fail('Choose at least two companies and a volatility level.');
  const market=scenarioMarket(symbols,interestRatePercent,now);
  if(market.companies.length!==symbols.length)fail('Choose distinct companies from this market.');
  const objective=String(command.objective||'Compare returns and manage risk').slice(0,180);
  room.game={checkInRequired:!!(command.readyOnly||room.checkInRequired),roster:namedMembers(participants),id:randomUUID(),mode:'market',engine:2,strict:command.liveVersion===2,objective,volatility,status:'active',conditionMode,interestRatePercent,startingCash,durationMinutes,startedAt:now,endAt:now+durationMinutes*60_000,market,portfolios:Object.fromEntries(participants.map(member=>[member.userId,{cash:startingCash,startingCash,holdings:{},realized:0,trades:[]}]))};
  return{room:publicRoom(room,actor,now)};
 }
 if(['pause-market','resume-market','send-news'].includes(action)){
  const room=roomFor(db,actor,command.roomId,true),game=room.game;
  if(game?.mode!=='market'||game.engine!==2||game.id!==command.gameId)fail('Refresh this competition.',409);
  settleMarket(room,now);
  if(game.status!=='active')fail('The competition has ended.',409);
  if(action==='pause-market'){
   if(game.pausedAt==null)game.pausedAt=now;
  }else if(action==='resume-market'){
   if(game.pausedAt!=null){
    const elapsed=Math.max(0,now-game.pausedAt);
    game.endAt+=elapsed;game.pausedMs=(game.pausedMs||0)+elapsed;game.market.lastTickAt+=elapsed;
    delete game.pausedAt;
   }
  }else{
   if(game.pausedAt!=null||game.market.tick+1>=game.durationMinutes*60)fail('News requires an active market.');
   if(game.newsTick!=null&&game.market.tick-game.newsTick<10)fail('Wait at least 10 market seconds between updates.',409);
   game.newsTick=game.market.tick+1;
   if(game.newsTick===15||game.newsTick%60===0)game.newsTick++;
  }
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='market-trade'){
  const room=roomFor(db,actor,command.roomId),game=room.game;if(room.ownerId===actor.id)fail('Teachers cannot trade in a student competition.',403);if(actor.isGuest)fail('Sign in with your verified student account to trade in this competition.',401);if(game?.mode!=='market')fail('There is no market competition in this classroom.',404);settleMarket(room,now);if(game.pausedAt!=null)fail('Trading is paused.',409);if(game.status!=='active')fail('The market competition has ended.');
  const portfolio=memberMarketPortfolio(game,actor.id);if(!game.portfolios?.[actor.id])fail('Join this classroom before the competition starts.');
  if(game.strict){
   if(command.gameId!==game.id||!Number.isSafeInteger(command.sequence))fail('Refresh this competition.');
   if(command.sequence===(portfolio.sequence||0)-1&&command.requestId===portfolio.lastId)return {room:publicRoom(room,actor,now)};
   if(command.sequence!==(portfolio.sequence||0)||typeof command.requestId!=='string'||command.requestId.length>64)fail('Your holdings changed. Refresh before trading.');
   const c=game.market.companies.find(c=>c.symbol===command.symbol);
   const age=game.market.tick-command.tick;
   const close=c?.history?.at(-1-age);
   const issued=age===0?(command.side==='buy'?c?.ask:c?.bid)
     :command.side==='buy'?Math.ceil(close*1.001):Math.floor(close*.999);
   if(!c||!Number.isInteger(command.tick)||age<0||age>3||!Number.isSafeInteger(command.quote)||command.quote!==issued)fail('Quote expired. Check the new price and try again.');
  }
  const current={...game.market,revision:portfolio.sequence||0,cash:portfolio.cash,startingCash:portfolio.startingCash,holdings:portfolio.holdings,realized:portfolio.realized,trades:portfolio.trades};
  let updated;try{updated=executeTrade(current,{symbol:String(command.symbol||''),side:String(command.side||''),quantity:Number(command.quantity)},now,game.strict?command.quote:undefined);}catch(error){throw new ClassroomError(error.message,400);}
  const realizedBy={...portfolio.realizedBy};
  realizedBy[command.symbol]=(realizedBy[command.symbol]||0)+updated.trades[0].realized;
  game.portfolios[actor.id]={...portfolio,realizedBy,sequence:updated.revision,lastId:game.strict?command.requestId:null,cash:updated.cash,startingCash:portfolio.startingCash,holdings:updated.holdings,realized:updated.realized,trades:updated.trades};measure(game.market,game.portfolios[actor.id]);
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='pause-quiz'||action==='resume-quiz'){
  const room=roomFor(db,actor,command.roomId,true),game=room.game;
  if(game?.mode!=='quiz'||command.gameId!==game.id||command.index!==game.questionIndex)fail('Question changed. Refresh before continuing.',409);
  settleGame(room,now);
  if(action==='pause-quiz'&&game.status==='question'){
   game.status='paused';game.pauseStarted=now;
  }else if(action==='resume-quiz'&&game.status==='paused'){
   game.deadline+=Math.max(0,now-game.pauseStarted);
   delete game.pauseStarted;game.status='question';
  }else fail('This question has already changed.',409);
  return {room:publicRoom(room,actor,now)};
 }
 if(action==='reveal'){
  const room=roomFor(db,actor,command.roomId,true);settleGame(room,now);
  if(room.game?.status!=='locked')fail('Wait until answers are locked.');
  room.game.status='revealed';room.game.revealedAt=now;
  return {room:publicRoom(room,actor,now)};
 }
 if(action==='answer'){
  const room=roomFor(db,actor,command.roomId),game=room.game;if(room.ownerId===actor.id)fail('Teachers cannot submit student answers.',403);if(!game)fail('There is no live game in this classroom.',404);
  if(game.roster&&!game.roster.some(m=>m.userId===actor.id))fail('Join this quiz before answering.',409);
  if(game.manual&&(command.gameId!==game.id||command.index!==game.questionIndex||(game.first[actor.id]||0)>game.questionIndex))fail('Wait for the next question.',409);
  settleGame(room,now);if(game.status!=='question')fail('This question is closed. Wait for the next one.',409);
  const choices=game.questions?.[game.questionIndex]?.choices||library.get(game.caseSlugs?.[game.questionIndex])?.content?.choices||[],choice=choices.find(c=>c.id===command.choiceId);if(!choice)fail('Choose one of the answers on screen.');
  game.answers[game.questionIndex]||={};if(game.answers[game.questionIndex][actor.id])fail('Your answer has already been recorded.',409);
  const remaining=Math.max(0,game.deadline-now),base=game.questions?.[game.questionIndex]?.points||game.bankPoints||1000,accuracy=choice.isCorrect?Math.round(base*.7):0,
   speed=choice.isCorrect?Math.round((base-accuracy)*Math.min(1,remaining/(game.timerSeconds*1000))):0,points=accuracy+speed;
  game.answers[game.questionIndex][actor.id]={choiceId:choice.id,correct:choice.isCorrect===true,points,accuracy,speed,elapsed:Math.max(0,game.timerSeconds*1000-remaining),answeredAt:now};settleGame(room,now);
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='next-question'){
  const room=roomFor(db,actor,command.roomId,true),game=room.game;if(!game||game.status!=='revealed')fail('Wait until the question has ended before continuing.');
  if(game.questionIndex+1>=(game.questions?.length||game.caseSlugs?.length||0)){game.status='finished';game.finishedAt=now;}
  else{game.questionIndex++;game.timerSeconds=game.durations?.[game.questionIndex]??game.timerSeconds;game.status=game.manual?'countdown':'question';game.opensAt=now+(game.manual?3000:0);game.deadline=game.opensAt+game.timerSeconds*1000;game.revealedAt=null;}
  return{room:publicRoom(room,actor,now)};
 }
 if(action==='finish-game'){
  const room=roomFor(db,actor,command.roomId,true);if(!room.game)fail('There is no game to finish.',404);settleMarket(room,now);if(room.game.status!=='finished'){room.game.status='finished';room.game.finishedAt=now;}return{room:publicRoom(room,actor,now)};
 }
 if(action==='reset-game'){
  const room=roomFor(db,actor,command.roomId,true);
  if(room.game&&room.game.status!=='finished')fail('Finish the activity before resetting it.',409);
  archive(room,now);
  if(room.game?.checkInRequired)room.checkInRequired=true;
  for(const member of room.members)member.ready=false;
  room.game=null;return{room:publicRoom(room,actor,now)};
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
// Single-process development store. Only acknowledge a batch after atomic rename.
// A failed operation rolls back to the preceding successful JSON checkpoint.
const queues=new Map();
// Ranking rows are computed per response and contain primitives only. No database object
// points at them, so copying hundreds of rows again on every order is unnecessary.
function snapshotResult(result){
 const game=result?.room?.liveGame;
 if(!game||!Array.isArray(game.rankings))return structuredClone(result);
 const {rankings,...rest}=game;
 const copy=structuredClone({...result,room:{...result.room,liveGame:rest}});
 copy.room.liveGame.rankings=rankings;
 return copy;
}
export function withClassroomStore(file,operation){
 return new Promise((resolve,reject)=>{
  const job={operation,resolve,reject};
  const queue=queues.get(file);
  if(queue){queue.push(job);return;}
  queues.set(file,[job]);
  void drain(file);
 });
}
async function drain(file){
 const queue=queues.get(file);
 while(queue.length){
  const jobs=queue.splice(0,64);
  try{
   let previous;
   try{previous=await readFile(file,'utf8');}
   catch(e){if(e.code!=='ENOENT')throw e;previous='{"version":1,"rooms":[]}';}
   let checkpoint=previous,db=JSON.parse(previous);
   if(!Array.isArray(db.rooms))throw Error('Invalid classroom data.');
   for(const job of jobs){
    try{
     const result=await job.operation(db);
     job.value=jobs.length===1?result:snapshotResult(result);
     checkpoint=JSON.stringify(db);
    }catch(error){db=JSON.parse(checkpoint);job.failed=true;job.error=error;}
   }
   if(checkpoint!==previous){
    await mkdir(path.dirname(file),{recursive:true});
    const temp=file+'.'+randomUUID()+'.tmp';
    await writeFile(temp,checkpoint,{mode:0o600});
    await rename(temp,file);
   }
   for(const job of jobs)job.failed?job.reject(job.error):job.resolve(job.value);
  }catch(error){for(const job of jobs)job.reject(error);}
 }
 queues.delete(file);
}
