// One record per line. Excel and Sheets supply tabs. CSV supports quoted
// commas and doubled quotes. Never guess whether row one is a heading.
function cells(line,delimiter,n){
 const result=[];
 let field='',quoted=false,closed=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(quoted){
   if(ch!=='"')field+=ch;
   else if(line[i+1]==='"'){field+='"';i++;}
   else{quoted=false;closed=true;}
  }else if(ch===delimiter){result.push(field.trim());field='';closed=false;}
  else if(ch==='"'&&!field&&!closed)quoted=true;
  else if(closed||ch==='"')throw Error('Check the quotes in row '+n+'.');
  else field+=ch;
 }
 if(quoted)throw Error('Close the quotes in row '+n+'.');
 return [...result,field.trim()];
}
export function parseExhibit(source,type){
 if(source.length>32768)throw Error('Paste up to 12 short rows.');
 const lines=source.replace(/^\uFEFF/,'').split(/\r\n?|\n/).filter(line=>line.trim());
 const market=type==='market';
 if(lines.length<(market?1:2)||lines.length>12)throw Error(market?'Use 1–12 companies.':'Use 2–12 rows.');
 const delimiter=lines[0].includes('\t')?'\t':',';
 return lines.map((line,i)=>{
  const row=cells(line,delimiter,i+1);
  function number(raw,min,max){
   if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)||Number(raw)<min||Number(raw)>max)
    throw Error('Check the number in row '+(i+1)+'. Omit column headings and currency signs.');
   return String(Number(raw));
  }
  if(row.length!==(market?4:2))throw Error('Row '+(i+1)+' needs '+(market?4:2)+' columns.');
  if(!row[0]||row[0].length>(market?100:80))throw Error('Check the name in row '+(i+1)+'.');
  if(!market)return {label:row[0],value:number(row[1],-1e9,1e9)};
  if(row[1].length>12)throw Error('Shorten the symbol in row '+(i+1)+'.');
  return {company:row[0],symbol:row[1],price:number(row[2],0,1e9),changePercent:number(row[3].replace(/%$/,''),-10000,10000)};
 });
}
