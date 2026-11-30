import {requireSchoolAccess} from "@/lib/school-auth";
import {AgentApprovals} from "@/components/AgentApprovals";
import {AgentConnection} from "@/components/AgentConnection";
export const dynamic="force-dynamic";
export default async function Page(){
 await requireSchoolAccess(["admin"]);
 return <div><p className="eyebrow">PENGATURAN · INTEGRASI AI</p><h1>AI Diniyah Agent</h1><p>Agent MCP privat khusus pemilik. Pengguna sekolah lain tidak mempunyai akses ke MCP. Perubahan sensitif hanya bisa dieksekusi sesudah keputusan administrator.</p><AgentConnection/><AgentApprovals/></div>;
}
