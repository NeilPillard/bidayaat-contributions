const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Qatar',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Qatar',day:'numeric',month:'short'});
export const qatarTime=timestamp=>clock.format(new Date(timestamp));
export const qatarDate=timestamp=>date.format(new Date(timestamp));
export const qatarTimestamp=timestamp=>`${qatarDate(timestamp)}, ${qatarTime(timestamp)} Qatar`;
