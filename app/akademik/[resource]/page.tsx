import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 await requireSchoolAccess();
 const {resource}=await params;
 if(!["tahun-ajaran","semester","mata-pelajaran","kurikulum","alokasi-mapel","jadwal","kalender"].includes(resource))notFound();
 return <MasterBoard resource={resource}/>;
}
