import {studyLog} from './study-log.js';
import {track,installMetrics} from './metrics.js';
installMetrics();
const marketRequest=async(...args)=>(await import('./market-client.js')).marketRequest(...args);
let renderLevelPicker,renderLevelSelection,renderLevelSkills,completedAtLevel,renderLevelCompletion,
 levelSyllabus,mountClassrooms,classroomRequest,renderStockLessonChart,renderCaseGraph,curriculumCases,
 withCurriculum,renderCaseStudy,learning;
function prepareLearning(){
 return learning??=import('./learning-bundle.js').then(module=>{
  ({renderLevelPicker,renderLevelSelection,renderLevelSkills,completedAtLevel,renderLevelCompletion,
   levelSyllabus,mountClassrooms,classroomRequest,renderStockLessonChart,renderCaseGraph,curriculumCases,
   withCurriculum,renderCaseStudy}=module);
 }).catch(error=>{learning=null;throw error;});
}

import {joinPhone} from './country-codes.js';
import {themeToggleMarkup} from './theme-toggle.js';
import {profileRequest,renderProfile,avatarMarkup,prepareProfilePhoto} from './profile.js';
import {appLoadingMarkup} from './app-loading.js';
import {learningLevels, clampLevel, difficultyFor, learningLevelLabel} from './learning-levels.js';

import { investmentOutcomes, nextInvestmentOutcome } from './investment-outcomes.js';
import { createLandingMarket, bindLandingMarket, challengeResult, nextStory } from './landing-market.js';
import { investmentIntroMarkup, bindInvestmentIntro } from './investment-intro.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
import { marketSurprises, nextSurpriseRound } from './market-surprises.js';
import { emailReturnDestination, requiresAccount, readRoute, routeURL } from './bidayaat-navigation.js';

const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const PRACTICE_STORE='bidayaat-practice-v2-';
const AUTH_RETURN='bidayaat-auth-return';
const LEVEL_INTENT='bidayaat-selected-level';
const CLASSROOM_CODE='bidayaat-pending-classroom';
const STORAGE = 'bidayaat-demo-v1';
const TOUR_SEEN='bidayaat-onboarding-v1:';
const PENDING = 'bidayaat-pending-signup-v2';
const DEMO_SIGNUP = 'bidayaat-demo-signup';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const percent = value => `${Number(value) > 0 ? '+' : ''}${Number(value || 0)}%`;
const seedCases = [
  {slug:'diversification-first',title:'One company or three?',topic:'Diversification',difficulty:'beginner',order_index:1,is_published:true,content:{minutes:4,story:'A new materials company has a promising product, while a bank and a telecom provider have different sources of revenue. You have QAR 1,000 for this practice round. A fictional shipping delay now affects the materials company.',prompt:'How would you spread your practice investment?',companies:[{name:'Dune Materials',symbol:'DMT',sector:'Materials',price:'QAR 12.40',change:-12,chart:[38,48,43,58,51,67,52,38]},{name:'Harbor Bank',symbol:'HBK',sector:'Banking',price:'QAR 18.20',change:4,chart:[32,38,36,41,44,43,48,50]},{name:'Sail Telecom',symbol:'STL',sector:'Telecom',price:'QAR 9.75',change:2,chart:[34,36,39,38,42,44,45,48]}],data:[['Starting balance','QAR 1,000'],['Market event','Shipping delay'],['Company sectors','3 different sectors']],choices:[{id:'one',title:'Put it all into Dune Materials',detail:'One company, one set of risks.',value:820,explanation:'The fictional shipping delay reduced the materials company’s value. Holding one company meant your whole practice balance followed that move.',alternative:'If you had spread the QAR 1,000 across the bank, telecom, and materials companies, the other two fictional prices softened the drop.'},{id:'spread',title:'Spread it across all three',detail:'Each company has a different business.',value:972,explanation:'The shipping delay still affected Dune Materials, but the fictional bank and telecom prices moved differently. Spreading the investment changed how much of your practice balance followed one event.',alternative:'If all QAR 1,000 had gone into Dune Materials, the same fictional delay would have affected the full balance.'}] }},
  {slug:'sector-signals',title:'A sector can move together',topic:'Sectors and market events',difficulty:'intermediate',order_index:2,is_published:true,content:{minutes:5,story:'A new regulation raises operating costs for Qatar’s fictional transport sector. You already hold shares in two transport companies. A third company in the same sector is available in the practice market.',prompt:'What would you do before adding another transport company?',companies:[{name:'Gulf Transit',symbol:'GTR',sector:'Transport',price:'QAR 16.10',change:-7,chart:[57,53,61,56,49,54,43,39]},{name:'Coast Cargo',symbol:'CCG',sector:'Transport',price:'QAR 8.65',change:-5,chart:[62,55,58,51,53,45,43,40]},{name:'Palm Foods',symbol:'PFD',sector:'Consumer goods',price:'QAR 11.30',change:1,chart:[33,36,34,40,38,43,44,46]}],data:[['Current holdings','2 transport companies'],['New information','Higher sector costs'],['Practice cash','QAR 500']],choices:[{id:'add-sector',title:'Add the third transport company',detail:'All three holdings now share this sector exposure.',value:460,explanation:'In this fictional case, the same cost change affected several transport companies. Owning different company names did not remove the shared sector exposure.',alternative:'A company from another sector followed a different fictional price path in this scenario.'},{id:'compare-sectors',title:'Compare companies in another sector',detail:'Look at the business exposure before choosing.',value:510,explanation:'The fictional consumer company was not directly affected by the transport cost change. Comparing sectors made the shared exposure in the existing holdings easier to see.',alternative:'Adding another transport company would have kept more of the practice portfolio tied to the same sector event.'}] }},
  {slug:'conflicting-signals',title:'Strong sales, rising costs',topic:'Reading company information',difficulty:'advanced',order_index:3,is_published:true,content:{minutes:7,story:'A listed company reports higher revenue, but its operating costs and borrowing expenses have risen too. The wider fictional market is uncertain. You have QAR 2,000 in virtual cash and one afternoon to decide what to do.',prompt:'Which action fits the evidence you have?',companies:[{name:'Northstar Devices',symbol:'NSD',sector:'Technology',price:'QAR 24.80',change:-3,chart:[42,48,54,58,52,62,55,51]},{name:'Regional benchmark',symbol:'RBX',sector:'Benchmark',price:'QAR 103.20',change:-1,chart:[44,46,43,48,46,49,47,46]}],data:[['Revenue growth','+14%'],['Operating costs','+19%'],['Borrowing costs','Rising'],['Virtual cash','QAR 2,000']],choices:[{id:'buy',title:'Buy now',detail:'Revenue is growing, but costs are growing faster.',value:1880,explanation:'In this predefined fictional path, higher costs and borrowing expenses outweighed the revenue increase. Revenue growth alone did not describe the full financial picture.',alternative:'Waiting would have kept the virtual cash available while the case revealed more information.'},{id:'wait',title:'Wait for the next report',detail:'Keep the virtual cash while you compare the signals.',value:2000,explanation:'The case has not established that the company will grow profitably. Waiting kept your virtual cash unchanged while leaving the decision open for more evidence.',alternative:'Buying now would have exposed the virtual balance to the fictional price path that followed the report.'},{id:'benchmark',title:'Compare with the benchmark',detail:'Check whether the move is company-specific or wider.',value:1980,explanation:'The benchmark added context: some of the movement reflected the broader fictional market, while the company’s rising costs remained specific evidence to weigh.',alternative:'Focusing only on the company could miss that the wider market was also moving.'}] }},
];

let supabase = null;
const supabaseReady = import('https://esm.sh/@supabase/supabase-js@2').then(({createClient}) => {
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}).catch(error => {
  console.warn('Supabase client unavailable; student and educator previews remain available.', error);
});

const state = {caseFeedback:'',investmentDay:null,investmentOutcome:0,investmentCompany:'',screen:'landing',authMode:'login',passwordSignIn:false,user:null,session:null,profile:null,membership:null,institution:null,role:null,canEditContent:false,cases:seedCases,progress:[],learner:{},surprise:null,surpriseRound:[],selectedChoice:'',activeCase:null,authError:'',authNotice:'',demo:false,toastTimer:0,codes:[],roster:[],editorCase:null,editorOpen:false,adminDirectory:[],adminDirectoryError:'',adminInstitutions:[],adminInstitutionError:'',adminInstitutionNotice:'',signupInstitutions:[],signupInstitutionsLoaded:false,signupInstitutionsLoading:false,signupInstitutionsError:'',pendingClassroomCode:''};
let cloudLoading=false, cloudLoadedUserId='';
let emailReturn = '';
let emailCode = null;
let accountProfile=null,profileDraft=null,profileLoadError='',profileDirectoryPending=false,profilePhotoVersion=0,profilePhotoBusy=false;

