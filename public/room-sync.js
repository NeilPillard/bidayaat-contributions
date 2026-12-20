import {track} from './metrics.js';
export function roomSync(token,refresh){
 let streaming=false;
 let current='',controller,retryAt=0,failures=0,unsupported=false;
 async function connect(room){
  if(current!==room){streaming=false;controller?.abort();current=room;retryAt=0;controller=null;failures=0;}
  if(!room||controller||unsupported||Date.now()<retryAt)return;
  const active=controller=new AbortController();
  try{
   const auth=token?.();
   const res=await fetch('/api/classrooms/?watch='+encodeURIComponent(room),{headers:auth?{Authorization:'Bearer '+auth}:{},signal:active.signal,cache:'no-store'});
   if(active.signal.aborted)return;
   if(!res.ok)throw Error();
   if(res.status===204||!res.headers.get('content-type')?.includes('text/event-stream')){unsupported=true;return;}
   const reader=res.body.getReader();
   failures=0;
   while(!active.signal.aborted){
    const {done}=await reader.read();
    if(done)break;
    if(!active.signal.aborted){streaming=true;refresh();}
   }
  }catch{if(!active.signal.aborted){failures++;track('streamFailure');}}
  finally{if(controller===active){streaming=false;controller=null;retryAt=Date.now()+Math.min(15000,250*2**failures);}}
 }
 connect.healthy=()=>streaming;
 return connect;
}
