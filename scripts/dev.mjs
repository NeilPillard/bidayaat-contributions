import net from 'node:net';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const hostname='127.0.0.1';
const requested=Number(process.env.PORT||4173);
if(!Number.isInteger(requested)||requested<1024||requested>65535)throw new Error('PORT must be an integer between 1024 and 65535.');
function occupied(port){return new Promise((resolve,reject)=>{const socket=net.createConnection({host:hostname,port});socket.setTimeout(700);socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',error=>{socket.destroy();if(error.code==='ECONNREFUSED')resolve(false);else reject(new Error('Cannot check the local server port: '+error.code));});socket.once('timeout',()=>{socket.destroy();resolve(true);});});}
let port=requested;
while(await occupied(port)){
 try{const response=await fetch(`http://${hostname}:${port}`,{signal:AbortSignal.timeout(1500)});const html=await response.text();if(html.includes('bidayaat-app.js')&&html.includes('Bidayaat')){console.log(`Bidayaat is already running: http://${hostname}:${port}\nOpen that address. No second server is needed.`);process.exit(0);}}catch{}
 if(port>=Math.min(requested+20,65535))throw new Error('No available local port found. Set PORT to an available port.');
 port++;
}
if(port!==requested)console.log(`Port ${requested} is in use. Starting Bidayaat at http://${hostname}:${port}`);
const child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev','--hostname',hostname,'--port',String(port)],{stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??0;});
