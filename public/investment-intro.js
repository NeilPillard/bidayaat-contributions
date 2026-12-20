export const INVESTMENT_INTRO_DURATION=2640;
export function investmentIntroFrame(elapsed,company='a'){
 const time=Math.min(1,Math.max(0,elapsed/INVESTMENT_INTRO_DURATION));
 // Monotone cubic Hermite curves share their boundary velocities.
 const curve=(u,a,b,ma,mb)=>(2*u*u*u-3*u*u+1)*a+(u*u*u-2*u*u+u)*ma+(-2*u*u*u+3*u*u)*b+(u*u*u-u*u)*mb;
 const progress=Math.min(1,Math.max(0,time<=.4?curve(time/.4,0,.4,.4,.4):time<=.7?curve((time-.4)/.3,.4,.9,.3,.2):curve((time-.7)/.3,.9,1,.2,0)));
 const stages=[
  ['Reading the headlines',company==='a'?'Two companies became one. Hopefully their spreadsheets have met each other.':'The launch flopped. We’re checking whether the comeback has receipts.'],
  ['Checking the charts','Zooming in on the graph. Sadly, zooming does not create profit.'],
  ['Doing the maths','Counting your virtual riyals. All 100 are feeling very important.'],
  ['Placing your practice investment','Your 100 QAR are entering the plot. Confidence packed. Parachute optional.'],
 ];
 const [stage,detail]=progress>=.9?['Checking one last thing','The spreadsheet says “probably fine”. Famous last words.']:stages[Math.min(3,Math.floor(progress*4))];
 return {progress,amount:Math.max(1,Math.round(progress*100)),stage,detail,done:progress===1};
}
export function investmentIntroMarkup(company){
 return `<section class="investment-processing container" aria-label="Your practice investment is being prepared"><div class="panel investment-processing-card"><p class="eyebrow">Investing in ${company==='a'?'Company A':'Company B'}</p><h1>Your investment is moving through the market.</h1><div class="investment-processing-chart" aria-hidden="true"><svg viewBox="0 0 420 100"><path class="intro-grid" d="M0 25H420M0 50H420M0 75H420"/><path class="intro-chart-line" d="M0 70L30 57L55 65L85 37L110 49L140 27L165 42L190 19L220 39L250 30L285 48L315 22L345 35L380 15L420 26"/><circle data-intro-dot r="4" fill="currentColor"/></svg></div><p class="investment-processing-amount" aria-hidden="true"><strong data-intro-amount>1</strong><span>QAR invested</span></p><p class="investment-processing-stage" data-intro-stage role="status">Reading the headlines</p><p class="investment-processing-detail" data-intro-detail></p><div class="investment-processing-progress" aria-hidden="true"><span></span></div><small>Virtual money · No real funds are used.</small></div></section>`;
}

export function bindInvestmentIntro(root,company,onDone){
 const amount=root.querySelector('[data-intro-amount]');
 const stage=root.querySelector('[data-intro-stage]');
 const detail=root.querySelector('[data-intro-detail]');
 const progress=root.querySelector('.investment-processing-progress span');
 const path=root.querySelector('.intro-chart-line');
 const dot=root.querySelector('[data-intro-dot]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const started=performance.now();
 const length=path.getTotalLength();
 let frame=0,finished=false;
 path.style.strokeDasharray=String(length);
 function finish(){
  if(finished)return;
  finished=true;
  cancelAnimationFrame(frame);
  onDone();
 }
 function draw(now){
  const elapsed=reduced?INVESTMENT_INTRO_DURATION:now-started;
  const state=investmentIntroFrame(elapsed,company);
  amount.textContent=String(state.amount);
  stage.textContent=state.stage;
  detail.textContent=state.detail;
  progress.style.transform=`scaleX(${state.progress})`;
  const point=path.getPointAtLength(length*state.progress);
  dot.setAttribute('cx',point.x);
  dot.setAttribute('cy',point.y);
  path.style.strokeDashoffset=String(length*(1-state.progress));
  if(state.done)finish();
  else frame=requestAnimationFrame(draw);
 }
 frame=requestAnimationFrame(draw);
 return ()=>{finished=true;cancelAnimationFrame(frame);};
}
