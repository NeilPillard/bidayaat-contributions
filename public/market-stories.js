// Persistent procedural narrative state; viewing the market never rerolls a story.
const partners=['Northstar','Cedar','Atlas','Harbour','Summit','Orion','Cobalt','Juniper','Meridian','Aurora','Keystone','Solstice'];
const regions=['Europe','Asia','the Gulf','North America','Latin America','East Africa','Australia','South Korea'];
const products={'AI chips':'AI accelerators',Devices:'consumer devices',Cloud:'cloud services',Commerce:'fulfilment services',Advertising:'digital campaigns',EVs:'battery systems',Streaming:'content rights',Banking:'business lending',Energy:'energy supply','Consumer staples':'beverage distribution',Payments:'payment processing',Retail:'retail inventory',Transport:'delivery services',Entertainment:'entertainment rights',Software:'software licences'};
const sectors={
 'AI chips':['chip capacity','data-centre orders','hardware efficiency'],Devices:['device orders','component supply','retail demand'],Cloud:['cloud contracts','server capacity','enterprise renewals'],Commerce:['delivery costs','warehouse capacity','online orders'],Advertising:['ad bookings','campaign conversion','advertiser renewals'],EVs:['vehicle deliveries','battery supply','storage orders'],Streaming:['subscriber growth','licensing costs','audience demand'],Banking:['loan demand','credit losses','deposit growth'],Energy:['energy output','refining costs','equipment reliability'],'Consumer staples':['store demand','packaging costs','distribution reach'],Payments:['payment volumes','merchant sign-ups','cross-border transactions'],Retail:['store traffic','inventory costs','online demand'],Transport:['ride bookings','insurance costs','driver availability'],Entertainment:['ticket sales','production costs','park attendance'],Software:['subscription renewals','software seats','product adoption']};
export function ensureStoryState(state){
 if(!state.storyState){let seed=((state.lastTickAt||1)^(state.tick||0)^0x6d2b79f5)>>>0;state.storyState={rng:seed||123456789,sequence:0,recentHeadlines:[],recentCompanies:[],arcs:{},futureCompanies:[]};}
 return state.storyState;
}
export function storyRandom(state){const s=ensureStoryState(state);let x=s.rng>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0||123456789;return s.rng/4294967296;}
const pick=(state,items)=>items[Math.floor(storyRandom(state)*items.length)];
const number=(state,min,max)=>min+Math.floor(storyRandom(state)*(max-min+1));
export function chooseStoryCompany(state,future=false){
 const s=ensureStoryState(state),key=future?'futureCompanies':'recentCompanies',recent=s[key]||[];
 const pool=state.companies.filter(c=>!recent.slice(-5).includes(c.symbol));
 const company=pick(state,pool.length?pool:state.companies);
 s[key]=[...recent,company.symbol].slice(-20);return company;
}
export function createMarketStory(state,company,{planned=false,positive}={}){
 const memory=ensureStoryState(state),arc=memory.arcs[company.symbol];
 let title,body,up,stage='new',family,subject,partner,region,metric,value;
 for(let attempt=0;attempt<20;attempt++){
  stage='new';
  up=positive??(storyRandom(state)>.5);
  const product=products[company.sector]||'business services';
  metric=number(state,3,27);value=number(state,12,190);partner=pick(state,partners);region=pick(state,regions);subject=pick(state,sectors[company.sector]||['customer orders','operating costs','sales demand']);family=number(state,0,5);
  if(!planned&&arc&&arc.phase<2&&storyRandom(state)<.62){
   stage='follow-up';partner=arc.partner;region=arc.region;subject=arc.subject;family=arc.family;
   const phase=arc.phase+1;
   title=phase===1?`${partner} project: ${up?'first milestone beats':'first milestone misses'} its target by ${metric}%`:`${partner} project closes with ${up?'a '+metric+'% margin improvement':'QAR '+value+'m in extra costs'}`;
   body=`Follow-up to ${company.name}’s ${partner} project in ${region}. ${up?'The project is doing better than expected.':'The project is doing worse than expected.'} New facts can change the outlook.`;
  }else{
   const subjectLabel=subject[0].toUpperCase()+subject.slice(1);
   const costMetric=/costs|losses/.test(subject);
   const headlines=up?[
    `${partner} signs a QAR ${value}m deal for ${product}`,
    `${subjectLabel} ${costMetric?'fall':'outlook improves'} ${metric}% in ${region}`,
    `${company.name} clears ${partner}’s supply bottleneck; capacity rises ${metric}%`,
    `${partner} pilot beats its operating target by ${metric}%`,
    `Expansion into ${region} secures QAR ${value}m of advance orders`,
    `Efficiency review releases QAR ${value}m for the next ${partner} project`,
   ]:[
    `${partner} postpones a QAR ${value}m order for ${product}`,
    `${subjectLabel} ${costMetric?'rise':'outlook weakens'} ${metric}% in ${region}`,
    `${company.name} faces a ${partner} supply interruption; output falls ${metric}%`,
    `${partner} pilot misses its operating target by ${metric}%`,
    `Expansion into ${region} needs QAR ${value}m of extra funding`,
    `Audit adds QAR ${value}m to the next ${partner} project’s costs`,
   ];
   title=headlines[family];
   body=`${company.name}’s ${partner} project covers ${subject} in ${region}. ${up?'Stronger sales, lower costs, or extra capacity could improve future profits.':'Weaker sales, higher costs, or delays could reduce future profits.'} The figures belong to this practice scenario.`;
  }
  if(!memory.recentHeadlines.includes(title))break;
 }
 memory.recentHeadlines=[...memory.recentHeadlines,title].slice(-120);
 const sequence=memory.sequence++;
 if(!planned)memory.arcs[company.symbol]={partner,region,subject,family,phase:stage==='follow-up'?(arc.phase+1):0};
 return{headline:title,explanation:body,positive:up,storySequence:sequence,stage};
}
