import {requireSchoolAccess} from "@/lib/school-auth";
import {SchoolSettings} from "@/components/SchoolSettings";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah"]);return <SchoolSettings/>;}
