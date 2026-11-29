import type {Metadata,Viewport} from "next";
import {Libre_Baskerville,Source_Sans_3} from "next/font/google";
import {Shell} from "@/components/Shell";
import "./globals.css";
import "./madrasah.css";
import "./redesign.css";
const display=Libre_Baskerville({subsets:["latin"],weight:["400","700"],variable:"--font-display",display:"swap"});
const sans=Source_Sans_3({subsets:["latin"],weight:["400","600","700"],variable:"--font-sans",display:"swap"});
export const metadata:Metadata={title:"Madrasah Diniyah Bani Husen",description:"Sistem administrasi pendidikan Madrasah Diniyah Bani Husen Pangandaran, jenjang Ula dan Wustho.",icons:{icon:[{url:"/api/madrasah/logo",type:"image/png"}],apple:[{url:"/api/madrasah/logo",type:"image/png"}]}};
export const viewport:Viewport={width:"device-width",initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="id" className={display.variable+" "+sans.variable}><body className={sans.className}><Shell>{children}</Shell></body></html>;
}
