import {requireSchoolAccess} from "@/lib/school-auth";
import {redirect} from "next/navigation";
import {ExamDashboard} from "@/components/ExamDashboard";
export const dynamic="force-dynamic";
export default async function Page(){const actor=await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);if(actor.role==="asatidz")redirect("/ujian/publikasi");return <ExamDashboard/>;}
