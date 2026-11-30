import type {NextRequest} from "next/server";
import {handleLearningApi} from "@/lib/pembelajaran-api";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function action(r:NextRequest){return handleLearningApi(r)}
export {action as GET,action as POST,action as PATCH,action as DELETE};
