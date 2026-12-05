export const filterFields=["periode","jenjang","kelas","mapel"] as const;
export type FilterField=typeof filterFields[number];
export type ExamFilters=Record<FilterField,string>;
export type PublicExamRow={nama:string;periode:string;jenjang:string;kelas:string;mapel:string;nilai:number|null};
export const emptyFilters=():ExamFilters=>({periode:"",jenjang:"",kelas:"",mapel:""});
export function filterResults<T extends PublicExamRow>(rows:readonly T[],filters:ExamFilters):T[]{
 return rows.filter(row=>filterFields.every(key=>!filters[key]||row[key]===filters[key]));
}
export function filterOptions(rows:readonly PublicExamRow[],field:FilterField):string[]{
 return [...new Set(rows.map(row=>row[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"id",{numeric:true}));
}
