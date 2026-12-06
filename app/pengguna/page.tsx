import {requireSchoolAccess} from "@/lib/school-auth";
import {RegistrationAdmin} from "@/components/RegistrationAdmin";
import {PenggunaBoard} from "@/components/PenggunaBoard";
import {AccountMapping} from "@/components/AccountMapping";
export const dynamic="force-dynamic";
export default async function Page(){await requireSchoolAccess(["admin"]);return <><PenggunaBoard/><AccountMapping embedded/><RegistrationAdmin/></>;}
