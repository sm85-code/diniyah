import {handleFinanceApi} from "@/lib/keuangan-api";
export const runtime="nodejs";export const dynamic="force-dynamic";
async function call(r:Request){return handleFinanceApi(r)}
export {call as GET,call as POST,call as PATCH,call as DELETE};
