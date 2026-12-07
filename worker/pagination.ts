import {z} from "zod";
// Cursor contains only immutable sort keys, not a trusted identity or a SQL fragment.
const schema=z.tuple([z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),z.string().min(1).max(160)]);
export function readCursor(value:string|undefined):[string,string]|null{
 if(value===undefined)return null;
 if(value.length>256)throw Error("Invalid cursor");
 return schema.parse(JSON.parse(value));
}
export function nextCursor(rows:{created_at:string;id:string}[],limit:number):string|null{
 const last=rows[limit-1];return rows.length>limit&&last?JSON.stringify([last.created_at,last.id]):null;
}
