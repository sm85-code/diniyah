import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {RaporPrint} from "@/components/ExamPrint";
export const dynamic="force-dynamic";
export default async function Page(){
 await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);
 return <Suspense fallback={<div className="page">Memuat rapor…</div>}><RaporPrint/></Suspense>;
}
