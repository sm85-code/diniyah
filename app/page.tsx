import {requireSchoolAccess} from "@/lib/school-auth";
import {MadrasahDashboard} from "@/components/MadrasahDashboard";
import {GuardianPortal} from "@/components/GuardianPortal";
export const dynamic="force-dynamic";
export default async function Home(){
 const actor=await requireSchoolAccess();
 if(actor.role==="wali")return <GuardianPortal/>;
 return <MadrasahDashboard/>;
}
