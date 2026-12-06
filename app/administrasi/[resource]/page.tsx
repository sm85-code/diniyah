import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {ADMIN_SCHEMA} from "@/lib/administrasi-ui";
import {AdministrationBoard} from "@/components/AdministrationBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){const {resource}=await params;if(!Object.hasOwn(ADMIN_SCHEMA,resource))notFound();await requireSchoolAccess(["admin","operator","kepala_madrasah"]);return <AdministrationBoard resource={resource}/>}
