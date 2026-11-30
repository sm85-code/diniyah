import {requireSchoolAccess} from "@/lib/school-auth";
import {GuardianPortal} from "@/components/GuardianPortal";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["wali"]);return <GuardianPortal/>}
