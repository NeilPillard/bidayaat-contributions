// Local aggregates only. Never collect question text, codes, URLs or identities.
const values=new Map();
export function track(name,value=1){
 if(!Number.isFinite(value))return;
 const samples=values.get(name)||[];
 samples.push(+value.toFixed(5));if(samples.length>200)samples.shift();
 values.set(name,samples);
}
export function report(){
 return Object.fromEntries([...values].map(([key,samples])=>{
  const sorted=[...samples].sort((a,b)=>a-b);
  return [key,{count:samples.length,last:samples.at(-1),p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)}];
 }));
}
// Local diagnostics only. Snapshot and interaction samples are proxies for
// transport and input cost, not end-to-end classroom latency or field INP.
export function budgetStatus(stats){
 const limits={LCP:1800,CLS:0.05,interaction:150,route:200,buttonFrame:100,classSnapshot:500};
 return Object.fromEntries(Object.entries(limits).map(([key,limit])=>{
  const sample=stats[key];
  const value=key==='CLS'||key==='LCP'?sample?.last:sample?.p95;
  return [key,value==null?'unmeasured':value<limit?'within target':'over target'];
 }));
}
export function installMetrics(){
 const watch=(type,fn,extra={})=>{
  try{new PerformanceObserver(list=>list.getEntries().forEach(fn)).observe({type,buffered:true,...extra});}catch{}
 };
 let start=0,last=0,sum=0,cls=0;
 watch('largest-contentful-paint',e=>track('LCP',e.startTime));
 watch('event',e=>{if(e.interactionId)track('interaction',e.duration);},{durationThreshold:16});
 watch('layout-shift',e=>{
  if(e.hadRecentInput)return;
  if(!last||e.startTime-last>1000||e.startTime-start>5000){sum=0;start=e.startTime;}
  last=e.startTime;sum+=e.value;cls=Math.max(cls,sum);track('CLS',cls);
 });
 watch('resource',e=>{if(e.responseStatus>=400)track('failedRequest');});
 for(const name of ['error','unhandledrejection'])window.addEventListener(name,()=>track('clientError'));
 document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('button'))return;
  const t=performance.now();requestAnimationFrame(()=>track('buttonFrame',performance.now()-t));
 },{passive:true});
 if(!['localhost','127.0.0.1'].includes(location.hostname)||!new URL(location.href).searchParams.has('diagnostics'))return;
 const panel=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
 panel.style.cssText='position:fixed;right:8px;bottom:80px;z-index:1500;background:#14231c;color:white;padding:10px;border-radius:14px;max-height:45vh;max-width:95vw;overflow:auto';
 summary.textContent='Local performance';panel.append(summary,pre);document.body.append(panel);
 let lastFrame=performance.now(),frames=0;
 function sample(now){frames++;if(now-lastFrame>=1000){
  if(!document.hidden)track('fps',1000*frames/(now-lastFrame));lastFrame=now;frames=0;
  if(panel.open){
   const stats=report();
   pre.textContent=JSON.stringify({localSamples:budgetStatus(stats),stats},null,2);
  }
 }requestAnimationFrame(sample);}
 requestAnimationFrame(sample);
}
