import {notFound} from "next/navigation";
import {Suspense} from "react";
import {requireSchoolAccess} from "@/lib/school-auth";
import {LEARNING_SCHEMA} from "@/lib/pembelajaran-ui";
import {LearningBoard} from "@/components/LearningBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){const {resource}=await params;const config=LEARNING_SCHEMA[resource];if(!config)notFound();await requireSchoolAccess(config.managerOnly?["admin","kepala_madrasah"]:["admin","kepala_madrasah","operator","asatidz"]);return <Suspense fallback={<section className="page">Memuat…</section>}><LearningBoard resource={resource}/></Suspense>}
