import type {ReactNode} from "react";

export function SuggestionLabel({children="Suggested",review=false}:{children?:ReactNode;review?:boolean}){
 return <span className="suggestion-label" data-review={review||undefined}>{children}</span>;
}
export function SuggestionNote({title,children,review=false}:{title:ReactNode;children?:ReactNode;review?:boolean}){
 return <div className="suggestion-note" data-review={review||undefined}><strong>{title}</strong>{children&&<div className="suggestion-detail">{children}</div>}</div>;
}
// Only highlight a value when it actually matches the recommendation.
export function suggestionState<T>(value:T,recommended:T|undefined){return recommended===undefined?undefined:value===recommended?"selected":"available"}
export function SuggestedField({state}:{state:"selected"|"available"|undefined}){
 return state?<span className="suggestion-field-label" aria-hidden="true">{state==="selected"?"Suggested value":"Suggestion available"}</span>:null;
}
