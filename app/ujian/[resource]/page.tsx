import {notFound} from "next/navigation";
import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {EXAM_CONFIG} from "@/lib/ujian-ui";
import {ExamBoard} from "@/components/ExamBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);
 const {resource}=await params;
 if(!Object.hasOwn(EXAM_CONFIG,resource))notFound();
 return <Suspense fallback={<div className="page">Memuat…</div>}><ExamBoard resource={resource}/></Suspense>;
}
