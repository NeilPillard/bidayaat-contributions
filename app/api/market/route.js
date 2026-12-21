import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {cloudflareStore} from '../../../lib/cloudflare-store.mjs';
import {localAccount} from '../../../lib/market-files.mjs';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../../../public/supabase-config.js';
import {createHash} from 'node:crypto';
export const runtime='nodejs';
const verified=new Map();
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request){
 if(!hasSameRequestOrigin(request))return json({error:'Invalid origin.'},403);
 const token=request.headers.get('authorization');
 if(!token?.startsWith('Bearer '))return json({error:'Sign in to trade.'},401);
 try{
  const hash=createHash('sha256').update(token).digest('hex');
  let user=verified.get(hash);
  if(!user||user.until<=Date.now()){
   const response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:token},cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(response.status>=500||response.status===429)return json({error:'Market sign-in temporarily unavailable.'},503);
   if(!response.ok)return json({error:'Sign in again to trade.'},401);
   const data=await response.json();
   if(!data.id||data.is_anonymous||!data.email_confirmed_at)return json({error:'Verify your email to trade.'},403);
   user={key:createHash('sha256').update(data.id).digest('hex'),until:Date.now()+30000};
   if(verified.size>=512)verified.delete(verified.keys().next().value);
   verified.set(hash,user);
  }
  const raw=await request.text();
  if(raw.length>2048)return json({error:'Invalid market request.'},400);
  const command=JSON.parse(raw);
  const store=await cloudflareStore();
  if(store){
   const reply=await store.getByName('market:'+user.key).runMarket(command);
   return json(reply,reply.error?409:200);
  }
  return json(await localAccount(user.key,command));
 }catch(e){
  if(e.constructor===Error&&!e.code)return json({error:e.message},409);
  return json({error:'Market unavailable. Refresh before retrying.'},503);
 }
}
