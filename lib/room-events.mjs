// Signal only. Authenticated clients re-read authoritative snapshots after each notification.
const channels=new Map();
export function notifyRoom(key){
 for(const send of channels.get(key)||[])send();
}
export function watchRoom(key,signal){
 const clients=channels.get(key)||new Set();
 channels.set(key,clients);
 let cleanup;
 return new ReadableStream({
  start(controller){
   const send=()=>controller.enqueue(new TextEncoder().encode('data: refresh\n\n'));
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
