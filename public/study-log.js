// Only store identifiers, outcomes and timestamps on this device.
export function studyLog(user,storage,now=Date.now()){
 const key='bidayaat-study-v1:'+user;
 let entries={};
 try{entries=JSON.parse(storage.getItem(key)||'{}')||{};}catch{}
 const get=slug=>entries['case:'+slug]||{};
 function write(slug,change){
  entries['case:'+slug]={...get(slug),...change};
  try{storage.setItem(key,JSON.stringify(entries));return true;}catch{return false;}
 }
 return {
  saved:slug=>!!get(slug).saved,
  toggle:slug=>write(slug,{saved:!get(slug).saved}),
  record(slug,right){
   const old=get(slug);
   const missed=old.missed||!right;
   const stage=!right?0:Math.min(3,(old.stage||0)+(now>=(old.due||0)?1:0));
   const due=!right?now:old.due>now?old.due:now+[0,1,3,7][stage]*86400000;
   return write(slug,{first:old.first??right,missed,last:now,solved:right,stage,due});
  },
  report(cases){
   const topics=new Map(),review=[],saved=[];
   let week=0;
   for(const item of cases){
    const r=get(item.slug);
    if(r.saved)saved.push(item);
    if(typeof r.first!=='boolean')continue;
    if(now-r.last<7*86400000&&now>=r.last)week++;
    if(r.missed&&(!r.solved||now>=(r.due??r.last+86400000)))review.push(item);
    const topic=item.topic||'Investing';
    const count=topics.get(topic)||{right:0,total:0};
    count.total++;count.right+=Number(r.first);topics.set(topic,count);
   }
   review.sort((a,b)=>Number(get(a.slug).solved)-Number(get(b.slug).solved));
   return {topics,review,saved,week};
  }
 };
}
