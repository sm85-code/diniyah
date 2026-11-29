import {notFound} from "next/navigation";
import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {ExamPrint} from "@/components/ExamPrint";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{jenis:string}>}){
 await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);
 const {jenis}=await params;
 if(!["kartu","rekap","leger","naskah"].includes(jenis))notFound();
 return <Suspense fallback={<div className="page">Memuat dokumen…</div>}><ExamPrint kind={jenis as "kartu"|"rekap"|"leger"|"naskah"}/></Suspense>;
}
