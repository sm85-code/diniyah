import {requireSchoolAccess} from "@/lib/school-auth";
import {JENJANG_PAGE_ROLES} from "@/lib/page-access";
import {MasterBoard} from "@/components/MasterBoard";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(JENJANG_PAGE_ROLES);return <MasterBoard resource="jenjang"/>;}
