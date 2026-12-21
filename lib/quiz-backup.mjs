// Incomplete drafts allow empty inputs. Publishing still uses the stricter
// classroom start-game validator. Only editor fields belong in this snapshot.
export function quizBackup(input){
 function invalid(){throw new TypeError('Invalid quiz draft');}
 function list(value,max){
  if(!Array.isArray(value)||value.length>max)invalid();
  return value;
 }
 function text(value,max){
  if(value==null)return '';
  if(typeof value!=='string'||value.length>max)invalid();
  return value;
 }
 function number(value){
  if(typeof value!=='number'||!Number.isFinite(value))invalid();
  return value;
 }
 const draft={
  setupMode:input.setupMode==='custom'?'custom':'existing',
  timer:number(input.timer),timeScale:number(input.timeScale),bankPoints:number(input.bankPoints),
  slugs:list(input.slugs,300).map(x=>text(x,128)),
  questions:list(input.questions,30).map(q=>({
   topic:text(q.topic,80),prompt:text(q.prompt,500),points:number(q.points),
   seconds:text(String(q.seconds??''),10),explanation:text(q.explanation,1000),
   choices:list(q.choices,5).map(c=>({title:text(c.title,200),isCorrect:c.isCorrect===true})),
   exhibits:list(q.exhibits||[],6).map(ex=>{
    if(!['market','table','chart'].includes(ex.type))invalid();
    return {type:ex.type,title:text(ex.title,100),unit:text(ex.unit,24),
     rows:list(ex.rows,12).map(row=>Object.fromEntries((ex.type==='market'?['company','symbol','price','changePercent']:['label','value'])
      .map(field=>[field,text(String(row[field]??''),128)])))};
   })
  }))
 };
 if(![1,1.5,2].includes(draft.timeScale)||draft.timer<5||draft.timer>120||draft.questions.some(q=>q.choices.length<2))invalid();
 if(JSON.stringify(draft).length>250000)invalid();
 return draft;
}
