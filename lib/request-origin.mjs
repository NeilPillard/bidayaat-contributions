// Next's internal request URL may use localhost while the browser uses 127.0.0.1.
// Match the browser Origin against the actual incoming Host header.
export function hasSameRequestOrigin(request){
 const origin=request.headers.get('origin');if(!origin)return true;
 try{const source=new URL(origin),host=request.headers.get('host')||new URL(request.url).host;return ['http:','https:'].includes(source.protocol)&&source.host.toLowerCase()===host.toLowerCase();}catch{return false;}
}
