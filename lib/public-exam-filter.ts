export const filterFields=["periode","jenjang","kelas","mapel"] as const;
export type FilterField=typeof filterFields[number];
export type ExamFilters=Record<FilterField,string>;
export type PublicExamRow={nama:string;periode:string;jenjang:string;kelas:string;mapel:string;nilai:number|null};
export function groupBySubject<T extends PublicExamRow>(rows:readonly T[]):{mapel:string;rows:T[]}[]{
 const groups=new Map<string,T[]>();
 for(const row of rows){const key=row.mapel;const group=groups.get(key);if(group)group.push(row);else groups.set(key,[row]);}
 return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b,"id",{numeric:true})).map(([mapel,rows])=>({mapel,rows}));
}
export const emptyFilters=():ExamFilters=>({periode:"",jenjang:"",kelas:"",mapel:""});
export function filterResults<T extends PublicExamRow>(rows:readonly T[],filters:ExamFilters):T[]{
 return rows.filter(row=>filterFields.every(key=>!filters[key]||row[key]===filters[key]));
}
export function filterOptions(rows:readonly PublicExamRow[],field:FilterField):string[]{
 return [...new Set(rows.map(row=>row[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"id",{numeric:true}));
}

export function showSubjectColumn(rows:readonly PublicExamRow[],filters:ExamFilters,mode:"santri"|"mapel"):boolean{
 return mode==="santri"&&!filters.mapel&&filterOptions(rows,"mapel").length>1;
}

// Active academic semester, supplied by the server; never infer from alphabetical result order.
export function defaultExamFilters(activePeriods:readonly string[]):ExamFilters{
 return {...emptyFilters(),periode:activePeriods.length===1?activePeriods[0]:""};
}
