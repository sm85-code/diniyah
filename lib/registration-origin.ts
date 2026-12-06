import {isSameOrigin} from "./same-origin";
/** Kept for existing callers; uses the shared same-origin rule. */
export function registrationSameOrigin(r:Request):boolean {
 return isSameOrigin(r);
}
