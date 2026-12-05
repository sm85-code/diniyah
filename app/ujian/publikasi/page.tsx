import {requireSchoolAccess} from "@/lib/school-auth";
import {PublicationBoard} from "@/components/PublicationBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin","kepala_madrasah","operator","asatidz"]);return <PublicationBoard/>}
