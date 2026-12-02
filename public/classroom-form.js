export function classroomLessonFromFields(fields,base={}){
 const value=name=>String(fields[name]??'').trim();
 const choiceIndexes=Object.keys(fields).filter(key=>/^option\d+$/.test(key)).map(key=>Number(key.slice(6))).sort((a,b)=>a-b);
 const factKeys=Object.keys(fields).filter(key=>/^factLabel\d+$/.test(key)).sort((a,b)=>Number(a.slice(9))-Number(b.slice(9)));
 const facts=factKeys.length?factKeys.map(key=>[value(key),value('factValue'+key.slice(9))]).filter(pair=>pair.some(Boolean)):value('facts').split('\n').filter(line=>line.trim()).map(line=>{const [label,...rest]=line.split('|');return[label.trim(),rest.join('|').trim()];});
 const content={...base,story:value('story'),prompt:value('prompt'),skills:value('skills').split(',').map(s=>s.trim()).filter(Boolean),facts,choices:choiceIndexes.map(i=>({title:value('option'+i),detail:base.choices?.[i]?.detail||'',isCorrect:value('correct')===String(i),explanation:value('explanation'+i)})),lesson:value('lesson')};
 if(value('chartLabels')||value('chartValues'))content.graph={kind:base.graph?.kind||'bar',title:value('chartTitle'),unit:value('chartUnit'),labels:value('chartLabels').split(',').map(s=>s.trim()),values:value('chartValues').split(',').map(s=>s.trim()===''?null:Number(s))};else delete content.graph;
 return{title:value('title'),level:Number(value('level')),content};
}
