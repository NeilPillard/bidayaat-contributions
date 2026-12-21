import {AccountError,verifiedAccount} from '../../../lib/account-identity.mjs';
import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {syncStudy} from '../../../lib/study-store.mjs';
import {mergeStudy} from '../../../public/study-merge.js';
export const runtime='nodejs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request){
 if(!hasSameRequestOrigin(request))return json({error:'Invalid origin'},403);
 try{
  const {id}=await verifiedAccount(request);
  let bytes=0,entries;
  const chunks=[];
  for await(const chunk of request.body){
   bytes+=chunk.byteLength;
   if(bytes>100000)return json({error:'Log too large'},413);
   chunks.push(Buffer.from(chunk));
  }
  try{entries=mergeStudy({},JSON.parse(Buffer.concat(chunks).toString()));}
  catch{return json({error:'Invalid study records'},400);}
  return json({entries:await syncStudy(id,entries)});
 }catch(error){
  return json({error:'Study sync unavailable'},error instanceof AccountError?error.status:503);
 }
}
