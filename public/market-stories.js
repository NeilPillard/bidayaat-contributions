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
   body=phase===1
    ?`The next checkpoint for ${company.name}’s ${partner} project in ${region} is in. ${up?`The team completed ${metric}% more of the planned work than expected, reducing the risk of a late handover.`:`The team is ${metric}% behind its planned milestone. Extra staffing and a later handover could delay the project’s cash receipts.`} A signed project and a successfully delivered project are different things.`
    :`The ${partner} project in ${region} has reached its final review. ${up?`The project margin improved ${metric}%, so more of each riyal of revenue can become profit.`:`Extra costs of QAR ${value}m reduced the project’s return, even though work was completed.`} Investors now compare the final economics with what they expected when the project was announced.`;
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
   const effects=up?[
    `The QAR ${value}m contract gives ${company.name} a clearer pipeline for ${product}. Investors focus on how much of that revenue can turn into profit after delivery costs.`,
    `${subjectLabel} changed by ${metric}% in ${region}. ${costMetric?'Lower costs leave more revenue available as profit.':'Improved demand gives the business more room to sell without discounting.'}`,
    `A bottleneck had limited deliveries to ${partner}. Removing it raises available output ${metric}%, although the company still needs customers to buy that capacity.`,
    `The trial for ${partner} performed ${metric}% above its operating target. A successful pilot improves the chance of a larger rollout; it is not a signed expansion yet.`,
    `Advance orders worth QAR ${value}m give the expansion an early customer base. The next question is whether ${company.name} can deliver in ${region} without costs overrunning.`,
    `The review frees QAR ${value}m previously tied up in operations. That improves funding flexibility; it is not the same as QAR ${value}m of new sales.`
   ]:[
    `${partner} delayed a QAR ${value}m order for ${product}. Revenue may arrive later while staffing and supplier bills continue. A delay is different from a cancelled contract.`,
    `${subjectLabel} changed by ${metric}% in ${region}. ${costMetric?'Higher costs squeeze the profit on each sale unless prices rise too.':'Weaker demand makes the sales plan harder to meet without discounts.'}`,
    `A supply interruption limits output by ${metric}%. ${company.name} could miss deliveries to ${partner} even if customer demand remains strong.`,
    `The trial for ${partner} fell ${metric}% short of its operating target. Fixes may cost more and delay a wider rollout; investors lower their expectations.`,
    `The ${region} expansion needs another QAR ${value}m. Borrowing could add interest costs, while issuing shares could dilute existing holders.`,
    `An audit adds QAR ${value}m to the project budget. The expected return shrinks unless future sales or efficiencies cover that extra cost.`
   ];
   body=effects[family]+' These are fictional learning events.';
  }
  if(!memory.recentHeadlines.includes(title))break;
 }
 memory.recentHeadlines=[...memory.recentHeadlines,title].slice(-120);
 const sequence=memory.sequence++;
 if(!planned)memory.arcs[company.symbol]={partner,region,subject,family,phase:stage==='follow-up'?(arc.phase+1):0};
 return{headline:title,explanation:body,positive:up,storySequence:sequence,stage};
}
