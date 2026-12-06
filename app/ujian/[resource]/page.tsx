import {notFound,redirect} from "next/navigation";
import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {EXAM_CONFIG} from "@/lib/ujian-ui";
import {ExamBoard} from "@/components/ExamBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){
 const {resource}=await params;
 const actor=await requireSchoolAccess(resource==="nilai"?["admin","kepala_madrasah","operator","asatidz"]:["admin","kepala_madrasah","operator"]);
 // Single Input Nilai screen for every role (/ujian/publikasi): scores may change while the periode is not locked.
 void actor;if(resource==="nilai")redirect("/ujian/publikasi");
 if(!Object.hasOwn(EXAM_CONFIG,resource))notFound();
 return <Suspense fallback={<div className="page">Memuat…</div>}><ExamBoard resource={resource}/></Suspense>;
}
