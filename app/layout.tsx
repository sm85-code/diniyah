import type {Metadata,Viewport} from "next";
import {Cormorant_Garamond,Plus_Jakarta_Sans} from "next/font/google";
import {Shell} from "@/components/Shell";
import "./globals.css";
import "./madrasah.css";
import "./redesign.css";
import "./mobile-bottom-nav.css";
import "./table-layout.css";
import "./royal-mobile.css";
import "./dashboard-polish.css";
import "./compact-typography.css";
import "./ui-refinement.css";
import "./login-premium.css";
import "./pengguna.css";
import "./nilai-guru.css";
import "./mobile-accessibility.css";
import "./silk-tokens.css";
import "./silk-damask.css";
import "./silk-components.css";
import "./silk-pages.css";
import "./mobile-users-tables.css";
const display=Cormorant_Garamond({subsets:["latin"],weight:["500","600","700"],variable:"--font-display",display:"swap"});
const sans=Plus_Jakarta_Sans({subsets:["latin"],weight:["400","500","600","700","800"],variable:"--font-sans",display:"swap"});
export const metadata:Metadata={title:"Madrasah Diniyah Bani Husen",description:"Sistem administrasi pendidikan Madrasah Diniyah Bani Husen Pangandaran, jenjang Ula dan Wustho.",icons:{icon:[{url:"/api/madrasah/logo",type:"image/png"}],apple:[{url:"/api/madrasah/logo",type:"image/png"}]}};
export const viewport:Viewport={width:"device-width",initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="id" className={display.variable+" "+sans.variable}><body className={sans.className}><Shell>{children}</Shell></body></html>;
}
