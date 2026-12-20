import {startAllowed} from '../../../lib/pilot.mjs';
import {watchRoom,notifyRoom,connectedStudents} from '../../../lib/room-events.mjs';
import {hasSameRequestOrigin} from '../../../lib/request-origin.mjs';
import {NextResponse} from 'next/server';
import {randomBytes,createHash} from 'node:crypto';
import path from 'node:path';
import {classroomCommand,withClassroomStore,ClassroomError} from '../../../lib/classrooms-store.mjs';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../../../public/supabase-config.js';
import {readProfile,profileDirectory} from '../../../lib/profile-store.mjs';
import {cloudflareStore} from '../../../lib/cloudflare-store.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const cache=new Map();
const MAX_COMMAND_BYTES=3100000;

async function readCommand(request){
 if(Number(request.headers.get('content-length')||0)>MAX_COMMAND_BYTES)throw new ClassroomError('The upload is too large.',413);
 if(!request.body)throw new ClassroomError('Enter a valid classroom request.');
 const chunks=[];let length=0;
 for await(const chunk of request.body){
  length+=chunk.byteLength;
  if(length>MAX_COMMAND_BYTES)throw new ClassroomError('The upload is too large.',413);
  chunks.push(Buffer.from(chunk));
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ClassroomError('Enter a valid classroom request.');}
}

