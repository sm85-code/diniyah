import {requireSchoolAccess} from "@/lib/school-auth";
import {ExamAccessBoard} from "@/components/ExamAccessBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah"]);return <ExamAccessBoard/>}
