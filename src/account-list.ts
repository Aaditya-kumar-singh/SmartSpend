import {apiFetch} from "./auth-client";
import type {VersionedAccount} from "../shared/normalization";

// Stable ID cursor, independent of account renaming. Never silently truncate selectors.
export async function loadAccounts(signal?:AbortSignal):Promise<VersionedAccount[]>{
 const rows:VersionedAccount[]=[],seen=new Set<string>();let after="";
 for(let page=0;page<50;page++){
  const r=await apiFetch("/api/v1/ledger/accounts"+(after?"?after="+encodeURIComponent(after):""),{signal,cache:"no-store"});
  if(!r.ok)throw Error("Accounts unavailable. Refresh and retry.");
  const data=await r.json() as {accounts:VersionedAccount[];next?:string|null};
  if(!Array.isArray(data.accounts)||data.accounts.length>200)throw Error("Invalid account list");
  for(const a of data.accounts){if(!a.id||seen.has(a.id))throw Error("Account list changed. Refresh and retry.");seen.add(a.id);rows.push(a)}
  if(data.next===null||(data.next===undefined&&data.accounts.length<200))return rows.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  if(!data.next||data.next===after||data.next!==data.accounts.at(-1)?.id||data.accounts.length!==200)throw Error("Incomplete account list. Refresh and retry.");
  after=data.next;
 }
 throw Error("Account list exceeds the 10,000 account safety bound.");
}
