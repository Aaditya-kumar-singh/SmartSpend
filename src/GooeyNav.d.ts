import type {CSSProperties,ReactNode} from "react";
export type GooeyItem={label:string;href?:string;icon?:ReactNode};
export default function GooeyNav(props:{items:GooeyItem[];initialActiveIndex?:number;activeIndex?:number;onChange?:(index:number,item:GooeyItem)=>void;theme?:"dark"|"light";color?:string;activeTextColor?:string;colors?:string[];size?:"sm"|"md"|"lg";frame?:boolean;particleCount?:number;spread?:number;animationTime?:number;timeVariance?:number;gooeyness?:number;wobble?:number;hoverEffect?:boolean;className?:string;style?:CSSProperties}):ReactNode;