async function runCommand(actor,command){
 const store=await cloudflareStore();
 if(store){
  const {result,error}=await store.getByName(`classrooms:${actor.space}`).runClassroomCommand(actor,command);
  if(error)throw new ClassroomError(error.message,error.status);
  return result;
 }
 const file=process.env.BIDAYAAT_CLASSROOM_FILE||path.join(process.cwd(),'.data','classrooms.json');
 return withClassroomStore(file,db=>classroomCommand(db,actor,command));
}
async function identity(request,preview,command){
 const bearer=request.headers.get('authorization');
 let account;
 if(bearer?.startsWith('Bearer ')){
  const hash=createHash('sha256').update(bearer).digest('hex');let user=cache.get(hash);
  if(!user||user.expires<Date.now()){
   const response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:bearer},cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new ClassroomError('Your session has expired. Sign in again.',401);
   const data=await response.json();if(!data.id||data.is_anonymous||!data.email_confirmed_at)throw new ClassroomError('Verify your email to use classrooms.',401);
   user={id:data.id,name:data.user_metadata?.display_name||'Learner',email:data.email||'',role:data.app_metadata?.role,expires:Date.now()+30000};cache.set(hash,user);if(cache.size>1000)cache.delete(cache.keys().next().value);
  }
  account=user;
  if(!preview&&['list','create'].includes(command.action)&&user.canTeach===undefined){
   user.canTeach=['educator','institution_admin','teacher'].includes(user.role);
   if(!user.canTeach){
    try{
     const response=await fetch(SUPABASE_URL+'/rest/v1/bidayaat_institution_members?select=role&role=in.(educator,institution_admin)&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1',
      {headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:bearer},cache:'no-store',signal:AbortSignal.timeout(8000)});
     user.canTeach=response.ok&&(await response.json()).length>0;
    }catch{
     // A directory outage must never grant hosting or prevent a student joining.
     user.canTeach=false;
    }
   }
  }
  if(!['teacher','student'].includes(preview)){const profile=await readProfile(profileDirectory(),user.id);return{actor:{id:user.id,name:profile?.full_name||user.name,email:user.email,canTeach:user.canTeach,space:'accounts'},authenticated:true};}
 }
 if(!['teacher','student'].includes(preview)){
  if(command?.action==='inspect')return{actor:{id:'invite-inspector',name:'',space:'accounts',isGuest:true},authenticated:false};
  const existing=request.cookies.get('bidayaat-classroom-guest')?.value;
  if(existing&&/^[a-f0-9]{48}$/.test(existing))return{actor:{id:'guest-'+createHash('sha256').update(existing).digest('hex'),name:'',space:'accounts',isGuest:true},authenticated:false};
  if(command?.action==='join'||command?.action==='list'){
   const token=randomBytes(24).toString('hex');
   return{actor:{id:'guest-'+createHash('sha256').update(token).digest('hex'),name:'',space:'accounts',isGuest:true},guestCookie:token,authenticated:false};
  }
 }
 if(!['teacher','student'].includes(preview))throw new ClassroomError('Sign in to create or join a classroom and practice cases.',401);
 const existing=request.cookies.get('bidayaat-classroom-preview')?.value;
 const token=existing&&/^[a-f0-9]{48}$/.test(existing)?existing:randomBytes(24).toString('hex');
 return{actor:{id:`preview-${token}-${preview}`,name:preview==='teacher'?'Preview teacher':'Preview student',space:'preview-'+token,previewRole:preview},cookie:token,authenticated:Boolean(account)};
}
async function handle(request){
 try{
  if(request.method==='POST'&&!hasSameRequestOrigin(request))throw new ClassroomError('Use the classroom form on this website.',403);
  const command=request.method==='GET'?{action:'list'}:await readCommand(request);
  const {actor,cookie,guestCookie,authenticated}=await identity(request,request.nextUrl.searchParams.get('preview'),command);
  if(['start','attempt'].includes(command.action)&&!authenticated)throw new ClassroomError('Sign in to practice this case.',401);
  if(command.action==='create'&&actor.space==='accounts'&&!actor.canTeach)throw new ClassroomError('A teacher account is required to create a classroom.',403);
  if(!startAllowed(actor,command.action))throw new ClassroomError("New activities are currently restricted. Your classroom is saved.",503);
  const result=await runCommand(actor,command);
  const watch=request.nextUrl.searchParams.get('watch');
  if(watch&&command.action==='list'){
   if(!result.rooms.some(room=>room.id===watch))throw new ClassroomError('Classroom not found.',404);
   if(await cloudflareStore())return new Response(null,{status:204});
   return new Response(watchRoom(actor.space+':'+watch,request.signal,result.rooms.find(r=>r.id===watch)?.role==='student'?actor.id:null),{headers:{'Content-Type':'text/event-stream','Cache-Control':'private, no-store','X-Accel-Buffering':'no'}});
  }
  if(command.action!=='list'&&(result.room?.id||result.roomId))notifyRoom(actor.space+':'+(result.room?.id||result.roomId));
  if(command.action==='list'&&result.rooms.some(r=>r.role==='teacher')&&!await cloudflareStore()){
   for(const room of result.rooms)if(room.role==='teacher')room.streamCount=connectedStudents(actor.space+':'+room.id);
  }
  if(command.action==='list')result.canTeach=Boolean(actor.canTeach||actor.previewRole==='teacher');
  // File content is never included in ordinary classroom responses.
  if(result.attachment){const a=result.attachment;const response=new NextResponse(Buffer.from(a.data,'base64'),{headers:{'Content-Type':a.type,'Content-Disposition':`attachment; filename="${a.name.replace(/[^a-zA-Z0-9._-]/g,'_')}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});return response;}
  const response=NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  if(cookie)response.cookies.set('bidayaat-classroom-preview',cookie,{httpOnly:true,sameSite:'strict',secure:new URL(request.url).protocol==='https:',path:'/',maxAge:86400*30});
  if(guestCookie)response.cookies.set('bidayaat-classroom-guest',guestCookie,{httpOnly:true,sameSite:'strict',secure:new URL(request.url).protocol==='https:',path:'/',maxAge:86400*30});return response;
 }catch(error){console.error('Classroom request failed:',error instanceof ClassroomError?error.message:'service error');return NextResponse.json({error:error instanceof ClassroomError?error.message:'Classrooms could not load. Please try again.'},{status:error.status||500,headers:{'Cache-Control':'no-store'}});}
}
export const GET=handle;
export const POST=handle;
