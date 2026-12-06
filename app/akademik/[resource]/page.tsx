import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {AKADEMIK_PAGE_ROLES} from "@/lib/page-access";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 const {resource}=await params;
 const roles=AKADEMIK_PAGE_ROLES[resource];
 if(!roles)notFound();
 await requireSchoolAccess(roles);
 return <MasterBoard resource={resource}/>;
}
