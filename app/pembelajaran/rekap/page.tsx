import {requireSchoolAccess} from "@/lib/school-auth";
import {LearningReport} from "@/components/LearningReport";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);return <LearningReport/>}
