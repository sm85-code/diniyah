import {requireSchoolAccess} from "@/lib/school-auth";
import {ActivityBoard} from "@/components/ActivityBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah"]);return <ActivityBoard/>;}
