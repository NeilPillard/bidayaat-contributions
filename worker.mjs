import {mergeStudy} from './public/study-merge.js';
import { DurableObject } from 'cloudflare:workers';
import { Buffer } from 'node:buffer';
import {settleAccount} from './lib/market-account.mjs';
import handler from './.open-next/worker.js';
import { classroomCommand, ClassroomError } from './lib/classrooms-store.mjs';

export default handler;

const CHUNK_BYTES = 512 * 1024;

export class BidayaatData extends DurableObject {
  runMarket(command) {
    const storage=this.ctx.storage;
    const sql=storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS market_data (position INTEGER PRIMARY KEY, data BLOB NOT NULL)');
    return storage.transactionSync(()=>{
      const rows=sql.exec('SELECT data FROM market_data ORDER BY position').toArray();
      const previous=rows.length?JSON.parse(Buffer.concat(rows.map(row=>Buffer.from(row.data))).toString()):null;
      let outcome;
      try{outcome=settleAccount(previous,command);}catch(error){return {error:error.message};}
      const {db,result}=outcome;
      if(!previous||command.action!=='read'||previous.market.revision!==db.market.revision||previous.undoUntil!==db.undoUntil){
        const bytes=new TextEncoder().encode(JSON.stringify(db));
        sql.exec('DELETE FROM market_data');
        for(let i=0;i<bytes.length;i+=CHUNK_BYTES)sql.exec('INSERT INTO market_data VALUES (?, ?)',i,bytes.slice(i,i+CHUNK_BYTES).buffer);
      }
      return result;
    });
  }

  syncStudy(entries) {
    const storage=this.ctx.storage;
    return storage.transactionSync(()=>{
      const current=storage.kv.get('entries')||{};
      const next=mergeStudy(current,entries);
      if(JSON.stringify(current)!==JSON.stringify(next))storage.kv.put('entries',next);
      return next;
    });
  }

  readProfile() {
    return this.ctx.storage.kv.get('profile') ?? null;
  }

  saveProfile(profile) {
    this.ctx.storage.kv.put('profile', profile);
  }

  runClassroomCommand(actor, command) {
    const storage = this.ctx.storage;
    const sql = storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS classroom_data (position INTEGER PRIMARY KEY, data BLOB NOT NULL)');

    try {
      return storage.transactionSync(() => {
        const chunks = sql.exec('SELECT data FROM classroom_data ORDER BY position').toArray();
        const previous = chunks.length
          ? Buffer.concat(chunks.map(({ data }) => Buffer.from(data))).toString('utf8')
          : '{"version":1,"rooms":[]}';
        const db = JSON.parse(previous);
        const result = classroomCommand(db, actor, command);
        const updated = JSON.stringify(db);
        if (updated !== previous) {
          // A classroom can contain multiple attachments, so bound each SQLite row independently.
          const bytes = new TextEncoder().encode(updated);
          sql.exec('DELETE FROM classroom_data');
          for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
            sql.exec('INSERT INTO classroom_data VALUES (?, ?)', offset, bytes.slice(offset, offset + CHUNK_BYTES).buffer);
          }
        }
        return { result };
      });
    } catch (error) {
      if (error instanceof ClassroomError) return { error: { message: error.message, status: error.status } };
      throw error;
    }
  }
}
