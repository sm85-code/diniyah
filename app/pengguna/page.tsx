import {requireSchoolAccess} from "@/lib/school-auth";
import {PenggunaBoard} from "@/components/PenggunaBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin"]);return <PenggunaBoard/>;}
