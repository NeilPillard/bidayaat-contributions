import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {NextResponse} from 'next/server';
import {randomBytes,createHash} from 'node:crypto';
import path from 'node:path';
import {classroomCommand,withClassroomStore,ClassroomError} from '../../../lib/classrooms-store.mjs';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../../../public/supabase-config.js';
import {readProfile,profileDirectory} from '../../../lib/profile-store.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const cache=new Map();
async function identity(request,preview){
 const bearer=request.headers.get('authorization');
 let account;
 if(bearer?.startsWith('Bearer ')){
  const hash=createHash('sha256').update(bearer).digest('hex');let user=cache.get(hash);
  if(!user||user.expires<Date.now()){
   const response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:bearer},cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new ClassroomError('Your session has expired. Sign in again.',401);
   const data=await response.json();if(!data.id||data.is_anonymous||!data.email_confirmed_at)throw new ClassroomError('Verify your email to use classrooms.',401);
   user={id:data.id,name:data.user_metadata?.display_name||'Learner',expires:Date.now()+30000};cache.set(hash,user);if(cache.size>1000)cache.delete(cache.keys().next().value);
  }
  account=user;
  if(!['teacher','student'].includes(preview)){const profile=await readProfile(profileDirectory(),user.id);return{actor:{id:user.id,name:profile?.full_name||user.name,space:'accounts'},authenticated:true};}
 }
 if(!['teacher','student'].includes(preview))throw new ClassroomError('Sign in to create or join a classroom and practice cases.',401);
 const existing=request.cookies.get('bidayaat-classroom-preview')?.value;
 const token=existing&&/^[a-f0-9]{48}$/.test(existing)?existing:randomBytes(24).toString('hex');
 return{actor:{id:`preview-${token}-${preview}`,name:preview==='teacher'?'Preview teacher':'Preview student',space:'preview-'+token,previewRole:preview},cookie:token,authenticated:Boolean(account)};
}
async function handle(request){
 try{
  if(request.method==='POST'){
   if(!hasSameRequestOrigin(request))throw new ClassroomError('Use the classroom form on this website.',403);
   if(Number(request.headers.get('content-length')||0)>3100000)throw new ClassroomError('The upload is too large.',413);
  }
  const command=request.method==='GET'?{action:'list'}:await request.json();
  const {actor,cookie,authenticated}=await identity(request,request.nextUrl.searchParams.get('preview'));
  if(['start','attempt'].includes(command.action)&&!authenticated)throw new ClassroomError('Sign in to practice this case.',401);
  const file=process.env.BIDAYAAT_CLASSROOM_FILE||path.join(process.cwd(),'.data','classrooms.json');
  const result=await withClassroomStore(file,db=>classroomCommand(db,actor,command));
  // File content is never included in ordinary classroom responses.
  if(result.attachment){const a=result.attachment;const response=new NextResponse(Buffer.from(a.data,'base64'),{headers:{'Content-Type':a.type,'Content-Disposition':`attachment; filename="${a.name.replace(/[^a-zA-Z0-9._-]/g,'_')}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});return response;}
  const response=NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  if(cookie)response.cookies.set('bidayaat-classroom-preview',cookie,{httpOnly:true,sameSite:'strict',secure:new URL(request.url).protocol==='https:',path:'/',maxAge:86400*30});return response;
 }catch(error){console.error('Classroom request failed:',error instanceof ClassroomError?error.message:'service error');return NextResponse.json({error:error instanceof ClassroomError?error.message:'Classrooms could not load. Please try again.'},{status:error.status||500,headers:{'Cache-Control':'no-store'}});}
}
export const GET=handle;
export const POST=handle;
