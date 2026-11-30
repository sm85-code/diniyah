import {notFound} from "next/navigation";
import {requireSchoolAccess} from "@/lib/school-auth";
import {MONEY_CONFIG} from "@/lib/keuangan-ui";
import {FinanceBoard} from "@/components/FinanceBoard";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{resource:string}>}){const {resource}=await params;if(!Object.hasOwn(MONEY_CONFIG,resource))notFound();await requireSchoolAccess(["admin","kepala_madrasah","bendahara"]);return <FinanceBoard resource={resource}/>}
