// Bookmarks and attempts change independently. An offline bookmark must not
// replace a newer answer. A removal is retained as a timestamped false value.
export function mergeStudy(before={},incoming={}){
 const out={};
 for(const records of [before,incoming]){
  if(!records||typeof records!=='object'||Array.isArray(records))throw Error('Invalid study log');
  for(const [key,row] of Object.entries(records)){
   if(!/^case:[a-zA-Z0-9_.-]{1,128}$/.test(key)||!row||typeof row!=='object')throw Error('Invalid case');
   const prior=out[key]??={};
   const stamp=v=>Number.isSafeInteger(v)&&v>=0?v:0;
   const savedAt=stamp(row.savedAt);
   if(typeof row.saved==='boolean'&&(prior.savedAt==null||savedAt>prior.savedAt))Object.assign(prior,{saved:row.saved,savedAt});
   const last=stamp(row.last);
   if(typeof row.first!=='boolean'||typeof row.solved!=='boolean'||!last)continue;
   const firstAt=Math.min(stamp(row.firstAt)||last,last);
   if(!prior.firstAt||firstAt<prior.firstAt)Object.assign(prior,{firstAt,first:row.first});
   prior.missed=!!(prior.missed||row.missed||!row.first||!row.solved);
   if(!prior.last||last>prior.last){
    const stage=Math.min(3,stamp(row.stage));
    Object.assign(prior,{last,solved:row.solved,stage,due:stamp(row.due)||(row.solved?last+86400000:last)});
   }
  }
 }
 if(Object.keys(out).length>300)throw Error('Study log is full');
 return out;
}
