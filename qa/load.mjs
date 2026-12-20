// Loopback HTTP burst test. Fake identities, actual serialized file store, no external traffic.
import {createServer,Agent,request} from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {classroomCommand,withClassroomStore} from '../lib/classrooms-store.mjs';
const dir=await mkdtemp(tmpdir()+'/bidayaat-load-');
let active=0,peak=0,file;
const server=createServer(async(req,res)=>{
 if(req.method==='GET'){res.end('warm');return;}
 active++;peak=Math.max(peak,active);
 try{
  let raw='';for await(const chunk of req)raw+=chunk;
  const {id,cmd}=JSON.parse(raw);
  const result=await withClassroomStore(file,db=>classroomCommand(db,{id,space:'accounts',name:'Duplicate '+(Number(id)%5)},cmd));
  res.end(JSON.stringify(result));
 }catch(error){res.statusCode=error.status||500;res.end(JSON.stringify({error:error.message}));}
 finally{active--;}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const pool=new Agent({keepAlive:true,maxSockets:500,maxFreeSockets:500});
server.keepAliveTimeout=30000;
function post(id,cmd){
 return new Promise((resolve,reject)=>{
  const req=request({host:'127.0.0.1',port:server.address().port,agent:pool,method:cmd?'POST':'GET'},res=>{
   let raw='';res.on('data',chunk=>raw+=chunk);res.on('error',reject);res.on('end',()=>{
    if(!cmd)return resolve();
    const body=JSON.parse(raw);if(res.statusCode!==200)reject(Error(body.error));else resolve(body);
   });
  });
  req.on('error',reject);req.end(cmd?JSON.stringify({id,cmd}):undefined);
 });
}
try{
 for(const count of [10,30,60,100,250,500]){
  if(!process.env.COLD)for(let n=0;n<count;n+=25){
   await Promise.all(Array.from({length:Math.min(count,n+25)},()=>post()));
  }
  file=dir+'/'+count;
  const {room}=await post('teacher',{action:'create',name:'Test room'});
  const roomId=room.id;
  const host=(action,options={})=>post('teacher',{action,roomId,...options});
  const result={count,retries:0};
  async function burst(action,options){
   peak=0;const samples=[];
   const settled=await Promise.allSettled(Array.from({length:count},async(_,i)=>{
    const start=performance.now();
    for(let attempt=0;;attempt++){
     try{await post(String(i),{action,roomId,...options});break;}
     catch(error){
      if(!process.env.RETRY||action!=='join'||attempt>=2||error.code!=='ECONNRESET')throw error;
      result.retries++;
      await new Promise(resolve=>setTimeout(resolve,80*(attempt+1)+i%100));
     }
    }
    samples.push(Math.round(performance.now()-start));
   }));
   const failures=settled.filter(x=>x.status==='rejected');
   if(failures.length)throw Error(failures.length+' requests failed: '+(failures[0].reason.cause||failures[0].reason));
   samples.sort((a,b)=>a-b);result[action]={peak,p95:samples[Math.ceil(count*.95)-1],max:samples.at(-1)};
  }
  await assert.rejects(post('0',{action:'join',code:'INVALID'}));
  try{
  await burst('join',{code:room.code});
  const quiz=(await host('start-game',{liveVersion:2,timerSeconds:120,questions:[{prompt:'Which answer?',points:1000,choices:[{title:'First',isCorrect:true},{title:'Second'}]}]})).room.liveGame;
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,quiz.opensAt-Date.now()+10)));
  await burst('answer',{gameId:quiz.id,index:0,choiceId:'option-1'});
  const revealed=(await host('reveal')).room.liveGame;
  assert.equal(revealed.answeredCount,count);
  assert.ok(revealed.rankings.every(r=>r.answered===1&&r.points>=700&&r.points<=1000));
  await host('next-question');await host('reset-game');await host('set-game-mode',{mode:'market'});
  const g=(await host('start-market',{liveVersion:2,durationMinutes:3,startingCash:1000000,interestRatePercent:4,symbols:['MVID','PEAR']})).room.liveGame;
  try{
   await burst('market-trade',{gameId:g.id,sequence:0,requestId:'first',quote:g.companies[0].ask,tick:0,quantity:1,symbol:'MVID',side:'buy'});
   const end=(await host('finish-game')).room.liveGame;
   const rooms=(await host('list')).rooms;
   assert.deepEqual(rooms[0].liveGame.rankings,end.rankings);
   assert.equal(rooms[0].results.length,2);
   assert.ok(end.rankings.every(r=>r.answered===1));
   result.integrity='pass';
  }catch(e){result.integrity=e.message;}
  }catch(e){result.integrity=e.message;}
  console.log(JSON.stringify(result));
 }
}finally{pool.destroy();server.close();await rm(dir,{recursive:true,force:true});}
