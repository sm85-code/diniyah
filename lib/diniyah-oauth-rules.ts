import {createHash,timingSafeEqual} from "node:crypto";
export const OAUTH_ORIGIN="https://diniyah.banihusen.web.id";
export const OAUTH_RESOURCE=OAUTH_ORIGIN+"/mcp";
export const OAUTH_SCOPES=["diniyah:read","diniyah:write"] as const;
export function oauthHash(input:string){return createHash("sha256").update(input).digest("hex")}
export function oauthRedirectAllowed(input:unknown):input is string{
 if(typeof input!=="string"||input.length>300)return false;
 try{
  const url=new URL(input);
  return url.origin==="https://chatgpt.com"&&!url.username&&!url.password&&!url.search&&!url.hash&&
   (/^\/connector\/oauth\/[a-zA-Z0-9_-]{8,120}$/.test(url.pathname)||url.pathname==="/connector_platform_oauth_redirect");
 }catch{return false}
}
export function oauthScopes(value:unknown):string|null{
 if(value===undefined||value===null||value==="")return OAUTH_SCOPES.join(" ");
 if(typeof value!=="string"||value.length>120)return null;
 const scopes=[...new Set(value.trim().split(/\s+/))];
 if(!scopes.length||scopes.some(s=>!OAUTH_SCOPES.includes(s as typeof OAUTH_SCOPES[number])))return null;
 return scopes.join(" ");
}
export function oauthResourceAllowed(resource:unknown):boolean{
 return resource===undefined||resource===null||resource===OAUTH_RESOURCE;
}
export function oauthPkceChallenge(value:unknown):value is string{
 return typeof value==="string"&&/^[A-Za-z0-9_-]{43,128}$/.test(value);
}
export function oauthPkceMatches(verifier:unknown,challenge:string):boolean{
 if(typeof verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)||!oauthPkceChallenge(challenge))return false;
 const actual=createHash("sha256").update(verifier).digest("base64url");
 return actual.length===challenge.length&&timingSafeEqual(Buffer.from(actual),Buffer.from(challenge));
}
export function oauthClientIdAllowed(value:unknown):value is string{
 return typeof value==="string"&&/^[A-Za-z0-9_-]{32,128}$/.test(value);
}
