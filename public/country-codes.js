// International telephone prefixes, not an assertion that a number is verified.
const groups={
 1:'US CA',7:'KZ RU',20:'EG',27:'ZA',30:'GR',31:'NL',32:'BE',33:'FR',34:'ES',36:'HU',39:'IT VA',40:'RO',41:'CH',43:'AT',44:'GB GG IM JE',45:'DK',46:'SE',47:'NO SJ',48:'PL',49:'DE',51:'PE',52:'MX',53:'CU',54:'AR',55:'BR',56:'CL',57:'CO',58:'VE',60:'MY',61:'AU CX CC',62:'ID',63:'PH',64:'NZ PN',65:'SG',66:'TH',81:'JP',82:'KR',84:'VN',86:'CN',90:'TR',91:'IN',92:'PK',93:'AF',94:'LK',95:'MM',98:'IR',
 211:'SS',212:'MA EH',213:'DZ',216:'TN',218:'LY',220:'GM',221:'SN',222:'MR',223:'ML',224:'GN',225:'CI',226:'BF',227:'NE',228:'TG',229:'BJ',230:'MU',231:'LR',232:'SL',233:'GH',234:'NG',235:'TD',236:'CF',237:'CM',238:'CV',239:'ST',240:'GQ',241:'GA',242:'CG',243:'CD',244:'AO',245:'GW',246:'IO',247:'AC',248:'SC',249:'SD',250:'RW',251:'ET',252:'SO',253:'DJ',254:'KE',255:'TZ',256:'UG',257:'BI',258:'MZ',260:'ZM',261:'MG',262:'RE YT',263:'ZW',264:'NA',265:'MW',266:'LS',267:'BW',268:'SZ',269:'KM',290:'SH TA',291:'ER',297:'AW',298:'FO',299:'GL',
 350:'GI',351:'PT',352:'LU',353:'IE',354:'IS',355:'AL',356:'MT',357:'CY',358:'FI AX',359:'BG',370:'LT',371:'LV',372:'EE',373:'MD',374:'AM',375:'BY',376:'AD',377:'MC',378:'SM',380:'UA',381:'RS',382:'ME',383:'XK',385:'HR',386:'SI',387:'BA',389:'MK',420:'CZ',421:'SK',423:'LI',
 500:'FK GS',501:'BZ',502:'GT',503:'SV',504:'HN',505:'NI',506:'CR',507:'PA',508:'PM',509:'HT',590:'GP BL MF',591:'BO',592:'GY',593:'EC',594:'GF',595:'PY',596:'MQ',597:'SR',598:'UY',599:'CW BQ',
 670:'TL',672:'NF',673:'BN',674:'NR',675:'PG',676:'TO',677:'SB',678:'VU',679:'FJ',680:'PW',681:'WF',682:'CK',683:'NU',685:'WS',686:'KI',687:'NC',688:'TV',689:'PF',690:'TK',691:'FM',692:'MH',850:'KP',852:'HK',853:'MO',855:'KH',856:'LA',880:'BD',886:'TW',
 960:'MV',961:'LB',962:'JO',963:'SY',964:'IQ',965:'KW',966:'SA',967:'YE',968:'OM',970:'PS',971:'AE',972:'IL',973:'BH',974:'QA',975:'BT',976:'MN',977:'NP',992:'TJ',993:'TM',994:'AZ',995:'GE',996:'KG',998:'UZ',
 1242:'BS',1246:'BB',1264:'AI',1268:'AG',1284:'VG',1340:'VI',1345:'KY',1441:'BM',1473:'GD',1649:'TC',1664:'MS',1670:'MP',1671:'GU',1684:'AS',1721:'SX',1758:'LC',1767:'DM',1784:'VC',1787:'PR',1809:'DO',1868:'TT',1869:'KN',1876:'JM',
};
const names=new Intl.DisplayNames(['en'],{type:'region'});
export const countryCodes=Object.entries(groups).flatMap(([code,regions])=>regions.split(' ').map(country=>({country,code:'+'+code,name:names.of(country)||country}))).sort((a,b)=>a.name.localeCompare(b.name));
export function splitPhone(phone='',preferred){
 const match=countryCodes.find(c=>c.country===preferred&&(!phone||phone.startsWith(c.code)))||countryCodes.filter(c=>phone.startsWith(c.code)).sort((a,b)=>b.code.length-a.code.length)[0]||countryCodes.find(c=>c.country==='QA');
 return{country:match.country,number:phone?phone.slice(match.code.length):''};
}
export function joinPhone(country,number){
 const item=countryCodes.find(c=>c.country===country);if(!item)throw new Error('Choose a country code.');
 if(typeof number!=='string')throw new Error('Enter a phone number.');
 const digits=number.replace(/[\s().-]/g,'');if(!digits)return '';
 if(!/^\d+$/.test(digits))throw new Error('Enter the phone number without its country code.');
 return item.code+digits;
}
