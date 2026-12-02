export const ORDER_PROCESSING_DURATION=5500;
export function createOrderProcessing({schedule=setTimeout,clear=clearTimeout}={}){
 let pending;
 function cancel(){if(!pending)return;clear(pending.timer);pending.resolve(false);pending=null;}
 return {
  start(){cancel();return new Promise(resolve=>{const timer=schedule(()=>{pending=null;resolve(true);},ORDER_PROCESSING_DURATION);pending={timer,resolve};});},
  cancel,
 };
}

export function limitSellQuantity(value,owned){
 if(owned<=0)return '0';
 if(value==='')return '';
 if(Number(value)>owned)return String(owned);
 if(Number(value)<1)return '1';
 return value;
}
