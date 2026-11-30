import {handlePortalApi} from "@/lib/portal-api";
export const runtime="nodejs";export const dynamic="force-dynamic";
async function call(r:Request){return handlePortalApi(r)}
export {call as GET,call as POST,call as PATCH,call as DELETE};