function demoStore() { try { return JSON.parse(localStorage.getItem(STORAGE) || 'null'); } catch { return null; } }
function isAdminPath() { return location.pathname.replace(/\/+$/, '') === '/admin'; }
function hasClassroomInvite(){const url=new URL(location.href);return url.searchParams.get('view')==='classrooms'&&Boolean(url.searchParams.get('classroom'));}
const guidedSteps={
  case:[
   {targets:['.lesson-story','.case-intro','.case-head'],title:'Read the situation',body:'Identify the decision. Now open the supporting details.',task:'inspect',label:'Inspect evidence'},
   {targets:['.lesson-facts dt','.lesson-facts','.data-point','.lesson-question'],title:'Check the evidence',body:'Compare the figures before answering. This is a rehearsal.',task:'choose',label:'Try the question'},
   {targets:['.lesson-question','.case-prompt'],title:'Make a decision',body:'Choose an answer to see why. No progress or rewards will be recorded.',task:'answer'},
   {targets:['.lesson-question','.case-prompt'],title:'Check your reasoning',body:'Correct decisions can earn 500 virtual QAR once per case per market round.'}
  ],
  investment:[
    {targets:['.challenge-return'],title:'Your return',body:'Compare the final value with your original 100 QAR.'},
    {targets:['.challenge-result figure'],title:'Follow the ten days',body:'Each point shows the value of your investment at the end of a simulated day.'}
  ],
  landing:[
    {targets:['.investment-budget','.investment-heading'],title:'Start with 100 QAR',body:'Use this virtual budget to make your first investment decision.'},
    {targets:['.investment-chart','.investment-plot-wrap','.investment-plot'],title:'Compare the share prices',body:'Drag the timeline to set a starting day. The result uses the price ten days later.'},
    {targets:['.investment-news','.investment-news-item'],title:'Choose a company',body:'Pick one company to see your ten-day result.',task:'invest'},
  ],
  path:[
    {targets:['.learn-head'],title:'Your learning path',body:'Open a case and try a decision. Your answer here won’t affect your progress.',task:'case',label:'Open case'}
  ],
  market:[
    {targets:['.market-account','.market-cash-card'],title:'Virtual money',body:'Available cash is what you can spend. Portfolio value includes the shares you own.',label:'Find a company',task:'list'},
    {targets:['.market-watch-row'],title:'Choose a company',body:'Select a stock to open its chart. This walkthrough won’t place an order.',task:'company'},
    {targets:['.market-chart-inspection','.market-price-chart','.market-chart-controls'],title:'Read the price',body:'The line connects closing prices. Compare its beginning with the latest point.',task:'line',label:'Show line chart'},
    {targets:['.trade-dock','.market-order-tabs','.market-order'],title:'Try a purchase',body:'Example only · Buy one share at 100 QAR from a 1,000 QAR balance.',task:'buy',label:'Simulate purchase'},
    {targets:['.market-portfolio','.desk-tabs','.market-account'],title:'Inspect your holdings',body:'The example leaves 900 QAR and one share worth 100 QAR. Your real practice portfolio is unchanged.'}
  ],
  classrooms:[
    {targets:['.live-create-form[data-form="join"]','.live-join-form','.live-heading'],title:'Join a classroom',body:'A quiz link fills the code for you. Guests only need a name. Try BD1234 here.',task:'join'},
    {targets:['.live-create-form[data-form="join"]','.live-join-form','.live-heading'],title:'Choose an activity',body:'Quizzes reward accurate, quick answers. Market rankings use virtual portfolio value. Which requires a verified account?',task:'activity'},
    {targets:['.live-create-form[data-form="create"] h2','.live-setup-modes','.live-heading'],hostOnly:true,task:'host',title:'Host a session',body:'Teachers use a laptop to choose an activity, name the class, share its QR code and start once students are ready.'}
  ],
};
let guidedTour=null,guidedTourWait=0;
const tourNames={case:"Practice",investment:"First investment",landing:'Home',path:'Practice',market:'Bidayaat Market',classrooms:'Classrooms'};
function tourAreaForScreen(screen){return Object.hasOwn(guidedSteps,screen)?screen:'';}
function tourSeen(area){try{return localStorage.getItem(TOUR_SEEN+area)==='1';}catch{return false;}}
function tourTop(){
 return Math.max(0,document.querySelector('.topbar')?.getBoundingClientRect().bottom||0)+12;
}
function findTourTarget(step, available=Infinity){
 const candidates=step.targets.flatMap(selector=>[...document.querySelectorAll(selector)])
  .filter(node=>node.offsetWidth&&node.offsetHeight&&getComputedStyle(node).visibility==='visible');
 return candidates.find(node=>node.getBoundingClientRect().height+10<=available)
  ||candidates.sort((a,b)=>a.offsetHeight-b.offsetHeight)[0]||null;
}
function clearGuidedTour(markSeen=false){
 clearTimeout(guidedTourWait);guidedTourWait=0;
 if(!guidedTour)return;
 const {area,layer,onKey,trigger,frame}=guidedTour;
 if(frame)cancelAnimationFrame(frame);
 guidedTour.observer?.disconnect();guidedTour.guard?.disconnect();
 if(markSeen){try{localStorage.setItem(TOUR_SEEN+area,'1');}catch{}}
 document.body.classList.remove('guided-tour-open');app.inert=false;
 const footer=document.querySelector('.site-footer');if(footer)footer.inert=false;
 document.removeEventListener('keydown',onKey);
 window.removeEventListener('scroll',alignSpotlight);
 window.removeEventListener('resize',resizeTour);
 guidedTour.spacer.remove();
 layer.remove();guidedTour=null;
 if(trigger?.isConnected)trigger.focus({preventScroll:true});
}
function spotlightBounds(target){
 const rect=target.getBoundingClientRect();
 const pad=Math.max(0,Math.min(5,rect.left-4,innerWidth-rect.right-4));
 return {left:rect.left-pad,top:rect.top-pad,width:rect.width+2*pad,height:rect.height+2*pad,
  borderRadius:(parseFloat(getComputedStyle(target).borderTopLeftRadius)||12)+pad};
}
function paintSpotlight(tour,bounds){
 // Limit the aperture throughout the morph, including when the next card is taller.
 const limit=tour.card.getBoundingClientRect().top-12;
 const top=tourTop();
 bounds.height=Math.min(bounds.height,Math.max(0,limit-top));
 bounds.top=Math.max(top,Math.min(bounds.top,limit-bounds.height));
 tour.bounds=bounds;
 for(const [key,value] of Object.entries(bounds))tour.focus.style[key]=value+'px';
}
function alignSpotlight(){
 const tour=guidedTour;
 if(tour && !tour.frame && tour.target?.isConnected)paintSpotlight(tour,spotlightBounds(tour.target));
}
function scrollGuidedTour(){
 const tour=guidedTour;
 if(!tour)return;
 cancelAnimationFrame(tour.frame);
 tour.frame=0;
 const dock=tour.card.getBoundingClientRect();
 const top=tourTop();
 const target=findTourTarget(tour.steps[tour.index],dock.top-top-12);
 if(!target){clearGuidedTour();return;}
 tour.target=target;
 tour.spacer.style.height=(innerHeight-dock.top+24)+'px';
 const start=spotlightBounds(target),from=tour.bounds||start;
 const desired=top+Math.max(0,(dock.top-12-top-start.height)/2);
 const maxScroll=Math.max(0,document.documentElement.scrollHeight-innerHeight);
 const startY=scrollY,endY=Math.max(0,Math.min(maxScroll,startY+start.top-desired));
 const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(instant||!tour.bounds){
  scrollTo({top:endY,behavior:'instant'});
  alignSpotlight();
  return;
 }
 // The shadow is the backdrop. Keep it mounted and interpolate only its opening.
 paintSpotlight(tour,from);
 const started=performance.now();
 function frame(now){
  if(guidedTour!==tour||tour.target!==target)return;
  const t=Math.max(0,Math.min(1,(now-started)/380));
  const ease=t*t*(3-2*t);
  scrollTo({top:startY+(endY-startY)*ease,behavior:'instant'});
  if(t===1){tour.frame=0;alignSpotlight();return;}
  const bounds={};
  for(const key of Object.keys(start)){
   const end=start[key]+(key==='top'?startY-endY:0);
   bounds[key]=from[key]+(end-from[key])*ease;
  }
  paintSpotlight(tour,bounds);
  tour.frame=requestAnimationFrame(frame);
 }
 tour.frame=requestAnimationFrame(frame);
}
function resizeTour(){
 if(guidedTour)scrollGuidedTour();
}
function showGuidedStep(){
 if(!guidedTour)return;
 const {steps,layer}=guidedTour;
 const step=steps[guidedTour.index],target=step&&findTourTarget(step);
 if(!target?.isConnected||!target.offsetWidth){if(guidedTour.index<steps.length-1){guidedTour.index++;return showGuidedStep();}clearGuidedTour(true);return;}
 guidedTour.target=target;
 const actions=layer.querySelector('.guided-tour-actions'),next=layer.querySelector('[data-tour="next"]');
 next.hidden=!!step.task;
 layer.querySelector('.guided-task')?.remove();
 const task=document.createElement('div');task.className='guided-task';
 actions.before(task);
 const offer=(label,fn)=>{
  const button=document.createElement('button');button.textContent=label;button.onclick=fn;task.append(button);
 };
 const advance=()=>moveGuidedTour(1,true);
 const marketNav=view=>document.querySelector('.desk-tabs [data-view="'+view+'"]')?.click();
 if(step.task==='invest'){
  for(const option of app.querySelectorAll('[data-investment-company]')){
   offer(option.getAttribute('aria-label'),()=>{clearGuidedTour(true);option.click();});
  }
 }
 if(step.task==='host'){
  offer('Create a sample quiz',()=>{
   task.replaceChildren();
   layer.querySelector('.guided-tour-copy').textContent='Demo lobby · Five starter questions, 30 seconds each. Your sample students have joined.';
   offer('Launch demo',()=>{
    task.replaceChildren();
    layer.querySelector('.guided-tour-copy').textContent='Question 1 of 5 is open. In a real quiz, wait for answers, then choose Reveal. No classroom was created.';
    next.hidden=false;next.focus();
   });
  });
 }
 if(step.task==='case')offer(step.label,()=>{
  const slug=document.querySelector('[data-action="open-case"]')?.dataset.value;
  if(!slug)return clearGuidedTour();
  openCase(slug);guidedTour.area='case';guidedTour.screen='case';guidedTour.index=0;
  guidedTour.steps=guidedSteps.case.map(x=>({...x,target:findTourTarget(x)}));showGuidedStep();
 });
 if(step.task==='inspect')offer(step.label,()=>{
  for(const details of app.querySelectorAll('.lesson-story details,.case-reference,details:has(.lesson-facts)'))details.open=true;
  advance();
 });
 if(step.task==='choose')offer(step.label,advance);
 if(step.task==='answer')for(const choice of state.activeCase.content.choices)offer(choice.title,()=>{
  steps[guidedTour.index+1].body=(choice.isCorrect?'Correct. ':'Try again in Practice. ')+(choice.explanation||'')+' '+guidedSteps.case.at(-1).body;
  advance();
 });
 if(step.task==='list')offer(step.label,()=>{marketNav('market');advance();});
 if(step.task==='company'){
  for(const row of [...app.querySelectorAll('.market-watch-row:not([hidden])')].slice(0,3))offer(row.dataset.symbol,()=>{row.click();advance();});
 }
 if(step.task==='line')offer(step.label,()=>{app.querySelector('[data-mode="line"]')?.click();advance();});
 if(step.task==='buy')offer(step.label,()=>{marketNav('portfolio');advance();});
 if(step.task==='join'){
  const field=document.createElement('input');field.placeholder='Example code';field.setAttribute('aria-label','Example class code');task.append(field);
  offer('Try joining',()=>{if(field.value.trim().toUpperCase()==='BD1234')advance();else{field.setCustomValidity('Enter BD1234 for this example.');field.reportValidity();field.oninput=()=>field.setCustomValidity('');}});
 }
 if(step.task==='activity'){offer('Live quiz',()=>layer.querySelector('.guided-tour-copy').textContent='Guests can join quizzes by name. Try the other activity.');offer('Market competition',advance);}
 if(!task.children.length)next.hidden=false;
 layer.querySelector('.guided-tour-count').textContent=`${String(guidedTour.index+1).padStart(2,'0')} / ${String(steps.length).padStart(2,'0')}`;
 layer.querySelector('.guided-tour-title').textContent=step.title;
 layer.querySelector('.guided-tour-copy').textContent=step.body;
 layer.querySelector('.guided-tour-progress').style.width=((guidedTour.index+1)/steps.length*100)+'%';
 const back=layer.querySelector('[data-tour="previous"]');back.disabled=guidedTour.index===0;
 layer.querySelector('[data-tour="next"]').textContent=guidedTour.index===steps.length-1?'Done':'Next';
 guidedTour.card.scrollTop=0;
 scrollGuidedTour();
 (task.firstElementChild||next).focus({preventScroll:true});
}
function moveGuidedTour(direction,completed=false){
 if(direction>0&&!completed&&guidedTour?.layer.querySelector('[data-tour=next]').hidden)return;
 if(!guidedTour)return;
 if(direction<0&&guidedTour.area==='market'){
  if(guidedTour.index===2)app.querySelector('.desk-tabs [data-view="market"]')?.click();
  if(guidedTour.index===4)app.querySelector('.market-watch-row[aria-pressed="true"]')?.click();
 }
 if(direction>0&&guidedTour.index===guidedTour.steps.length-1){clearGuidedTour(true);return;}
 guidedTour.index=Math.max(0,guidedTour.index+direction);showGuidedStep();
}
function startGuidedTour(area=state.screen,startIndex=0){
 if(app.querySelector('[data-immersive],dialog[open]'))return;
 if(area==='market')app.querySelector('.desk-tabs [data-view="market"]')?.click();
 const canHost=app.querySelector('[data-form="create"]')?.offsetHeight>0;
 const steps=guidedSteps[area]?.filter(step=>!step.hostOnly||canHost).map(step=>({...step,target:findTourTarget(step)})).filter(step=>step.target||['market','case'].includes(area));
 if(!steps?.length)return;
 const trigger=document.activeElement;clearGuidedTour(false);
 const layer=document.createElement('div');layer.className='guided-tour-layer';
 layer.innerHTML=`<div class="guided-tour-focus" aria-hidden="true"></div><section class="guided-tour-card" role="dialog" aria-modal="true" aria-labelledby="guided-tour-title" aria-describedby="guided-tour-copy"><div class="guided-tour-inner"><div class="guided-tour-meta"><span class="guided-tour-section">${tourNames[area]}</span><span class="guided-tour-count"></span></div><div class="guided-tour-content"><div class="guided-tour-message"><h2 class="guided-tour-title" id="guided-tour-title"></h2><p class="guided-tour-copy" id="guided-tour-copy"></p></div><div class="guided-tour-actions"><button type="button" data-tour="previous">Back</button><button type="button" data-tour="next">Next</button><button type="button" data-tour="skip" aria-label="Close tour">Close</button></div></div><div class="guided-tour-track"><div class="guided-tour-progress"></div></div></div></section>`;
 const onKey=event=>{if(!guidedTour)return;if(event.key==='Escape'){event.preventDefault();clearGuidedTour(true);}else if(event.key==='ArrowRight'){event.preventDefault();moveGuidedTour(1);}else if(event.key==='ArrowLeft'){event.preventDefault();moveGuidedTour(-1);}};
 layer.addEventListener('click',event=>{const button=event.target.closest('[data-tour]');if(!button)return;if(button.dataset.tour==='skip')clearGuidedTour(true);else moveGuidedTour(button.dataset.tour==='next'?1:-1);});
 document.body.append(layer);document.body.classList.add('guided-tour-open');app.inert=true;
 const footer=document.querySelector('.site-footer');if(footer)footer.inert=true;
 document.addEventListener('keydown',onKey);
 const spacer=document.createElement('div');
 spacer.setAttribute('aria-hidden','true');
 spacer.style.flex='none';
 document.body.append(spacer);
 window.addEventListener('scroll',alignSpotlight,{passive:true});
 window.addEventListener('resize',resizeTour);
 guidedTour={spacer,area,screen:state.screen,steps,index:Math.min(startIndex,steps.length-1),target:null,layer,card:layer.querySelector('.guided-tour-card'),focus:layer.querySelector('.guided-tour-focus'),onKey,trigger:trigger instanceof HTMLElement&&trigger!==document.body?trigger:null};
 guidedTour.guard=new MutationObserver(()=>{
  if(guidedTour&&(state.screen!==guidedTour.screen||app.querySelector('[data-immersive]')||!guidedTour.target?.isConnected))clearGuidedTour();
 });
 guidedTour.guard.observe(app,{childList:true,subtree:true});
 showGuidedStep();
 if(guidedTour && typeof ResizeObserver!=='undefined'){
  const tour=guidedTour;
  let height=tour.card.offsetHeight;
  tour.observer=new ResizeObserver(()=>{
   if(guidedTour!==tour||height===tour.card.offsetHeight)return;
   height=tour.card.offsetHeight;
   resizeTour();
  });
  tour.observer.observe(tour.card);
 }
}
function queueGuidedTour(screen,force=false){clearTimeout(guidedTourWait);if(guidedTour||!force||!guidedSteps[screen])return;startGuidedTour(screen);}
function saveDemo() {
  if (!state.demo) return;
  const learnerName = state.role === 'student' ? state.profile.display_name : demoStore()?.learnerName;
  localStorage.setItem(STORAGE, JSON.stringify({learnerName,surprise:state.surprise,role:state.role,institution:state.institution,learner:state.learner,progress:state.progress,cases:state.cases}));
}
function toast(message) {
  if(/failed to fetch|fetch failed|networkerror|load failed/i.test(message))message='Connection interrupted. Check your connection and try again.';
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role','status'); document.body.append(el); }
  el.textContent = message; clearTimeout(state.toastTimer); state.toastTimer = setTimeout(()=>el.remove(),3500);
}
const logo = '<img class="brand-light" src="/bidayaat-logo.webp" alt="Bidayaat · بدايات" width="600" height="600" decoding="sync" fetchpriority="high"><img class="brand-dark" src="/bidayaat-logo-dark.webp" alt="Bidayaat · بدايات" width="600" height="600" decoding="sync" fetchpriority="high">';
function brand() { return `<a class="brand" href="/" data-action="home" aria-label="Bidayaat home">${logo}</a>`; }

function header() {
  const signed=Boolean(state.session),active=state.screen==='case'?'path':state.screen;
  const name=state.profile?.display_name||'Learner';
  const admin=isAdminPath()||state.role==='content_admin';
  const links=admin?'':[ ['path','Practice'],['market-surprises','Bidayaat Market'],['classrooms','Classrooms']].map(([action,label])=>`<button class="nav-link" data-action="${action}" ${active===(action==='market-surprises'?'market':action)?'aria-current="page"':''}><span>${label}</span></button>`).join('');
  const tourArea=tourAreaForScreen(state.screen);
  const account=`<details class="account-menu"><summary aria-label="${signed?'Account and appearance':'Settings and information'}">${signed?avatarMarkup(accountProfile||state.profile,'user-dot'):'More'}</summary>
    <nav aria-label="Account and settings">${signed?`${admin?'':`<button data-action="profile">${esc(name)} · Profile</button>`}<button data-action="signout">Sign out</button>`:''}
    <button data-use-system>Use device theme</button><a href="/about/">About</a><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a></nav></details>`;
  return `<header class="topbar site-shell ${state.screen==='landing'?'landing-nav':'workspace-nav'}">${brand()}<nav class="topnav" aria-label="Main navigation">${links}</nav><div class="topbar-end">${tourArea?`<button class="shell-action" aria-label="Tour" data-action="start-tour" data-value="${tourArea}">Tour</button>`:''}${themeToggleMarkup}${!signed&&state.screen!=='auth'?'<button class="shell-action" data-action="login">Sign in</button>':''}${account}</div></header>`;
}
document.addEventListener('click',e=>{
 const menu=document.querySelector('.account-menu[open]');
 if(menu&&!menu.querySelector('summary').contains(e.target))menu.open=false;
});
document.addEventListener('keydown',e=>{
 const menu=document.querySelector('.account-menu[open]');
 if(menu&&e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}
});
function shell(content, className='page-wrap') { app.innerHTML = `${header()}<main class="workspace ${className}">${content}</main>`; }
function profileView(){
 if(profileLoadError)return shell(`<section class="container profile-page"><div class="panel profile-card"><h1>Your profile</h1><p role="alert">${esc(profileLoadError)}</p><button class="btn btn-primary" data-action="reload-profile">Try again</button><button class="btn btn-quiet" data-action="path">Back to learning</button></div></section>`);
 if(!profileDraft)profileDraft=structuredClone(accountProfile||{full_name:state.profile?.display_name||'',organisation:'',location:'',bio:'',avatar:''});
 shell(renderProfile(profileDraft,state.user?.email||state.session?.user.email||'',profileDirectoryPending));
}
async function loadAccountProfile(){
 try{const result=await profileRequest(getClassroomToken());accountProfile=result.profile;profileDirectoryPending=Boolean(result.directorySyncPending);state.profile={...state.profile,display_name:accountProfile.full_name};profileLoadError='';}
 catch(error){profileLoadError=error.message;}
}
async function saveAccountProfile(form){
 const status=$('[data-profile-status]',form),button=$('[type="submit"]',form);
 if(profilePhotoBusy){status.textContent='Wait for your photo to finish preparing, then save.';return;}
 const fd=new FormData(form),draft={...profileDraft,full_name:fd.get('full_name'),phone:profileDraft.phone||'',phone_country:fd.get('phone_country'),organisation:fd.get('organisation'),location:fd.get('location'),bio:fd.get('bio')};
 button.disabled=true;button.textContent='Saving…';
 try{draft.phone=joinPhone(fd.get('phone_country'),fd.get('phone_number'));const userId=state.user.id,result=await profileRequest(getClassroomToken(),draft);if(state.user?.id!==userId)return;accountProfile=result.profile;profileDirectoryPending=Boolean(result.directorySyncPending);state.profile={...state.profile,display_name:accountProfile.full_name};profileDraft=structuredClone(accountProfile);if(state.screen==='profile'){profileView();$('[data-profile-status]').textContent=profileDirectoryPending?'Profile saved. Administrator directory sync is pending database setup.':'Profile saved. Your changes are ready.';}toast(profileDirectoryPending?'Profile saved. Directory sync is pending.':'Profile saved.');}
 catch(error){status.textContent=error.message;status.setAttribute('role','alert');}
 finally{if(button.isConnected){button.disabled=false;button.textContent='Save changes';}}
}
let disposeLandingMarket = () => {};

