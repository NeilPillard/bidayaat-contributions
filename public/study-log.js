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
  record:(slug,right)=>write(slug,{first:get(slug).first??right,missed:get(slug).missed||!right,last:now,solved:right}),
  report(cases){
   const topics=new Map(),review=[],saved=[];
   let week=0;
   for(const item of cases){
    const r=get(item.slug);
    if(r.saved)saved.push(item);
    if(typeof r.first!=='boolean')continue;
    if(now-r.last<7*86400000&&now>=r.last)week++;
    if(r.missed)review.push(item);
    const topic=item.topic||'Investing';
    const count=topics.get(topic)||{right:0,total:0};
    count.total++;count.right+=Number(r.first);topics.set(topic,count);
   }
   review.sort((a,b)=>Number(get(a.slug).solved)-Number(get(b.slug).solved));
   return {topics,review,saved,week};
  }
 };
}
