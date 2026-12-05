import {pool} from "./db";
import {publicSummaryRows} from "./publikasi-core";
type Rows=ReturnType<typeof publicSummaryRows>;
type State={generation:number;cached?:{items:Rows;expires:number};pending?:Promise<Rows>};
const root=globalThis as typeof globalThis & {__diniyahPublicSummary?:State};
const state=root.__diniyahPublicSummary??=( {generation:0} );
export function invalidatePublicSummary(){state.generation++;state.cached=undefined;state.pending=undefined}
export async function getPublicSummary():Promise<Rows>{
 if(state.cached&&state.cached.expires>Date.now())return state.cached.items;
 if(state.pending)return state.pending;
 const generation=state.generation;
 const pending=(async()=>{
  const result=await pool.query("SELECT p.snapshot FROM ujian_publikasi p WHERE p.status='Dipublikasikan'");
  const items=result.rows.flatMap(x=>publicSummaryRows(x.snapshot));
  if(state.generation!==generation)return getPublicSummary();
  state.cached={items,expires:Date.now()+60000};
  return items;
 })();
 state.pending=pending;
 try{return await pending}finally{if(state.pending===pending)state.pending=undefined}
}
