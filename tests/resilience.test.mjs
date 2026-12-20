import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {withClassroomStore} from '../lib/classrooms-store.mjs';
import {watchRoom,notifyRoom,connectedStudents} from '../lib/room-events.mjs';
import {report,track} from '../public/metrics.js';
test('a failed write in a batch cannot change adjacent snapshots or persist',async()=>{
 const dir=await mkdtemp(tmpdir()+'/batch-');
 try{
  const run=op=>withClassroomStore(dir+'/db',op);
  const outcomes=await Promise.allSettled([
   run(db=>db.rooms.push({id:1})),
   run(db=>db.rooms),
   run(db=>{db.rooms.length=0;throw Error('reject');}),
   run(db=>db.rooms.push({id:2})),
   run(db=>db.rooms)
  ]);
  assert.deepEqual(outcomes[1].value,[{id:1}]);
  assert.equal(outcomes[2].status,'rejected');
  assert.deepEqual(await run(db=>db.rooms),[{id:1},{id:2}]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('notification stream carries a refresh signal only and unsubscribes',async()=>{
 const reader=watchRoom('sample',new AbortController().signal).getReader();
 const read=async()=>new TextDecoder().decode((await reader.read()).value);
 assert.equal(await read(),'data: refresh\n\n');
 notifyRoom('sample');
 assert.equal(await read(),'data: refresh\n\n');
 await reader.cancel();notifyRoom('sample');
 assert.ok((await reader.read()).done);
});
test('local metric history is bounded and ignores missing measurements',()=>{
 for(let i=0;i<300;i++)track('latency',i);
 track('latency',NaN);assert.equal(report().latency.count,200);assert.equal(report().latency.p95,289);
});

test('room presence ignores hosts and duplicate tabs and removes disconnected students',async()=>{
 const controller=new AbortController();
 const streams=[null,'a','a','b'].map(id=>watchRoom('presence',controller.signal,id));
 assert.equal(connectedStudents('presence'),2);
 assert.equal(connectedStudents('other'),0);
 await streams[1].cancel();
 assert.equal(connectedStudents('presence'),2);
 await streams[2].cancel();
 assert.equal(connectedStudents('presence'),1);
 controller.abort();
 assert.equal(connectedStudents('presence'),0);
});
