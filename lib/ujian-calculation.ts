export type WeightedPart={id:string;bobot:number|string};
export function weightedMark(parts:WeightedPart[],values:Record<string,number|null|undefined>):number|null{
 if(!parts.length)return null;
 const total=parts.reduce((sum,p)=>sum+Number(p.bobot),0);
 if(Math.abs(total-100)>0.001)return null;
 let result=0;
 for(const p of parts){
  const value=values[p.id];
  if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>100)return null;
  result+=value*Number(p.bobot)/100;
 }
 return Math.round((result+Number.EPSILON)*100)/100;
}
export function averageMarks(values:(number|null)[]):number|null{
 if(!values.length||values.some(v=>v===null||!Number.isFinite(v)))return null;
 return Math.round((values.reduce<number>((a,b)=>a+(b??0),0)/values.length+Number.EPSILON)*100)/100;
}
export function competitionRank(own:number|null,peers:(number|null)[]):number|null{
 if(own===null)return null;
 return 1+peers.filter(v=>v!==null&&v>own).length;
}
