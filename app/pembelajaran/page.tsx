import {requireSchoolAccess} from "@/lib/school-auth";
import {LearningHome} from "@/components/LearningHome";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);return <LearningHome/>}
