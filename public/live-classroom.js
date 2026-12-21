import {parseExhibit} from './exhibit-import.js';
import {resultsCSV} from './results-csv.js';
import {activityClock} from './activity-clock.js';
import {track} from './metrics.js';
import {roomSync} from './room-sync.js';
import {marketCompanies} from './market-engine.js';
import QRCode from './qr.js';
import {renderStockLessonChart} from './stock-lesson-chart.js';
import {renderCaseGraph} from './case-graph.js';
import {classroomRequest} from './classrooms.js';
import {curriculumCases} from './curriculum.js';
import {appLoadingMarkup} from './app-loading.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const eligibleMarketStudents=room=>(room.members||[]).filter(member=>!member.isGuest&&member.ready!==false).length;
export function mountLiveClassroom(root,{getToken,onSignIn}={}){
 let data={rooms:[]},selectedId='',error='',busy=false,actionPending=false,disposed=false,filter='',timer=30,inviteAttempted=false,inviteInfo=null,inviteChecked=false,selectedCases=new Set(),pendingRender=false,initialized=false,dataVersion=0,setupMode='existing',deleteTarget=null,busyMessage='';
 const marketSettings=new Map();
 const quoteCache=new WeakMap();
 const phone=matchMedia('(max-width:760px)');
 let loadFailed=false,marketAdvancedOpen=false;
 let customQuestions=[blankQuestion()],activeQuestion=0,rosterOpen=false,tradeOpenSymbol='';
 let retryAt=0,failures=0;
 let signalTimer;
 const connect=roomSync(getToken,()=>{
  if(disposed||document.hidden||signalTimer)return;
  signalTimer=setTimeout(function reconcile(){
   signalTimer=null;
   if(disposed||document.hidden)return;
   if(busy||actionPending){signalTimer=setTimeout(reconcile,100);return;}
   load(true);
  },60);
 });
 function connection(ok){
  let notice=root.querySelector('[data-connection]');
  if(ok){failures=retryAt=0;notice?.remove();return;}
  retryAt=Date.now()+Math.min(15000,500*2**failures++);
  track('classFailure');
  if(!notice){
   notice=document.createElement('p');notice.dataset.connection='';notice.setAttribute('role','status');
   notice.textContent='Reconnecting… The server clock continues. Check your answer or trade after reconnecting.';
   root.prepend(notice);
  }
 }
 let offset=0,timeScale=1;
 const clock=()=>Date.now()+offset;
 function sync(game,start){
  if(game?.serverNow){offset=game.serverNow-(start+Date.now())/2;delete game.serverNow;}
 }
 function takeaway(game){
  const d=game.summary;
  if(!d)return '';
  return `<section class="recap"><h3>${game.myRank?`Rank #${game.myRank}`:'Unranked'} · ${d.accuracy}% accuracy</h3>
   <p>${d.correct} of ${d.total} correct · ${d.average==null?'No answers submitted':d.average+'s average response'}</p>
   <p>Strongest topic · ${esc(d.strongest||'No correct answers yet')}</p><p>Review · ${esc(d.review||'No missed topics')}</p></section>`;
 }
 let copyRevision=0;
 let bankPoints=1000,draftKey='',removed=null,qrLink='',qrSvg='',saveTimer;
 function inviteQR(link){
  if(link===qrLink)return qrSvg;
  const qr=new QRCode(-1,1);
  qr.addData(link);qr.make();
  let path='';
  qr.modules.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)path+=`M${x+4} ${y+4}h1v1h-1z`;}));
  qrLink=link;
  const size=qr.modules.length+8;
  return qrSvg=`<svg class="join-qr" role="img" aria-label="Scan to join this classroom" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="black" d="${path}"/></svg>`;
 }
 function openDraft(room){
  const key='bidayaat.quiz.v1.'+data.actor?.id+'.'+room.id;
  if(key===draftKey)return;
  draftKey=key;
  let d={};
  try{d=JSON.parse(localStorage.getItem(key))||{};}catch{}
  copyRevision=d.copyRevision||0;
  bankPoints=Number(d.bankPoints)||1000;timeScale=d.timeScale||1;timer=d.timer||30;filter='';removed=d.removed||null;
  setupMode=d.setupMode==='custom'?'custom':'existing';
  selectedCases=new Set(curriculumCases.filter(c=>d.slugs?.includes?.(c.slug)).map(c=>c.slug));
  if(Array.isArray(d.slugs))selectedCases=new Set(d.slugs.filter(slug=>selectedCases.has(slug)));
  customQuestions=Array.isArray(d.questions)&&d.questions.length?d.questions:[blankQuestion()];
  activeQuestion=Math.min(d.index||0,customQuestions.length-1);
 }
 function saveDraft(){
  clearTimeout(saveTimer);
  if(!draftKey||!root.querySelector('#question-timer')||selected()?.role!=='teacher')return;
  if(root.querySelector('[data-custom-question]'))customQuestions=readCustomDraft();
  const label=root.querySelector('[data-save-status]');
  try{
   localStorage.setItem(draftKey,JSON.stringify({copyRevision,timer,timeScale,bankPoints,setupMode,questions:customQuestions,slugs:[...selectedCases],index:Math.max(activeQuestion,0),removed}));
   drawPreview();
   if(label)label.textContent=navigator.onLine?'Saved on this device':'Offline · saved on this device';
  }catch{if(label)label.textContent='Storage unavailable. Keep this tab open.';}
 }
 function queueSave(e){
  if(!e.target.closest('.live-setup'))return;
  clearTimeout(saveTimer);saveTimer=setTimeout(saveDraft,180);
 }
 function templateKey(){return data.actor?.id?'bidayaat.templates.v1.'+data.actor.id:null;}
 function recentTemplates(){
  try{
   const key=templateKey(),saved=key&&JSON.parse(localStorage.getItem(key));
   return Array.isArray(saved)?saved.slice(0,8):[];
  }catch{return [];}
 }
 function storeTemplate(){
  const key=templateKey();
  if(!key)return false;
  const entry={name:selected().name,timer,timeScale,bankPoints,setupMode,
    questions:setupMode==='custom'?customQuestions:[],slugs:[...selectedCases]};
  const all=recentTemplates().filter(x=>JSON.stringify(x)!==JSON.stringify(entry));
  try{localStorage.setItem(key,JSON.stringify([entry,...all].slice(0,8)));return true;}catch{return false;}
 }
 function templateTools(){
  return `<details class="template-tools"><summary>Templates and recent quizzes</summary>
    <p>Back up this classroom’s questions and settings to your teacher account. Local edits stay on this device until you save.</p>
    <button class="btn btn-outline" data-live="save-quiz-copy">Save to account</button>
    <button class="btn btn-outline" data-live="load-quiz-copy">Open account copy</button>
    <p role="status" data-copy-status></p>
    <p>Local templates</p>
    <button class="btn btn-outline" data-live="template" data-index="-1">Use five starter questions</button>
    ${recentTemplates().map((t,i)=>`<button class="btn btn-outline" data-live="template" data-index="${i}">Copy ${esc(t.name)} · ${t.setupMode==='custom'?t.questions.length:t.slugs.length} questions</button>`).join('')}
    <button class="btn btn-primary" data-live="save-template">Save current quiz</button>
    <p role="status" data-template-status></p></details>`;
 }
 function drawPreview(){
  const panel=root.querySelector('[data-inline-preview]');
  if(!panel||!panel.offsetWidth)return;
  const q=readCustomDraft()[activeQuestion];
  if(!q){panel.textContent='Open a question to preview it.';return;}
  const current=root.querySelectorAll('[data-custom-question]')[activeQuestion]?.querySelector('[data-visual-tab][aria-pressed=true]');
  const visuals=current?[q.exhibits[Number(current.dataset.visualTab)]]:q.exhibits;
  panel.innerHTML=`<p class="eyebrow">Student view · ${q.exhibits.length>1?'Selected visual · ':''} ${Number(q.points)||0} pts</p>
   <h3>${esc(q.prompt||'Write a question')}</h3>${renderExhibits(visuals||[])}
   ${q.choices.map((option,i)=>`<p><strong>${String.fromCharCode(65+i)}</strong> · ${esc(option.title||'Option '+(i+1))}</p>`).join('')}`;
 }
 function previewQuiz(){
  saveDraft();
  const bank=setupMode==='existing';
  const items=bank?[...selectedCases].map(slug=>curriculumCases.find(c=>c.slug===slug)):customQuestions;
  const issue=bank?(!items.length?'Choose a case to preview.':''):questionValidationMessage(items);
  if(issue){const label=root.querySelector('[data-builder-error]');label.hidden=false;label.textContent=issue;return;}
  const dialog=document.createElement('dialog');
  dialog.className='teacher-preview';
  dialog.setAttribute('aria-label','Student preview');
  let i=0;
  const selections=new Map();
  function show(){
   const item=items[i],q=bank?item.content:item;
   const duration=(Number(q.seconds)||timer)*timeScale;
   const markup=gameView({liveGame:{status:'question',questionIndex:i,totalQuestions:items.length,question:{...q,title:item.title||q.prompt},caseSlug:item.slug,timerSeconds:duration,deadline:clock()+duration*1000,rankings:[]}});
   dialog.innerHTML=`<header class="preview-head">
     <strong tabindex="-1" data-preview-heading>Student preview</strong>
     <button type="button" class="btn btn-outline" data-close>Done</button>
    </header><div class="preview-body">${markup}</div>
    ${items.length>1?`<footer class="preview-nav">
     <button type="button" class="btn btn-outline" data-prev ${i?'':'disabled'}>Previous</button>
     <button type="button" class="btn btn-primary" data-next ${i+1===items.length?'disabled':''}>Next</button>
    </footer>`:''}`;
   dialog.querySelector('.live-leaderboard')?.remove();
   const choices=dialog.querySelectorAll('.live-choice');
   choices.forEach((btn,index)=>{
    btn.setAttribute('aria-pressed',String(selections.get(i)===index));
    btn.onclick=()=>{
     selections.set(i,index);
     choices.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
    };
   });
   dialog.querySelector('[data-close]').onclick=()=>dialog.close();
   dialog.querySelector('[data-prev]')?.addEventListener('click',()=>{i--;show();});
   dialog.querySelector('[data-next]')?.addEventListener('click',()=>{i++;show();});
   dialog.scrollTop=0;
   if(dialog.open)dialog.querySelector('[data-preview-heading]').focus({preventScroll:true});
  }
  show();document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 }
 function blankQuestion(){return{prompt:'',points:1000,explanation:'',choices:Array.from({length:4},(_,i)=>({title:'',isCorrect:i===0})),exhibits:[]};}
 function blankExhibit(type){return type==='market'?{type,title:'Market snapshot',rows:[{company:'',symbol:'',price:'',changePercent:''}]}:{type,title:type==='chart'?'Chart':'Data table',unit:type==='chart'?'QAR':'',rows:[{label:'',value:''},{label:'',value:''}]};}
 let requestedCode=(new URL(location.href).searchParams.get('classroom')||'').replace(/[^a-z0-9]/gi,'').toUpperCase();
 function highlightRank(board,oldRank){
  const row=board?.querySelector('[data-self=true]');
  if(oldRank && row && oldRank!==row.querySelector('.live-rank')?.textContent && !matchMedia('(prefers-reduced-motion: reduce)').matches){
   row.animate?.([{backgroundColor:'var(--surface-subtle)',transform:'translateY(3px)'},{transform:'translateY(0)'}],{duration:450,easing:'ease-out'});
  }
 }
 function updateRoot(markup,preserveViewport=false){
  const round=selected()?.liveGame;
  const key=round ? [round.id,round.questionIndex,round.status].join('/') : '';
  const newRound=key && root.dataset.round!==key;
  root.dataset.round=key;
  const x=window.scrollX,y=newRound?0:window.scrollY;
  const activity=root.querySelector('.activity-kind input:checked')?.value;
  const expanded=root.querySelector('.rank-toggle[aria-expanded="true"]');
  const board=root.querySelector('.live-leaderboard ol');
  const oldRank=board?.querySelector('[data-self=true] .live-rank')?.textContent;
  root.innerHTML=markup;
  const mode=root.querySelector('[data-form=create]')?.elements.namedItem('mode');
  if(activity&&mode)mode.value=activity;
  const toggle=root.querySelector('.rank-toggle');
  if(expanded&&toggle&&!newRound){
   toggle.setAttribute('aria-expanded','true');
   toggle.textContent='Show top three';
  }
  const nextBoard=root.querySelector('.live-leaderboard ol');
  if(board&&nextBoard&&!newRound)nextBoard.scrollTop=board.scrollTop;
  highlightRank(nextBoard,oldRank);
  if(newRound){
   const title=root.querySelector('.quiz-prompt,.intermission h2,.live-game h2');
   if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  }
  const header=root.querySelector('.live-market-summary .live-game-top');
  if(header&&root.querySelector('.competition-tabs')){
   header.classList.add('trading-strip');
   root.querySelector('.live-market-competition').before(header);
  }
  if(preserveViewport){window.scrollTo({left:x,top:y,behavior:'instant'});requestAnimationFrame(()=>window.scrollTo({left:x,top:y,behavior:'instant'}));}
 }
 const setClassroomInUrl=code=>{const url=new URL(location.href);if(code)url.searchParams.set('classroom',code);else url.searchParams.delete('classroom');history.replaceState(null,'',url);requestedCode=code||'';};
 const selected=()=>data.rooms.find(r=>r.id===selectedId);
 const options=()=>({token:getToken?.()});
 async function load(paint=true){if(busy||disposed||actionPending||Date.now()<retryAt)return;busy=true;const version=dataVersion;try{const sent=Date.now();let next=await classroomRequest(null,options());if(disposed)return;track('classSnapshot',Date.now()-sent);connection(true);for(const r of next.rooms)sync(r.liveGame,sent);if(disposed||version!==dataVersion)return;if(requestedCode&&!role()&&!inviteChecked){try{inviteInfo=(await classroomRequest({action:'inspect',code:requestedCode},options())).invitation;}catch{inviteInfo=null;}inviteChecked=true;}const previousError=error;let loadError=loadFailed?'':error;loadFailed=false;if(requestedCode&&role()&&!inviteAttempted&&!next.rooms.some(r=>r.code===requestedCode)){inviteAttempted=true;try{const joined=await classroomRequest({action:'join',code:requestedCode},options());if(joined.room)next.rooms.push(joined.room);}catch(e){loadError=e.message;}}const before=selected(),changed=JSON.stringify(next)!==JSON.stringify(data);data=next;error=loadError;if(!selected())selectedId=requestedCode?data.rooms.find(r=>r.code===requestedCode)?.id||'':'';if(paint&&(changed||!initialized||previousError!==error)){initialized=true;
 const room=selected(),game=room?.liveGame;
 if(before && before.id===room?.id && !previousError && !error){
  if(!game && before.code===room.code && before.name===room.name && before.challengeMode===room.challengeMode && root.querySelector('.live-setup')){
   const lobby=root.querySelector('.live-lobby-main');
   const launch=root.querySelector('[data-live="start-market"]');
   if(launch){launch.disabled=!eligibleMarketStudents(room);root.querySelector('.live-market-setup .live-setup-note').textContent=eligibleMarketStudents(room)+' verified students ready';}
   const indicator=lobby.querySelector('[data-presence]');
   if(indicator)indicator.textContent=presence(room);
   lobby.querySelector('h2').textContent=attendance(room);
   lobby.querySelector('.live-roster-details summary span').textContent=room.memberCount;
   const ready=root.querySelector('[data-builder-ready]');
   if(ready)ready.textContent=attendance(room);
   lobby.querySelector('.live-roster').outerHTML=roster(room);
   return;
  }
  if(game?.mode==='quiz'&&game.id===before.liveGame?.id&&game.status==='question'&&before.liveGame.status==='question'&&game.questionIndex===before.liveGame.questionIndex&&(game.isTeacher||game.myAnswer&&before.liveGame.myAnswer)){
   const counter=root.querySelector('.live-teacher-wait strong');
   if(counter)counter.textContent=responseLabel(game);
   return;
  }
  if(game?.mode==='quiz' && game.status==='question' && game.id===before.liveGame?.id &&
     game.questionIndex===before.liveGame.questionIndex && before.liveGame.status==='question' &&
     !game.isTeacher && !game.myAnswer && root.querySelector('.live-choices')){
   // Other students answering must not replace a button under the player's finger.
   const board=root.querySelector('.live-leaderboard');
   if(board && game.participantCount!==before.liveGame.participantCount)board.outerHTML=leaderboard(game);
   return;
  }
  if(game?.mode==='market' && game.status==='active' && before.liveGame?.id===game.id && root.querySelector('.live-market-competition')){
   refreshMarket(game);
   return;
  }
 }
 if(!game && (hasFocusedField()||root.querySelector('.live-custom-questions')))pendingRender=true;
 else render();
 }}catch(e){if(version!==dataVersion||disposed)return;connection(false);if(initialized)return;loadFailed=true;error=e.message;if(paint){initialized=true;if(actionPending||hasFocusedField()||root.querySelector('.live-custom-questions'))pendingRender=true;else render();}}finally{busy=false;}}
 async function mutate(command){
  if(['start-game','start-market'].includes(command.action))command.readyOnly=true;
  if(['reveal','next-question','finish-game','reset-game'].includes(command.action)){
   const game=selected()?.liveGame;
   if(!game)throw Error('Activity changed. Refresh before continuing.');
   command.gameId=game.id;command.index=game.questionIndex;
  }
  const begin=performance.now();actionPending=true;dataVersion++;try{const sent=Date.now(),result=await classroomRequest(command,options());sync(result.room?.liveGame,sent);if(result.room){const i=data.rooms.findIndex(r=>r.id===result.room.id);if(i<0)data.rooms.push(result.room);else data.rooms[i]=result.room;selectedId=result.room.id;setClassroomInUrl(result.room.code);}if(result.deleted){
   try{localStorage.removeItem('bidayaat.quiz.v1.'+data.actor?.id+'.'+result.roomId);}catch{}
   data.rooms=data.rooms.filter(r=>r.id!==result.roomId);if(selectedId===result.roomId)selectedId='';}return result;}catch(err){track('classCommandError');throw err;}finally{track('classCommand',performance.now()-begin);actionPending=false;}}
 function hasFocusedField(){return root.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select');}
 function readCustomDraft(){return [...root.querySelectorAll('[data-custom-question]')].map(card=>({seconds:card.querySelector('[data-custom-field=seconds]')?.value||'',topic:card.querySelector('[data-custom-field=topic]')?.value||'',prompt:card.querySelector('[data-custom-field="prompt"]')?.value||'',points:Number(card.querySelector('[data-custom-field="points"]')?.value)||0,explanation:card.querySelector('[data-custom-field="explanation"]')?.value||'',choices:[...card.querySelectorAll('[data-custom-option]')].map(option=>({title:option.querySelector('[data-custom-field="option"]')?.value||'',isCorrect:Boolean(option.querySelector('[data-custom-field="correct"]')?.checked)})),exhibits:[...card.querySelectorAll('[data-custom-exhibit]')].map(exhibit=>{const type=exhibit.dataset.type,get=name=>exhibit.querySelector(`[data-exhibit-field="${name}"]`)?.value||'',rows=[...exhibit.querySelectorAll('[data-exhibit-row]')].map(row=>type==='market'?{company:row.querySelector('[data-row-field="company"]')?.value||'',symbol:row.querySelector('[data-row-field="symbol"]')?.value||'',price:row.querySelector('[data-row-field="price"]')?.value||'',changePercent:row.querySelector('[data-row-field="changePercent"]')?.value||''}:{label:row.querySelector('[data-row-field="label"]')?.value||'',value:row.querySelector('[data-row-field="value"]')?.value||''});return{type,title:get('title'),unit:get('unit'),rows};})}));}
 function exhibitEditor(exhibit,qi,ei){
  const market=exhibit.type==='market';
  const rows=exhibit.rows.map((row,ri)=>`<div class="live-data-row" data-exhibit-row>${market?`<label class="live-data-field"><span>Company name</span><input type="text" aria-label="Company ${ri+1}" placeholder="e.g. Qatar Energy" value="${esc(row.company)}" data-row-field="company"></label><label class="live-data-field"><span>Symbol <small>optional</small></span><input type="text" aria-label="Ticker ${ri+1}" placeholder="e.g. QE" value="${esc(row.symbol)}" data-row-field="symbol"></label><label class="live-data-field"><span>Price (QAR)</span><input type="number" min="0" step="any" aria-label="Price QAR ${ri+1}" placeholder="e.g. 25" value="${esc(row.price)}" data-row-field="price"></label><label class="live-data-field"><span>Change (%)</span><input type="number" step="any" aria-label="Change percent ${ri+1}" placeholder="e.g. 2.5 or -1" value="${esc(row.changePercent)}" data-row-field="changePercent"></label>`:`<label class="live-data-field"><span>${exhibit.type==='chart'?'Label':'Row name'}</span><input type="text" aria-label="${exhibit.type==='chart'?'Category':'Row'} ${ri+1}" placeholder="${exhibit.type==='chart'?'e.g. 2024':'e.g. Revenue'}" value="${esc(row.label)}" data-row-field="label"></label><label class="live-data-field"><span>Value${exhibit.unit?` (${esc(exhibit.unit)})`:''}</span><input type="number" step="any" aria-label="Numeric value ${ri+1}" placeholder="e.g. 120" value="${esc(row.value)}" data-row-field="value"></label>`}<button type="button" class="btn btn-quiet btn-small live-remove-data-row" aria-label="Remove row ${ri+1}" data-live="remove-exhibit-row" data-question-index="${qi}" data-exhibit-index="${ei}" data-index="${ri}" ${exhibit.rows.length<=1?'disabled':''}>Remove</button></div>`).join('');
  const helper=market?'Add company prices and their percentage change. Add one row for each company.':exhibit.type==='chart'?'Add a label and number for each bar in the chart.':'Add a name and number for each row in the table.';
  return `<section class="live-data-exhibit" data-custom-exhibit data-type="${exhibit.type}" ${ei?'hidden':''}><header class="live-data-exhibit-head"><div><span class="live-data-type">${market?'Market snapshot':exhibit.type==='chart'?'Bar chart':'Data table'}</span><p>${helper}</p><button type="button" class="btn btn-outline btn-small" data-live="example-rows" data-question-index="${qi}" data-exhibit-index="${ei}">Try sample data</button></div><button type="button" class="btn btn-quiet btn-small" data-live="remove-exhibit" data-question-index="${qi}" data-exhibit-index="${ei}">Remove visual</button></header><div class="visual-meta"><label class="live-data-field live-data-title">Title<input type="text" maxlength="100" value="${esc(exhibit.title)}" data-exhibit-field="title" placeholder="${market?'Company prices':'Give this '+exhibit.type+' a title'}"></label>${!market?`<label class="live-data-field live-data-title">Units (optional)<input type="text" maxlength="24" value="${esc(exhibit.unit)}" data-exhibit-field="unit" placeholder="QAR, %, shares"></label>`:''}</div><details class="paste-rows"><summary>Paste from Excel or Google Sheets</summary>
 <label>${market?'Company, symbol, price, change (%)':'Label, value'} · omit column headings
 <textarea maxlength="32768" placeholder="${market?'Dune Transit,DUNE,25,-1.5%':'January,100&#10;February,115'}"></textarea></label>
 <p>${market?'Paste four columns. Leave the symbol cell blank if needed.':'Paste two columns, one label and one number per row.'} Tabs or commas work. Up to 12 rows.</p>
 <button type="button" class="btn btn-outline" data-live="import-rows" data-question-index="${qi}" data-exhibit-index="${ei}">Apply rows</button>
 <p role="alert"></p></details><div class="live-data-rows">${rows}</div><button type="button" class="btn btn-outline btn-small live-add-data-row" data-live="add-exhibit-row" data-question-index="${qi}" data-exhibit-index="${ei}">＋ Add ${market?'another company':'another row'}</button><div class="live-exhibit-preview"><p class="live-preview-label">Student preview</p><div data-exhibit-preview>${renderExhibits([exhibit])}</div></div></section>`;
 }
 function visualTabs(exhibits){
  return exhibits.map((ex,i)=>`<button type="button" data-visual-tab="${i}" aria-pressed="${i===0}">${i+1} · ${esc(ex.title||'Untitled')}</button>`).join('');
 }
 function selectVisual(builder,index){
  const panels=builder.querySelectorAll('[data-custom-exhibit]');
  const tabs=builder.querySelector('[data-visual-tabs]');
  const active=Math.max(0,Math.min(index,panels.length-1));
  tabs.innerHTML=visualTabs([...panels].map(node=>readExhibitEditor(node)));
  panels.forEach((panel,i)=>{
   panel.hidden=i!==active;
   tabs.children[i].setAttribute('aria-pressed',String(i===active));
  });
  builder.querySelectorAll('[data-live="add-exhibit"]').forEach(button=>button.disabled=panels.length>=6);
  builder.querySelector('summary small').textContent=panels.length?panels.length+' added · select a title to edit':'Optional · chart, table, or company prices';
  drawPreview();
 }
 function exhibitsEditor(q,qi){return `<details class="live-exhibits-builder" data-question-extra="materials" data-question-index="${qi}" open><summary><span><strong>Add visual evidence</strong><small>${q.exhibits?.length?`${q.exhibits.length} added · select a title to edit`:'Optional · chart, table, or company prices'}</small></span><span class="live-material-summary-action" aria-hidden="true"></span></summary><div class="live-exhibits-content"><ol class="live-material-steps"><li>Choose a format.</li><li>Enter or paste the figures.</li><li>Check the student preview.</li></ol><div class="live-exhibit-actions" role="group" aria-label="Choose question material"><button type="button" class="live-material-choice" data-live="add-exhibit" data-type="chart" data-question-index="${qi}"><strong>Bar chart</strong><span>Best for comparing values</span></button><button type="button" class="live-material-choice" data-live="add-exhibit" data-type="table" data-question-index="${qi}"><strong>Data table</strong><span>Best for exact figures</span></button><button type="button" class="live-material-choice" data-live="add-exhibit" data-type="market" data-question-index="${qi}"><strong>Market prices</strong><span>Best for prices and percentage changes</span></button></div><div data-visual-tabs role="group" aria-label="Attached visuals">${visualTabs(q.exhibits||[])}</div>${q.exhibits?.length?`<div class="live-data-exhibits">${q.exhibits.map((exhibit,ei)=>exhibitEditor(exhibit,qi,ei)).join('')}</div>`:''}</div></details>`;}
 function customQuestionEditor(){return `<div class="live-custom-questions">${removed&&customQuestions.length<30?'<button class="btn btn-outline" data-live="undo-question">Undo deletion</button>':''}${customQuestions.map((q,qi)=>`<details class="live-custom-question" data-custom-question data-question-index="${qi}" ${qi===activeQuestion?'open':''}><summary class="live-question-summary"><span class="live-question-number">${qi+1}</span><span><strong>${esc(q.prompt.trim()||`Question ${qi+1}`)}</strong><small>${q.choices.length} answer choices · ${q.points} points</small></span><span aria-hidden="true">⌄</span></summary><div class="live-question-body"><div class="live-custom-question-head"><h3>Question ${qi+1}</h3>${customQuestions.length>1?`<button type="button" class="btn btn-quiet btn-small" data-live="remove-question" data-index="${qi}">Remove</button>`:''}</div><div class="question-order" role="group" aria-label="Organize question ${qi+1}">
 <button type="button" data-live="move-up" data-index="${qi}" ${qi?'':'disabled'}>Move up</button>
 <button type="button" data-live="move-down" data-index="${qi}" ${qi+1===customQuestions.length?'disabled':''}>Move down</button>
 <button type="button" data-live="duplicate" data-index="${qi}" ${customQuestions.length>=30?'disabled':''}>Duplicate</button></div>
 <label for="custom-prompt-${qi}"  class="live-builder-label">Ask your question<textarea id="custom-prompt-${qi}" rows="2" maxlength="500" placeholder="e.g. Which company gained more value?" data-custom-field="prompt" data-question-index="${qi}">${esc(q.prompt)}</textarea></label><div class="live-custom-options-head"><strong>Answers</strong><span>Tap the circle beside the correct answer.</span></div><div class="live-custom-options">${q.choices.map((choice,oi)=>`<div class="live-custom-option" data-custom-option><label class="live-correct-toggle"><input type="radio" name="correct-${qi}" aria-label="Mark option ${oi+1} correct" data-custom-field="correct" data-question-index="${qi}" data-option-index="${oi}" ${choice.isCorrect?'checked':''}></label><label class="live-option-entry"><span>${String.fromCharCode(65+oi)}</span><input type="text" maxlength="200" aria-label="Option ${oi+1}" placeholder="Answer ${String.fromCharCode(65+oi)}" value="${esc(choice.title)}" data-custom-field="option" data-question-index="${qi}" data-option-index="${oi}"></label>${q.choices.length>2?`<button type="button" class="btn btn-quiet btn-small live-remove-option" aria-label="Remove option ${oi+1}" data-live="remove-option" data-question-index="${qi}" data-index="${oi}">×</button>`:''}</div>`).join('')}</div>${q.choices.length<5?`<button type="button" class="btn btn-outline btn-small live-add-option" data-live="add-option" data-question-index="${qi}">＋ Add another option</button>`:''}<div class="question-settings"><div class="live-points-field"><label for="custom-points-${qi}">Points</label><input id="custom-points-${qi}" type="number" min="1" max="10000" step="1" value="${q.points}" data-custom-field="points" data-question-index="${qi}"></div>
 <label class="question-seconds">Seconds
 <input type="number" min="5" max="120" step="1" data-custom-field="seconds" data-question-index="${qi}" placeholder="Default" value="${esc(q.seconds??'')}"></label><label class="live-question-topic">Results topic (optional)<input type="text" data-custom-field="topic" maxlength="80" placeholder="e.g. Diversification" value="${esc(q.topic)}"></label></div><details class="live-answer-explanation" data-question-extra="explanation" data-question-index="${qi}"><summary><strong>Explain the correct answer</strong><span>Optional · shown after the question</span></summary><textarea id="custom-explanation-${qi}" rows="2" maxlength="1000" placeholder="Why is this answer right?" aria-label="Explain the correct answer for question ${qi+1}" data-custom-field="explanation" data-question-index="${qi}">${esc(q.explanation)}</textarea></details>${exhibitsEditor(q,qi)}</div></details>`).join('')}${customQuestions.length<30?`<button type="button" class="btn btn-outline live-add-question" data-live="add-question">＋ Add another question</button>`:''}</div>`;}

 function refreshEditor(trigger){
  const editor=root.querySelector('.live-custom-questions');
  if(!editor)return;
  const openExtras=[...editor.querySelectorAll('[data-question-extra][open]')].map(node=>`${node.dataset.questionIndex}:${node.dataset.questionExtra}`);
  const previousScroll=window.scrollY;
  const action=trigger.dataset.live,qi=Number(trigger.dataset.questionIndex??trigger.dataset.index??activeQuestion);
  if(action==='add-question')activeQuestion=customQuestions.length-1;
  else activeQuestion=Math.max(0,Math.min(customQuestions.length-1,action==='remove-question'?qi-1:qi));
  editor.outerHTML=customQuestionEditor();
  const replacement=root.querySelector('.live-custom-questions');
  for(const node of replacement.querySelectorAll('[data-question-extra]'))if(openExtras.includes(`${node.dataset.questionIndex}:${node.dataset.questionExtra}`))node.open=true;
  if(action==='add-exhibit')replacement.querySelector(`[data-question-extra="materials"][data-question-index="${activeQuestion}"]`)?.setAttribute('open','');
  const target=action==='add-question'?replacement.querySelector(`[data-custom-question][data-question-index="${activeQuestion}"] textarea`):null;
  const restore=()=>window.scrollTo({left:window.scrollX,top:previousScroll,behavior:'instant'});
  restore();
  if(target)target.focus({preventScroll:true});
  requestAnimationFrame(()=>{restore();requestAnimationFrame(restore);});
 }
 function refreshChoices(qi){
  const card=root.querySelector(`[data-custom-question][data-question-index="${qi}"]`);
  if(!card)return;
  const template=document.createElement('template');template.innerHTML=customQuestionEditor();
  const updated=template.content.querySelector(`[data-custom-question][data-question-index="${qi}"]`);
  card.querySelector('.live-custom-options').replaceWith(updated.querySelector('.live-custom-options'));
  card.querySelector('.live-add-option')?.remove();
  const add=updated.querySelector('.live-add-option');if(add)card.querySelector('.live-custom-options').insertAdjacentElement('afterend',add);
  card.querySelector('.live-question-summary small').textContent=`${customQuestions[qi].choices.length} answer choices · ${customQuestions[qi].points} points`;
 }
 function appendExhibit(qi,exhibit){
  const builder=root.querySelector(`[data-question-extra="materials"][data-question-index="${qi}"]`);
  if(!builder)return;
  let list=builder.querySelector('.live-data-exhibits');
  if(!list){list=document.createElement('div');list.className='live-data-exhibits';builder.querySelector('.live-exhibits-content').append(list);}
  list.insertAdjacentHTML('beforeend',exhibitEditor(exhibit,qi,customQuestions[qi].exhibits.length-1));
  builder.open=true;
  selectVisual(builder,customQuestions[qi].exhibits.length-1);
 }
 function deleteDialog(){return deleteTarget?`<div class="live-confirm-backdrop"><section class="live-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="live-delete-title"><span class="live-confirm-icon" aria-hidden="true"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3.5 5.5h13M8 5.5V3.7h4v1.8m-6.5 0 .7 11h7.6l.7-11M8.3 8.5v5.3m3.4-5.3v5.3"/></svg></span><h2 id="live-delete-title">Delete classroom?</h2><p>Do you want to delete <strong>${esc(deleteTarget.name)}</strong>? This also removes its members, questions, and progress.</p>${busyMessage?`<p class="live-pending" role="status">${esc(busyMessage)}</p>`:''}<div class="live-confirm-actions"><button class="btn btn-outline" data-live="cancel-delete" ${actionPending?'disabled':''}>Cancel</button><button class="btn btn-small live-delete-confirm" data-live="confirm-delete" ${actionPending?'disabled':''}>${actionPending?'Deleting…':'Delete classroom'}</button></div></section></div>`:'';}
 function validExhibit(ex){if(!['chart','table','market'].includes(ex.type)||!ex.title.trim()||!ex.rows.length||ex.rows.length>12)return false;if(ex.type==='market')return ex.rows.every(row=>row.company.trim()&&String(row.price).trim()!==''&&String(row.changePercent).trim()!==''&&Number.isFinite(Number(row.price))&&Number(row.price)>=0&&Number.isFinite(Number(row.changePercent)));return ex.rows.length>=2&&ex.rows.every(row=>row.label.trim()&&String(row.value).trim()!==''&&Number.isFinite(Number(row.value)));}
 function questionValidationMessage(questions){for(let i=0;i<questions.length;i++){const q=questions[i],n=i+1;if(q.seconds&&(!Number.isInteger(+q.seconds)||+q.seconds<5||+q.seconds>120))return `Question ${n} needs 5–120 seconds.`;if(q.prompt.trim().length<5)return `Question ${n}: write a question with at least five characters.`;if(!Number.isInteger(q.points)||q.points<1||q.points>10000)return `Question ${n}: set points from 1 to 10,000.`;if(q.choices.length<2||q.choices.length>5)return `Question ${n}: add between two and five answer choices.`;if(q.choices.some(c=>!c.title.trim()))return `Question ${n}: fill in every answer choice.`;if(q.choices.filter(c=>c.isCorrect).length!==1)return `Question ${n}: select one correct answer.`;for(const ex of q.exhibits){if(!validExhibit(ex))return ex.type==='market'?`Question ${n}: add a company name, price, and percentage change to each market row.`:`Question ${n}: add a title and at least two labeled values to the ${ex.type}.`;}}return '';}
 function marketSetup(room){const eligible=eligibleMarketStudents(room);return `<div class="live-market-setup"><div class="live-market-settings-grid"><label>Scenario<select id="market-direction">${[['auto','Automatic'],['balanced','Balanced'],['rally','Growth'],['selloff','Crash'],['rates','Rising rates'],['oil','Oil shock'],['news','Unexpected news'],['volatile','High volatility']].map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><label>Duration<select id="market-duration">${[3,5,10,15,30].map(n=>`<option value="${n}" ${n===5?'selected':''}>${n} minutes</option>`).join('')}</select></label></div><div class="live-market-settings-grid"><label>Volatility<select id="volatility"><option value="0.5">Low</option><option selected value="1">Normal</option><option value="2">High</option></select></label><label>Learning objective<input id="objective" maxlength="180" placeholder="Compare returns and manage risk"></label></div>
 <details><summary>Available companies · choose at least two</summary><div class="company-options">${marketCompanies.map(c=>`<label><input type="checkbox" data-stock checked value="${c.symbol}"> ${esc(c.name)}</label>`).join('')}</div></details><details class="live-market-advanced"  ${marketAdvancedOpen?'open':''}><summary>More market settings <span>Interest rate & starting balance</span></summary><div class="live-market-settings-grid"><label>Interest rate<select id="market-rate">${[0,2,4,6,8,10,12,15].map(n=>`<option value="${n}" ${n===4?'selected':''}>${n}%</option>`).join('')}</select></label><label>Starting balance<select id="market-budget">${[[500000,'QAR 5,000'],[1000000,'QAR 10,000'],[2500000,'QAR 25,000'],[5000000,'QAR 50,000']].map(([v,l])=>`<option value="${v}" ${v===1000000?'selected':''}>${l}</option>`).join('')}</select></label></div></details><p class="live-setup-note">${eligible} signed-in ${eligible===1?'student':'students'} ready. Students need an account to trade and appear on the leaderboard.</p><button class="btn btn-primary" data-live="start-market" ${eligible?'':'disabled'}>Start market competition</button></div>`;}
 function quizSetup(room){const mode=room.challengeMode||'quiz';return `<section class="panel live-setup"><p class="eyebrow">Game setup</p><h2>${mode==='market'?'Set up the market':'Build your quiz'}</h2><p>${mode==='market'?'Give students the same simulated market and compare their portfolios.':'Choose questions from the Bidayaat library, or create your own with answer options and points.'}</p><div class="live-setup-modes" aria-label="Classroom activity type"><button class="btn ${mode==='quiz'?'btn-primary':'btn-outline'} btn-small" data-live="game-mode" data-mode="quiz" aria-pressed="${mode==='quiz'}">Live quiz</button><button class="btn ${mode==='market'?'btn-primary':'btn-outline'} btn-small" data-live="game-mode" data-mode="market" aria-pressed="${mode==='market'}">Market competition</button></div>${mode==='market'?marketSetup(room):`${templateTools()}<div class="live-setup-modes"><button class="btn ${setupMode==='existing'?'btn-primary':'btn-outline'} btn-small" data-live="mode" data-mode="existing" aria-pressed="${setupMode==='existing'}">Choose existing questions</button><button class="btn ${setupMode==='custom'?'btn-primary':'btn-outline'} btn-small" data-live="mode" data-mode="custom" aria-pressed="${setupMode==='custom'}">Create my own questions</button></div>${setupMode==='existing'?`<label for="bank-points">Points per question</label><input id="bank-points" type="number" min="1" max="10000" value="${bankPoints}"><label for="case-search">Find a case</label><input id="case-search" type="search" placeholder="Search by title, topic or level" value="${esc(filter)}"><div class="live-case-list">${curriculumCases.map(c=>`<label class="live-case-option" ${matchesFilter(c)?'':'hidden'}><input type="checkbox" name="case" value="${esc(c.slug)}" ${selectedCases.has(c.slug)?'checked':''}><span><strong>${esc(c.title)}</strong><small>${esc(c.topic||'Finance case')}</small></span></label>`).join('')}</div>`:`<div class="question-workspace">${customQuestionEditor()}<aside data-inline-preview></aside></div>`}<label for="question-timer">Time per question</label><select id="question-timer">${[5,10,15,20,30,45,60,90,120].map(n=>`<option value="${n}" ${n===timer?'selected':''}>${n} seconds${n===30?' · default':''}</option>`).join('')}</select><label for="time-scale">Approved extra time · entire class</label><select id="time-scale">${[1,1.5,2].map(x=>`<option value="${x}" ${x===timeScale?"selected":""}>${x}×</option>`).join("")}</select><p class="live-error" data-builder-error role="alert" hidden></p><small data-save-status>Draft autosaves on this device</small><button class="btn btn-outline" data-live="preview">Preview as student</button><button class="btn btn-primary" data-live="start">Start quiz</button><small class="live-setup-note">${setupMode==='existing'?'Choose one or more cases to start.':'Correct answers earn 70% for accuracy and up to 30% for speed.'}</small>`}</section>`;}
 function renderPreservingDraft(){const fields=[...root.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]),textarea')].map(field=>({name:field.name,value:field.value}));render();const nextFields=[...root.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]),textarea')];fields.forEach((entry,index)=>{if(nextFields[index]?.name===entry.name)nextFields[index].value=entry.value;});}
 const matchesFilter=c=>`${c.title} ${c.topic||''} level ${c.learningLevel} ${c.difficulty||''}`.toLowerCase().includes(filter.toLowerCase());
 const role=()=>Boolean(getToken?.());
 function responseLabel(game){
  const count=game.eligibleCount??game.participantCount;
  return `${game.answeredCount} / ${count} · ${count?Math.round(game.answeredCount*100/count):0}%`;
 }
 function countdown(game){return game?.status==='question'?Math.max(0,Math.ceil((game.deadline-clock())/1000)):0;}
 function presence(room){
  return room.streamCount==null?'Joined includes students who have disconnected.':room.streamCount+' students streaming on this server · Joined includes disconnected students.';
 }
 function attendance(room){
  const ready=room.challengeMode==='market'?eligibleMarketStudents(room):room.members.filter(m=>m.ready).length;
  return ready+' ready · '+room.memberCount+' enrolled';
 }
 function roster(room){return `<div class="live-roster">${(room.members||[]).map((m,i)=>`<div class="live-roster-person"><span class="live-avatar">${esc(m.displayName.slice(0,1).toUpperCase())}</span><span>${esc(m.displayName)}${room.role==='teacher'&&m.email?`<small class="live-member-email">${esc(m.email)}</small>`:''}</span><small>${room.challengeMode==='market'&&m.isGuest?'Sign in':m.ready?`<button class="btn btn-quiet btn-small" data-live="mark-away" data-member="${esc(m.userId)}" aria-label="Mark ${esc(m.displayName)} away">Mark away</button>`:'Away'}</small></div>`).join('')||'<p class="live-empty">Students who join will appear here.</p>'}</div>`;}
 const qarFormat=new Intl.NumberFormat('en',{minimumFractionDigits:2,maximumFractionDigits:2});
 const marketMoney=value=>`QAR ${qarFormat.format(Number(value||0)/100)}`;
 function leaderboard(game,final=false){const market=game.mode==='market';return `<section id="competition-board" class="live-leaderboard panel ${!final&&!market&&!game.rankings.some(p=>p.answered)?'awaiting-scores':''} ${final?'final-board':''}"><div class="live-section-head"><div><p class="eyebrow">${final?'Final results':market?'Market leaderboard':'Live leaderboard'}</p><h2>${market?'Portfolio value':final?'Top players':'Points'}</h2></div><span>${game.rankings.length} ${game.rankings.length===1?'player':'players'}</span></div>${game.rankings.length?`<ol>${game.rankings.map((p,i)=>`<li data-self="${(market?game.myIndex===i:p.isMe)}" class="${p.rank&&p.rank<=3?'live-top-rank':''}"><span class="live-rank">${p.rank??'—'}</span><span>${esc(p.name)}${p.delta?` (${p.delta>0?'↑':'↓'}${Math.abs(p.delta)})`:''}${(market?game.myIndex===i:p.isMe)?' (you)':''}${market?`<small class="live-rank-change ${p.profitLoss>=0?'live-positive':'live-negative'}">${p.profitLoss>=0?'+':''}${marketMoney(p.profitLoss)}</small>`:''}</span><strong>${market?marketMoney(p.value):p.points.toLocaleString()+' pts'}</strong></li>`).join('')}</ol>${!final&&game.rankings.length>3?'<button class="mobile-only rank-toggle" aria-expanded="false">Full leaderboard</button>':''}`:`<p class="live-empty">${market?'Join before the competition starts to appear here.':'Scores appear after the first answer.'}</p>`}</section>`;}
 function renderExhibits(exhibits=[]){
  const number=value=>String(value??'').trim()===''||!Number.isFinite(Number(value))?'—':Number(value).toLocaleString();
  return exhibits.length?`<div class="live-question-materials">${exhibits.map(ex=>{
   if(ex.type==='market')return `<section class="live-question-material"><p class="eyebrow">Market data</p><h3>${esc(ex.title)}</h3><div class="live-market-table"><div class="live-market-head"><span>Company</span><span>Price</span><span>Change</span></div>${ex.rows.map(row=>`<div class="live-market-row"><span><strong>${esc(row.company||'Company')}</strong><small>${esc(row.symbol||'')}</small></span><strong>${number(row.price)} QAR</strong><span class="${Number(row.changePercent)>=0?'live-positive':'live-negative'}">${String(row.changePercent??'').trim()===''?'—':`${Number(row.changePercent)>0?'+':''}${number(row.changePercent)}%`}</span></div>`).join('')}</div></section>`;
   if(ex.type==='table')return `<section class="live-question-material"><p class="eyebrow">Reference table</p><h3>${esc(ex.title)}</h3><table class="live-reference-table"><thead><tr><th>Item</th><th>Value${ex.unit?` (${esc(ex.unit)})`:''}</th></tr></thead><tbody>${ex.rows.map(row=>`<tr><th>${esc(row.label||'Row')}</th><td>${number(row.value)}${ex.unit?' '+esc(ex.unit):''}</td></tr>`).join('')}</tbody></table></section>`;
   const values=ex.rows.map(row=>Number(row.value)).filter(Number.isFinite),max=Math.max(...values.map(Math.abs),1);
   return `<section class="live-question-material"><p class="eyebrow">Bar chart</p><h3>${esc(ex.title)}</h3><div class="live-reference-chart" role="group" aria-label="${esc(ex.title)} chart">${ex.rows.map(row=>{const value=String(row.value??'').trim()===''?null:Number(row.value),width=value===null?0:Math.abs(value)/max*50,left=value===null?50:value<0?50-width:50;return `<div class="live-chart-bar-row"><span>${esc(row.label||'Row')}</span><span class="live-chart-track live-diverging-track"><i class="${value!==null&&value<0?'is-negative':''}" style="left:${left}%;width:${width}%"></i></span><strong>${number(row.value)}${ex.unit?' '+esc(ex.unit):''}</strong></div>`}).join('')}</div></section>`;
  }).join('')}</div>`:'';
 }
 function readExhibitEditor(node){const type=node.dataset.type,get=name=>node.querySelector(`[data-exhibit-field="${name}"]`)?.value||'';const rows=[...node.querySelectorAll('[data-exhibit-row]')].map(row=>type==='market'?{company:row.querySelector('[data-row-field="company"]')?.value||'',symbol:row.querySelector('[data-row-field="symbol"]')?.value||'',price:row.querySelector('[data-row-field="price"]')?.value||'',changePercent:row.querySelector('[data-row-field="changePercent"]')?.value||''}:{label:row.querySelector('[data-row-field="label"]')?.value||'',value:row.querySelector('[data-row-field="value"]')?.value||''});return{type,title:get('title'),unit:get('unit'),rows};}
 function updateExhibitPreview(node){const preview=node?.querySelector('[data-exhibit-preview]');if(preview)preview.innerHTML=renderExhibits([readExhibitEditor(node)]);const active=node.closest('.live-exhibits-builder')?.querySelector('[data-visual-tab][aria-pressed=true]');if(active)active.textContent=(Number(active.dataset.visualTab)+1)+' · '+(node.querySelector('[data-exhibit-field=title]').value||'Untitled');}

 function sparkline(history){const values=(history||[]).slice(-32).map(Number);if(values.length<2)return '';const min=Math.min(...values),max=Math.max(...values),range=max-min||1,points=values.map((v,i)=>`${(i*120/(values.length-1)).toFixed(1)},${(30-(v-min)/range*26).toFixed(1)}`).join(' ');return `<svg class="live-market-sparkline" viewBox="0 0 120 32" role="img" aria-label="Recent prices in QAR, from ${marketMoney(values[0])} to ${marketMoney(values.at(-1))}. Low ${marketMoney(min)}, high ${marketMoney(max)}."><polyline points="${points}" fill="none" stroke="${values.at(-1)>=values[0]?'#168b42':'#c43d48'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;}
 function rankLabel(game){
  const index=(game.myRank||0)-1;
  return index<0?'':`<a class="personal-rank" href="#competition-board">#${index+1} of ${game.rankings.length}</a>`;
 }
 function tradeHistory(portfolio){
  return `<ul class="recent-orders">${portfolio.trades.map(t=>
   `<li>${t.side==='buy'?'Bought':'Sold'} ${t.quantity} × ${esc(t.symbol)} · ${marketMoney(t.amount)}</li>`
  ).join('')||'<li>No trades yet.</li>'}</ul>`;
 }
 function marketStats(game){
  const portfolio=game.myPortfolio;
  return `<details class="market-context" ${phone.matches?"":"open"}><summary>Market info</summary><p class="live-market-scenario">${esc(game.conditionLabel)} · ${game.interestRatePercent}% interest rate · ${game.durationMinutes} minutes</p><div class="live-market-stats"><div><small>Market index</small><strong>${(game.index/100).toFixed(2)}</strong></div><div><small>Current conditions</small><strong>${esc(game.regime)}</strong></div><div><small>Students trading</small><strong>${game.participantCount}</strong></div></div></details>${portfolio?`<div class="live-market-portfolio"><div><small>Portfolio value</small><strong>${marketMoney(portfolio.totalValue)}</strong></div><div><small>Available cash</small><strong>${marketMoney(portfolio.cash)}</strong></div><div><small>Profit / loss</small><strong class="${portfolio.profitLoss>=0?'live-positive':'live-negative'}">${portfolio.profitLoss>=0?'+':''}${marketMoney(portfolio.profitLoss)}</strong></div></div>`:''}`;
 }
 function marketQuote(c,held){
  return `${sparkline(c.history)}<div class="live-market-price"><strong>${marketMoney(c.price)}</strong><small class="${c.changePercent>=0?'live-positive':'live-negative'}">${c.changePercent>=0?'+':''}${c.changePercent.toFixed(2)}%</small></div><div class="live-market-quotes"><small>Buy ${marketMoney(c.ask)}</small><small>Sell ${marketMoney(c.bid)}</small><small>Owned ${held}</small></div>`;
 }
 function eventCard(g){
  const event=g.events?.[0];
  return `<div class="event-card" aria-live="polite">${event?`<strong>${esc(event.title)} · ${event.tick}s</strong><p>${esc(event.body)}</p><details><summary>Price changes (${event.impacts.length})</summary>${event.impacts.map(x=>`<p>${g.myPortfolio?`<button class="event-stock" data-live="event-stock" data-symbol="${esc(x.symbol)}">${esc(x.symbol)} · ${g.myPortfolio.holdings[x.symbol]?.quantity||0} held</button>`:esc(x.symbol)} · ${marketMoney(x.before)} → ${marketMoney(x.after)}${x.before>0?` (${x.after>x.before?'+':''}${((x.after/x.before-1)*100).toFixed(1)}%)`:''}</p>`).join('')}<p>Compare the affected companies with your holdings. How much of your portfolio moved with this event?</p></details>`:'Watch for a market event at 15 seconds.'}</div>`;
 }
 function reflection(g){
  const a=g.analysis;if(!a)return '';
  const investment=x=>x?esc(x.symbol)+' '+marketMoney(x.pnl):'None';
  return `<div class="recap"><h3>#${g.myRank} · ${marketMoney(a.value)} · ${a.returnPct.toFixed(2)}%</h3>
   <p>Starting cash · ${marketMoney(g.myPortfolio.startingCash)}</p><p>Market index · ${a.benchmarkPct.toFixed(2)}% · ${(a.returnPct-a.benchmarkPct).toFixed(2)} percentage points versus market</p>
   ${a.worst?`<p>Best · ${investment(a.best)}<br>Worst · ${investment(a.worst)}</p>`:a.best?`<p>Only investment · ${investment(a.best)}</p>`:''}
   ${a.largestSector?`<p>${esc(a.largestSector)} · ${a.concentration.toFixed(1)}% of invested money</p>`:''}
   <p>${a.sectors} sectors held · ${a.drawdown.toFixed(2)}% maximum drawdown</p><p>${esc(a.takeaway)}</p></div>`;
 }
 function compareStrategies(g){
  const rows=g.strategies||[];
  if(!rows.length)return '';
  const avg=rows.reduce((n,r)=>n+r.value,0)/rows.length;
  const invested=rows.filter(r=>r.positions.length);
  const broad=Math.max(0,...invested.map(r=>r.effectiveSectors));
  const low=Math.min(...invested.map(r=>r.drawdown));
  return `<div data-strategies><p>Class average · ${marketMoney(avg)}</p>
   ${g.status==='finished'&&invested.length?`<p>${broad>1?'Most balanced sector allocation · '+invested.filter(r=>r.effectiveSectors===broad).map(r=>esc(r.name)).join(', '):'No portfolio held multiple sectors.'}</p><p>Smallest drawdown among current investors · ${low.toFixed(2)}% · ${invested.filter(r=>r.drawdown===low).map(r=>esc(r.name)).join(', ')}</p>`:''}
   ${rows.map(r=>`<p><strong>#${r.rank} ${esc(r.name)}</strong> · ${r.sectors} sectors · ${r.drawdown.toFixed(2)}% drawdown<br>Cash ${marketMoney(r.cash)} ${r.positions.map(h=>` · ${esc(h.symbol)} × ${h.quantity}`).join('')}</p>`).join('')}</div>`;
 }
 function strategyPanel(g){
  return g.isTeacher?`<details class="class-strategies"><summary>Compare portfolios</summary>${compareStrategies(g)}</details>`:'';
 }
 function marketCompetitionView(room,game){const portfolio=game.myPortfolio,remaining=Math.max(0,Math.ceil((game.endAt-(game.pausedAt??clock()))/1000));if(game.status==='finished')return `<div class="live-market-finish"><section class="live-game panel"><p class="eyebrow">Market competition complete</p><h2>Final standings</h2>${reflection(game)}${strategyPanel(game)}${game.finishedAt&&game.finishedAt<game.endAt-1000?'<p>The teacher ended the competition.</p>':''}<div class="live-podium">${(game.rankings||[]).filter(p=>p.rank<=3).slice(0,3).map((p,i)=>`<div class="live-podium-card rank-${p.rank||i+1}"><span>#${p.rank||i+1}</span><strong>${esc(p.name)}</strong><small>${marketMoney(p.value)}</small></div>`).join('')||'<p>No students joined this competition.</p>'}</div>${game.isTeacher?'<button class="btn btn-primary" data-live="reset">Set up another activity</button>':'<button class="btn btn-outline" data-live="back">All classrooms</button>'}</section>${leaderboard(game,true)}</div>`;
  const positions=portfolio?.holdings||{};return `<div class="live-market-competition" data-pane="market"><section class="live-game panel live-market-summary"><div class="live-game-top"><strong data-worth>${portfolio?marketMoney(portfolio.totalValue):"Market"}</strong>${rankLabel(game)}<span class="live-clock" role="timer" aria-label="Trading time remaining" data-market-clock>${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}</span></div><h2>${esc(room.name)}</h2><p>${esc(game.objective)}</p>${marketStats(game)}${eventCard(game)}${strategyPanel(game)}
 <p data-halted role="status" ${game.pausedAt==null?'hidden':''}>Paused by your teacher. Prices, trading and the clock are frozen.</p>
 ${game.isTeacher?`<div class="host-market-controls"><button class="btn btn-outline" data-live="${game.pausedAt==null?'pause-market':'resume-market'}">${game.pausedAt==null?'Pause':'Resume'}</button><button class="btn btn-outline" data-live="send-news" ${game.pausedAt!=null?'disabled':''}>Trigger product recall</button><span role="status" data-news-status></span></div>`:''}
 ${portfolio?'<nav class="competition-tabs" aria-label="Competition views"><button data-pane="market" aria-pressed="true">Market</button><button data-pane="holdings" aria-pressed="false">Holdings</button><button data-pane="board" aria-pressed="false">Leaderboard</button></nav>':''}${game.isTeacher?'<button class="btn btn-outline" data-live="finish">End competition</button>':''}${portfolio?'<a class="trade-jump" href="#trade-companies">Trade companies ↓</a>':''}<p class="live-market-disclaimer">Simulated prices and virtual QAR only. Your choices do not affect real markets.</p></section>${!portfolio&&!game.isTeacher?`<section class="panel live-market-account-required"><h2>${role()?'You joined after the market started':'Sign in to trade'}</h2><p>${role()?'You can follow the leaderboard. Ask your teacher to start another round to trade.':'This competition needs a verified account so your portfolio and result stay linked to your email.'}</p>${role()?'':'<button class="btn btn-primary" data-live="signin">Sign in with email</button>'}</section>`:''}${portfolio?`<section class="panel live-market-watch" id="trade-companies"><div class="live-section-head"><div><p class="eyebrow">Shared market</p><h2>Trade companies</h2></div><span>${game.companies.length} companies</span></div><p class="live-market-intro">Choose a company, enter shares and tap Buy or Sell. Highest portfolio value wins.</p><div class="phone-trade-tools"><label class="mobile-only positions-filter"><input type="checkbox" data-owned-only> My holdings</label><details class="order-log"><summary>Recent trades</summary>${tradeHistory(portfolio)}</details></div><input class="company-filter" type="search" autocomplete="off" aria-label="Find a company" placeholder="Company or symbol"><div class="trade-receipt" role="status"></div><p data-no-company hidden>No matches. Check your search or turn off My holdings.</p><div class="live-market-company-list">${game.companies.map(c=>{const held=positions[c.symbol]?.quantity||0;return `<article class="live-market-company"><div class="live-market-company-name"><strong>${esc(c.name)}</strong> <small>${esc(c.symbol)} · ${esc(c.sector)}</small></div>${marketQuote(c,held)}<details class="live-market-trade-details" ${game.pausedAt!=null?"inert":""} data-symbol="${esc(c.symbol)}" ${!matchMedia('(max-width: 760px)').matches||tradeOpenSymbol===c.symbol?'open':''}><summary>Trade ${esc(c.symbol)} <span>${held?"Owned "+held:""}</span></summary><small class="mobile-only trade-help">Enter shares. Buy at the ask price or sell at the bid.</small><div class="live-market-order"><label class="visually-hidden" for="market-qty-${esc(c.symbol)}">${esc(c.name)} shares</label><input id="market-qty-${esc(c.symbol)}" type="number" min="1" step="1" value="1" data-market-quantity="${esc(c.symbol)}"><button class="btn btn-primary btn-small" data-live="market-trade" data-symbol="${esc(c.symbol)}" data-side="buy">Buy</button><button class="btn btn-outline btn-small" data-live="market-trade" data-symbol="${esc(c.symbol)}" data-side="sell" ${held?'':'disabled'}>Sell</button></div><small role="status" class="order-feedback"></small></details></article>`;}).join('')}</div></section>`:''}${leaderboard(game)}</div>`;}
 // Keep the order inputs, open drawers and scroll containers mounted through price ticks.
 function refreshMarket(game){
  const panel=root.querySelector('[data-strategies]');
  if(panel&&game.isTeacher&&panel.parentElement.open)panel.outerHTML=compareStrategies(game);
  const paused=game.pausedAt!=null;
  const notice=root.querySelector('[data-halted]');
  if(notice)notice.hidden=!paused;
  const control=root.querySelector('[data-live="pause-market"],[data-live="resume-market"]');
  if(control){
   control.dataset.live=paused?'resume-market':'pause-market';
   control.textContent=paused?'Resume':'Pause';
   root.querySelector('[data-live="send-news"]').disabled=paused;
  }
  for(const drawer of root.querySelectorAll('.live-market-trade-details'))drawer.inert=paused;
  const worth=root.querySelector('[data-worth]');
  if(worth&&game.myPortfolio)worth.textContent=marketMoney(game.myPortfolio.totalValue);
  const event=root.querySelector('.event-card'),tick=String(game.events?.[0]?.tick||0);
  if(event&&game.myPortfolio){
   for(const button of event.querySelectorAll('[data-symbol]')){
    const symbol=button.dataset.symbol;
    const label=symbol+' · '+(game.myPortfolio.holdings[symbol]?.quantity||0)+' held';
    if(button.textContent!==label)button.textContent=label;
   }
  }
  if(event&&event.dataset.tick!==tick){const status=root.querySelector('[data-news-status]');if(status&&game.events?.length)status.textContent='';event.outerHTML=eventCard(game);root.querySelector('.event-card').dataset.tick=tick;}
  const template=document.createElement('template');
  template.innerHTML=rankLabel(game)+marketStats(game)+leaderboard(game);
  for(const selector of ['.personal-rank','.live-market-stats','.live-market-portfolio','.live-leaderboard ol']){
   const current=root.querySelector(selector),next=template.content.querySelector(selector);
   if(current && next && current.innerHTML!==next.innerHTML){
    if(current.tagName!=='OL'){current.replaceChildren(...next.childNodes);continue;}
    const previous=current.querySelector('[data-self=true] .live-rank')?.textContent;
    const rows=Array.from(current.children);
    rows.slice(next.children.length).forEach(row=>row.remove());
    Array.from(next.children).forEach((row,i)=>{
     if(!rows[i])current.append(row);
     else if(!rows[i].isEqualNode(row))rows[i].replaceWith(row);
    });
    highlightRank(current,previous);
   }
  }
  if(!game.myPortfolio)return;
  const history=root.querySelector('.recent-orders');
  if(history&&history.dataset.last!==String(game.myPortfolio.trades[0]?.id)){
   history.outerHTML=tradeHistory(game.myPortfolio);
   root.querySelector('.recent-orders').dataset.last=String(game.myPortfolio.trades[0]?.id);
  }
  const companies=new Map(game.companies.map(c=>[c.symbol,c]));
  for(const drawer of root.querySelectorAll('.live-market-trade-details')){
   const company=companies.get(drawer.dataset.symbol);
   if(!company)continue;
   const held=game.myPortfolio.holdings[company.symbol]?.quantity||0;
   const owned=drawer.querySelector('summary span');
   const label=held?'Owned '+held:'';
   if(owned.textContent!==label)owned.textContent=label;
   drawer.querySelector('[data-side="sell"]').disabled=!held;
   const row=drawer.parentElement;
   const markup=marketQuote(company,held);
   if(quoteCache.get(row)===markup)continue;
   quoteCache.set(row,markup);
   template.innerHTML=markup;
   for(const child of row.querySelectorAll('.live-market-sparkline,.live-market-price,.live-market-quotes'))child.remove();
   drawer.before(template.content);
  }
 }
 function quizHistory(room){
  const reports=(room.results||[]).filter(r=>r.questions?.length);
  if(!reports.length)return '';
  return `<details class="quiz-history"><summary>Question reports (${reports.length})</summary>${reports.map(r=>`<details><summary>${esc(new Date(r.finishedAt).toLocaleString())} · ${r.rows.length} students</summary>
    ${r.questions.map((q,i)=>`<p><strong>${i+1}. ${esc(q.prompt)}</strong><br>${esc(q.topic)} · ${q.correct} of ${q.eligible} correct · ${q.skipped} skipped · ${q.mean==null?'No submissions':q.mean+'s average'}<br>${q.counts.map((n,j)=>String.fromCharCode(65+j)+' · '+n).join(' / ')}</p>`).join('')}</details>`).join('')}</details>`;
 }
 function gameView(room){const game=room.liveGame;if(!game)return '';if(game.mode==='market')return marketCompetitionView(room,game);
  if(game.status==='paused')return `<section class="panel live-game intermission"><h2 role="status">Quiz paused</h2><p>The timer has stopped. Submitted answers are saved.</p>${game.isTeacher?'<button class="btn btn-primary" data-live="resume-quiz">Resume question</button><button class="btn btn-outline" data-live="finish">End test</button>':'<p>Wait for your teacher to resume.</p>'}</section>`;
  if(game.needsCheckIn)return '<section class="panel live-game"><h2>Quiz in progress</h2><button class="btn btn-primary" data-live="check-in">Join quiz</button></section>';
  if(game.status==='finished')return `<div class="live-game-layout"><section class="live-game panel"><p class="eyebrow">Game complete</p><h2>Final rankings</h2>${takeaway(game)}<div class="live-podium">${(game.topThree||[]).map((p,i)=>`<div class="live-podium-card rank-${p.rank||i+1}"><span>#${p.rank||i+1}</span><strong>${esc(p.name)}</strong><small>${p.points.toLocaleString()} points</small></div>`).join('')||'<p>No scores recorded.</p>'}</div><div class="live-final-actions"><button class="btn btn-outline" data-live="back">Back to all classrooms</button>${game.isTeacher?'<button class="btn btn-primary" data-live="reset">Set up another game</button>':''}</div></section>${leaderboard(game,true)}</div>`;
  if(game.status==='countdown'||game.status==='locked'||game.late){
   const countdown=game.status==='countdown';
   return `<section class="panel live-game intermission"><p class="eyebrow">Question ${game.questionIndex+1} of ${game.totalQuestions}</p>
    <h2>${game.late?'You’ll play from the next question':countdown?'Get ready':game.myAnswer?'Answer submitted':'Answers locked'}</h2>
    ${countdown?'<strong role="status" data-countdown></strong>':game.isTeacher?'<button class="btn btn-primary" data-live="reveal">Reveal answer</button>':'<p>Waiting for your teacher.</p>'}
    ${game.isTeacher?'<button class="btn btn-outline" data-live="finish">End test</button>':''}</section>${leaderboard(game)}`;
  }
  const q=game.question;if(!q)return '';
  const lesson=game.caseSlug && curriculumCases.find(c=>c.slug===game.caseSlug)?.content;
  const material=lesson ? `<div class="quiz-evidence"><p>${esc(lesson.story)}</p>
   <dl>${lesson.facts.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
   ${lesson.stockIsEvidence?renderStockLessonChart(lesson.stockSymbol):renderCaseGraph(lesson.graph)}
  </div>` : renderExhibits(q.exhibits);
  if(game.status==='question')return `<div class="live-game-layout ${game.isTeacher?'':'student-quiz'}"><section class="live-game panel"><div class="live-game-top"><span class="live-chip">Question ${game.questionIndex+1} of ${game.totalQuestions}</span><span class="live-clock" role="timer" aria-label="Question time remaining" data-clock>${countdown(game)}s</span></div><div class="live-progress"><span style="transform:scaleX(${Math.max(0,Math.min(1,countdown(game)/game.timerSeconds))})"></span></div><h2 class="quiz-prompt">${esc(q.prompt)}</h2>${material&&!game.isTeacher&&!game.myAnswer?'<a class="live-answer-jump" href="#live-answer-choices">Answer choices ↓</a>':''}${material?`<details class="quiz-material" ${!phone.matches||!lesson?'open':''}><summary>${lesson?'Read case and data':'Question data'}</summary>${material}</details>`:''}${game.isTeacher&&q.title&&q.title!==q.prompt?`<p class="live-case-title">${esc(q.title)}</p>`:''}${game.isTeacher?`<div class="live-teacher-wait"><strong>${responseLabel(game)}</strong><span>students answered</span></div><div class="live-actions"><button class="btn btn-outline" data-live="pause-quiz">Pause</button><button class="btn btn-outline" data-live="finish">End test</button></div>`:game.myAnswer?`<div class="live-answer-saved" role="status"><span class="live-answer-check">✓</span><div><strong>Answer submitted</strong><p>Waiting for your teacher to reveal the answer.</p></div></div>`:`<div class="live-choices" id="live-answer-choices">${q.choices.map((c,i)=>`<button class="live-choice choice-${i%4}" data-live="answer" data-choice="${esc(c.id)}"><span>${String.fromCharCode(65+i)}</span>${esc(c.title)}</button>`).join('')}</div>`}</section>${leaderboard(game)}</div>`;
  return `<div class="live-game-layout ${game.isTeacher?'':'student-quiz'}"><section class="live-game panel"><div class="live-game-top"><span class="live-chip">Question ${game.questionIndex+1} of ${game.totalQuestions}</span><span class="live-chip">${game.answeredCount} answered</span></div><h2 class="quiz-prompt">${esc(q.prompt)}</h2>${material}<div class="live-choices reveal-choices">${q.choices.map((c,i)=>`<div class="live-choice ${c.id===q.correctChoiceId?'is-correct':''}"><span>${String.fromCharCode(65+i)}</span>${esc(c.title)}${c.id===q.correctChoiceId?'<b>✓ Correct</b>':''}</div>`).join('')}</div>${game.isTeacher&&game.distribution?`<section class="quiz-breakdown"><h3>Responses</h3>${game.distribution.map((n,i)=>`<p>${String.fromCharCode(65+i)} <progress aria-label="Option ${i+1}" value="${n}" max="${game.answeredCount||1}"></progress> ${n}</p>`).join('')}<p>${game.revisit?'Review the reasoning before moving on.':'Ask a student to explain their choice.'}</p></section>`:''}<p class="live-explanation">${esc(q.explanation)}</p>${game.myAnswer?`<div class="live-score-callout" role="status"><strong>${game.myAnswer.correct?'Correct!':'Not quite.'} +${game.myAnswer.points} points</strong><span>Rank #${game.myRank}${game.delta?` · ${game.delta>0?'↑':'↓'} ${Math.abs(game.delta)}`:''}</span><small>${game.myAnswer.accuracy??game.myAnswer.points} accuracy + ${game.myAnswer.speed||0} speed</small></div>`:''}${game.isTeacher?`<div class="live-final-actions"><button class="btn btn-outline" data-live="finish">End test</button><button class="btn btn-primary" data-live="next">${game.questionIndex+1===game.totalQuestions?'Show final rankings':'Next question'}</button></div>`:`<p class="live-waiting">The teacher will continue in a moment.</p>`}</section>${leaderboard(game)}</div>`;
 }
 function render(){if(disposed)return;const room=selected(),loggedIn=role();
  if(!room&&requestedCode&&!loggedIn){
   const market=inviteInfo?.mode==='market';
   updateRoot(`<section class="container live-page"><header class="live-heading"><p class="eyebrow">Classroom invitation</p><h1>${esc(inviteInfo?.name||'Join your classroom')}</h1><p>${market?'Sign in with your email to join this market competition and save your results.':'Enter your name to join the live quiz. No account needed.'}</p></header>${market?`<div class="panel live-join-form"><button class="btn btn-primary" data-live="signin">Sign in to join</button>${error?`<p class="live-error" role="alert">${esc(error)}</p>`:''}</div>`:`<form class="panel live-join-form" data-form="join"><label for="guest-name">Your name</label><input id="guest-name" name="name" maxlength="80" required autocomplete="name" placeholder="Enter your name"><input type="hidden" name="code" value="${esc(requestedCode)}"><button class="btn btn-primary" type="submit">Join classroom</button>${error?`<p class="live-error" role="alert">${esc(error)}</p>`:''}</form>`}</section>`,true);return;
  }
  if(!room&&!loggedIn&&!data.rooms.length){updateRoot(`<section class="container live-page"><header class="live-heading"><p class="eyebrow">Bidayaat classrooms</p><h1>Learn together</h1><p>Join a quiz with your name and code. Market competitions require email sign-in.</p></header><form class="panel live-join-form" data-form="join"><label for="guest-name">Your name</label><input id="guest-name" name="name" maxlength="80" required autocomplete="name" placeholder="Enter your name"><label for="join-code">Classroom code</label><input id="join-code" name="code" required maxlength="32" placeholder="Code from your teacher"><button class="btn btn-primary" type="submit">Join classroom</button><div class="live-signin"><span>Are you a teacher or have an account?</span><button type="button" class="btn btn-quiet" data-live="signin">Sign in</button></div>${error?`<p class="live-error" role="alert">${esc(error)}</p>`:''}</form></section>`,true);return;}
  if(!room){updateRoot(`<section class="container live-page"><header class="live-heading"><p class="eyebrow">Bidayaat classrooms</p><h1>Your classrooms</h1><p>${loggedIn?'Open a classroom or join with a code.':'Your guest classroom'}</p></header>${error?`<p class="live-error" role="alert">${esc(error)}</p>`:''}${loggedIn?`<div class="live-create-grid">${data.canTeach?`<form class="panel live-create-form" data-form="create"><h2>Create a classroom</h2><fieldset class="activity-kind"><legend>Activity</legend><label><input type="radio" name="mode" value="quiz" checked>Live quiz<small>Name and code</small></label><label><input type="radio" name="mode" value="market">Market competition<small>Verified account</small></label></fieldset><label for="room-name">Classroom name</label><input id="room-name" name="name" required minlength="2" maxlength="100" placeholder="e.g. Year 10 Economics"><button class="btn btn-primary" type="submit">Create classroom</button><p class="live-pending" data-submit-pending role="status" hidden></p></form><p class="live-desktop-note">Use a laptop to create or host a classroom.</p>`:''}<form class="panel live-create-form" data-form="join"><h2>Join a classroom</h2><label for="join-code-account">Classroom code</label><input id="join-code-account" name="code" required maxlength="32" placeholder="Code from your teacher"><button class="btn btn-outline" type="submit">Join classroom</button><p class="live-pending" data-submit-pending role="status" hidden></p></form></div>`:''}${data.rooms.length?`<section class="live-existing-rooms"><div class="live-section-head"><div><h2>Existing classrooms</h2><p class="live-list-hint">Select a classroom to open its lobby.</p></div><span>${data.rooms.length} ${data.rooms.length===1?'classroom':'classrooms'}</span></div><div class="live-room-grid">${['Live now','Ready','Previous'].map(label=>{
 const rooms=data.rooms.filter(r=>(!r.liveGame?'Ready':r.liveGame.status==='finished'?'Previous':'Live now')===label);
 return rooms.length?`<h3 style="grid-column:1/-1">${label}</h3>${rooms.map(r=>`<article class="live-room-row panel" data-active="${!!r.liveGame&&r.liveGame.status!=='finished'}"><button class="live-room-card" data-live="select" data-id="${r.id}"><span class="live-chip">${r.role==='teacher'?'Teacher':'Student'}</span><h2>${esc(r.name)}</h2><p>${r.memberCount??r.members?.length??0} ${r.memberCount===1?'student':'students'} · ${r.liveGame?.status==='finished'?'Final results':r.liveGame?.mode==='market'?'Market live':r.liveGame?'Quiz live':'Ready to play'}</p><span class="live-open-classroom">Open classroom <span aria-hidden="true">→</span></span></button>${r.role==='teacher'?`<button class="btn btn-small live-delete" aria-label="Delete classroom ${esc(r.name)}" data-live="delete" data-id="${r.id}"><svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3.5 5.5h13M8 5.5V3.7h4v1.8m-6.5 0 .7 11h7.6l.7-11M8.3 8.5v5.3m3.4-5.3v5.3"/></svg> Delete classroom</button>`:''}</article>`).join('')}`:'';}).join('')}</div></section>`:''}${deleteDialog()}</section>`,true);return;}
  const isTeacher=room.role==='teacher',game=room.liveGame;if(isTeacher&&!game)openDraft(room);
  const link=`${location.origin}/?view=classrooms&classroom=${encodeURIComponent(room.code)}`;
  updateRoot(`<section class="container live-page" ${game&&game.status!=='finished'?'data-immersive':''}><button class="btn btn-quiet live-back" data-live="back">${game&&game.status!=='finished'?'Exit activity':'← All classrooms'}</button>${isTeacher?'<button class="btn btn-outline present-room" data-live="present">Full screen</button>':''}<header class="live-heading"><p class="eyebrow">${isTeacher?'Teacher lobby':'Classroom'}</p><h1>${esc(room.name)}</h1><p>${game?.status==='finished'?'Final results are in.':game?(game.mode==='market'?'Market competition is live. Trade before the timer ends.':'Quiz is live. Answer each question before the timer ends.'):isTeacher?'Your students can join while you prepare the activity.':'Waiting for your teacher to start an activity.'}</p></header>${error?`<p class="live-error" role="alert">${esc(error)}</p>`:''}${busyMessage?`<p class="live-pending live-action-pending" role="status">${esc(busyMessage)}</p>`:''}${isTeacher&&room.results?.length&&(!game||game.status==="finished")?'<button class="btn btn-outline" data-live="export-csv">Export CSV</button> <button class="btn btn-outline" data-live="export">Export JSON</button>':""}${isTeacher&&(!game||game.status==='finished')?quizHistory(room):''}${game?gameView(room):`<div class="live-lobby-grid"><section class="panel live-lobby-main"><div class="live-section-head"><div><p class="eyebrow">Waiting room</p><h2>${isTeacher?attendance(room):room.ready?'You’re ready':'Check in for this activity'}</h2></div></div>${isTeacher?`<small data-presence>${presence(room)}</small><div class="project-invite">${inviteQR(link)}<strong>${esc(room.code)}</strong></div>
 <details class="quiz-history"><summary>Classroom settings</summary>
 <button class="btn btn-outline" data-live="rename-room">Rename classroom</button>
 <button class="btn btn-outline" data-live="rotate-invite">Replace invite code</button>
 </details><details class="live-roster-details" ${!matchMedia('(max-width: 760px)').matches||rosterOpen?'open':''}><summary>Students joined <span>${room.memberCount??room.members?.length??0}</span></summary>${roster(room)}</details>`:room.ready?'<p class="live-empty">Your teacher will start the activity here.</p>':'<button class="btn btn-primary" data-live="ready">I’m ready</button>'}${isTeacher?`<div class="live-share"><label for="invite-link">Invite link</label><div><input id="invite-link" readonly value="${esc(link)}"><button class="btn btn-outline btn-small" data-live="copy">Copy link</button></div><small>${room.challengeMode==='market'?'Students sign in with their email to join and trade in this competition.':'Students can join the quiz with a name and code; no account is required.'}</small></div>`:''}</section>${isTeacher?`${quizSetup(room)}<p class="live-desktop-note">Open this classroom on a laptop to prepare a quiz or market competition.</p>`:''}</div>`}</section>`,true);
  if(root.querySelector('.question-workspace')){
   const lobby=root.querySelector('.live-lobby-main');
   const drawer=document.createElement('details');
   drawer.className='builder-lobby';
   drawer.innerHTML='<summary>Waiting room · '+esc(room.code)+' <span data-builder-ready>'+attendance(room)+'</span></summary>';
   lobby.before(drawer);
   drawer.append(lobby);
  }
  drawPreview();
  for(const [id,value] of Object.entries(marketSettings.get(selectedId)||{})){
   const field=root.querySelector('#'+id);
   if(field)field.value=value;
  }

 }
 async function submit(e){const form=e.target.closest('[data-form]');if(!form)return;e.preventDefault();error='';const fd=new FormData(form),values=Object.fromEntries(fd),pending=form.querySelector('[data-submit-pending]'),button=form.querySelector('[type="submit"]');button.disabled=true;if(pending){pending.hidden=false;pending.textContent=form.dataset.form==='create'?'Creating classroom…':'Joining classroom…';}try{if(form.dataset.form==='create')await mutate({action:'create',name:fd.get('name'),mode:fd.get('mode')});else{const code=String(fd.get('code')||'').trim();
    if(!role()&&!requestedCode){
      const info=await classroomRequest({action:'inspect',code},options());
      if(info.invitation.mode==='market'){setClassroomInUrl(code);return onSignIn?.(code);}
    }
    await mutate({action:'join',code,name:fd.get('name')});}pendingRender=false;render();}catch(err){error=err.message;pendingRender=false;render();for(const [name,value] of Object.entries(values)){const field=root.querySelector('form[data-form="'+form.dataset.form+'"]')?.elements.namedItem(name);if(field)field.value=value;}}}
 async function click(e){
  const tab=e.target.closest('button[data-pane],.personal-rank');
  if(tab){
   e.preventDefault();
   const pane=tab.dataset.pane||'board',container=root.querySelector('.live-market-competition');
   container.dataset.pane=pane;
   for(const button of container.querySelectorAll('button[data-pane]'))button.setAttribute('aria-pressed',String(button.dataset.pane===pane));
   const check=container.querySelector('[data-owned-only]');
   if(check){check.checked=pane==='holdings';container.querySelector('.company-filter').value='';change({target:check});}
   return;
  }
  const visual=e.target.closest('[data-visual-tab]');
  if(visual){
   const section=visual.closest('.live-exhibits-builder'),index=Number(visual.dataset.visualTab);
   selectVisual(section,index);
   section.querySelectorAll('[data-visual-tab]')[index]?.focus({preventScroll:true});
   return;
  }
  const toggle=e.target.closest('.rank-toggle');
  if(toggle){
   const show=toggle.getAttribute('aria-expanded')!=='true';
   toggle.setAttribute('aria-expanded',String(show));
   toggle.textContent=show?'Show top three':'Full leaderboard';
   toggle.closest('.live-leaderboard').querySelector('ol').scrollIntoView({block:'nearest'});
   return;
  }
  const question=e.target.closest('.live-question-summary');if(question){queueMicrotask(drawPreview);activeQuestion=question.parentElement.open?-1:Number(question.closest('[data-question-index]').dataset.questionIndex);for(const card of root.querySelectorAll('[data-custom-question]'))if(card!==question.parentElement)card.open=false;}const b=e.target.closest('[data-live]');if(!b||actionPending)return;const action=b.dataset.live;if(['back','game-mode','mode','start'].includes(action))saveDraft();try{error='';
 if(action==='event-stock'){
  root.querySelector('button[data-pane="market"]')?.click();
  const drawer=[...root.querySelectorAll('.live-market-trade-details')].find(d=>d.dataset.symbol===b.dataset.symbol);
  if(drawer){drawer.open=true;drawer.scrollIntoView({block:'center'});drawer.querySelector('summary')?.focus({preventScroll:true});}
  return;
 }
 if(['pause-market','resume-market','send-news'].includes(action)){
  const game=selected().liveGame;
  await mutate({action,roomId:selectedId,gameId:game.id});
  if(selected().liveGame.status!=='active'){render();return;}
  refreshMarket(selected().liveGame);
  if(action==='send-news')root.querySelector('[data-news-status]').textContent='Recall scheduled for the next available price update.';
  return;
 }
 if(action==='present'){
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(root.requestFullscreen)await root.requestFullscreen();
  else throw Error('Use your browser’s full screen option to present.');
  return;
 }
 if(['move-up','move-down','duplicate'].includes(action)){
  customQuestions=readCustomDraft();
  const from=Number(b.dataset.index),to=from+(action==='move-up'?-1:1);
  if(action==='duplicate'){
   if(customQuestions.length>=30)return;
   customQuestions.splice(to,0,structuredClone(customQuestions[from]));
  }else{
   if(to<0||to>=customQuestions.length)return;
   [customQuestions[to],customQuestions[from]]=[customQuestions[from],customQuestions[to]];
  }
  b.dataset.index=String(to);
  refreshEditor(b);
  saveDraft();
  root.querySelector(`#custom-prompt-${to}`)?.focus({preventScroll:true});
  return;
 }
 if(action==='example-rows'||action==='import-rows'){
  const qi=Number(b.dataset.questionIndex),ei=Number(b.dataset.exhibitIndex);
  customQuestions=readCustomDraft();
  const ex=customQuestions[qi].exhibits[ei];
  const node=b.closest('[data-custom-exhibit]');
  const paste=node.querySelector('.paste-rows');
  let incoming;
  if(action==='import-rows'){
   try{incoming=parseExhibit(paste.querySelector('textarea').value,ex.type);}
   catch(err){paste.querySelector('[role=alert]').textContent=err.message;return;}
  }
  if([...node.querySelectorAll('[data-exhibit-row] input')].some(i=>i.value.trim())&&!confirm('Replace the current rows with '+(incoming?'the pasted data':'editable examples')+'?'))return;
  if(incoming){
   ex.rows=incoming;
   paste.querySelector('[role=alert]').textContent='';
   paste.open=false;paste.querySelector('summary').focus({preventScroll:true});
  }else   ex.rows=ex.type==='market'
   ? [{company:'Dune Transit',symbol:'DUNE',price:'25',changePercent:'2'},{company:'Pearl Devices',symbol:'PEARL',price:'40',changePercent:'-3'}]
   : [{label:'January',value:'100'},{label:'February',value:'115'},{label:'March',value:'110'}];
  const template=document.createElement('template');
  template.innerHTML=exhibitEditor(ex,qi,ei);
  node.querySelector('.live-data-rows').replaceWith(template.content.querySelector('.live-data-rows'));
  updateExhibitPreview(node);
  saveDraft();return;
 }
 if(action==='save-quiz-copy'||action==='load-quiz-copy'){
  const status=root.querySelector('[data-copy-status]'),key=draftKey,roomId=selectedId;
  saveDraft();
  const draft={timer,timeScale,bankPoints,setupMode,questions:customQuestions,slugs:[...selectedCases]};
  const saving=action==='save-quiz-copy';
  b.disabled=true;status.textContent=saving?'Saving…':'Checking account…';
  try{
   const result=await classroomRequest({action,roomId,...(saving?{revision:copyRevision,draft}:{})},options());
   if(disposed||roomId!==selectedId||draftKey!==key)return;
   if(saving){
    copyRevision=result.revision;saveDraft();
    status.textContent='Account copy saved. Save again after further edits.';return;
   }
   const backup=result.backup;
   if(!backup){status.textContent='No account copy yet for this classroom.';return;}
   if(!confirm('Replace the current draft with the copy from '+new Date(backup.savedAt).toLocaleString()+'? This replaces unsaved local edits.'))return;
   const item=backup.draft;
   setupMode=item.setupMode;timer=item.timer;timeScale=item.timeScale;bankPoints=item.bankPoints;
   selectedCases=new Set(item.slugs.filter(slug=>curriculumCases.some(c=>c.slug===slug)));
   customQuestions=item.questions.length?item.questions:[blankQuestion()];
   activeQuestion=0;removed=null;filter='';copyRevision=backup.revision;
   render();saveDraft();
  }catch(err){status.textContent=err.message;}finally{b.disabled=false;}
  return;
 }
 if(action==='save-template'||action==='template'){
  saveDraft();
  const status=root.querySelector('[data-template-status]');
  const issue=setupMode==='custom'?questionValidationMessage(customQuestions):selectedCases.size?'':'Choose at least one question.';
  if(action==='save-template'){
   if(issue||!storeTemplate()){status.textContent=issue||'Could not save on this device.';return;}
   const panel=status.closest('details');
   const template=document.createElement('template');
   template.innerHTML=templateTools();
   panel.replaceChildren(...template.content.firstElementChild.childNodes);
   panel.querySelector('[data-live="save-template"]').focus({preventScroll:true});
   panel.querySelector('[data-template-status]').textContent='Template saved on this device.';
   return;
  }
  const item=Number(b.dataset.index)===-1?{setupMode:'existing',slugs:curriculumCases.slice(0,5).map(c=>c.slug),questions:[],timer:30,timeScale:1,bankPoints:1000}:recentTemplates()[Number(b.dataset.index)];
  if(!item)return;
  if((selectedCases.size||customQuestions.some(q=>q.prompt||q.choices.some(c=>c.title)))&&!confirm('Replace this draft with the selected copy?'))return;
  setupMode=item.setupMode;selectedCases=new Set(item.slugs);timer=item.timer;timeScale=item.timeScale;bankPoints=item.bankPoints;
  customQuestions=item.questions.length?item.questions:[blankQuestion()];activeQuestion=0;filter='';removed=null;
  render();saveDraft();return;
 }
 if(['rename-room','rotate-invite','mark-away'].includes(action)){
  const room=selected();
  const command={action,roomId:room.id};
  if(action==='rename-room'){
   command.name=prompt('Classroom name',room.name)?.trim();
   if(!command.name||command.name===room.name)return;
  }
  if(action==='rotate-invite'&&!confirm('Replace the invite code? Old links and QR codes will stop working. Enrolled students keep access.'))return;
  if(action==='mark-away'){
   command.memberId=b.dataset.member;
   if(!confirm('Mark this student away? They can check in again before the activity begins.'))return;
  }
  saveDraft();await mutate(command);render();return;
 }
 if(action==='ready'||action==='check-in'){
  b.disabled=true;
  await mutate(action==='ready'?{action:'ready',roomId:selectedId}:{action:'join',code:selected().code});
  render();return;
 }
 if(action==='export-csv'){
  const url=URL.createObjectURL(new Blob(['\uFEFF',resultsCSV(selected().results)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='classroom-results.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);return;
 }
 if(action==='export'){
  const url=URL.createObjectURL(new Blob([JSON.stringify(selected().results,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='classroom-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
 }
 if(action==='pause-quiz'||action==='resume-quiz'){
  const game=selected().liveGame;
  await mutate({action,roomId:selectedId,gameId:game.id,index:game.questionIndex});
  render();return;
 }
 if(action==='reveal'){await mutate({action:'reveal',roomId:selectedId});render();return;}
 if(action==='preview')return previewQuiz();
 if(action==='undo-question'&&removed){customQuestions=readCustomDraft();activeQuestion=removed.index;customQuestions.splice(activeQuestion,0,removed.question);removed=null;render();return;}
 if(action==='signin')return onSignIn?.(requestedCode||root.querySelector('#join-code')?.value.trim());if(action==='select'){selectedId=b.dataset.id;setClassroomInUrl(data.rooms.find(r=>r.id===selectedId)?.code||'');selectedCases.clear();render();return;}if(action==='back'){
   if(root.querySelector('[data-immersive]')&&!window.confirm('Exit this activity? The timer will continue for everyone. You can rejoin from Classrooms.'))return;
   selectedId='';draftKey='';setClassroomInUrl('');selectedCases.clear();render();return;}if(action==='delete'){deleteTarget=data.rooms.find(r=>r.id===b.dataset.id);if(!deleteTarget||deleteTarget.role!=='teacher')throw new Error('Only the classroom owner can delete it.');busyMessage='';render();root.querySelector('[data-live="cancel-delete"]')?.focus();return;}if(action==='cancel-delete'){const id=deleteTarget?.id;deleteTarget=null;busyMessage='';render();root.querySelector(`[data-live="delete"][data-id="${id}"]`)?.focus();return;}if(action==='confirm-delete'){if(!deleteTarget)return;busyMessage='Deleting classroom…';render();await mutate({action:'delete',roomId:deleteTarget.id});if(requestedCode===deleteTarget.code)setClassroomInUrl('');deleteTarget=null;busyMessage='';pendingRender=false;render();return;}if(action==='game-mode'){if(selected()?.challengeMode===b.dataset.mode)return;await mutate({action:'set-game-mode',roomId:selected()?.id,mode:b.dataset.mode});render();return;}if(action==='market-trade'){const symbol=b.dataset.symbol,quantity=Number(root.querySelector(`[data-market-quantity="${symbol}"]`)?.value);const ticket=b.closest('details');
 const status=ticket.querySelector('[role="status"]');
 if(actionPending)return;
 root.querySelector('.trade-receipt').textContent='';
 status.textContent='Placing order…';
 try{
  const g=selected().liveGame,c=g.companies.find(x=>x.symbol===symbol);
  await mutate({action:'market-trade',gameId:g.id,sequence:g.myPortfolio.sequence,requestId:crypto.randomUUID(),quote:b.dataset.side==='buy'?c.ask:c.bid,tick:g.tick,roomId:selected()?.id,symbol,side:b.dataset.side,quantity});
  refreshMarket(selected().liveGame);
  if(root.querySelector('[data-owned-only]')?.checked){
   change({target:root.querySelector('.company-filter')});
   if(ticket.closest('.live-market-company')?.hidden){
    const notice=root.querySelector('.trade-receipt');
    notice.textContent='Sold '+quantity+' × '+symbol;
   }
  }
  status.textContent=(b.dataset.side==='buy'?'Bought ':'Sold ')+quantity+' × '+symbol;
 }catch(err){status.textContent=err.message;}return;}if(action==='mode'){if(setupMode===b.dataset.mode)return;setupMode=b.dataset.mode;render();saveDraft();return;}if(action==='add-question'){customQuestions=readCustomDraft();customQuestions.push(blankQuestion());refreshEditor(b);return;}if(action==='remove-question'){customQuestions=readCustomDraft();removed={index:Number(b.dataset.index),question:customQuestions.splice(Number(b.dataset.index),1)[0]};refreshEditor(b);return;}if(action==='add-option'){customQuestions=readCustomDraft();customQuestions[Number(b.dataset.questionIndex)].choices.push({title:'',isCorrect:false});refreshChoices(Number(b.dataset.questionIndex));return;}if(action==='remove-option'){customQuestions=readCustomDraft();const q=customQuestions[Number(b.dataset.questionIndex)],i=Number(b.dataset.index);q.choices.splice(i,1);if(!q.choices.some(c=>c.isCorrect))q.choices[0].isCorrect=true;refreshChoices(Number(b.dataset.questionIndex));return;}if(action==='add-exhibit'){customQuestions=readCustomDraft();const q=customQuestions[Number(b.dataset.questionIndex)];if(q.exhibits.length>=6)throw new Error('Each question can have up to six charts, tables, or market data blocks.');const exhibit=blankExhibit(b.dataset.type);q.exhibits.push(exhibit);appendExhibit(Number(b.dataset.questionIndex),exhibit);return;}if(action==='remove-exhibit'){customQuestions=readCustomDraft();const qi=Number(b.dataset.questionIndex);customQuestions[qi].exhibits.splice(Number(b.dataset.exhibitIndex),1);const builder=b.closest('.live-exhibits-builder');b.closest('[data-custom-exhibit]').remove();builder.querySelectorAll('[data-custom-exhibit]').forEach((node,index)=>node.querySelectorAll('[data-exhibit-index]').forEach(control=>control.dataset.exhibitIndex=String(index)));selectVisual(builder,Number(b.dataset.exhibitIndex));return;}if(action==='add-exhibit-row'){customQuestions=readCustomDraft();const ex=customQuestions[Number(b.dataset.questionIndex)].exhibits[Number(b.dataset.exhibitIndex)];if(ex.rows.length>=12)throw new Error('A chart or table can have up to twelve rows.');ex.rows.push(ex.type==='market'?{company:'',symbol:'',price:'',changePercent:''}:{label:'',value:''});const node=b.closest('[data-custom-exhibit]'),template=document.createElement('template');template.innerHTML=exhibitEditor(ex,Number(b.dataset.questionIndex),Number(b.dataset.exhibitIndex));node.querySelector('.live-data-rows').append(template.content.querySelector('[data-exhibit-row]:last-child'));node.querySelectorAll('.live-remove-data-row').forEach(button=>button.disabled=false);updateExhibitPreview(node);return;}if(action==='remove-exhibit-row'){customQuestions=readCustomDraft();const ex=customQuestions[Number(b.dataset.questionIndex)].exhibits[Number(b.dataset.exhibitIndex)];if(ex.rows.length>1){ex.rows.splice(Number(b.dataset.index),1);const node=b.closest('[data-custom-exhibit]');b.closest('[data-exhibit-row]').remove();node.querySelectorAll('.live-remove-data-row').forEach((control,index)=>{control.dataset.index=String(index);control.setAttribute('aria-label',`Remove row ${index+1}`);control.disabled=ex.rows.length<=1;});updateExhibitPreview(node);}return;}if(action==='copy'){await navigator.clipboard.writeText(root.querySelector('#invite-link').value);b.textContent='Copied';return;}const room=selected();if(action==='start-market'){const conditionMode=root.querySelector('#market-direction').value,interestRatePercent=Number(root.querySelector('#market-rate').value),startingCash=Number(root.querySelector('#market-budget').value),durationMinutes=Number(root.querySelector('#market-duration').value);const symbols=[...root.querySelectorAll('[data-stock]:checked')].map(x=>x.value);
 if(symbols.length<2){root.querySelector('.live-market-setup .live-setup-note').textContent='Choose at least two companies.';return;}
 const volatility=Number(root.querySelector('#volatility').value),objective=root.querySelector('#objective').value;
 b.disabled=true;await mutate({action:'start-market',symbols,volatility,objective,liveVersion:2,roomId:room.id,conditionMode,interestRatePercent,startingCash,durationMinutes});busyMessage='';pendingRender=false;render();return;}if(action==='start'){timer=Number(root.querySelector('#question-timer').value);if(setupMode==='existing'){const caseSlugs=[...selectedCases];if(!caseSlugs.length)throw new Error('Select at least one question first.');busyMessage='Starting quiz…';}else{customQuestions=readCustomDraft();const validation=questionValidationMessage(customQuestions);if(validation){error=validation;const index=Number(validation.match(/^Question (\d+)/)?.[1]||1)-1;activeQuestion=index;const card=root.querySelector(`[data-custom-question][data-question-index="${index}"]`);if(card)card.open=true;const notice=root.querySelector('[data-builder-error]');if(notice){notice.textContent=validation;notice.hidden=false;notice.scrollIntoView({block:'center',behavior:'smooth'});}return;}busyMessage='Starting quiz…';}storeTemplate();render();if(setupMode==='existing')await mutate({action:'start-game',liveVersion:2,timeScale,roomId:room.id,caseSlugs:[...selectedCases],bankPoints,timerSeconds:timer});else await mutate({action:'start-game',liveVersion:2,timeScale,roomId:room.id,questions:customQuestions,timerSeconds:timer});}if(action==='answer'){busyMessage='Submitting answer…';render();await mutate({action:'answer',gameId:room.liveGame.id,index:room.liveGame.questionIndex,roomId:room.id,choiceId:b.dataset.choice});}if(action==='next'){busyMessage='Loading next question…';render();await mutate({action:'next-question',roomId:room.id});}if(action==='finish'){if(!confirm('End this activity now and save the current results?'))return;busyMessage=room.liveGame.mode==='market'?'Closing market…':'Finishing quiz…';render();await mutate({action:'finish-game',roomId:room.id});}if(action==='reset'){busyMessage='Resetting quiz…';render();draftKey='';await mutate({action:'reset-game',roomId:room.id});}if(['start','answer','next','finish','reset'].includes(action)){busyMessage='';pendingRender=false;render();}}catch(err){error=err.message;busyMessage='';pendingRender=false;render();}}
 function change(e){
  if(e.target.matches('.company-filter,[data-owned-only]')){
   const query=root.querySelector('.company-filter').value.toLowerCase().trim();
   const owned=root.querySelector('[data-owned-only]').checked;
   let matches=0;
   for(const row of root.querySelectorAll('.live-market-company')){
    row.hidden=(owned&&!row.querySelector('summary span').textContent)||!row.querySelector('.live-market-company-name').textContent.toLowerCase().includes(query);
    if(!row.hidden)matches++;
   }
   root.querySelector('[data-no-company]').hidden=matches>0;
   return;
  }
  if(e.target.closest('.live-market-settings-grid')){const settings=marketSettings.get(selectedId)||{};settings[e.target.id]=e.target.value;marketSettings.set(selectedId,settings);}if(e.target.matches('input[name="case"]')){if(e.target.checked)selectedCases.add(e.target.value);else selectedCases.delete(e.target.value);}if(e.target.id==='time-scale')timeScale=Number(e.target.value);if(e.target.id==='bank-points')bankPoints=Number(e.target.value);if(e.target.id==='case-search'){
   filter=e.target.value;
   root.querySelectorAll('.live-case-option').forEach((row,i)=>{row.hidden=!matchesFilter(curriculumCases[i]);});
  }if(e.target.id==='question-timer')timer=Number(e.target.value);if(e.target.matches('[data-custom-field]')){const card=e.target.closest('[data-custom-question]'),summary=card?.querySelector('.live-question-summary strong');if(summary)summary.textContent=card.querySelector('[data-custom-field="prompt"]')?.value.trim()||`Question ${Number(card.dataset.questionIndex)+1}`;}if(e.target.matches('[data-exhibit-field],[data-row-field]')){updateExhibitPreview(e.target.closest('[data-custom-exhibit]'));}}
 function onFocusout(){setTimeout(()=>{if(pendingRender&&!hasFocusedField()&&!root.querySelector('.live-custom-questions')){pendingRender=false;renderPreservingDraft();}},0);}
 updateRoot(appLoadingMarkup({heading:'Opening classrooms',message:'Checking your classrooms and invitations…'}));const draftEvents=new AbortController();
 root.addEventListener('keydown',e=>{
  const dialog=root.querySelector('.live-confirm-dialog');
  if(!dialog)return;
  if(e.key==='Escape'){e.preventDefault();root.querySelector('[data-live="cancel-delete"]')?.click();}
  if(e.key==='Tab'){
   const buttons=dialog.querySelectorAll('button:enabled');
   const first=buttons[0],last=buttons[buttons.length-1];
   if(document.activeElement===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first)?.focus();}
  }
 },{signal:draftEvents.signal});
 for(const event of ['input','change','click'])root.addEventListener(event,queueSave,{capture:true,signal:draftEvents.signal});
 window.addEventListener('pagehide',saveDraft,{signal:draftEvents.signal});
 root.addEventListener('click',click);root.addEventListener('toggle',e=>{if(e.target.matches('.class-strategies[open]'))e.target.innerHTML=compareStrategies(selected().liveGame);if(e.target.matches('.live-market-advanced'))marketAdvancedOpen=e.target.open;if(e.target.matches('.live-roster-details'))rosterOpen=e.target.open;if(e.target.matches('.live-market-trade-details')&&matchMedia('(max-width:760px)').matches){
 if(e.target.open){tradeOpenSymbol=e.target.dataset.symbol;for(const other of root.querySelectorAll('.live-market-trade-details[open]'))if(other!==e.target)other.open=false;}
 else if(tradeOpenSymbol===e.target.dataset.symbol)tradeOpenSymbol='';
 if(e.target.open)requestAnimationFrame(()=>{
  if(!e.target.isConnected||!e.target.open||!phone.matches)return;
  const row=e.target.parentElement.getBoundingClientRect();
  const y=Math.max(root.querySelector('.live-market-summary')?.getBoundingClientRect().bottom||0,document.querySelector('.topbar')?.getBoundingClientRect().bottom||0);
  if(row.top<y||row.bottom>innerHeight-12)window.scrollBy({top:row.top-y-8,behavior:'instant'});
 });
 }},true);root.addEventListener('submit',submit);root.addEventListener('change',change);root.addEventListener('input',change);root.addEventListener('focusout',onFocusout);load();
 function syncDrawers(){
  const filter=root.querySelector('[data-owned-only]');
  if(filter&&!phone.matches&&filter.checked&&filter.closest('.live-market-competition')?.dataset.pane!=='holdings'){
   filter.checked=false;
   change({target:filter});
  }
  for(const details of root.querySelectorAll('.market-context,.quiz-material'))details.open=!phone.matches||!!details.querySelector('.live-question-materials');

  for(const drawer of root.querySelectorAll('.live-market-trade-details'))drawer.open=!phone.matches||drawer.dataset.symbol===tradeOpenSymbol;
 }
 phone.addEventListener('change',syncDrawers);
 let lastPoll=0;
 let timerState='';
 const poll=setInterval(()=>{
  const active=selected()?.liveGame;
  const nextState=[active?.id,active?.status,active?.questionIndex,active?.deadline,active?.pausedAt,active?.endAt,document.hidden].join('|');
  if(timerState!==nextState){timerState=nextState;activityTimer.sync();}
  const room=selected(),now=Date.now();
  connect(document.hidden?'':room?.id||'');
  const interval=!room||room.liveGame?.status==='finished'?5000:room.liveGame?.mode==='market'?950:connect.healthy()&&!['countdown','question'].includes(room.liveGame?.status)?4000:connect.healthy()&&room.liveGame?.status==='question'&&countdown(room.liveGame)>1?2000:room.liveGame?300:1000;
  if(!document.hidden && now-lastPoll>=interval-50){lastPoll=now;load(true);}
 },150);
 const resume=()=>{if(!document.hidden){retryAt=0;load(true);}else connect('');};
 window.addEventListener('online',resume,{signal:draftEvents.signal});
 document.addEventListener('visibilitychange',resume);
 const activityTimer=activityClock(root,()=>selected()?.liveGame,clock,matchMedia('(prefers-reduced-motion: reduce)'),()=>{
  if(!busy&&Date.now()-lastPoll>180){lastPoll=Date.now();load(true);}
 });
 activityTimer.sync();
 return()=>{clearTimeout(signalTimer);connect('');saveDraft();draftEvents.abort();disposed=true;document.removeEventListener('visibilitychange',resume);phone.removeEventListener('change',syncDrawers);clearInterval(poll);activityTimer.stop();root.removeEventListener('click',click);root.removeEventListener('submit',submit);root.removeEventListener('change',change);root.removeEventListener('input',change);root.removeEventListener('focusout',onFocusout);};
}
