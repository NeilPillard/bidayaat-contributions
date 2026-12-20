import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {mergeStudy} from '../public/study-merge.js';
import {cloudflareStore} from './cloudflare-store.mjs';
const queues=new Map();
export async function syncStudy(id,entries,dir='.data/study'){
 if(!id)throw Error('Missing account');
 const key=createHash('sha256').update(id).digest('hex');
 const store=await cloudflareStore();
 if(store)return store.getByName('study:'+key).syncStudy(entries);
 const path=dir+'/'+key+'.json';
 const op=(queues.get(path)||Promise.resolve()).catch(()=>{}).then(async()=>{
  let previous={};
  try{previous=JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const next=mergeStudy(previous,entries);
  if(JSON.stringify(previous)===JSON.stringify(next))return next;
  await mkdir(dir,{recursive:true,mode:0o700});
  const tmp=path+'.'+randomUUID();
  try{await writeFile(tmp,JSON.stringify(next),{mode:0o600});await rename(tmp,path);}
  finally{await rm(tmp,{force:true});}
  return next;
 });
 queues.set(path,op);
 try{return await op;}finally{if(queues.get(path)===op)queues.delete(path);}
}
