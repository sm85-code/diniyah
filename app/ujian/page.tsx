import {requireSchoolAccess} from "@/lib/school-auth";
import {ExamDashboard} from "@/components/ExamDashboard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);return <ExamDashboard/>;}
