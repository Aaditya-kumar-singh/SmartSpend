import {createContext,useContext} from "react";
import type {User} from "@supabase/auth-js";
export const ProfileIdentity=createContext<User|null>(null);
export const useProfileIdentity=()=>useContext(ProfileIdentity);
export function displayName(user:User|null){
 const metadata=user?.user_metadata;
 const value=metadata?.display_name??metadata?.full_name??metadata?.name;
 return typeof value==="string"?value.trim().slice(0,80):"";
}
export function initials(user:User|null){
 const name=displayName(user)||user?.email?.split("@")[0]||"";
 return name.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]??"").join("").toUpperCase()||"SS";
}
