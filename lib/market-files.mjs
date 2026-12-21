import {mkdir,readFile,rename,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {settleAccount} from './market-account.mjs';
const queues=new Map();
export async function localAccount(key,command,directory='.data/markets'){
 const run=(queues.get(key)||Promise.resolve()).catch(()=>{}).then(async()=>{
  await mkdir(directory,{recursive:true});
  const file=directory+'/'+key+'.json',tmp=file+'.'+randomUUID();
  let before;
  try{before=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const {db,result}=settleAccount(before,command);
  if(!before||command.action!=='read'||before.market.revision!==db.market.revision||before.undoUntil!==db.undoUntil){
   await writeFile(tmp,JSON.stringify(db),{mode:0o600});await rename(tmp,file);
  }
  return result;
 });
 queues.set(key,run);
 try{return await run;}finally{if(queues.get(key)===run)queues.delete(key);}
}
