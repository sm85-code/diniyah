import {requireSchoolAccess} from "@/lib/school-auth";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess();return <MasterBoard resource="jenjang"/>;}
