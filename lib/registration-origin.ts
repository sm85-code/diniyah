/** Match the canonical public origin, or local request origin during development/tests. */
export function registrationSameOrigin(r:Request):boolean {
 const origin=r.headers.get("origin");
 if(!origin)return false;
 if(process.env.NODE_ENV==="production")return origin==="https://diniyah.banihusen.web.id";
 return origin===new URL(r.url).origin||origin==="https://diniyah.banihusen.web.id";
}
