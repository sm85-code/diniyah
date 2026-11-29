import type {NextRequest} from "next/server";
import {handleExamsApi} from "@/lib/ujian-api";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function action(request:NextRequest){return handleExamsApi(request);}
export {action as GET,action as POST,action as PATCH,action as DELETE};
