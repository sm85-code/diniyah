import {requireSchoolAccess} from "@/lib/school-auth";
import {AdministrationHome} from "@/components/AdministrationHome";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator"]);return <AdministrationHome/>}
