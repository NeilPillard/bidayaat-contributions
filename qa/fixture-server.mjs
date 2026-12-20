import {settleAccount} from '../lib/market-account.mjs';
import {classroomCommand} from '../lib/classrooms-store.mjs';
let account;
const db={rooms:[]};
// Local-only test double. No project keys, real accounts, email or production updates.
import {createServer} from 'node:http';
import {readFileSync as read} from 'node:fs';
import {extname} from 'node:path';
const css=[...read('app/layout.jsx','utf8').matchAll(/import '.\/(.*?\.css)'/g)].map(m=>read('app/'+m[1],'utf8')).join('\n');
const html='<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Local QA · mock accounts</title><style>'+css+'</style><script src="/theme.js"></script><body><div id="app"></div><script type="module" src="/bidayaat-app.js"></script></body></html>';
createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 res.setHeader('Cache-Control','no-store');
 try{
  if(path.startsWith('/api/')){
   let body='';for await(const buf of req)body+=buf;
   const cmd=JSON.parse(body||'{}');
   const room={id:'training',code:'DEMO12',name:'Demo class',role:'student',assignments:[],members:[],progress:{},memberCount:1};
   res.setHeader('Content-Type','application/json');
   if(process.env.LIVE_QA==='1'&&!path.includes('profile')){
    try{
     if(path.includes('market')){
      const {db:next,result}=settleAccount(account,cmd);account=next;
      return res.end(JSON.stringify(result));
     }
     const learner=req.headers.authorization==='Bearer local-learner';
     const teacher=!!req.headers.authorization&&!learner;
     const actor=learner?{id:'learner',name:'QA Student',space:'accounts'}:{id:teacher?'qa':'guest',name:teacher?'Test Teacher':'Guest',isGuest:!teacher,space:'accounts'};
     return res.end(JSON.stringify({...classroomCommand(db,actor,cmd),canTeach:teacher}));
    }catch(error){res.statusCode=409;return res.end(JSON.stringify({error:error.message}));}
   }
   return res.end(JSON.stringify(path.includes('profile')?{profile:{full_name:'Test Student'}}:cmd.action==='inspect'?{invitation:{name:room.name,mode:cmd.code==='MARKET'?'market':'quiz'}}:cmd.action==='join'?{room}:{rooms:req.headers.authorization?[room]:[]}));
  }
  if(path==='/cases'){
   res.setHeader('Content-Type','text/html');
   return res.end(html.replace('<script type="module" src="/bidayaat-app.js"></script>',read('qa/cases.html','utf8')));
  }
  if(path==='/'||path==='/checks'){
   res.setHeader('Content-Type','text/html');
   return res.end(path==='/'?html:read('qa/checks.html'));
  }
  if(!/^\/[\w.-]+\.(js|webp|png)$/.test(path))throw Error();
  let content=read(path==='/mock.js'?'qa/mock.js':'public'+path);
  if(path==='/bidayaat-app.js')content=content.toString().replace('https://esm.sh/@supabase/supabase-js@2','./mock.js');
  res.setHeader('Content-Type',extname(path)==='.js'?'text/javascript':'image/'+extname(path).slice(1));
  res.end(content);
 }catch{res.writeHead(404);res.end();}
}).listen(Number(process.env.QA_PORT||4188),'127.0.0.1');
