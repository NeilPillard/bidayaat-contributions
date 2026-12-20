import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,copyFile,readFile,rename,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startAllowed} from '../lib/pilot.mjs';
import {withClassroomStore,classroomCommand} from '../lib/classrooms-store.mjs';

test('pilot controls only affect new activities',()=>{
 const actor={id:'teacher'};
 for(const action of ['start-game','start-market']){
  assert.ok(startAllowed(actor,action,{}));
  assert.ok(startAllowed(actor,action,{BIDAYAAT_PILOT_TEACHERS:'test, teacher'}));
  assert.equal(startAllowed(actor,action,{BIDAYAAT_PILOT_TEACHERS:'teacher2'}),false);
  assert.equal(startAllowed(actor,action,{BIDAYAAT_PAUSE_STARTS:'1'}),false);
 }
 for(const action of ['list','market-trade','answer','finish-game'])assert.ok(startAllowed(actor,action,{BIDAYAAT_PAUSE_STARTS:'1'}));
});

test('restore a classroom backup atomically and reopen it',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'restore-')),file=join(dir,'rooms.json');
 const run=cmd=>withClassroomStore(file,db=>classroomCommand(db,{id:'teacher',name:'Teacher',space:'accounts'},cmd));
 try{
  const {room}=await run({action:'create',name:'Before restore'});
  await copyFile(file,file+'.bak');
  await run({action:'create',name:'After snapshot'});
  assert.equal((await run({action:'list'})).rooms.length,2);
  await copyFile(file+'.bak',file+'.tmp');
  await rename(file+'.tmp',file);
  assert.deepEqual(await readFile(file),await readFile(file+'.bak'));
  assert.deepEqual((await run({action:'list'})).rooms.map(r=>r.id),[room.id]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
