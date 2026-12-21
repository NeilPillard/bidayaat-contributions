import {createMarket, advanceMarket, executeTrade, resetPracticeMarket} from '../public/market-engine.js';
import {grantCaseRewards, restoreLearningCredits, rewardClaimId} from '../public/learning-rewards.js';
import {curriculumCases} from '../public/curriculum.js';

export const UNDO_MS=60000;
export function settleAccount(previous,command,now=Date.now()){
 const {action,id,epoch}=command;
 const db=previous?{...previous}:{market:createMarket(now),epoch:0,receipts:[]};
 if(!['read','trade','reset','restore','reward'].includes(action))throw Error('Unknown market action.');
 const mutation=action!=='read';
 if(mutation&&!(typeof id==='string'&&/^[a-z0-9-]{16,64}$/i.test(id)))throw Error('Missing request identifier.');
 const duplicate=mutation&&db.receipts.some(r=>r.id===id);
 if(!duplicate&&['trade','reset','restore'].includes(action)&&epoch!==db.epoch)throw Error('Your market changed. Refresh before continuing.');
 if(db.undoUntil<=now){delete db.backup;delete db.undoUntil;}
 let market=advanceMarket(db.market,now),amount=0,trade=null;
 if(!duplicate){
  if(action==='trade'){
   const {symbol,quantity,side,quote}=command;
   const company=market.companies.find(c=>c.symbol===symbol);
   if(!company||!Number.isSafeInteger(quote))throw Error('Select a valid company.');
   // Only honor prices issued to this account, within the current reset epoch.
   const field=side==='buy'?'ask':'bid';
   const tick=command.quoteTick??market.tick;
   const price=tick===market.tick?company[field]:db.quotes?.find(q=>q.tick===tick&&q.expires>=now)?.prices[symbol]?.[field];
   if(price!==quote)throw Error('Quote expired. Review the latest price and confirm again.');
   market=executeTrade(market,{symbol,quantity,side},now,price);
   trade=market.trades[0];
   delete db.backup;delete db.undoUntil;
  }else if(action==='reset'){
   db.backup=market;db.undoUntil=now+UNDO_MS;
   market=resetPracticeMarket(market,now);
   market.rewardRound=++db.epoch;
  }else if(action==='restore'){
   if(!db.backup)throw Error('Restore expired or a new order was placed.');
   const restored=restoreLearningCredits(db.backup,market);
   restored.revision=market.revision+1;restored.lastTickAt=now;
   market=restored;db.epoch++;
   delete db.backup;delete db.undoUntil;
  }else if(action==='reward'){
   const item=curriculumCases.find(c=>c.slug===command.slug);
   if(!item?.content.choices.some(c=>c.id===command.choice&&c.isCorrect))throw Error('Complete this practice case first.');
   const grant=grantCaseRewards(market,market.caseRewards,[rewardClaimId(item.slug,market.rewardRound)],now);
   market=grant.market;amount=grant.amount;
  }
  if(mutation)db.receipts=[{id,trade},...db.receipts].slice(0,256);
 }else trade=db.receipts.find(r=>r.id===id).trade;
 if(db.epoch!==previous?.epoch)db.quotes=[];
 if(action!=='reward'){
  const prices=Object.fromEntries(market.companies.map(({symbol,bid,ask})=>[symbol,{bid,ask}]));
  db.quotes=[{tick:market.tick,prices,expires:now+60000},...(db.quotes||[]).filter(q=>q.expires>=now&&q.tick!==market.tick)].slice(0,61);
 }
 db.market=market;
 const result={epoch:db.epoch,undoUntil:db.undoUntil||0,trade,amount,duplicate};
 if(action!=='reward'){
  // Drop repeated candle data only when the client holds the exact preceding timeline.
  const delta=command.epoch===db.epoch&&Number.isInteger(command.tick)&&command.tick>=0&&command.tick<=market.tick&&market.tick-command.tick<90;
  result.delta=delta;
  const count=market.tick-command.tick;
  result.market={...market,storyState:undefined,caseRewards:undefined,companies:market.companies.map(c=>({...c,history:undefined,candles:delta?c.candles.slice(c.candles.length-count):c.candles}))};
 }
 return {db,result};
}
