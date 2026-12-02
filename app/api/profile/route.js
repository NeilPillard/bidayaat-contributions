import {NextResponse} from 'next/server';
import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {verifiedAccount,AccountError} from '../../../lib/account-identity.mjs';
import {profileDirectory,readProfile,saveProfile} from '../../../lib/profile-store.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)throw new AccountError('Enter your profile details.');
 const chunks=[];let length=0;
 for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>140000){await reader.cancel();throw new AccountError('The profile photo is too large.',413);}chunks.push(Buffer.from(value));}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new AccountError('Enter valid profile details.');}
}
async function handle(request){
 try{
  if(request.method==='PUT'&&!hasSameRequestOrigin(request))throw new AccountError('Use the profile form on this website.',403);
  const account=await verifiedAccount(request);
  const profile=request.method==='PUT'?await saveProfile(profileDirectory(),account.id,await readBody(request)):await readProfile(profileDirectory(),account.id);
  return NextResponse.json({profile:profile||{full_name:account.name,organisation:'',location:'',bio:'',avatar:''},email:account.email},{headers});
 }catch(error){return NextResponse.json({error:error instanceof AccountError?error.message:'Your profile could not be saved or loaded. Please try again.'},{status:error instanceof AccountError?error.status:503,headers});}
}
export const GET=handle;
export const PUT=handle;
