import type {Metadata} from "next";
import {PublicExamResults} from "@/components/PublicExamResults";
export const metadata:Metadata={title:"Hasil Ujian | Madrasah Diniyah Bani Husen",robots:{index:false,follow:false}};
export default function Page(){return <PublicExamResults/>}
