export type AuthMode="login"|"signup"|"forgot"|"reset";
export type AuthFields={email?:string;password?:string;confirm?:string};
export const MIN_PASSWORD=12;
export function validateAuth(mode:AuthMode,email:string,password:string,confirm:string):AuthFields{
 const e:AuthFields={};
 if(mode!=="reset"){if(!email.trim())e.email="Enter your email address.";else if(email.trim().length>254||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())))e.email="Enter a valid email address."}
 if(mode!=="forgot"){
  if(!password)e.password="Enter your password.";
  else if(mode!=="login"&&password.length<MIN_PASSWORD)e.password="Use at least 12 characters.";
  else if(password.length>128)e.password="Use no more than 128 characters.";
  if(mode==="signup"||mode==="reset"){if(!confirm)e.confirm="Confirm your password.";else if(confirm!==password)e.confirm="Passwords do not match."}
 }
 return e;
}
export function authError(error:unknown):string{
 const e=(typeof error==="object"&&error!==null?error:{}) as {code?:string;status?:number;name?:string};
 const code=e.code??"";
 if(code==="invalid_credentials"||code==="user_not_found")return "Invalid email or password. If you signed up with Google, use Continue with Google.";
 if(code==="email_not_confirmed")return "Verify your email before signing in.";
 if(["user_already_exists","email_exists","identity_already_exists","user_already_registered"].includes(code))return "If you already have an account, sign in or reset your password.";
 if(code==="weak_password")return "This password does not meet the security requirements. Choose a longer, unique password.";
 if(code==="same_password")return "Choose a different password from your current password.";
 if(code==="email_address_invalid"||code==="validation_failed")return "Check your email address and the details entered.";
 if(e.status===429||code.startsWith("over_")&&code.endsWith("_rate_limit"))return "Too many attempts. Wait a little before trying again.";
 if(["otp_expired","flow_state_expired","flow_state_not_found","bad_code_verifier","bad_oauth_state","bad_oauth_callback"].includes(code))return "This sign-in or verification link has expired or is invalid. Request a new link or sign in again.";
 if(code==="access_denied"||code==="oauth_callback_cancelled")return "Google sign-in was cancelled or access was denied.";
 if(code==="provider_disabled"||code==="oauth_provider_not_supported")return "Google sign-in is currently unavailable. Try email sign-in.";
 if(code==="signup_disabled"||code==="email_provider_disabled")return "Email signup is currently unavailable. Try Google sign-in.";
 if(code==="email_address_not_authorized"||code==="email_send_failed")return "Email delivery is unavailable for this request. Try again later or use Google sign-in.";
 if(code==="session_not_found"||code==="session_expired"||code==="refresh_token_not_found")return "Your session has expired. Sign in again.";
 if(code==="reauthentication_needed"||code==="reauthentication_not_valid")return "Sign in again before changing your password.";
 if(e.name==="AuthRetryableFetchError"||e.name==="TypeError"||e.name==="AbortError")return "Unable to connect to authentication. Check your connection and retry.";
 if(e.status&&e.status>=500)return "Authentication is temporarily unavailable. Try again later.";
 return "Authentication could not be completed. Please try again.";
}
export function callbackError(search:string,hash:string):string{
 const q=new URLSearchParams(search),h=new URLSearchParams(hash.replace(/^#/,""));
 const code=q.get("error_code")??h.get("error_code")??q.get("error")??h.get("error");
 return code?authError({code}):"";
}
