// Quote every cell. Only server-calculated numbers may start with a minus.
function cell(value){
 const raw=String(value??'');
 const prefix=typeof value==='string'&&/^(?:\s*[=+@-]|[\t\r\n])/.test(raw)?"'":'';
 return '"'+prefix+raw.replaceAll('"','""')+'"';
}
export function resultsCSV(results){
 const rows=[['Activity ID','Finished UTC','Activity','Name','Rank','Points','Correct','Questions','Accuracy %','Mean seconds','Portfolio QAR','Return %','Drawdown %','Strongest topic','Review topic']];
 for(const game of results){
  const market=game.mode==='market';
  for(const r of game.rows){
   rows.push([game.id,new Date(game.finishedAt).toISOString(),game.mode,r.name,r.rank,market?null:r.score,r.correct,r.total,r.accuracy,r.average,
    market?(r.score/100).toFixed(2):null,r.returnPct,r.drawdown,r.strongest,r.review]);
  }
 }
 return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
