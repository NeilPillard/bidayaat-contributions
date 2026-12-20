// Signal only. Authenticated clients re-read authoritative snapshots after each notification.
const channels=new Map();
export function notifyRoom(key){
 for(const send of channels.get(key)||[])send();
}
export function connectedStudents(key){
 return new Set(Array.from(channels.get(key)||[],send=>send.studentId).filter(Boolean)).size;
}
export function watchRoom(key,signal,studentId=null){
 const clients=channels.get(key)||new Set();
 channels.set(key,clients);
 let cleanup;
 return new ReadableStream({
  start(controller){
   const send=()=>controller.enqueue(new TextEncoder().encode('data: refresh\n\n'));
   send.studentId=studentId;
   const timer=setTimeout(()=>{cleanup();controller.close();},25000);
   cleanup=()=>{
    clearTimeout(timer);clients.delete(send);
    if(!clients.size)channels.delete(key);
    signal.removeEventListener('abort',cleanup);
   };
   clients.add(send);signal.addEventListener('abort',cleanup,{once:true});send();
  },
  cancel(){cleanup();}
 });
}
