import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {validateProfile,saveProfile,readProfile} from '../lib/profile-store.mjs';
import {verifiedAccount} from '../lib/account-identity.mjs';
import {renderProfile,avatarMarkup,safeAvatar} from '../public/profile.js';
const profile={full_name:'Example Learner',organisation:'Example School',location:'Doha, Qatar',bio:'Learning one decision at a time.',avatar:''};
test('profile details and photo updates persist only for their account',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'bidayaat-profile-'));
 try{
  assert.equal(await readProfile(dir,'account-a'),null);
  await Promise.all([saveProfile(dir,'account-a',profile),saveProfile(dir,'account-b',{...profile,full_name:'Another Learner'})]);
  assert.equal((await readProfile(dir,'account-a')).full_name,profile.full_name);
  assert.equal((await readProfile(dir,'account-b')).full_name,'Another Learner');
  // A real minimal PNG fixture; SVG/HTML and remote tracking URLs are rejected.
  const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWa0AAAAASUVORK5CYII=';
  await saveProfile(dir,'account-a',{...profile,avatar:photo});assert.equal((await readProfile(dir,'account-a')).avatar,photo);
  await saveProfile(dir,'account-a',profile);assert.equal((await readProfile(dir,'account-a')).avatar,'');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('profile validation bounds personal details and blocks unsafe image payloads',()=>{
 assert.throws(()=>validateProfile({...profile,full_name:' '}),/full name/);
 assert.throws(()=>validateProfile({...profile,bio:'a'.repeat(241)}),/bio/);
 assert.throws(()=>validateProfile({...profile,avatar:'data:image/svg+xml;base64,PHN2Zz4='}),/photo/);
 assert.throws(()=>validateProfile({...profile,avatar:'https://tracking.example/avatar.png'}),/photo/);
 assert.throws(()=>validateProfile({...profile,avatar:'data:image/png;base64,SGVsbG8='}),/format/);
 assert.throws(()=>validateProfile({...profile,avatar:'data:image/jpeg;base64,'+'A'.repeat(126000)}),/photo/);
 assert.equal(validateProfile({...profile,bio:'Two lines\nare fine.'}).bio,'Two lines\nare fine.');
 assert.equal(validateProfile({...profile,user_id:'someone-else',email:'override@example.com'}).user_id,undefined);
});
test('profile identity is verified with the provider; request body IDs cannot select accounts',async()=>{
 const request=new Request('https://bidayaat.example/api/profile',{headers:{Authorization:'Bearer test-only-token'}});
 const fetcher=async(url,options)=>{assert.equal(options.headers.Authorization,'Bearer test-only-token');return Response.json({id:'verified-account',email:'learner@example.com',email_confirmed_at:'2026-12-01',user_metadata:{display_name:'Learner'}});};
 assert.equal((await verifiedAccount(request,fetcher)).id,'verified-account');
 await assert.rejects(()=>verifiedAccount(new Request(request.url),fetcher),/Sign in/);
 await assert.rejects(()=>verifiedAccount(request,async()=>new Response('',{status:401})),/expired/);
 await assert.rejects(()=>verifiedAccount(request,async()=>Response.json({id:'anonymous',is_anonymous:true})),/Verify/);
});
test('profile form escapes text and keeps the account email read-only',()=>{
 const html=renderProfile({...profile,full_name:'<script>alert(1)</script>',bio:'"</textarea><script>'},'learner@example.com');
 assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;script&gt;/);assert.match(html,/readonly/);assert.match(html,/Save changes/);
 assert.equal(safeAvatar('javascript:alert(1)'), '');assert.doesNotMatch(avatarMarkup({...profile,avatar:'" onerror="alert(1)'}),/onerror/);
});