let replayingCase=false,caseRunId='',caseSaving=false;
let disposeMarket = () => {};
let disposeClassrooms = () => {};
state.classroomContext=null;
function completedRewardCases(){return [...new Set(state.progress.filter(p=>p.is_completed).flatMap(p=>p.reward_claim_ids?.length?p.reward_claim_ids:[p.reward_case_slug||p.case_slug||state.cases.find(c=>c.id===p.case_id)?.slug||p.case_id]).filter(Boolean))];}
function practiceKey(){return PRACTICE_STORE+(state.user?.id||'guest');}
function savedPractice(){try{return JSON.parse(localStorage.getItem(practiceKey())||'null');}catch{return null;}}
function savePractice(){localStorage.setItem(practiceKey(),JSON.stringify({learner:state.learner,progress:state.progress}));}
function ensurePractice(){
 if(state.session)return;
 state.demo=false;state.user=null;state.role='student';state.profile={display_name:'Guest'};state.canEditContent=false;
 const saved=savedPractice();state.learner=saved?.learner||{familiarity:1,level:'beginner'};state.progress=saved?.progress||[];state.cases=withCurriculum?.([])||seedCases;
}
function getClassroomToken(){return state.session?.access_token;}
async function openClassroomCase(item,context){
 state.classroomContext={...context,roomId:item.classroomId};
 const extras=context.sequence||[item];state.cases=[...state.cases.filter(c=>!c.classroom),...extras];
 sessionStorage.setItem('bidayaat-classroom-case',JSON.stringify({slug:item.slug,roomId:item.classroomId,assignmentId:item.assignmentId,preview:context.preview,review:context.review,userId:state.user?.id||null}));
 openCase(item.slug);
}
function classroomRecord(item){const ctx=state.classroomContext;return ctx?.progress?.[ctx.actorId+':'+item.assignmentId];}
function landing() {
  app.innerHTML = `${header()}<main class="landing">
    <section class="landing-hero" id="top">
      <div class="container">
        <section class="market-preview" aria-labelledby="market-preview-title">
          <div class="investment-heading">
            <h1 id="market-preview-title">Where would you invest?</h1><aside class="investment-budget" aria-label="Virtual budget"><span>Virtual budget</span><strong>100 QAR</strong></aside>
          </div>
          ${createLandingMarket()}
        </section>
      </div>
    </section>
  </main>`;
  disposeLandingMarket = bindLandingMarket(app, (company,day) => {
    state.investmentCompany=company;
    state.investmentDay=day;
    state.storyIndex=nextStory(company,day);
    state.investmentIntro=true;
    show('investment');
  });
}
const investmentRounds = {a: [], b: []};
function drawInvestmentOutcome(company) {
  const key = `bidayaat-investment-round-${company}`;
  let seen = investmentRounds[company];
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (Array.isArray(saved)) seen = saved;
  } catch {}
  const next = nextInvestmentOutcome(company, seen);
  investmentRounds[company] = next.seen;
  try { sessionStorage.setItem(key, JSON.stringify(next.seen)); } catch {}
  return next.index;
}
function investmentView() {
  if(state.investmentDay){
    if(state.investmentIntro){
      shell(investmentIntroMarkup(state.investmentCompany));
      disposeLandingMarket=bindInvestmentIntro(app.querySelector('.investment-processing'),state.investmentCompany,()=>{
        state.investmentIntro=false;
        investmentView();
      });
      return;
    }
    shell(challengeResult(state.investmentCompany,state.investmentDay,state.storyIndex));
    return;
  }
  // Preserve the result of old bookmarked challenge links.
  const explanation = investmentOutcomes[state.investmentCompany][state.investmentOutcome];
  const [story, punchline] = explanation.split('Your 100 riyals');
  shell(`<section class="level-shell investment-result-shell"><div class="container"><div class="level-box investment-result">
    <h1><span>You just lost</span> <strong>100 QAR.</strong></h1>
    <p class="investment-result-story">${esc(story.trim())}</p>
    <p class="investment-result-punchline">Your 100 riyals${esc(punchline)}</p>
    <button class="btn btn-primary investment-back" data-action="continue-onboarding">Continue learning</button>
  </div></div></section>`);
}
function authView() {
  const emailOnly = !state.passwordSignIn;
  const message = emailOnly ? 'We’ll email you a one-time code.'
    : 'Sign in with the email and password for your account.';
  const submitLabel = emailOnly ? 'Continue' : 'Sign in';
  const passwordField = emailOnly ? '' : `<div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" minlength="8" required placeholder="At least 8 characters"></div>`;
  const options = emailOnly ? '<button type="button" data-action="login-method" data-value="password">Use a password instead</button>'
    : '<button type="button" data-action="login-method" data-value="email">Use an email code instead</button>';
  shell(`<div class="auth-shell"><section class="auth-panel" aria-labelledby="auth-title"><div class="form-card"><h2 id="auth-title">Welcome back</h2><p>${message}</p>${state.authError ? `<div class="form-error" role="alert">${esc(state.authError)}</div>` : ''}${state.authNotice ? `<div class="form-success" role="status">${esc(state.authNotice)}</div>` : ''}<form data-form="auth"><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>${passwordField}${state.pendingClassroomCode?'<p>After signing in, you’ll return to your classroom.</p>':''}<p class="form-error hidden" role="alert" data-code-error></p><button class="btn btn-primary btn-block" type="submit">${submitLabel}</button></form><div class="form-note auth-method">${options}</div><div class="form-note preview-links"><button type="button" data-action="create-account">Create account</button></div></div></section></div>`);
}
function refreshAuth(control) {
  const fields = ['#email', '#password', '#admin-email', '#login-classroom-code'];
  const values = fields.map(selector => $(selector)?.value);
  render();
  fields.forEach((selector, index) => {
    const field = $(selector);
    if (field && values[index] !== undefined) field.value = values[index];
  });
  $(control)?.focus({preventScroll:true});
}
function emailCodeForm() {
  return `<form class="email-code-form" data-form="email-code">
    <p>Enter the one-time code sent to <strong>${esc(emailCode.email)}</strong>.${emailCode.password ? ' After verification, you can sign in with your new password or an email code.' : ''}</p>
    <div class="field"><label for="email-code">Email verification code</label>
      <input id="email-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required>
    </div>
    <p class="form-error hidden" role="alert" data-code-error></p>
    <p class="form-success hidden" role="status" data-code-notice></p>
    <button class="btn btn-primary btn-block" type="submit">Verify code</button>
    <div class="form-alternatives">
      <button class="btn btn-quiet" type="submit" value="resend" formnovalidate>Send a new code</button>
      <button class="btn btn-quiet" type="button" data-action="edit-code-email">Change email</button>
    </div>
  </form>`;
}

function revealView() {
  const replay = state.surpriseRound.at(-1);
  const choice = replay?.choice || state.learner.hook_choice;
  const selected = choice === 'a' ? 'Crescent Coffee' : 'Orbit Bicycles';
  const alternate = choice === 'a' ? 'Orbit Bicycles' : 'Crescent Coffee';
  const loss = choice === 'a' ? 18 : 12;
  const gain = choice === 'a' ? 11 : 16;
  const event = marketSurprises[choice][replay?.index ?? state.surprise] || marketSurprises[choice][0];
  const ready = state.learner.level;
  shell(`<section class="story-reveal"><div class="reveal-content">
    <div class="eyebrow">Fictional market surprise${replay ? ' · ' + state.surpriseRound.length + ' of 10' : ''}</div>
    <h1>${esc(event.title)}</h1><p>${esc(event.story)}</p>
    <dl class="surprise-balances" aria-label="Fictional outcomes for a 100 QAR investment">
      <div><dt>${replay ? 'Investment in' : 'Your choice'} · ${esc(selected)}</dt><dd>QAR ${100-loss} <span class="balance-loss">−${loss}%</span></dd></div>
      <div><dt>Alternative · ${esc(alternate)}</dt><dd>QAR ${100+gain} <span class="balance-gain">+${gain}%</span></dd></div>
    </dl>
    <div class="surprise-lesson"><h2>What to take away</h2><p>${esc(event.lesson)}</p></div>
    <div class="level-actions">
      ${state.demo
        ? '<button class="btn btn-citrus" data-action="demo-signup">Sign up for Bidayaat</button>'
        : `<button class="btn btn-citrus" data-action="${ready ? 'path' : 'change-level'}">${ready ? 'Open my case studies' : 'Choose your starting point'}</button>
           <button class="btn btn-outline reveal-replay" data-action="another-surprise">${state.surpriseRound.length === 10 ? 'Replay the surprises' : 'Try another surprise'}</button>`}
    </div>
  </div></section>`);
}

function levelView(){shell(renderLevelPicker({level:selectedLearningLevel(),signed:Boolean(state.session),completed:completedAtLevel(state.cases,state.progress,selectedLearningLevel())}));}
function selectLevel(value){
 const familiarity=clampLevel(value);state.learner={...state.learner,familiarity,level:levelFor(familiarity)};
 $('.level-selection').innerHTML=renderLevelSelection(familiarity,completedAtLevel(state.cases,state.progress,familiarity));
 $('.level-skills-slot').innerHTML=renderLevelSkills(familiarity);
 const slider=$('#familiarity');slider.value=familiarity;slider.setAttribute('aria-valuetext',learningLevelLabel(familiarity));slider.style.setProperty('--level-fill',((familiarity-1)/9*100)+'%');
 if(state.session)$('[data-action="save-level"]').textContent='Open Level '+familiarity;
}
async function ensureSignupInstitutions(){
 if(state.signupInstitutionsLoaded||state.signupInstitutionsLoading||state.signupInstitutionsError)return;
 state.signupInstitutionsLoading=true;state.signupInstitutionsError='';
 try{
  await supabaseReady;if(!supabase)throw new Error('Institution choices could not load. Please refresh and try again.');
  const {data,error}=await supabase.rpc('bidayaat_signup_institution_options');if(error)throw error;
  state.signupInstitutions=data||[];state.signupInstitutionsLoaded=true;
 }catch(error){state.signupInstitutionsError=error.message||'Institution choices could not load.';}
 finally{
  state.signupInstitutionsLoading=false;
  if(state.screen==='finish-signup')finishSignupView();
 }
}
function finishSignupView(){
 const choices=state.signupInstitutions.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
 shell(`<section class="auth-shell"><div class="auth-panel"><p class="eyebrow">3 of 3 · Learning preferences</p><h1>Where should we start?</h1>
 <form data-form="preferences">
 <div class="field"><label for="signup-institution">School or institution</label>
 <select id="signup-institution" name="institution" required><option value="">Choose your institution</option>${choices}<option value="independent">I’m learning independently</option></select></div>
 ${state.signupInstitutionsError?'<button type="button" class="btn" data-action="retry-institution-list">Reload institution list</button>':''}
 <div class="field"><label for="start-level">Starting experience</label><select name="level" id="start-level">${learningLevels.map(l=>`<option value="${l.number}" ${l.number===clampLevel(sessionStorage.getItem(LEVEL_INTENT)||state.learner?.familiarity||1)?'selected':''}>${l.number} · ${esc(l.title)}</option>`).join('')}</select></div>
 <p role="alert" class="form-error"></p><button class="btn btn-primary" ${state.signupInstitutionsLoading?'disabled':''}>Continue</button></form></div></section>`);
}
async function savePreferences(form){
 const button=form.querySelector('.btn-primary');
 if(button.disabled)return;
 button.disabled=true;
 const fields=new FormData(form),institution=fields.get('institution'),familiarity=clampLevel(fields.get('level'));
 try{
  const id=state.session.user.id;
  const saved=await supabase.from('bidayaat_learner_state').upsert({user_id:id,familiarity,level:levelFor(familiarity)},{onConflict:'user_id'});
  if(saved.error)throw saved.error;
  const result=await supabase.auth.updateUser({data:{bidayaat_signup_institution_id:institution==='independent'?null:institution,bidayaat_setup_pending:false}});
  if(result.error)throw result.error;
  sessionStorage.setItem(LEVEL_INTENT,String(familiarity));
  sessionStorage.removeItem('setup-for');
  state.session.user=result.data.user;
  cloudLoadedUserId='';
  await loadCloud();
 }catch(e){form.querySelector('[role=alert]').textContent=e.message||'Could not save preferences. Try again.';}
 finally{button.disabled=false;}
}
function demoSignupView(){
 shell(`<section class="level-shell"><div class="container"><div class="signup-stage">
    <div class="level-box form-stage signup-card">
    <h1>Create account</h1>
    <form class="demo-name-form" data-form="demo-signup" data-stage="profile">
      <p class="step-label">1 of 3 · Your profile</p>
      <div class="field"><label for="demo-signup-name">Your name</label>
        <input id="demo-signup-name" name="name" autocomplete="name" maxlength="100" required>
      </div>
      <div class="field"><label for="demo-signup-email">Email address</label>
        <input id="demo-signup-email" name="email" type="email" autocomplete="email" required>
      </div>
      <button type="button" class="btn btn-primary" data-stage-next>Continue</button>
      <p class="step-label">2 of 3 · Password</p>
      <button type="button" class="btn btn-quiet" data-stage-back>← Edit profile</button>
      <div class="field"><label for="signup-password">Create password</label>
        <input id="signup-password" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters">
      </div>
      <div class="field"><label for="signup-password-confirm">Confirm password</label>
        <input id="signup-password-confirm" name="password_confirm" type="password" autocomplete="new-password" minlength="8" required placeholder="Enter your password again">
      </div>
      <p class="form-error hidden" role="alert" data-code-error></p>
      <button class="btn btn-primary btn-block" type="submit" >Send verification code</button>
    </form><div class="form-note"><button data-action="login">Already have an account? Sign in</button></div>
  </div></div></div></section>`);
}

