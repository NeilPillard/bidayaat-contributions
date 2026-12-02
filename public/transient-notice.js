export function transientNotice(clear,{delay=3500,schedule=setTimeout,cancel=clearTimeout}={}){
 let timer;
 return{show(restart=true){if(timer!==undefined&&!restart)return;cancel(timer);timer=schedule(()=>{timer=undefined;clear();},delay);},dispose(){cancel(timer);timer=undefined;}};
}
