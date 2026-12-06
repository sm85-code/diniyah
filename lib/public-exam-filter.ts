export const filterFields=["periode","jenjang","kelas","mapel"] as const;
export type FilterField=typeof filterFields[number];
export type ExamFilters=Record<FilterField,string>;
export type PublicExamRow={nama:string;periode:string;jenjang:string;kelas:string;mapel:string;nilai:number|null};
export function groupBySubject<T extends PublicExamRow>(rows:readonly T[]):{key:string;mapel:string;jenjang:string;title:string;rows:T[]}[]{
 const groups=new Map<string,{key:string;mapel:string;jenjang:string;title:string;rows:T[]}>();
 const levels=new Map<string,Set<string>>();
 for(const row of rows){
  const key=JSON.stringify([row.mapel,row.jenjang]);
  const group=groups.get(key);
  if(group)group.rows.push(row);else groups.set(key,{key,mapel:row.mapel,jenjang:row.jenjang,title:row.mapel,rows:[row]});
  const set=levels.get(row.mapel)??new Set<string>();set.add(row.jenjang);levels.set(row.mapel,set);
 }
 return [...groups.values()].map(g=>({...g,title:(levels.get(g.mapel)?.size??0)>1?g.mapel+" - "+(g.jenjang==="ula"?"Ula":g.jenjang==="wustho"?"Wustho":g.jenjang):g.mapel})).sort((a,b)=>a.mapel.localeCompare(b.mapel,"id",{numeric:true})||a.jenjang.localeCompare(b.jenjang,"id"));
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
