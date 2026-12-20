import {mergeStudy} from './study-merge.js';
export function studyLog(user,storage,now=Date.now(),changed=()=>{}){
 const key='bidayaat-study-v1:'+user;
 let entries={};
 try{entries=JSON.parse(storage.getItem(key)||'{}')||{};}catch{}
 const get=slug=>entries['case:'+slug]||{};
 function write(slug,change){
  entries['case:'+slug]={...get(slug),...change};
  try{storage.setItem(key,JSON.stringify(entries));changed();return true;}catch{return false;}
 }
 return {
  snapshot:()=>mergeStudy({},entries),
  reconcile(remote){
   const latest=JSON.parse(storage.getItem(key)||'{}');
   entries=mergeStudy(remote,latest);
   storage.setItem(key,JSON.stringify(entries));
   return entries;
  },
  saved:slug=>!!get(slug).saved,
  toggle:slug=>write(slug,{saved:!get(slug).saved,savedAt:Math.max(now,(get(slug).savedAt||0)+1)}),
  record(slug,right){
   const old=get(slug);
   const missed=old.missed||!right;
   const stage=!right?0:Math.min(3,(old.stage||0)+(now>=(old.due||0)?1:0));
   const due=!right?now:old.due>now?old.due:now+[0,1,3,7][stage]*86400000;
   return write(slug,{firstAt:old.firstAt??old.last??now,first:old.first??right,missed,last:now,solved:right,stage,due});
  },
  report(cases){
   const topics=new Map(),review=[],saved=[],upcoming=[];
   let week=0;
   for(const item of cases){
    const r=get(item.slug);
    if(r.saved)saved.push(item);
    if(typeof r.first!=='boolean')continue;
    if(now-r.last<7*86400000&&now>=r.last)week++;
    if(r.missed&&(!r.solved||now>=(r.due??r.last+86400000)))review.push(item);
    else if(r.missed&&r.solved)upcoming.push({item,due:r.due??r.last+86400000});
    const topic=item.topic||'Investing';
    const count=topics.get(topic)||{right:0,total:0};
    count.total++;count.right+=Number(r.first);topics.set(topic,count);
   }
   review.sort((a,b)=>Number(get(a.slug).solved)-Number(get(b.slug).solved));
   return {topics,review,saved,week,upcoming:upcoming.sort((a,b)=>a.due-b.due)};
  }
 };
}
