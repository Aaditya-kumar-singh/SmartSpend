// Deployment skew, offline requests, and failed module evaluation need an explicit
// reload. Do not automatically reload or clear auth/storage during financial work.
export const moduleMessage="A required application component could not load. A recent update or connection problem may be responsible.";
export const recoveryMessage="Reload SmartSpend to load the latest application files. Verified originals are retained; select Resume to continue an interrupted import. If an upload was incomplete, reselect the same file.";
export class ModuleUnavailableError extends Error{
 constructor(){super(moduleMessage);this.name="ModuleUnavailableError"}
}
export async function loadBrowserModule<T>(load:()=>Promise<T>):Promise<T>{
 try{return await load()}catch(e){if(e instanceof DOMException&&e.name==="AbortError")throw e;throw new ModuleUnavailableError()}
}
export function normalizeModuleError(error:unknown):unknown{
 if(error instanceof ModuleUnavailableError)return error;
 const message=error instanceof Error?error.message:"";
 return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css|setting up fake worker failed|loading chunk [^ ]+ failed|failed to load module script/i.test(message)?new ModuleUnavailableError():error;
}
