import {requireSchoolAccess} from "@/lib/school-auth";
import {AccountMapping} from "@/components/AccountMapping";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin"]);return <AccountMapping/>}
