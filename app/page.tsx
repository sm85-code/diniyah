import {requireSchoolAccess} from "@/lib/school-auth";
import {MadrasahDashboard} from "@/components/MadrasahDashboard";
export const dynamic="force-dynamic";
export default async function Home(){
 const actor=await requireSchoolAccess();
 if(actor.role==="wali")return <div className="page"><h1>Portal Wali Santri</h1><p>Portal wali santri disiapkan dalam plan berikutnya.</p></div>;
 return <MadrasahDashboard/>;
}
