import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {MASTER_CONFIG} from "@/lib/master-ui";
import {MASTER_PAGE_ROLES} from "@/lib/page-access";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 const {resource}=await params;
 const roles=MASTER_PAGE_ROLES[resource];
 if(!roles||!MASTER_CONFIG[resource])notFound();
 await requireSchoolAccess(roles);
 return <MasterBoard resource={resource}/>;
}
