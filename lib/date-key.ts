/** Normalise a DATE value (node-pg returns DATE as a local-midnight Date; inputs are YYYY-MM-DD) to YYYY-MM-DD. */
export function dateKey(v:unknown):string|null{
 if(v===null||v===undefined||v==="")return null;
 if(v instanceof Date){
  if(Number.isNaN(v.getTime()))return null;
  const p=(n:number)=>String(n).padStart(2,"0");
  return v.getFullYear()+"-"+p(v.getMonth()+1)+"-"+p(v.getDate());
 }
 const s=String(v);
 return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):null;
}
