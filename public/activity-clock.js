// A single scheduler per classroom. Only the moving quiz bar needs frames.
export function activityClock(root, current, now, motion, onOpen, scheduler=window){
 let frame=null, timer=null, stopped=false;
 function cancel(){
  if(frame!==null)scheduler.cancelAnimationFrame(frame);
  if(timer!==null)scheduler.clearTimeout(timer);
  frame=timer=null;
 }
 function tick(){
  cancel();
  if(stopped||root.ownerDocument.hidden)return;
  const game=current();
  if(!game)return;
  const countdown=game.status==='countdown',question=game.status==='question';
  const market=game.mode==='market'&&game.status==='active';
  if(!countdown&&!question&&!market)return;
  const end=countdown?game.opensAt:question?game.deadline:game.endAt;
  const ms=Math.max(0,end-(market&&game.pausedAt!=null?game.pausedAt:now()));
  if(!Number.isFinite(ms))return;
  const seconds=Math.ceil(ms/1000);
  const node=root.querySelector(countdown?'[data-countdown]':question?'[data-clock]':'[data-market-clock]');
  const label=countdown?String(seconds||'Go'):question?seconds+'s':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  if(node&&node.textContent!==label)node.textContent=label;
  const bar=question&&root.querySelector('.live-progress span');
  if(bar)bar.style.transform='scaleX('+Math.min(1,ms/(game.timerSeconds*1000))+')';
  if(countdown&&!ms)onOpen();
  if(!ms||(market&&game.pausedAt!=null))return;
  if(bar&&!motion.matches)frame=scheduler.requestAnimationFrame(tick);
  else timer=scheduler.setTimeout(tick,Math.ceil(ms%1000||1000));
 }
 return {sync:tick,stop(){stopped=true;cancel();}};
}
