import {requireSchoolAccess} from "@/lib/school-auth";
import {FinanceHome} from "@/components/FinanceHome";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","bendahara","kepala_madrasah"]);return <FinanceHome/>}
