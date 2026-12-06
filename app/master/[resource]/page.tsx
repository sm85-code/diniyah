import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {MASTER_CONFIG} from "@/lib/master-ui";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 await requireSchoolAccess(["admin","kepala_madrasah","operator","bendahara","asatidz"]);
 const {resource}=await params;
 if(!["santri","wali","asatidz","kelas","riwayat"].includes(resource)||!MASTER_CONFIG[resource])notFound();
 return <MasterBoard resource={resource}/>;
}
