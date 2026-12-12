import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {AccountError} from './account-identity.mjs';
import {cloudflareStore} from './cloudflare-store.mjs';
import {internationalPhone} from '../public/phone.js';
import {countryCodes} from '../public/country-codes.js';

export const profileDirectory=()=>process.env.BIDAYAAT_PROFILE_DIRECTORY||path.join(process.cwd(),'.data','profiles');
const fileFor=(directory,userId)=>path.join(directory,createHash('sha256').update(userId).digest('hex')+'.json');
const limits={full_name:100,organisation:100,location:80,bio:240};
export function validateProfile(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new AccountError('Enter your profile details.');
 const result={};
 for(const [field,max]of Object.entries(limits)){
  const controls=field==='bio'?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/;
  if(typeof input[field]!=='string'||input[field].trim().length>max||controls.test(input[field]))throw new AccountError(`Check ${field.replace('_',' ')} (up to ${max} characters).`);
  result[field]=input[field].trim();
 }
 if(!result.full_name)throw new AccountError('Enter your full name.');
 const avatar=input.avatar||'';
 if(typeof avatar!=='string')throw new AccountError('Choose a valid profile photo.');
 if(avatar){
  const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(avatar);
  if(!match||avatar.length>125000)throw new AccountError('Choose a JPG, PNG or WebP photo under 90 KB after resizing.');
  const bytes=Buffer.from(match[2],'base64');
  if(bytes.length>90000||bytes.toString('base64')!==match[2])throw new AccountError('The photo is too large or invalid.');
  const valid=match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
  if(!valid)throw new AccountError('The photo does not match its image format.');
 }
 let phone;try{phone=internationalPhone(input.phone);}catch(error){throw new AccountError(error.message);}
 const country=input.phone_country||'';
 if(country&&!countryCodes.some(c=>c.country===country&&(!phone||phone.startsWith(c.code))))throw new AccountError('Choose the country code that matches your phone number.');
 return{...result,phone,phone_country:country,avatar};
}
export async function readProfile(directory,userId){
 const store=await cloudflareStore();
 if(store)return store.getByName(`profile:${userId}`).readProfile();
 try{return JSON.parse(await readFile(fileFor(directory,userId),'utf8'));}catch(error){if(error.code==='ENOENT')return null;throw error;}
}
export async function saveProfile(directory,userId,input){
 if(!userId)throw new AccountError('Sign in to save your profile.',401);
 const profile={...validateProfile(input),updated_at:new Date().toISOString()};
 const store=await cloudflareStore();
 if(store){await store.getByName(`profile:${userId}`).saveProfile(profile);return profile;}
 await mkdir(directory,{recursive:true,mode:0o700});
 const destination=fileFor(directory,userId),temporary=destination+'.'+randomUUID()+'.tmp';
 try{await writeFile(temporary,JSON.stringify(profile),{mode:0o600});await rename(temporary,destination);}finally{await unlink(temporary).catch(()=>{});}
 return profile;
}
