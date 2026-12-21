import sharp from 'sharp';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../public/bidayaat-loading-logo.webp',import.meta.url));

async function makeLogo(output,dark=false){
 const {data,info}=await sharp(source).removeAlpha().raw().toBuffer({resolveWithObject:true});
 const rgba=Buffer.alloc(info.width*info.height*4);
 for(let sourceIndex=0,targetIndex=0;sourceIndex<data.length;sourceIndex+=3,targetIndex+=4){
  const red=data[sourceIndex],green=data[sourceIndex+1],blue=data[sourceIndex+2];
  // Recover the foreground colour from the logo's original white matte so
  // antialiased edges stay clean on both light and dark surfaces.
  const alpha=255-Math.min(red,green,blue);
  const recover=channel=>alpha<=12?0:Math.max(0,Math.min(255,Math.round(255-(255-channel)*255/alpha)));
  let foreground=[recover(red),recover(green),recover(blue)];
  const darkInk=Math.max(...foreground)<90;
  if(dark&&darkInk)foreground=[255,255,255];
  rgba[targetIndex]=foreground[0];
  rgba[targetIndex+1]=foreground[1];
  rgba[targetIndex+2]=foreground[2];
  rgba[targetIndex+3]=alpha<=12?0:alpha;
 }
 await sharp(rgba,{raw:{width:info.width,height:info.height,channels:4}})
  .webp({quality:92,alphaQuality:100})
  .toFile(fileURLToPath(new URL('../public/'+output,import.meta.url)));
}

await makeLogo('bidayaat-loading-transparent-light.webp');
await makeLogo('bidayaat-loading-transparent-dark.webp',true);
