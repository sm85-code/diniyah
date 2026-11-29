import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {ReportsBoard} from "@/components/ReportsBoard";
export const dynamic="force-dynamic";
export default async function Page(){
 await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);
 return <Suspense fallback={<div className="page">Memuat leger…</div>}><ReportsBoard/></Suspense>;
}
