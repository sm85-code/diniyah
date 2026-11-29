import type {NextRequest} from "next/server";
import {handleSchoolApi} from "@/lib/madrasah-api";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function handle(request:NextRequest):Promise<Response>{
 const origin=process.env.APP_ORIGIN??"https://diniyah.banihusen.web.id";
 const url=new URL(request.url);
 const normalized=new URL(url.pathname+url.search,origin);
 return handleSchoolApi(new Request(normalized,request));
}
export {handle as GET,handle as POST,handle as PATCH,handle as DELETE};
