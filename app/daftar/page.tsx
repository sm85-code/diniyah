import {RegistrationForm} from "@/components/RegistrationForm";
export const metadata={title:"Pendaftaran Asatidz",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Page({searchParams}:{searchParams:Promise<{token?:string}>}){const p=await searchParams;return <RegistrationForm invitation={typeof p.token==="string"&&/^[a-f0-9]{64}$/.test(p.token)?p.token:""}/>}
