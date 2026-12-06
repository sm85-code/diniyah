import {redirect} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
export const dynamic="force-dynamic";
// Account linking now lives on Kelola Pengguna.
export default async function Page(){await requireSchoolAccess(["admin"]);redirect("/pengguna#hubungkan")}