function levelFor(value) { return difficultyFor(value); }
function levelLabel(level) { return typeof level === 'number' ? learningLevelLabel(level) : ({beginner:'New to investing',intermediate:'Intermediate',advanced:'Pro'})[level] || 'New to investing'; }
function selectedLearningLevel() { return clampLevel(state.learner.familiarity ?? 1); }
function learnerCases(level = selectedLearningLevel()) { return state.cases.filter(c=>!c.classroom && c.is_published && (c.learningLevel ? c.learningLevel===Number(level) : c.difficulty===difficultyFor(level))).sort((a,b)=>a.order_index-b.order_index); }
function progressFor(slug) { return state.progress.find(p=>p.case_slug===slug || p.case_id===slug); }
function nextCase() { const cases=learnerCases(); return cases.find(c=>!progressFor(c.slug)?.is_completed) || cases[0]; }
let studyTimer,studyGeneration=0,studyStatus='Saved on this device';
function queueStudySync(){
 const id=state.session?.user?.id;
 if(!id||state.demo)return;
 const generation=++studyGeneration;
 clearTimeout(studyTimer);
 const current=()=>generation===studyGeneration&&id===state.session?.user?.id&&state.user?.id===id;
 function status(message){
  studyStatus=message;
  const label=document.querySelector('[data-study-status]');
  if(label)label.textContent=message;
 }
 status('Syncing study log…');
 studyTimer=setTimeout(async()=>{
  if(!current())return;
  try{
   const log=notebook();
   const res=await fetch('/api/study/',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+getClassroomToken()},body:JSON.stringify(log.snapshot()),signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error();
   const {entries}=await res.json();
   if(!current()||!entries)throw Error();
   log.reconcile(entries);
   status('Study log synced');
   const prev=document.querySelector('details.study-log');
   if(prev){
    const template=document.createElement('template');
    template.innerHTML=studySummary();
    const updated=template.content.firstElementChild;
    if(prev.innerHTML!==updated.innerHTML&&!prev.contains(document.activeElement)){
     updated.open=prev.open;prev.replaceWith(updated);
    }
   }
   const save=document.querySelector('[data-action="save-study"]');
   if(save&&state.activeCase){
    const saved=log.saved(state.activeCase.slug);
    save.setAttribute('aria-pressed',String(saved));save.textContent=saved?'Saved · Remove':'Save case';
   }
  }catch{if(current())status('Saved on this device · sync pending');}
 },350);
}
window.addEventListener('online',queueStudySync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.screen==='path')queueStudySync();});
function notebook(){
 let storage;
 try{storage=localStorage;}catch{}
 return studyLog(state.user?.id||state.session?.user?.id||'demo',storage,Date.now(),queueStudySync);
}
function studySummary(){
 const {topics,week,review,saved,upcoming}=notebook().report(state.cases.filter(c=>!c.classroom&&c.is_published!==false));
 const list=(heading,items,action)=>items.length?`<section><h3>${heading} <span>${items.length}</span></h3>${items.map(c=>`<button data-action="${action}" data-value="${esc(c.slug)}">${esc(c.title)}<span aria-hidden="true">→</span></button>`).join('')}</section>`:'';
 const next=upcoming[0];
 return `<details class="study-log"><summary>My study log <small>${review.length?review.length+' to review':saved.length+' saved'}</small></summary>
 <div class="study-body">
 ${week?`<p>${week} ${week===1?'case':'cases'} attempted in the last 7 days</p>`:''}
 ${list('Ready to review',review,'review-case')}
 ${next?`<p>Next review · ${new Date(next.due).toLocaleDateString('en-GB',{day:'numeric',month:'short'})} · ${esc(next.item.title)}</p>`:''}
 ${list('Saved cases',saved,'open-case')}
 ${topics.size?`<section><h3>First attempts <span>Correct</span></h3>${Array.from(topics,([topic,n])=>`<div class="study-score"><span>${esc(topic)}</span><strong>${n.right} / ${n.total}</strong></div>`).join('')}</section>`:''}
 ${!saved.length&&!topics.size?'<p>Save a case to revisit it here. After your first answer, you’ll see your results by topic.</p>':''}
 <small role="status" data-study-status>${esc(studyStatus)}</small></div>
 </details>`;
}
function pathView() {
  const cases = learnerCases();
  const done = cases.filter(item => progressFor(item.slug)?.is_completed).length;
  const current = nextCase();
  const level = selectedLearningLevel();
  const finished = cases.length > 0 && done === cases.length;
  const progress = cases.length ? Math.round(done / cases.length * 100) : 0;
  shell(`<section class="learn-shell"><div class="container">
    <div class="learn-head">
      <div><h1>${esc(levelLabel(level))}</h1><p class="path-count">${done} of ${cases.length} complete<progress aria-label="Level progress" value="${progress}" max="100"></progress></p>
      </div>
      <button class="btn btn-primary" data-action="change-level">Change level</button>
    </div>
    <div class="learn-grid path-grid">
      <section class="lesson-main">
        ${finished?renderLevelCompletion(level):current ? `<section class="path-feature">
          <div><p class="eyebrow">${finished ? 'Review a case' : 'Up next'} · Case study ${cases.indexOf(current) + 1}</p><h2>${esc(current.title)}</h2>
          <p>${esc(current.topic)} · ${esc(current.content.minutes || 5)} min</p></div>
          <button class="btn btn-primary" data-action="open-case" data-value="${esc(current.slug)}">${finished ? 'Review case' : done?'Continue learning':'Start case'}</button>
        </section>` : ''}
        ${studySummary()}<section class="panel path-library">
          <div class="panel-head"><h2>Cases in this path</h2><span class="pill">${cases.length} ${cases.length === 1 ? 'case' : 'cases'}</span></div>
          <div class="content-list">${levelSyllabus(level).modules.map((module,moduleIndex)=>`<details class="path-module" ${module.cases.some(c=>c.slug===current?.slug)?'open':''}><summary><span><small>Module ${moduleIndex+1}</small><b>${esc(module.title)}</b></span><small>${module.cases.filter(c=>progressFor(c.slug)?.is_completed).length} / ${module.cases.length} completed</small></summary><details class="lesson-extra module-about" ${!matchMedia('(max-width:760px)').matches?'open':''}><summary>About this module</summary><p class="path-module-intro">${esc(module.description)}</p></details>${module.cases.map(base => {
            const item=cases.find(c=>c.slug===base.slug)||base,index=cases.findIndex(c=>c.slug===item.slug);
            const complete = progressFor(item.slug)?.is_completed;
            return `<div class="content-row path-row" data-completed="${!!complete}">
              <div class="path-row-title"><span><small class="path-case-number">Case study ${index + 1}</small><b>${esc(item.title)}</b>
              <small class="path-skills">Skills: ${esc((item.content.skills || [item.topic]).join(' · '))}</small><small>${complete ? 'Completed' : esc(item.content.minutes || 5) + ' min'}</small></span></div>
              <button class="btn btn-small btn-outline" data-action="open-case" data-value="${esc(item.slug)}" aria-label="${complete ? 'Review' : 'Open'} ${esc(item.title)}">${complete ? 'Review case' : 'Start case'}</button>
            </div>`;
          }).join('')}</details>`).join('')}</div>
        </section>
      </section>
      <aside class="lesson-rail path-progress">
        <h2>Your progress</h2><p><strong>${done} of ${cases.length}</strong> completed</p>
        <progress value="${progress}" max="100" aria-label="Case progress"></progress>
      </aside>
    </div>
  </div></section>`);
}
function chartPath(points,width=280,height=100,color='var(--leaf)') {
  const vals=points?.length?points.map(Number):[20,30,24,35,33,40,36,48]; const min=Math.min(...vals),max=Math.max(...vals),range=max-min||1; const pad=5;
  const path=vals.map((v,i)=>`${i?'L':'M'}${pad+i*(width-2*pad)/(vals.length-1)} ${height-pad-(v-min)/range*(height-2*pad)}`).join(' ');
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function contentOf(item) { return item.content || {}; }
function openCase(slug,reviewing=false) {
  replayingCase=false;caseRunId=crypto.randomUUID();
  state.activeCase=state.cases.find(c=>c.slug===slug) || null;
  if(!state.activeCase){toast('That case is not available.');return}
  if(!state.activeCase.classroom)state.classroomContext=null;
  const record=state.activeCase.classroom?classroomRecord(state.activeCase):progressFor(slug);
  replayingCase=reviewing&&!state.activeCase.classroom&&!!record?.is_completed;
  state.selectedChoice=replayingCase?'':record?.selected_choice_id||record?.selectedChoice||'';
  state.caseFeedback = '';
  show('case');
}
function caseView() {
  const item=state.activeCase; if(!item){state.screen='path';return pathView()}
  if (item.content.kind === 'historical') {
    const record = item.classroom ? classroomRecord(item) : progressFor(item.slug);
    return shell(renderCaseStudy({item,saved:notebook().saved(item.slug), cases:item.classroom ? state.classroomContext.sequence : learnerCases(item.learningLevel || selectedLearningLevel()), completed:slug => item.classroom ? Boolean(classroomRecord(state.classroomContext.sequence.find(c=>c.slug===slug)||{})?.completed) : progressFor(slug)?.is_completed,
      selected:state.selectedChoice, attempt:(record?.is_completed||record?.completed)&&!replayingCase ? (record.selected_choice_id||record.selectedChoice) : state.caseFeedback,
      levelLabel:levelLabel(item.learningLevel || item.difficulty),backAction:item.classroom?'classroom-return':'path',backLabel:item.classroom?'Back to classroom':'Back to path',}));
  }
  const c=contentOf(item),p=progressFor(item.slug),selectedId=state.selectedChoice||(replayingCase?'':p?.selected_choice_id)||'';
  const isDone=!!p?.is_completed&&!replayingCase; const chosen=(c.choices||[]).find(x=>x.id===selectedId);
  const companies=c.companies||[]; const cases=learnerCases(item.learningLevel || selectedLearningLevel()); const index=cases.findIndex(x=>x.slug===item.slug); const progress=Math.round((cases.filter(x=>progressFor(x.slug)?.is_completed).length/(cases.length||1))*100);
  const previousReference = $('.case-reference');
  const showMarketDetails = previousReference?.dataset.case === item.slug
    ? previousReference.open
    : window.matchMedia('(min-width: 701px)').matches;
  shell(`<section class="learn-shell"><div class="container"><div class="learn-head case-head"><div><div class="eyebrow">${esc(levelLabel(item.learningLevel || item.difficulty))} · ${esc(item.topic)}</div><h1>${esc(item.title)}</h1></div><button class="btn btn-outline btn-small" data-action="path">Back to path</button></div><div class="learn-grid"><section class="lesson-main"><div class="case-layout"><div class="case-story case-intro"><div class="case-meta"><span class="pill pill-citrus">Fictional case</span><span class="fine">Case ${Math.max(index+1,1)} of ${cases.length}</span><span class="fine">· ${esc(c.minutes||5)} min</span></div><p class="case-narrative">${esc(c.story||'Read the case and use the information to decide what to do.')}</p></div><aside class="case-data"><div class="data-head"><div><h3>Market information</h3><p>Fictional figures</p></div></div><div class="chart-box"><strong class="chart-company">${esc(companies[0]?.name || 'Illustrative trend')}</strong><svg viewBox="0 0 280 100" role="img" aria-label="${esc(companies[0]?.name || 'Example')} fictional price chart"><path d="M5 22 H275 M5 49 H275 M5 76 H275" stroke="var(--line)" stroke-width="1"/>${chartPath(companies[0]?.chart,280,100,Number(companies[0]?.change||0)<0?'var(--coral)':'var(--leaf)')}</svg><div class="chart-caption"><span>Earlier</span><span>After the case event</span></div></div><details class="case-reference" data-case="${esc(item.slug)}" ${showMarketDetails ? 'open' : ''}><summary>Company figures and case facts</summary><div class="company-list">${companies.map(co=>`<div class="company-row"><b>${esc(co.name)} <span class="muted">${esc(co.symbol||'')}</span></b><strong style="color:${Number(co.change)<0?'var(--coral)':'var(--leaf)'}">${percent(co.change)}</strong><small>${esc(co.sector||'Company')} · ${esc(co.price||'Virtual price')}</small></div>`).join('')}</div><div class="data-points">${(c.data||[]).map(([label,value])=>`<div class="data-point"><small>${esc(label)}</small><b>${esc(value)}</b></div>`).join('')}</div><p class="source-note">Fictional learning data for this case. No live market prices or orders.</p></details></aside><div class="case-story case-decision"><p class="case-prompt">${esc(c.prompt||'What would you do?')}</p>${isDone && chosen?`<div class="result-bar"><span>Your practice choice</span><strong>${esc(chosen.title)}</strong></div><div class="result-bar"><span>Virtual balance after the case</span><strong>QAR ${esc(chosen.value)}</strong></div><div class="feedback"><h2 id="case-outcome" tabindex="-1">What happened in this case</h2><p>${esc(chosen.explanation)}</p><div class="counterfactual"><b>Another path:</b> ${esc(chosen.alternative||'A different choice would have followed a different fictional path.')}</div></div><div class="case-footer"><span class="fine">This outcome is defined by the fictional case.</span><button class="btn btn-outline" data-action="redo-case">Redo case</button><button class="btn btn-primary" data-action="next-case" data-value="${esc(cases[index+1]?.slug||'')}">${cases[index+1]?'Continue to next case':'Return to your path'}</button></div>`:`<div class="choice-list">${(c.choices||[]).map(ch=>`<button class="choice" data-action="choose" data-value="${esc(ch.id)}" aria-pressed="${selectedId===ch.id}"><span class="choice-radio" aria-hidden="true"></span><span><b>${esc(ch.title)}</b><small>${esc(ch.detail||'')}</small></span></button>`).join('')}</div><button class="btn btn-primary submit-choice" data-action="submit-choice" ${selectedId?'':'disabled'}>See what happens</button><p class="scenario-disclaimer">All company names, prices, charts, and events in this case are fictional. Your choice is not scored.</p>`}</div></div></section><aside class="lesson-rail"><div class="rail-head"><b>Case sequence</b><span class="pill">${progress}%</span></div><div class="rail-list">${cases.map((x,i)=>`<button class="rail-item ${progressFor(x.slug)?.is_completed?'done':''} ${x.slug===item.slug?'current':''}" data-action="open-case" data-value="${esc(x.slug)}"><span class="rail-num">${progressFor(x.slug)?.is_completed?'✓':i+1}</span><span><b>${esc(x.title)}</b><small>${esc(x.topic)}</small></span></button>`).join('')}</div><div class="rail-progress"><span style="width:${progress}%"></span></div><div class="rail-note">Progress is completion only. Bidayaat does not grade your decisions.</div></aside></div></div></section>`);
}

function educatorView() {
  const members=state.roster||[]; const studentCount=members.filter(m=>m.role==='student').length; const completed=members.reduce((n,m)=>n+(m.completed||0),0);
  const codeFor=role=>state.codes.find(c=>c.target_role===role)?.code||'';
  const preview=state.demo;
  shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">${esc(state.institution?.name||'School workspace')}</div><h1>Learning at a glance</h1><p>See who has started and completed cases. Student decisions are not graded or ranked.</p></div><div class="topbar-end">${state.canEditContent||preview?`<button class="btn btn-outline btn-small" data-action="content">Manage case studies</button>`:''}<button class="btn btn-primary btn-small" data-action="rotate-codes">${preview?'Preview invite codes':'Refresh invite codes'}</button></div></div><div class="staff-layout educator-layout">
    <section class="stat-row educator-stats" aria-label="Participation summary"><div class="stat"><small>Students</small><b>${studentCount}</b></div><div class="stat"><small>Students with a completion</small><b>${members.filter(m=>m.completed>0).length}</b></div><div class="stat"><small>Cases completed</small><b>${completed}</b></div></section>
    <aside class="panel invitation-panel"><div class="panel-head"><h2>Invite your community</h2></div><p class="fine">Share the learner code with students. Staff can join with the educator code.</p><div class="code-box"><small>Student invite code</small><strong>${esc(codeFor('student')||'••••••••')}</strong><div class="code-actions"><button class="btn btn-small btn-outline" data-action="copy-code" data-value="student" ${codeFor('student')?'':'disabled'}>Copy code</button></div></div><div class="code-box"><small>Educator invite code</small><strong>${esc(codeFor('educator')||'••••••••')}</strong><div class="code-actions"><button class="btn btn-small btn-outline" data-action="copy-code" data-value="educator" ${codeFor('educator')?'':'disabled'}>Copy code</button></div></div><p class="fine">Invite codes add members to this institution only. Do not post them publicly.</p>${preview?'<button class="btn btn-outline btn-small" data-action="demo-student">Review the learner preview</button>':''}</aside>
    <section class="panel participation-panel"><div class="panel-head"><h2>Student participation</h2><span class="pill">Completion only</span></div><div style="overflow-x:auto"><table class="learner-table"><thead><tr><th>Student</th><th>Path</th><th>Completed</th></tr></thead><tbody>${members.filter(m=>m.role==='student').map(m=>`<tr><td class="learner-name">${esc(m.display_name)}</td><td>${esc(({Beginner:'New to investing',beginner:'New to investing',Intermediate:'Intermediate',intermediate:'Intermediate',Advanced:'Pro',advanced:'Pro'})[m.level] || m.level || 'Not started')}</td><td>${m.completed||0}</td></tr>`).join('')||`<tr><td colspan="3" class="muted">No students have joined yet.</td></tr>`}</tbody></table></div></section>
  </div></div></section>`);
}
function adminAccessView() {
  const signedAs = state.session?.user?.email;
  const password = state.passwordSignIn;
  const signInForm = `<form data-form="admin" class="admin-login-form">
    <div class="field"><label for="admin-email">Admin email</label>
      <input id="admin-email" name="email" type="email" autocomplete="username" required maxlength="254" placeholder="name@company.com">
    </div>
    ${password ? `<div class="field"><label for="admin-password">Password</label>
      <input id="admin-password" name="password" type="password" autocomplete="current-password" required minlength="8">
    </div>` : ''}
    <p class="form-error hidden" role="alert" data-code-error></p>
    <button class="btn btn-primary btn-block" type="submit">${password ? 'Sign in with password' : 'Email me a code'}</button>
    <button class="btn btn-outline btn-block" type="button" data-action="login-method" data-value="${password ? 'email' : 'password'}">${password ? 'Use an email code instead' : 'Use a password instead'}</button>
  </form>`;
  app.innerHTML = `<header class="topbar workspace-nav admin-topbar">${brand()}<a class="nav-link" href="/">Back to Bidayaat</a></header>
    <main class="workspace admin-gate"><section class="admin-gate-card">
      <p class="eyebrow">Student accounts</p><h1>${emailCode?.screen === 'admin' ? 'Check your email' : 'Admin sign in'}</h1>
      <p>Sign in with an approved administrator account to view student details.</p>
      ${signedAs && !state.canEditContent ? `<div class="form-error" role="status">${esc(signedAs)} is signed in but does not have administrator access. <button type="button" class="btn btn-quiet btn-small" data-action="signout">Sign out</button></div>` : ''}
      ${state.authError ? `<div class="form-error" role="alert">${esc(state.authError)}</div>` : ''}
      ${emailCode?.screen === 'admin' ? emailCodeForm() : signInForm}
    </section></main>`;
}
function caseInput(label,name,value='',options={}) {
  const {type='text',required=true,maxLength,min,max,step,placeholder=''}=options;
  const limits=[maxLength?`maxlength="${maxLength}"`:'',min!=null?`min="${min}"`:'',max!=null?`max="${max}"`:'',step?`step="${step}"`:''].filter(Boolean).join(' ');
  return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" ${required?'required':''} ${limits} ${placeholder?`placeholder="${esc(placeholder)}"`:''} value="${esc(value)}"></div>`;
}
function caseTextarea(label,name,value='',options={}) {
  const {required=true,maxLength,placeholder=''}=options;
  return `<div class="field wide"><label for="${name}">${label}</label><textarea id="${name}" name="${name}" ${required?'required':''} ${maxLength?`maxlength="${maxLength}"`:''} ${placeholder?`placeholder="${esc(placeholder)}"`:''}>${esc(value)}</textarea></div>`;
}
function caseEditorForm() {
  const item=state.editorCase,content=item?.content||{},companies=content.companies||[],data=content.data||[],choices=content.choices||[];
  const a=companies[0]||{},b=companies[1]||{},choiceA=choices[0]||{},choiceB=choices[1]||{};
  return `<section class="panel case-editor-panel"><form data-form="case" class="case-editor-form">
    <section class="case-editor-section"><div class="case-editor-section-heading"><h2>Overview</h2><p>Set the title, topic, level, and the story students will read.</p></div><div class="case-editor-fields">
      ${caseInput('Case title','title',item?.title||'',{maxLength:100})}${caseInput('Topic','topic',item?.topic||'',{maxLength:80})}
      <div class="field"><label for="difficulty">Starting level</label><select id="difficulty" name="difficulty"><option value="beginner" ${item?.difficulty==='beginner'||!item?'selected':''}>Beginner</option><option value="intermediate" ${item?.difficulty==='intermediate'?'selected':''}>Intermediate</option><option value="advanced" ${item?.difficulty==='advanced'?'selected':''}>Advanced</option></select></div>
      ${caseInput('Estimated minutes','minutes',content.minutes??5,{type:'number',min:1,max:60,step:1})}
      ${caseTextarea('Situation','story',content.story||'',{maxLength:2400,placeholder:'Describe the fictional event and the information available to the learner.'})}
      ${caseTextarea('Decision prompt','prompt',content.prompt||'',{maxLength:240,placeholder:'What would you do? Why?'})}
    </div></section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h2>Fictional companies</h2><p>Add the market details and chart values learners will compare. Enter chart values as comma-separated numbers.</p></div>
      <div class="case-editor-company-grid"><div class="case-editor-block"><h3>Company A</h3><div class="case-editor-fields">${caseInput('Company name','company_a',a.name||'',{maxLength:80})}${caseInput('Symbol','symbol_a',a.symbol||'A',{required:false,maxLength:16})}${caseInput('Sector','sector_a',a.sector||'',{maxLength:80})}${caseInput('Fictional price','price_a',a.price||'',{maxLength:40})}${caseInput('Change (%)','change_a',a.change??-4,{type:'number',min:-100,max:1000,step:0.1})}${caseInput('Chart values','chart_a',(a.chart||[12,16,14,18,17,22]).join(','),{maxLength:120,placeholder:'12, 16, 14, 18, 17, 22'})}</div></div>
      <div class="case-editor-block"><h3>Company B</h3><div class="case-editor-fields">${caseInput('Company name','company_b',b.name||'',{maxLength:80})}${caseInput('Symbol','symbol_b',b.symbol||'B',{required:false,maxLength:16})}${caseInput('Sector','sector_b',b.sector||'',{maxLength:80})}${caseInput('Fictional price','price_b',b.price||'',{maxLength:40})}${caseInput('Change (%)','change_b',b.change??2,{type:'number',min:-100,max:1000,step:0.1})}${caseInput('Chart values','chart_b',(b.chart||[18,16,19,15,14,16]).join(','),{maxLength:120,placeholder:'18, 16, 19, 15, 14, 16'})}</div></div></div>
    </section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h2>Information to consider</h2><p>Give learners a few facts to help them compare the fictional situation.</p></div><div class="case-editor-fields">
      ${caseInput('Fact 1 label','data_label_a',data[0]?.[0]||'Starting balance',{maxLength:60})}${caseInput('Fact 1 value','data_value_a',data[0]?.[1]||'QAR 1,000',{maxLength:120})}
      ${caseInput('Fact 2 label','data_label_b',data[1]?.[0]||'Market event',{maxLength:60})}${caseInput('Fact 2 value','data_value_b',data[1]?.[1]||'Fictional event',{maxLength:120})}
    </div></section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h2>Student choices and outcomes</h2><p>Describe two possible decisions and what each one teaches. These are not scores or grades.</p></div>
      <div class="case-editor-company-grid"><div class="case-editor-block"><h3>Choice A</h3><div class="case-editor-fields">${caseInput('Choice title','choice_a',choiceA.title||'',{maxLength:120})}${caseInput('Choice detail','detail_a',choiceA.detail||'A possible path through this fictional case.',{maxLength:500})}${caseInput('Virtual outcome (QAR)','outcome_a',choiceA.value??900,{type:'number',min:0,max:10000000,step:1})}${caseTextarea('What happens','explanation_a',choiceA.explanation||'',{maxLength:1200,placeholder:'Explain the fictional outcome and the evidence behind it.'})}${caseTextarea('Another possible path','alternative_a',choiceA.alternative||'',{maxLength:800,placeholder:'Describe what a different choice could have changed.'})}</div></div>
      <div class="case-editor-block"><h3>Choice B</h3><div class="case-editor-fields">${caseInput('Choice title','choice_b',choiceB.title||'',{maxLength:120})}${caseInput('Choice detail','detail_b',choiceB.detail||'Another possible path through this fictional case.',{maxLength:500})}${caseInput('Virtual outcome (QAR)','outcome_b',choiceB.value??1050,{type:'number',min:0,max:10000000,step:1})}${caseTextarea('What happens','explanation_b',choiceB.explanation||'',{maxLength:1200,placeholder:'Explain the fictional outcome and the evidence behind it.'})}${caseTextarea('Another possible path','alternative_b',choiceB.alternative||'',{maxLength:800,placeholder:'Describe what a different choice could have changed.'})}</div></div></div>
    </section>
    <div class="case-editor-actions"><button type="button" class="btn btn-outline" data-action="cancel-case-form">Cancel</button><button class="btn btn-primary" type="submit">${item?'Save changes':'Save as draft'}</button></div>
    </form><p class="fine">Cases are saved as drafts until you publish them. Keep outcomes explanatory; do not add scores, pass marks, or learner rankings.</p></section>`;
}
function contentView() {
  const cases=state.cases;
  const adminActions=state.role==='content_admin'?(isAdminPath()?'<a class="btn btn-outline btn-small" href="/">Open website</a>':'<button class="btn btn-outline btn-small" data-action="home">Home</button>'):'<button class="btn btn-outline btn-small" data-action="educator">Back to institution</button>';
  if(state.editorOpen && state.editorCase?.content.kind === 'historical') {
    const item=state.editorCase, c=item.content;
    shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><p class="eyebrow">Included lesson · ${esc(levelLabel(item.learningLevel || item.difficulty))}</p><h1 id="case-editor-title">${esc(item.title)}</h1><p>Review the lesson, supporting evidence, and answer explanations. Included lessons are read-only here.</p></div><button class="btn btn-outline" data-action="cancel-case-form">Back to case studies</button></div><div class="lesson-page-grid"><section class="panel lesson-decision"><div class="lesson-skills"><h2>Skills covered</h2><ul>${c.skills.map(skill=>`<li>${esc(skill)}</li>`).join('')}</ul></div><p class="lesson-story">${esc(c.story)}</p><h2 class="lesson-question">${esc(c.prompt)}</h2>${c.choices.map(choice=>`<section class="lesson-review-choice"><h3>${esc(choice.title)}</h3><p class="fine">${choice.isCorrect?'Correct decision':'Needs reconsideration'}</p><p>${esc(choice.explanation)}</p></section>`).join('')}<div class="lesson-takeaway"><strong>What to remember</strong><p>${esc(c.lesson)}</p></div></section><aside class="lesson-information">${renderStockLessonChart(c.stockSymbol)}${c.stockIsEvidence ? '' : renderCaseGraph(c.graph)}<section class="panel lesson-facts"><h2>Facts to use</h2><dl>${c.facts.map(([key,value])=>`<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section><details class="lesson-detail"><summary>Sources</summary><ul>${c.sources.map(source=>`<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a></li>`).join('')}</ul></details></aside></div></div></section>`);
    return;
  }
  if(state.editorOpen){
    shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">Case study editor</div><h1 id="case-editor-title">${state.editorCase?'Edit case study':'Upload case study'}</h1><p>Enter the content students will use in their learning case.</p></div><button class="btn btn-outline btn-small" data-action="cancel-case-form">Back to case studies</button></div>${caseEditorForm()}</div></section>`);
    if(state.editorCase)$('#difficulty').value=state.editorCase.difficulty;
    return;
  }
  shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">Bidayaat team</div><h1>Case study library</h1><p>Review guided lessons and manage your custom practice cases.</p></div><div class="topbar-end">${state.role==='content_admin'?'<button class="btn btn-outline btn-small" data-action="admin-users">Student accounts</button>':''}${adminActions}${state.canEditContent||state.role==='content_admin'?'<button class="btn btn-primary btn-small" data-action="upload-case">Upload case study</button>':''}</div></div><section class="panel case-library"><div class="panel-head"><div><h2>Published and draft cases</h2><p class="fine">${cases.length} ${cases.length===1?'case':'cases'} in the library</p></div></div><div class="content-list">${cases.map(c=>`<div class="content-row"><div><b>${esc(c.title)}</b><small>${esc(c.topic)} · ${esc(levelLabel(c.learningLevel || c.difficulty))}</small></div><span class="case-status ${c.is_published ? 'is-published' : 'is-draft'}">${c.is_published ? 'Published' : 'Draft'}</span><span class="content-row-actions"><button class="btn btn-small btn-outline" data-action="edit-case" data-value="${esc(c.slug)}">${c.content.kind==='historical'?'View lesson':'Edit'}</button>${c.builtIn ? '' : `<button class="btn btn-small ${c.is_published?'btn-quiet':'btn-citrus'}" data-action="publish-case" data-value="${esc(c.slug)}">${c.is_published?'Unpublish':'Publish'}</button>`}</span></div>`).join('')||'<div class="case-library-empty"><h3>No case studies yet</h3><p>Start with the case form and save your first draft.</p><button class="btn btn-primary btn-small" data-action="upload-case">Upload case study</button></div>'}</div></section></div></section>`);
}
function directoryDate(value){if(!value)return 'Never';const date=new Date(value);return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(date);}
function adminInstitutionsPanel(){
 const rows=state.adminInstitutions.map(item=>`<li>${esc(item.name)}</li>`).join('')||'<li class="admin-institutions-empty">No signup institutions yet.</li>';
 return `<section class="panel admin-institutions"><header class="admin-directory-head"><div><h2>Signup institutions</h2><p>These names appear in the new-account form.</p></div></header><form class="admin-institution-form" data-form="admin-institution"><label for="admin-institution-name">Institution name</label><input id="admin-institution-name" name="name" required minlength="2" maxlength="120" placeholder="e.g. Doha Learning Centre"><button class="btn btn-primary" type="submit">Add institution</button></form>${state.adminInstitutionError?`<p class="admin-directory-error" role="alert">${esc(state.adminInstitutionError)}</p>`:''}${state.adminInstitutionNotice?`<p class="admin-directory-note" role="status">${esc(state.adminInstitutionNotice)}</p>`:''}<ul class="admin-institutions-list">${rows}</ul></section>`;
}
function adminUsersView(){
 const people=state.adminDirectory||[];
 const rows=people.map(person=>{
  const searchable=[person.full_name,person.email,person.phone,person.organisation,person.institutions,person.location,person.learning_level].join(' ').toLowerCase();
  return `<tr data-admin-user-row data-search="${esc(searchable)}"><td><div class="admin-user-name">${avatarMarkup({full_name:person.full_name,avatar:person.avatar},'admin-user-avatar')}<strong>${esc(person.full_name)}</strong></div></td><td><a href="mailto:${esc(person.email)}">${esc(person.email)}</a></td><td>${esc(person.phone||'—')}</td><td>${esc(person.organisation||'—')}</td><td>${esc(person.location||'—')}</td><td>${esc(levelLabel(person.learning_level||'beginner'))}</td><td>${Number(person.completed_cases)||0}</td><td>${directoryDate(person.created_at)}</td><td><details class="admin-user-details"><summary>Menu</summary><dl><div><dt>Last sign in</dt><dd>${directoryDate(person.last_sign_in_at)}</dd></div><div><dt>Phone country</dt><dd>${esc(person.phone_country||'—')}</dd></div><div><dt>Institutions</dt><dd>${esc(person.institutions||'—')}</dd></div><div><dt>About</dt><dd>${esc(person.bio||'—')}</dd></div></dl></details></td></tr>`;
 }).join('');
 const notice=state.adminDirectoryError?`<p class="admin-directory-error" role="status">${esc(state.adminDirectoryError)}</p>`:'';
 shell(`<section class="staff-shell"><div class="container"><header class="staff-head admin-student-head"><div><h1>Student accounts</h1><p>Search and review registered student details.</p></div></header>${notice}${adminInstitutionsPanel()}<section class="panel admin-directory"><header class="admin-directory-head"><div><h2>All students</h2><p>${people.length} ${people.length===1?'account':'accounts'}</p></div><label class="admin-directory-search" for="admin-user-search"><span>Search students</span><input id="admin-user-search" type="search" placeholder="Name, email, school, phone"></label></header><div class="admin-directory-table-wrap"><table class="admin-directory-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>School / organisation</th><th>Location</th><th>Level</th><th>Cases</th><th>Joined</th><th>Details</th></tr></thead><tbody>${rows||`<tr><td colspan="9" class="admin-directory-empty">${state.adminDirectoryError?'The student directory is unavailable until its database migration is applied.':'No student accounts yet.'}</td></tr>`}</tbody></table></div></section></div></section>`);
}
function joinView() {
  shell(`<section class="level-shell"><div class="container"><div class="level-box form-stage"><div class="eyebrow">Join your institution</div><h1>Enter your invite code</h1><p>Your school or university shares a code so your learning and participation stay with the right institution.</p>${state.authError?`<div class="form-error" role="alert">${esc(state.authError)}</div>`:''}<form class="demo-name-form" data-form="join"><div class="field"><label for="join-code">School or educator code</label><input id="join-code" name="join_code" required maxlength="32" aria-describedby="join-code-help" placeholder="Enter your code"><small id="join-code-help" class="fine">Ask your teacher or school administrator for a code.</small></div><button class="btn btn-primary btn-block" type="submit">Join institution</button></form></div></div></section>`);
}

function openSection(id,heading,load,mount) {
  shell(`<div id="${id}" aria-busy="true"></div>`);
  const root=document.getElementById(id);
  const waiting=setTimeout(()=>{if(root.isConnected)root.innerHTML=appLoadingMarkup({heading,message:'Opening this section…'});},120);
  load().finally(()=>{clearTimeout(waiting);root.removeAttribute('aria-busy');}).then(module=>{
    if(root.isConnected)mount(module,root);
  }).catch(error=>{
    if(!root.isConnected)return;
    console.error(error);
    root.innerHTML='<section class="container"><p role="alert">Could not open this section. Check your connection.</p><button class="btn btn-outline">Retry</button></section>';
    root.querySelector('button').onclick=render;
  });
}
function render() {

  if(!withCurriculum&&['level','path','case','content','educator'].includes(state.screen)){
    const screen=state.screen;
    return openSection('lesson-root','Opening lessons',prepareLearning,()=>{
      if(screen!==state.screen)return;
      state.cases=withCurriculum(state.cases);render();
    });
  }
  disposeMarket();
  disposeClassrooms();disposeClassrooms=()=>{};
  disposeMarket = () => {};
  disposeLandingMarket();
  disposeLandingMarket = () => {};
  if(state.session&&sessionStorage.getItem('setup-for')===state.session.user.id)state.screen='finish-signup';
  if(!state.session&&state.screen==='finish-signup')state.screen='auth';
  if(!state.session&&requiresAccount(state.screen)&&!(state.screen==='classrooms'&&hasClassroomInvite())){state.screen='auth';}
  if(state.screen==='landing') return landing();
  if(state.screen==='investment') return investmentView();
  if(state.screen==='admin') return adminAccessView();
  if(state.screen==='admin-users') return state.role==='content_admin'&&state.session?adminUsersView():adminAccessView();
  if(emailCode?.screen === state.screen) return shell(`<section class="level-shell"><div class="container"><div class="level-box form-stage otp-stage"><p class="eyebrow">${emailCode.screen==='demo-signup'?'2 of 3 · Verify email':'Email verification'}</p><h1>Check your email</h1>${emailCodeForm()}</div></div></section>`);
  if(state.screen==='auth') return authView();
  if(state.screen==='finish-signup')return finishSignupView();
  if(state.screen==='demo-signup') return demoSignupView();
  if(state.screen==='reveal') return revealView();
  if(state.screen==='level') return levelView();
  if(state.screen==='path') return pathView();
  if(state.screen==='profile') return profileView();
  if(state.screen==='market') {
    return openSection('market-root','Opening your market',()=>import('./bidayaat-market.js'),({mountMarket},root)=>{
      disposeMarket=mountMarket(root,state.user.id,getClassroomToken);
    });
  }
  if(state.screen==='case') return caseView();
  if(state.screen==='classrooms') {
    return openSection('classrooms-root','Opening classrooms',()=>import('./live-classroom.js'),({mountLiveClassroom},root)=>{
      disposeClassrooms=mountLiveClassroom(root,{getToken:getClassroomToken,onSignIn:code=>{
        state.pendingClassroomCode=code||'';
        if(code)sessionStorage.setItem(CLASSROOM_CODE,code);else sessionStorage.removeItem(CLASSROOM_CODE);
        sessionStorage.setItem(AUTH_RETURN,JSON.stringify({view:'classrooms'}));
        show('auth');
      }});
    });
  }
  if(state.screen==='educator') {shell('<div id="classrooms-root"></div>');disposeClassrooms=mountClassrooms($('#classrooms-root'),{preview:true,getToken:getClassroomToken,onOpenCase:openClassroomCase,onSignIn:()=>show('auth'),onSignUp:()=>show('demo-signup')});return;}
  if(state.screen==='content') return contentView();
  if(state.screen==='join') return joinView();
  return landing();
}
function takeAuthReturn(){let target;try{target=JSON.parse(sessionStorage.getItem(AUTH_RETURN)||'null');}catch{}sessionStorage.removeItem(AUTH_RETURN);return target&&(requiresAccount(target.view)||target.view==='classrooms')?{view:target.view,item:typeof target.item==='string'?target.item:''}:null;}
function workspace(){return isAdminPath()&&state.role==='content_admin'?'admin-users':state.canEditContent&&isAdminPath()?'content':'path';}

function screenRoute() {
  const screen = state.screen;
  const view = screen === 'auth' ? state.authMode : screen;
  const item = screen === 'investment' ? `${state.investmentCompany}-${state.investmentDay?"day"+state.investmentDay:state.investmentOutcome}` : screen === 'case' ? state.activeCase?.slug : screen === 'content' ? state.editorCase?.slug : '';
  const preview = state.demo && !['landing', 'investment', 'auth'].includes(screen)
    ? (state.role === 'student' ? 'student' : state.role === 'content_admin' ? '' : 'educator') : '';
  return {view, item: item || '', preview};
}

function paintScreen({focus = true, transition = false} = {}) {
  render();
  if(state.screen==='finish-signup')ensureSignupInstitutions();
  queueGuidedTour(state.screen);
  if (transition) $('main')?.classList.add('screen-enter');
  if (focus) {
    const heading = $(state.screen === 'auth' ? '#auth-title' : 'main h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll: true});
    }
  }
}

const sectionOffsets=new Map();
function show(screen, {replace = false, clearClassroom = false} = {}) {
  const before=performance.now();
  requestAnimationFrame(()=>track('route',performance.now()-before));
  if(state.screen==='profile'&&screen!=='profile'){profileDraft=null;profilePhotoVersion++;profilePhotoBusy=false;}
  emailCode = null;
  if(!state.session && requiresAccount(screen)&&!(screen==='classrooms'&&!clearClassroom&&hasClassroomInvite())){sessionStorage.setItem(AUTH_RETURN,JSON.stringify({view:screen,item:screen==='case'?state.activeCase?.slug||'':''}));screen='auth';}
  if (state.session && ['auth','demo-signup'].includes(screen)) {
    screen = workspace();
    replace = true;
  }
  if(!state.session&&['path','case','market','level'].includes(screen)&&state.role!=='student')ensurePractice();
  const restore=state.screen==='case'&&screen==='path'?sectionOffsets.get('path'):0;
  if(screen!=='case')sectionOffsets.clear();
  if(state.screen==='path'&&screen==='case')sectionOffsets.set('path',window.scrollY);
  state.screen = screen;
  const current = new URL(location.href);
  if(['auth','demo-signup'].includes(screen)&&current.searchParams.get('classroom')){
    state.pendingClassroomCode=current.searchParams.get('classroom');
    sessionStorage.setItem(CLASSROOM_CODE,state.pendingClassroomCode);
  }
  if(clearClassroom||screen==='landing'){
    sessionStorage.removeItem(AUTH_RETURN);
    current.searchParams.delete('classroom');
    sessionStorage.removeItem(CLASSROOM_CODE);state.pendingClassroomCode='';
  }
  const url = routeURL(current, screenRoute());
  if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState'](null, '', url);
  paintScreen({transition:true});
  window.scrollTo(0, restore||0);
}

function finishEmailReturn() {
  emailReturn = '';
  state.authError = '';
  state.authNotice = '';
  const target=takeAuthReturn();
  if(target){history.replaceState(null,'',routeURL(location.href,target));return restoreLocation(true);}
  return show(workspace(), {replace:true});
}

async function restoreLocation(initial=false){
 if(isAdminPath()){if(state.session?.user?.app_metadata?.role==='content_admin'){if(state.role!=='content_admin')await loadAdminWorkspace(state.session);return show('admin-users',{replace:true});}state.screen='admin';return paintScreen({focus:!initial});}
 const url=new URL(location.href),destination=emailReturnDestination(url)||(initial?emailReturn:'');
 if(destination){if(state.session)return finishEmailReturn();state.authMode='login';state.authError='Request a new sign-in code to continue.';return show('auth',{replace:true});}
 const route=readRoute(url);let {view,item}=route;
 if(view==='investment'){
  const current=/^([ab])-day([1-9]|1[0-9]|20)$/.exec(item);
  state.investmentDay=current?Number(current[2]):null;
  if(current){
   state.investmentCompany=current[1];
   state.storyIndex=nextStory(current[1],state.investmentDay,false);
   state.screen='investment';
   return paintScreen({focus:!initial});
  }
  const match=/^([ab])(?:-([0-5]))?$/.exec(item);if(!match)return show('landing',{replace:true});state.investmentCompany=match[1];state.investmentOutcome=match[2]===undefined?drawInvestmentOutcome(match[1]):Number(match[2]);state.screen='investment';return paintScreen({focus:!initial});}
 if(view==='join')view='classrooms';
 if(view==='reveal')view='market';
 if(view==='content'&&!state.canEditContent)return show('classrooms',{replace:true});
 if(view==='login'){if(state.session)return show('path',{replace:true});state.authMode='login';state.screen='auth';return paintScreen({focus:!initial});}
 if(!state.session)ensurePractice();
 if(!state.session && requiresAccount(view)&&!(view==='classrooms'&&url.searchParams.get('classroom'))){sessionStorage.setItem(AUTH_RETURN,JSON.stringify({view,item}));return show('auth',{replace:true});}
 if(view==='case'){
  await prepareLearning();
  state.classroomContext=null;
  const saved=JSON.parse(sessionStorage.getItem('bidayaat-classroom-case')||'null');
  if(saved?.slug===item&&saved.userId===(state.user?.id||null)){
   try{const result=await classroomRequest(null,{token:getClassroomToken(),preview:saved.preview});const room=result.rooms.find(r=>r.id===saved.roomId),assignment=room?.assignments.find(a=>a.id===saved.assignmentId);if(assignment){state.classroomContext={preview:saved.preview,review:room.role==='teacher',roomId:room.id,actorId:result.actor.id,progress:room.progress,sequence:room.assignments.map(a=>a.lesson)};state.cases=[...state.cases,...room.assignments.map(a=>a.lesson)];}}
   catch(error){toast(error.message);return show('classrooms',{replace:true});}
  }
  state.activeCase=state.cases.find(c=>c.slug===item&&c.is_published)||state.cases.find(c=>c.slug===item&&state.classroomContext?.review);
  if(!state.activeCase)return show('path',{replace:true});replayingCase=false;caseRunId=crypto.randomUUID();state.caseFeedback='';const p=state.activeCase.classroom?classroomRecord(state.activeCase):progressFor(item);state.selectedChoice=p?.selected_choice_id||p?.selectedChoice||'';
 }
 if(view==='content'){state.editorCase=state.cases.find(c=>c.slug===item)||null;state.editorOpen=Boolean(state.editorCase);}
 state.screen=view;paintScreen({focus:!initial});
}

function loadDemo(role, learnerName) {
  const saved=demoStore();
  state.demo=true;state.user=null;state.session=null;state.role=role;state.canEditContent=false;
  state.surpriseRound = [];
  state.surprise = saved?.surprise ?? null;
  state.membership = null;
  cloudLoadedUserId = '';
  state.profile={display_name:role === 'student' ? (learnerName ?? saved?.learnerName ?? '') : 'Amina Al-Kuwari'};
  state.institution={id:'demo-institution',name:role==='student'?'Doha Learning Centre':'Doha Learning Centre'};
  state.cases=role === 'student' ? withCurriculum(saved?.cases || seedCases) : (saved?.cases?.length ? saved.cases : structuredClone(seedCases));
  state.progress=saved?.progress||[];
  state.learner=saved?.learner||{hook_completed:false,hook_choice:'',familiarity:2,level:null};
  if(role==='institution_admin'||role==='educator'){
    state.roster=[{display_name:'Amira Hassan',role:'student',level:'Beginner',completed:2},{display_name:'Omar Ali',role:'student',level:'Intermediate',completed:1},{display_name:'Lina Noor',role:'student',level:'New to investing',completed:0}];
    state.codes=[{target_role:'student',code:'BIDAYAAT-LEARN'},{target_role:'educator',code:'BIDAYAAT-TEAM'}];
  }
  saveDemo();
}
function caseDataFromRow(row) { return {slug:row.slug,title:row.title,topic:row.topic,difficulty:row.difficulty,order_index:row.order_index,is_published:row.is_published,content:row.content,id:row.id}; }
async function currentSession() {
  if(!supabase)return null;
  const {data,error}=await supabase.auth.getSession();if(error)throw error;
  return data.session?.user.is_anonymous ? null : data.session;
}
async function loadCloud(restore = false) {
  if(!supabase || !state.session?.user || cloudLoading) return;
  const loadingUser=state.session.user.id;
  if(state.session.user.user_metadata?.bidayaat_setup_pending||sessionStorage.getItem('setup-for')===loadingUser){
    sessionStorage.setItem('setup-for',loadingUser);
    state.screen='finish-signup';
    return paintScreen({focus:true});
  }
  if(cloudLoadedUserId===loadingUser && state.role)return;
  cloudLoading=true;
  try {
    await loadCloudData();
    queueStudySync();
    const requested=takeAuthReturn(),target=state.pendingClassroomJoined||state.pendingClassroomError?{view:'classrooms'}:requested;
    if(state.joinedCode){
      const destination=new URL(location.href);
      destination.searchParams.set('classroom',state.joinedCode);
      history.replaceState(null,'',destination);state.joinedCode='';
    }
    if(target){if(target.view==='case'){try{const saved=JSON.parse(sessionStorage.getItem('bidayaat-classroom-case')||'null');if(saved?.preview&&!saved.userId&&saved.slug===target.item)sessionStorage.setItem('bidayaat-classroom-case',JSON.stringify({...saved,userId:state.user.id}));}catch{}}history.replaceState(null,'',routeURL(location.href,target));await restoreLocation(true);}
    else if (restore) await restoreLocation(true);
    else show(state.pendingClassroomJoined||state.pendingClassroomError?'classrooms':workspace());
    if(state.pendingClassroomError){toast(state.pendingClassroomError);state.pendingClassroomError='';}
    state.pendingClassroomJoined=false;
  } finally { cloudLoading=false; }
}
async function loadCloudData(){
 state.demo=false;state.user=state.session.user;state.role='student';state.canEditContent=state.user.app_metadata?.role==='content_admin';
 const [profile,remote]=await Promise.all([
  supabase.from('bidayaat_profiles').select('display_name').eq('user_id',state.user.id).maybeSingle(),
  supabase.from('bidayaat_learner_state').select('familiarity,level,hook_choice,hook_completed').eq('user_id',state.user.id).maybeSingle(),
  prepareLearning()
 ]);
 state.profile=profile.data||{display_name:state.user.user_metadata?.display_name||'Learner'};
 accountProfile=null;profileDraft=null;await loadAccountProfile();
 const saved=savedPractice();

 state.learner=saved?.learner||remote.data||{familiarity:1,level:'beginner'};const chosen=sessionStorage.getItem(LEVEL_INTENT);if(chosen){const familiarity=clampLevel(chosen);state.learner={...state.learner,familiarity,level:levelFor(familiarity)};sessionStorage.removeItem(LEVEL_INTENT);}state.progress=saved?.progress||[];state.cases=withCurriculum?.([])||seedCases;
 // Preserve completion recorded by the previous local curriculum implementation.
 for(const item of curriculumCases){if(state.progress.some(p=>p.case_slug===item.slug))continue;try{const p=JSON.parse(localStorage.getItem(`bidayaat-case-${state.user.id}-${item.slug}`)||'null');if(p?.is_completed)state.progress.push(p);}catch{}}
 savePractice();
 cloudLoadedUserId=state.user.id;
 const code=sessionStorage.getItem(CLASSROOM_CODE);
 if(code){try{await classroomRequest({action:'join',code},{token:getClassroomToken()});sessionStorage.removeItem(CLASSROOM_CODE);state.pendingClassroomJoined=true;state.joinedCode=code.replace(/[^a-z0-9]/gi,'').toUpperCase();}catch(error){state.pendingClassroomError=error.message;}finally{sessionStorage.removeItem(CLASSROOM_CODE);state.pendingClassroomCode='';}}
}
async function reloadMemberships(userId) {
  const {data,error}=await supabase.from('bidayaat_institution_members').select('institution_id,role').eq('user_id',userId).order('created_at',{ascending:true});
  if(error)throw error;return data||[];
}
async function loadStudentData() {
  const [learnerResult,casesResult,progressResult]=await Promise.all([
    supabase.from('bidayaat_learner_state').select('hook_completed,hook_choice,familiarity,level,current_case').eq('user_id',state.user.id).maybeSingle(),
    supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').eq('is_published',true).order('order_index'),
    supabase.from('bidayaat_case_progress').select('case_id,selected_choice_id,is_completed,completed_at,bidayaat_case_studies!inner(slug)').eq('user_id',state.user.id)
  ]);
  for(const result of [learnerResult,casesResult,progressResult])if(result.error)throw result.error;
  state.learner=learnerResult.data||{hook_completed:false,hook_choice:null,familiarity:2,level:null,current_case:null};
  state.cases=withCurriculum((casesResult.data||[]).map(caseDataFromRow));
  state.progress=(progressResult.data||[]).map(p=>({case_id:p.case_id,case_slug:p.bidayaat_case_studies.slug,selected_choice_id:p.selected_choice_id,is_completed:p.is_completed}));
  const cloudSlugs = new Set(state.progress.map(record => record.case_slug));
  for (const item of curriculumCases) {
    if (cloudSlugs.has(item.slug)) continue;
    try {
      const saved = JSON.parse(localStorage.getItem(`bidayaat-case-${state.user.id}-${item.slug}`) || 'null');
      if (saved?.is_completed && item.content.choices.some(choice => choice.id === saved.selected_choice_id && choice.isCorrect)) state.progress.push(saved);
    } catch {}
  }
  if(!learnerResult.data){const {error}=await supabase.from('bidayaat_learner_state').insert({user_id:state.user.id});if(error)throw error}
}
async function loadInstitutionData() {
  const institutionId=state.membership.institution_id;
  const [roster, invites] = await Promise.all([
    supabase.rpc('bidayaat_institution_roster', {p_institution_id: institutionId}),
    supabase.from('bidayaat_institution_invites').select('target_role,code').eq('institution_id', institutionId),
  ]);
  if (roster.error) throw roster.error;
  if (invites.error) throw invites.error;
  state.roster = (roster.data || []).map(member => ({
    display_name: member.display_name,
    role: 'student',
    level: 'Learning path',
    completed: Number(member.completed),
  }));
  state.codes = invites.data || [];
  if(state.canEditContent){
    const cases=await supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').order('order_index');
    if(!cases.error)state.cases=(cases.data||[]).map(caseDataFromRow);
  }
}
async function refreshAdminInstitutions(){
 const {data,error}=await supabase.rpc('bidayaat_signup_institution_options');if(error)throw error;state.adminInstitutions=data||[];
}
async function submitAdminInstitution(form){
 const input=form.elements.namedItem('name'),button=form.querySelector('[type=submit]');state.adminInstitutionError='';state.adminInstitutionNotice='';button.disabled=true;
 try{
  const {error}=await supabase.rpc('bidayaat_admin_add_signup_institution',{p_name:input.value.trim()});if(error)throw error;
  await refreshAdminInstitutions();state.adminInstitutionNotice=`${input.value.trim()} added to signup.`;state.signupInstitutions=state.adminInstitutions;state.signupInstitutionsLoaded=true;render();
 }catch(error){state.adminInstitutionError=error.message||'The institution could not be added.';render();$('#admin-institution-name')?.focus();}
 finally{if(button.isConnected)button.disabled=false;}
}
async function loadAdminWorkspace(session) {
  await prepareLearning();
  const user=session.user;
  state.demo=false;state.session=session;state.user=user;state.role='content_admin';state.canEditContent=false;
  state.profile={display_name:user.user_metadata?.display_name||user.email?.split('@')[0]||'Bidayaat admin'};
  state.membership=null;state.institution={name:'Bidayaat content team'};state.progress=[];state.roster=[];state.codes=[];
  const {data:directory,error:directoryError}=await supabase.rpc('bidayaat_admin_user_directory');
  state.adminDirectory=directory||[];
  try{await refreshAdminInstitutions();state.adminInstitutionError='';}catch(error){state.adminInstitutions=[];state.adminInstitutionError=error.message||'The signup institution list could not load.';}
  state.adminDirectoryError=directoryError?'The admin directory needs its latest database migrations. Apply the migrations in supabase/migrations before retrying.':'';
  state.cases=[];cloudLoadedUserId=user.id;
}

async function signOut() {
  if (state.demo) {
    localStorage.removeItem(STORAGE);
  } else if (supabase) {
    const {error} = await supabase.auth.signOut();
    if (error) return toast(error.message);
  }
  Object.assign(state, {demo:false, user:null, session:null, role:null, canEditContent:false,
    profile:null, membership:null, institution:null, progress:[], learner:{}, editorCase:null, editorOpen:false, activeCase:null,adminDirectory:[],adminDirectoryError:''});
  cloudLoadedUserId = '';
  accountProfile=null;profileDraft=null;profileLoadError='';profileDirectoryPending=false;profilePhotoVersion++;profilePhotoBusy=false;
  show(isAdminPath()?'admin':'landing', {replace: true});
}
async function submitAdminLogin(form) {
  state.authError='';state.authNotice='';
  const values=new FormData(form),email=String(values.get('email')||'').trim(),password=String(values.get('password')||'');
  if(!supabase){state.authError='Administrator sign in is unavailable right now. Please try again later.';return render()}
  try{
    const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;
    await finishAdminSignIn(data.session);
  }catch(error){state.authError=error.message||'Sign in failed. Check the email and password, then try again.';render()}
}
async function finishAdminSignIn(session) {
  if (session?.user?.app_metadata?.role !== 'content_admin') {
    await supabase.auth.signOut({scope:'local'});
    state.session = null;
    state.user = null;
    throw new Error('This account is not approved for content-admin access.');
  }
  await loadAdminWorkspace(session);
  show('admin-users', {replace:true});
}

async function submitAuth(form) {
  if (!state.passwordSignIn) return requestEmailCode(form);
  const {email,password}=Object.fromEntries(new FormData(form));
  if(form.ariaBusy==='true')return;
  form.ariaBusy='true';
  form.querySelector('[type=submit]').disabled=true;

  state.authError = '';
  try {
    await supabaseReady;
    if (!supabase) throw new Error('Sign-in is unavailable right now. Please try again.');
    const {data,error} = await supabase.auth.signInWithPassword({email:email.trim(),password});
    if (error) throw error;
    state.session = data.session;
    await loadCloud();
  } catch(error) {
    state.authError = error.message || 'Could not sign in.';
    refreshAuth('#email');
  } finally {
    form.ariaBusy='false';form.querySelector('[type=submit]').disabled=false;
  }
}

async function deliverEmailCode({email, options}) {
  await supabaseReady;
  if (!supabase) throw new Error('Email sign-in is unavailable right now. Please try again.');
  const {error} = await supabase.auth.signInWithOtp({email, options});
  if (error) throw error;
}

async function requestEmailCode(form) {
  const field = form.elements.namedItem('email');
  if (!form.reportValidity()) return;
  const buttons = [...form.querySelectorAll('button[type="submit"]')];
  if (buttons.some(button => button.disabled)) return;
  const feedback = $('[data-code-error]', form);
  feedback.classList.add('hidden');
  form.setAttribute('aria-busy','true');buttons.forEach(button => {button.disabled = true;});
  const email = field.value.trim().toLowerCase();

  const challenge = {email, form, attempts:0, screen:state.screen, options:{shouldCreateUser:false}};
  try {
    if (form.dataset.form === 'demo-signup') {
      const name = form.elements.namedItem('name').value.trim();
      if (!name) throw new Error('Enter your name to continue.');
      const password = String(form.elements.namedItem('password').value || '');
      const passwordConfirm = String(form.elements.namedItem('password_confirm').value || '');
      if (password.length < 8) throw new Error('Your password must be at least 8 characters.');
      if (password !== passwordConfirm) throw new Error('The passwords do not match. Check both fields and try again.');
      const {familiarity, hook_choice} = state.learner;
      challenge.onboarding = {familiarity, hook_choice};
      challenge.password = password;
      challenge.options = {shouldCreateUser:true, data:{display_name:name,bidayaat_onboarding:challenge.onboarding,bidayaat_setup_pending:true}};
    }
    await deliverEmailCode(challenge);
    challenge.sentAt=Date.now();challenge.attempts=0;
    if (!form.isConnected) return;
    if (challenge.password) {
      form.elements.namedItem('password').value = '';
      form.elements.namedItem('password_confirm').value = '';
    }
    emailCode = challenge;
    state.authError = '';
    state.authNotice = '';
    render();
    $('#email-code').focus();
  } catch (error) {
    feedback.textContent = error.message || 'Could not send a verification code.';
    feedback.classList.remove('hidden');
  } finally {
    form.removeAttribute('aria-busy');buttons.forEach(button => {button.disabled = false;});
  }
}

async function submitEmailCode(form, resend) {
  const challenge = emailCode;
  const buttons = [...form.querySelectorAll('button')];
  if (!challenge || buttons.some(button => button.disabled)) return;
  const field = form.elements.namedItem('code');
  const {email, screen, intent, onboarding, options, password} = challenge;
  const feedback = $('[data-code-error]', form);
  const notice = $('[data-code-notice]', form);
  feedback.classList.add('hidden');
  notice.classList.add('hidden');
  form.setAttribute('aria-busy','true');buttons.forEach(button => {button.disabled = true;});
  try {
    if (resend) {
      if(Date.now()-challenge.sentAt<30000)throw new Error('Wait 30 seconds after requesting a code before sending another.');
      await deliverEmailCode(challenge);
      challenge.sentAt=Date.now();challenge.attempts=0;
      field.value = '';
      notice.textContent = 'A new code was sent. Use the most recent email.';
      notice.classList.remove('hidden');
      field.focus();
      return;
    }
    if(challenge.attempts>=5)throw new Error('Too many attempts. Request a new code.');
    challenge.attempts++;
    const {data,error} = await supabase.auth.verifyOtp({email,token:field.value.trim(),type:'email'});
    if (error) throw error;
    if (!data.session?.user) throw new Error('Could not start a signed-in session.');
    if(password)sessionStorage.setItem('setup-for',data.session.user.id);
    emailCode = null;
    if (screen === 'admin') {
      await finishAdminSignIn(data.session);
      return;
    }
    state.session = data.session;
    let passwordSaveError = '';
    if (password) {
      const {error: passwordError} = await supabase.auth.updateUser({password});
      if (passwordError) passwordSaveError = passwordError.message || 'Password could not be saved.';
    }
    if (intent) sessionStorage.setItem(PENDING, JSON.stringify({...intent,email}));
    if (onboarding) {
      localStorage.setItem(DEMO_SIGNUP, JSON.stringify({...onboarding,email,expires:Date.now()+86400000}));
      if (state.demo && state.profile) {
        state.profile.display_name = options.data.display_name;
        saveDemo();
      }
    }
    await loadCloud();
    if (passwordSaveError) toast('Your account is ready, but password setup did not finish. Sign in with an email code for now.');
  } catch (error) {
    const message = error.code === 'otp_expired'
      ? 'That code is invalid or has expired. Try again or request a new code.'
      : error.message || 'Could not verify your email.';
    if (emailCode) {
      feedback.textContent = message;
      feedback.classList.remove('hidden');
    } else {
      state.authError = message;
      if (state.session && screen !== 'admin') show('join', {replace:true});
      else render();
    }
  } finally {
    form.removeAttribute('aria-busy');buttons.forEach(button => {button.disabled = false;});
  }
}

async function joinInstitution(form) {
  const code=String(new FormData(form).get('join_code')||'').trim().toUpperCase();if(!code)return;
  if(state.demo){toast('Invite codes are not connected in preview mode.');return}
  state.authError='';
  try{const {error}=await supabase.rpc('bidayaat_join_institution',{p_code:code});if(error)throw error;await loadCloud()}
  catch(error){state.authError=error.message||'That code could not be used. Check it with your school.';render()}
}
async function updateLearner(values){
 state.learner={...state.learner,...values};savePractice();
 if(state.session&&supabase){const {familiarity,level}=state.learner;supabase.from('bidayaat_learner_state').upsert({user_id:state.user.id,familiarity,level},{onConflict:'user_id'}).then(()=>{}).catch(()=>{});}
}
async function markCaseComplete(item,choice,userId){
 if(!userId||state.session?.user.id!==userId)return 0;
 const latest=savedPractice()?.progress||[];
 const merged=new Map(state.progress.map(p=>[p.case_slug||p.case_id,p]));for(const p of latest)merged.set(p.case_slug||p.case_id,p);state.progress=[...merged.values()];
 const old=state.progress.find(p=>p.case_slug===item.slug),source=item.originalSlug||item.slug;
 const record={...old,case_slug:item.slug,reward_case_slug:source,selected_choice_id:choice.id,is_completed:true};
 const index=state.progress.findIndex(p=>p.case_slug===item.slug);if(index<0)state.progress.push(record);else state.progress[index]=record;savePractice();
 try{
  if(item.classroom&&!item.originalSlug)return 0;
  const reward=await marketRequest(getClassroomToken(),{action:'reward',id:caseRunId,slug:source,choice:choice.id});
  return reward.amount;
 }
 catch{toast('Case completed. Reward unconfirmed. Retry the case when connected.');return 0;}
}
function levelSave(value){const familiarity=clampLevel(value||$('#familiarity')?.value||1);updateLearner({familiarity,level:levelFor(familiarity)});if(!state.session){sessionStorage.setItem(LEVEL_INTENT,String(familiarity));sessionStorage.setItem(AUTH_RETURN,JSON.stringify({view:'path'}));show('demo-signup');}else show('path');}
function editCase(slug) {
  state.editorCase = state.cases.find(c => c.slug === slug) || null;
  state.editorOpen = Boolean(state.editorCase);
  show('content');
  const heading = $('#case-editor-title');
  heading?.focus({preventScroll: true});
  heading?.scrollIntoView({block: 'start'});
}
function chartValues(raw, label) {
  const values=String(raw||'').split(',').map(value=>Number(value.trim()));
  if(values.length<2||values.length>12||values.some(value=>!Number.isFinite(value)||value<0||value>1000000))throw new Error(`${label} needs 2 to 12 numbers between 0 and 1,000,000.`);
  return values;
}
function makeRichCase(form) {
  const fd=new FormData(form),get=name=>String(fd.get(name)||'').trim(),num=name=>Number(fd.get(name));
  const title=get('title'),topic=get('topic'),difficulty=get('difficulty'),story=get('story'),prompt=get('prompt');
  const suffix=(crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`).slice(0,8);
  const titleSlug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
  const slug=(state.editorCase?.slug||`${titleSlug||'case'}-${suffix}`).slice(0,96);
  const previous = state.editorCase?.content || {};
  const existingChoices = previous.choices || [];
  const existingCompanies = previous.companies || [];
  const choices=[{id:existingChoices[0]?.id || 'choice-a',title:get('choice_a'),detail:get('detail_a'),value:num('outcome_a'),explanation:get('explanation_a'),alternative:get('alternative_a')},{id:existingChoices[1]?.id || 'choice-b',title:get('choice_b'),detail:get('detail_b'),value:num('outcome_b'),explanation:get('explanation_b'),alternative:get('alternative_b')}];
  if(choices.some(choice=>!choice.title||!choice.explanation||!choice.alternative||!Number.isFinite(choice.value)||choice.value<0||choice.value>10000000))throw new Error('Complete both choices, explanations, and virtual outcomes.');
  choices.push(...existingChoices.slice(2));
  const companies=[{name:get('company_a'),symbol:get('symbol_a')||'A',sector:get('sector_a'),price:get('price_a'),change:num('change_a'),chart:chartValues(get('chart_a'),'Company A chart')},{name:get('company_b'),symbol:get('symbol_b')||'B',sector:get('sector_b'),price:get('price_b'),change:num('change_b'),chart:chartValues(get('chart_b'),'Company B chart')}];
  if(companies.some(company=>!company.name||!company.sector||!company.price||!Number.isFinite(company.change)||company.change < -100||company.change>1000))throw new Error('Complete both fictional companies and their changes.');
  const data=[[get('data_label_a'),get('data_value_a')],[get('data_label_b'),get('data_value_b')]];
  if(data.some(point=>!point[0]||!point[1]))throw new Error('Complete both case data points.');
  companies.push(...existingCompanies.slice(2));
  data.push(...(previous.data || []).slice(2));
  const minutes=num('minutes');if(!Number.isInteger(minutes)||minutes<1||minutes>60)throw new Error('Estimated minutes must be a whole number from 1 to 60.');
  const item={...(state.editorCase||{}),slug,title,topic,difficulty,order_index:state.editorCase?.order_index??state.cases.length+1,is_published:state.editorCase?.is_published||false,content:{...previous,minutes,story,prompt,companies,data,choices}};
  const wasPublished=Boolean(state.editorCase?.is_published),savedMessage=state.editorCase?(wasPublished?'Case updated.':'Draft updated.'):'Draft saved in this browser.';
  if(state.demo){const i=state.cases.findIndex(c=>c.slug===slug);if(i>=0)state.cases[i]=item;else state.cases.push(item);state.editorCase=null;state.editorOpen=false;saveDemo();show('content');toast(savedMessage);return}
  const payload={slug,title,topic,difficulty,order_index:item.order_index,is_published:item.is_published,content:item.content};
  const request=state.editorCase?supabase.from('bidayaat_case_studies').update(payload).eq('id',state.editorCase.id):supabase.from('bidayaat_case_studies').insert({...payload,created_by:state.user.id});
  request.select('id,slug,title,topic,difficulty,order_index,is_published,content').single().then(({data,error})=>{if(error)throw error;const idx=state.cases.findIndex(c=>c.slug===slug);if(idx>=0)state.cases[idx]=caseDataFromRow(data);else state.cases.push(caseDataFromRow(data));state.editorCase=null;state.editorOpen=false;show('content');toast(wasPublished?'Case updated.':'Draft saved.');}).catch(error=>toast(error.message||'The case could not be saved.'));
}
async function publishCase(slug) {
  const item=state.cases.find(c=>c.slug===slug);if(!item)return;
  const publish=!item.is_published;
  if(state.demo){item.is_published=publish;saveDemo();render();toast(publish?'Case published in this browser.':'Case moved back to draft.');return}
  const {data,error}=await supabase.from('bidayaat_case_studies').update({is_published:publish}).eq('id',item.id).select('id').maybeSingle();
  if(error)throw error;if(!data){toast('The case could not be changed.');return}item.is_published=publish;render();toast(publish?'Case published.':'Case moved back to draft.');
}
async function rotateCodes() {
  if(state.demo){toast('Preview invite codes: BIDAYAAT-LEARN and BIDAYAAT-TEAM.');return}
  if(state.role!=='institution_admin'){toast('Ask your institution admin to refresh invite codes.');return}
  const result=await supabase.rpc('bidayaat_rotate_invites',{p_institution_id:state.membership.institution_id});
  if(result.error){toast(result.error.message);return}
  await loadInstitutionData();render();toast('Invite codes refreshed.');
}
function showCaseReward(amount){
 const dialog=document.createElement('dialog');dialog.className='case-reward-dialog';dialog.setAttribute('aria-labelledby','case-reward-title');
 dialog.innerHTML=`<p class="eyebrow">Learning pays off</p><h2 id="case-reward-title">Case completed!</h2><p class="case-reward-amount">+${new Intl.NumberFormat('en').format(amount/100)} <span>QAR</span></p><p>Added to your Bidayaat Market cash.${amount>50000?' Includes rewards from earlier completed cases.':''}</p><p class="fine">Each case earns once in this market round. Start a fresh market round to earn again.</p><div class="case-reward-actions"><button class="btn btn-primary" data-action="close-case-reward">Keep learning</button><button class="btn btn-quiet" data-action="market-surprises">Open market</button></div>`;
 app.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
async function saveCaseProgress() {
  if(caseSaving)return;
  const item=state.activeCase,choice=(contentOf(item).choices||[]).find(x=>x.id===state.selectedChoice);if(!choice)return;caseSaving=true;
  const runId=caseRunId,userId=state.session?.user.id;
  const stillOpen=()=>state.screen==='case'&&state.activeCase===item&&caseRunId===runId;
  let reward=0,completed=false;
  try {
    if(item.classroom){
      const ctx=state.classroomContext;
      if(!ctx.review){
        const result=await classroomRequest({action:'attempt',roomId:item.classroomId,assignmentId:item.assignmentId,choiceId:choice.id},{token:ctx.preview?undefined:getClassroomToken(),preview:ctx.preview});
        ctx.progress[ctx.actorId+':'+item.assignmentId]=result.progress;
        completed=result.progress.completed&&choice.isCorrect&&!ctx.preview;
      }
    } else completed=item.content.kind!=='historical'||choice.isCorrect;
    const practiceReview=replayingCase&&!item.classroom&&progressFor(item.slug)?.is_completed;
    if(completed&&!practiceReview)reward=await markCaseComplete(item,choice,userId);
    if(!stillOpen())return;
    if(completed&&!practiceReview)replayingCase=false;
    if(!item.classroom&&!guidedTour)notebook().record(item.slug,!!choice.isCorrect);
    state.caseFeedback=choice.id;
    render();
    const outcome = $('#case-outcome');
    outcome?.focus({preventScroll:true});
    outcome?.scrollIntoView({block:'start'});
    if(reward)showCaseReward(reward);
  }
  catch(error){toast(error.message||'Your progress could not be saved.');}
  finally{caseSaving=false;}
}

app.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');if(!button)return;const action=button.dataset.action,value=button.dataset.value;
  try{
    if(action==='start-tour'){queueGuidedTour(state.screen,true);return;}
    if(action==='close-case-reward'){button.closest('dialog')?.close();return;}
    if(action==='redo-case'){button.closest('dialog')?.close();replayingCase=true;caseRunId=crypto.randomUUID();state.caseFeedback='';state.selectedChoice='';render();const question=$('.lesson-question')||$('.case-prompt');if(question){question.tabIndex=-1;question.focus({preventScroll:true});question.scrollIntoView({block:'center'});}return;}
    if(action==='home'){event.preventDefault();return show('landing')}
    if(action==='login'){state.authMode='login';state.passwordSignIn=false;state.authError='';state.authNotice='';return show('auth')}
    if(action==='choose-role'){const input=$('#role-choice');if(input)input.value=value;state.authError='';return refreshAuth('[data-action="choose-role"][aria-pressed="true"]')}
    if(action==='login-method'){state.passwordSignIn=value==='password';state.authError='';state.authNotice='';return refreshAuth(isAdminPath()?'#admin-email':'#email')}
    if(action==='edit-code-email' && emailCode){
      const {form, email} = emailCode;
      emailCode = null;
      render();
      $(`form[data-form="${form.dataset.form}"]`).replaceWith(form);
      const field = form.elements.namedItem('email');
      if(form.dataset.stage)form.dataset.stage='profile';
      field.value = email;
      field.focus();
      return;
    }
    if(action==='demo-student'){show('landing');$('#market-preview-title')?.scrollIntoView({behavior:'smooth'});return;}
    if(action==='create-account'){if(!state.session)ensurePractice();return show('demo-signup');}
    if(action==='challenge-replay')return show('landing');
    if(action==='continue-onboarding'){if(state.session)return show('path');ensurePractice();state.learner.hook_choice=state.investmentCompany;return show('demo-signup');}
    if(action==='educator-preview'){sessionStorage.setItem('bidayaat-preview-actor','teacher');state.classroomContext=null;return show('educator');}
    if(action==='classroom-return'){return show(state.classroomContext?.preview?'educator':'classrooms');}
    if(action==='classrooms'){state.classroomContext=null;return show('classrooms',{clearClassroom:true});}
    if(action==='join'){return show('join')}
    if(action==='signout'){return signOut()}
    if(action==='profile')return show('profile');
    if(action==='reload-profile'){button.disabled=true;await loadAccountProfile();profileDraft=null;if(state.screen==='profile')return profileView();return;}
    if(action==='cancel-profile'){profileDraft=null;return show('path');}
    if(action==='remove-profile-photo'){if(!profileDraft)return;profilePhotoVersion++;profilePhotoBusy=false;profileDraft.avatar='';$('[data-profile-avatar]').innerHTML=avatarMarkup(profileDraft);button.disabled=true;$('[data-profile-status]').textContent='Photo removed from your draft. Save changes to keep it.';return;}
    if(action==='demo-signup')return show('demo-signup');
    if(action==='another-surprise'){
      if (!state.session || state.demo) return;
      state.surpriseRound = nextSurpriseRound(state.surpriseRound);
      render();
      $('[data-action="another-surprise"]')?.focus({preventScroll:true});
      return;
    }
    if(action==='next-level'){return levelSave(value);}
    if(action==='review-level'){$('.path-library')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(action==='save-level'){return levelSave()}
    if(action==='change-level'){
      const name = $('#demo-signup-name');
      if (state.demo && name) {
        state.profile.display_name = name.value.trim();
        saveDemo();
      }
      return show('level');
    }
    if(action==='path'){return show('path')}
    if(action==='market-surprises'){
      return show('market');
    }
    if(action==='review-case'){return openCase(value,true)}
    if(action==='open-case'){return openCase(value)}
    if(action==='choose'){
      if(!replayingCase&&(state.activeCase.classroom?classroomRecord(state.activeCase)?.completed:progressFor(state.activeCase.slug)?.is_completed))return;
      if(caseSaving)return;
      state.selectedChoice=value;
      if(button.closest('.practice-case')){
        for(const option of app.querySelectorAll('.lesson-choices .choice')){
          option.setAttribute('aria-pressed',String(option===button));
        }
        app.querySelector('.lesson-submit').disabled=false;
      }else render();
      $('.choice[aria-pressed="true"]')?.focus({preventScroll:true});
      return;
    }
    if(action==='save-study'&&state.activeCase&&!state.activeCase.classroom){
      const log=notebook(),slug=state.activeCase.slug;
      if(!log.toggle(slug))return toast('Saving is unavailable on this device.');
      button.setAttribute('aria-pressed',String(log.saved(slug)));
      button.textContent=log.saved(slug)?'Saved · Remove':'Save case';
      return;
    }
    if(action==='retry-case'){
      state.caseFeedback = '';
      state.selectedChoice = '';
      render();
      $('.lesson-question')?.scrollIntoView({block:'center'});
      return;
    }
    if(action==='submit-choice'){
      if(!state.selectedChoice||caseSaving)return;
      button.disabled=true;
      button.setAttribute('aria-busy','true');
      return saveCaseProgress().finally(()=>{button.disabled=false;button.removeAttribute('aria-busy');});
    }
    if(action==='next-case'){if(value)return openCase(value);return show('path')}
    if(action==='educator'){if(state.role==='student'){toast('This view is for school staff.');return}return show('educator')}
  if(action==='retry-institution-list'){state.signupInstitutionsLoaded=false;state.signupInstitutionsError='';return ensureSignupInstitutions()}
  if(action==='admin-users'){if(state.role!=='content_admin'){toast('Administrator access required.');return}return show('admin-users')}
    if(action==='content'){if(!state.demo&&!state.canEditContent){toast('Content editor access is managed by Bidayaat.');return}state.editorCase=null;state.editorOpen=false;return show('content')}
    if(action==='upload-case'){
      if(!state.canEditContent&&state.role!=='content_admin'){toast('Content editor access is managed by Bidayaat.');return}
      state.editorCase=null;state.editorOpen=true;show('content');$('#case-editor-title')?.focus({preventScroll:true});return;
    }
    if(action==='cancel-case-form'){state.editorCase=null;state.editorOpen=false;return show('content')}
    if(action==='edit-case'){return editCase(value)}
    if(action==='publish-case'){return publishCase(value)}
    if(action==='rotate-codes'){return rotateCodes()}
    if(action==='copy-code'){const code=state.codes.find(c=>c.target_role===value)?.code;if(code)await navigator.clipboard.writeText(code);toast(code?'Invite code copied.':'No code available.');return}
  } catch(error) { console.error(error);toast(error.message||'That action could not be completed.'); }
});
app.addEventListener('submit',event=>{
  if(event.defaultPrevented)return;
  const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();
  if(form.dataset.form==='preferences')return savePreferences(form);
  if (state.session && form.dataset.form === 'demo-signup') return show(workspace(), {replace:true});
  if(form.dataset.form==='demo-signup')return requestEmailCode(form);
  if(form.dataset.form==='admin-institution')return submitAdminInstitution(form);
  if(form.dataset.form==='admin')return state.passwordSignIn ? submitAdminLogin(form) : requestEmailCode(form);
  if(form.dataset.form==='auth')return submitAuth(form);
  if(form.dataset.form==='email-code')return submitEmailCode(form, event.submitter?.value==='resend');
  if(form.dataset.form==='profile')return saveAccountProfile(form);
  if(form.dataset.form==='join')return joinInstitution(form);
  if(form.dataset.form==='case'){try{return makeRichCase(form)}catch(error){toast(error.message||'Check the case details and try again.')}}
});
app.addEventListener('input',event=>{if(event.target.id==='familiarity')selectLevel(event.target.value);if(event.target.id==='admin-user-search'){const query=event.target.value.trim().toLowerCase();app.querySelectorAll('[data-admin-user-row]').forEach(row=>{row.hidden=!row.dataset.search.includes(query);});}if(profileDraft&&event.target.closest('[data-form="profile"]')&&event.target.name)profileDraft[event.target.name]=event.target.value;});
app.addEventListener('change',async event=>{
 if(event.target.id!=='profile-photo'||!event.target.files[0])return;
 const draft=profileDraft,version=++profilePhotoVersion;profilePhotoBusy=true;
 const status=$('[data-profile-status]');status.textContent='Preparing your photo…';
 try{const avatar=await prepareProfilePhoto(event.target.files[0]);if(profileDraft!==draft||profilePhotoVersion!==version)return;draft.avatar=avatar;$('[data-profile-avatar]').innerHTML=avatarMarkup(draft);$('[data-action="remove-profile-photo"]').disabled=false;status.textContent='Photo ready. Save changes to keep it.';}
 catch(error){if(profileDraft===draft&&profilePhotoVersion===version)status.textContent=error.message;}
 finally{if(profilePhotoVersion===version)profilePhotoBusy=false;event.target.value='';}
});

window.addEventListener('popstate', () => {
  restoreLocation().catch(error => toast(error.message || 'This page could not be restored.'));
});

async function init() {
  const initialURL = new URL(location.href);
  emailReturn = emailReturnDestination(initialURL);
  const confirmingSignup = initialURL.searchParams.has('code')
    || initialURL.hash.includes('access_token=') || Boolean(sessionStorage.getItem(PENDING));
  const initialRoute = readRoute(initialURL);
  if(['login','demo-signup'].includes(initialRoute.view)&&initialURL.searchParams.has('classroom')){
    const invite=initialURL.searchParams.get('classroom').replace(/[^a-z0-9]/gi,'').toUpperCase();
    if(invite){
      state.pendingClassroomCode=invite;
      sessionStorage.setItem(CLASSROOM_CODE,invite);
      sessionStorage.setItem(AUTH_RETURN,JSON.stringify({view:'classrooms'}));
    }
  }
  const adminRoute=isAdminPath();
  await supabaseReady;
  if(adminRoute){
    if(supabase){
      try{
        state.session=await currentSession();
        if(state.session?.user?.app_metadata?.role==='content_admin'){
          await loadAdminWorkspace(state.session);return show('admin-users',{replace:true});
        }
      }catch(error){state.authError=error.message||'The admin account could not be loaded.'}
    }
    state.screen='admin';return render();
  }
  if (supabase) {
    try {
      state.session = await currentSession();
      if (state.session) await loadCloud(Boolean(emailReturn) || initialRoute.view === 'reveal' || !confirmingSignup);
    } catch (error) {
      state.authError = error.message || 'Your account could not be loaded.';
      console.error('Bidayaat connection unavailable:', state.authError);
      if (state.session) return show('classrooms', {replace: true});
    }
    supabase.auth.onAuthStateChange((event, session) => {
      if(event==='INITIAL_SESSION'||(event==='SIGNED_IN'&&emailCode))return;
      if(event==='USER_UPDATED'){state.session=session;return;}
      const hadSession = Boolean(state.session);
      state.session = session?.user.is_anonymous ? null : session;
      if (state.session) {
        setTimeout(() => loadCloud(Boolean(emailReturn)).catch(error => {
          state.authError = error.message || 'Your account could not be loaded.';
          show('classrooms', {replace: true});
        }), 0);
      } else if (event === 'SIGNED_OUT' && hadSession) {
        state.user = null;accountProfile=null;profileDraft=null;profileLoadError='';
        state.role = null;
        state.canEditContent = false;
        state.profile = null;
        state.adminDirectory=[];state.adminDirectoryError='';state.adminInstitutions=[];state.adminInstitutionError='';state.adminInstitutionNotice='';
        cloudLoadedUserId = '';
        show('landing', {replace: true});
      }
    });
    if (state.session) return;
  }
  await restoreLocation(true);
}
init();

// Restore inline desktop sections even when a phone rotates mid-session.
matchMedia('(max-width:760px)').addEventListener('change',({matches})=>{
 for(const details of document.querySelectorAll('.market-trading .market-context,.optional-code,.market-options,.lesson-extra:not(.supplemental-history)')){
  details.open=!matches||details.matches('.optional-code')&&!!details.querySelector('input')?.value;
 }
});
// Keep the same form fields through both phone steps, including orientation changes.
function signupStage(form,stage){
 form.dataset.stage=stage;

 form.closest('.signup-card').scrollIntoView({block:'start'});
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-stage-next],[data-stage-back]');
 if(!button)return;
 const form=button.form;
 if(button.hasAttribute('data-stage-back'))return signupStage(form,'profile');
 for(const field of form.querySelectorAll('#demo-signup-name,#demo-signup-email')){
  if(field.disabled||!field.reportValidity())return;
 }
 signupStage(form,'password');
 form.querySelector('#signup-password').focus({preventScroll:true});
});
document.addEventListener('invalid',event=>{
 const field=event.target;
 if(!field.form?.dataset.stage)return;
 if(field.form.querySelector(':invalid')!==field)return;
 signupStage(field.form,field.type==='password'?'password':'profile');
},true);

document.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.isComposing&&event.target.matches('form[data-stage=profile] input')){
  event.preventDefault();
  event.target.form.querySelector('[data-stage-next]').click();
 }
});
