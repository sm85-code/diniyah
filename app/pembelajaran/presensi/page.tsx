import {requireSchoolAccess} from "@/lib/school-auth";
import {DailyAttendance} from "@/components/DailyAttendance";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);return <DailyAttendance/>}
