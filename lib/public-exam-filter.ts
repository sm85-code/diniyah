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
 return [...groups.values()].map(g=>({...g,rows:[...g.rows].sort((a,b)=>a.nama.localeCompare(b.nama,"id",{numeric:true})||a.kelas.localeCompare(b.kelas,"id",{numeric:true})||a.periode.localeCompare(b.periode,"id",{numeric:true})),title:(levels.get(g.mapel)?.size??0)>1?g.mapel+" - "+(g.jenjang==="ula"?"Ula":g.jenjang==="wustho"?"Wustho":g.jenjang):g.mapel})).sort((a,b)=>a.mapel.localeCompare(b.mapel,"id",{numeric:true})||a.jenjang.localeCompare(b.jenjang,"id"));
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

export function groupByStudent(rows:readonly PublicExamRow[]){
 type Student={key:string;nama:string;kelas:string;marks:Map<string,number|null>};
 const groups=new Map<string,{key:string;jenjang:string;periode:string;subjects:Set<string>;students:Map<string,Student>}>();
 for(const r of rows){
  const key=JSON.stringify([r.jenjang,r.periode]);
  let g=groups.get(key);if(!g){g={key,jenjang:r.jenjang,periode:r.periode,subjects:new Set(),students:new Map()};groups.set(key,g)}
  g.subjects.add(r.mapel);
  const sk=JSON.stringify([r.nama,r.kelas]);
  let student=g.students.get(sk);if(!student){student={key:sk,nama:r.nama,kelas:r.kelas,marks:new Map()};g.students.set(sk,student)}
  // Conflicting duplicate public rows cannot be safely resolved by display order.
  if(student.marks.has(r.mapel)&&student.marks.get(r.mapel)!==r.nilai)student.marks.set(r.mapel,null);else student.marks.set(r.mapel,r.nilai);
 }
 const compare=(a:string,b:string)=>a.localeCompare(b,"id",{numeric:true});
 return [...groups.values()].sort((a,b)=>compare(a.jenjang,b.jenjang)||compare(a.periode,b.periode)).map(g=>({key:g.key,jenjang:g.jenjang,periode:g.periode,subjects:[...g.subjects].sort(compare),rows:[...g.students.values()].sort((a,b)=>compare(a.nama,b.nama)||compare(a.kelas,b.kelas))}));
}

// Separate tables by class and period, even if the user selects all classes.
export function groupByClass<T extends PublicExamRow>(rows:readonly T[]){
 const groups=new Map<string,{key:string;kelas:string;jenjang:string;periode:string;rows:T[]}>();
 for(const row of rows){const key=JSON.stringify([row.jenjang,row.kelas,row.periode]);let g=groups.get(key);if(!g){g={key,kelas:row.kelas,jenjang:row.jenjang,periode:row.periode,rows:[]};groups.set(key,g)}g.rows.push(row)}
 const cmp=(a:string,b:string)=>a.localeCompare(b,"id",{numeric:true});
 return [...groups.values()].sort((a,b)=>cmp(a.jenjang,b.jenjang)||cmp(a.kelas,b.kelas)||cmp(a.periode,b.periode));
}
