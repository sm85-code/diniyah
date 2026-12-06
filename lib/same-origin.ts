/**
 * One same-origin rule for every state-changing API (CSRF guard).
 * Accepted origins: the canonical public origin (APP_ORIGIN), the request URL origin,
 * and the origin rebuilt from Host + X-Forwarded-Proto (behind the reverse proxy).
 * Without an Origin header, only a browser-set Sec-Fetch-Site of same-origin/none is accepted.
 */
export const CANONICAL_ORIGIN="https://diniyah.banihusen.web.id";
export function acceptedOrigins(r:Request):Set<string>{
 const out=new Set<string>();
 const add=(v:string|null|undefined)=>{if(!v)return;try{out.add(new URL(v).origin)}catch{/* ignore malformed */}};
 add(CANONICAL_ORIGIN);add(process.env.APP_ORIGIN);
 let url:URL|null=null;try{url=new URL(r.url)}catch{url=null}
 if(url)add(url.origin);
 const host=r.headers.get("host");
 if(host){
  const fwd=r.headers.get("x-forwarded-proto");
  const proto=fwd==="https"||fwd==="http"?fwd:(url?url.protocol.slice(0,-1):"https");
  add(proto+"://"+host);
 }
 return out;
}
export function isSameOrigin(r:Request):boolean{
 const method=r.method.toUpperCase();
 if(method==="GET"||method==="HEAD"||method==="OPTIONS")return true;
 const origin=r.headers.get("origin");
 if(origin)return origin!=="null"&&acceptedOrigins(r).has(origin);
 const site=r.headers.get("sec-fetch-site");
 return site==="same-origin"||site==="none";
}
export const ORIGIN_REJECTED="Permintaan ditolak karena tidak berasal dari aplikasi Diniyah. Muat ulang halaman lalu coba lagi.";
