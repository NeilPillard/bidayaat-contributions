import {NextResponse} from 'next/server';
import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {verifiedAccount,AccountError} from '../../../lib/account-identity.mjs';
import {profileDirectory,readProfile,saveProfile,validateProfile} from '../../../lib/profile-store.mjs';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../../../public/supabase-config.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)throw new AccountError('Enter your profile details.');
 const chunks=[];let length=0;
 for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>140000){await reader.cancel();throw new AccountError('The profile photo is too large.',413);}chunks.push(Buffer.from(value));}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new AccountError('Enter valid profile details.');}
}
async function syncPrivateAccountDetails(request,account,profile){
 try{
  const response=await fetch(`${SUPABASE_URL}/rest/v1/bidayaat_account_details?on_conflict=user_id`,{
   method:'POST',cache:'no-store',signal:AbortSignal.timeout(5000),
   headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:request.headers.get('authorization'),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},
   body:JSON.stringify({user_id:account.id,full_name:profile.full_name,phone:profile.phone,phone_country:profile.phone_country,organisation:profile.organisation,location:profile.location,bio:profile.bio,avatar:profile.avatar}),
  });
  return response.ok;
 }catch{return false;}
}
async function handle(request){
 try{
  if(request.method==='PUT'&&!hasSameRequestOrigin(request))throw new AccountError('Use the profile form on this website.',403);
  const account=await verifiedAccount(request);
  let profile,directorySyncPending=false;
  if(request.method==='PUT'){
   const input=await readBody(request);
   profile=validateProfile(input);
   profile=await saveProfile(profileDirectory(),account.id,input);
   directorySyncPending=!(await syncPrivateAccountDetails(request,account,profile));
  }else{
   profile=await readProfile(profileDirectory(),account.id)||{full_name:account.name,phone:'',phone_country:'',organisation:'',location:'',bio:'',avatar:''};
   directorySyncPending=!(await syncPrivateAccountDetails(request,account,profile));
  }
  return NextResponse.json({profile:profile||{full_name:account.name,organisation:'',location:'',bio:'',avatar:''},email:account.email,directorySyncPending},{headers});
 }catch(error){return NextResponse.json({error:error instanceof AccountError?error.message:'Your profile could not be saved or loaded. Please try again.'},{status:error instanceof AccountError?error.status:503,headers});}
}
export const GET=handle;
export const PUT=handle;
