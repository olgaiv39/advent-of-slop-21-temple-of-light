import type { Glass, Material } from './designs.ts';

export const clamp = (x:number,min=0,max=1) => Math.max(min,Math.min(max,x));
export function rgb(hex:string) {
  const num=Number.parseInt(hex.slice(1),16);
  return [num>>16&255,num>>8&255,num&255] as const;
}
const cssRgb = (values:readonly number[]) => 'rgb('+values.map(x=>Math.round(clamp(x,0,255))).join(' ')+')';
export function visibleColor(g:Glass) {
  const mix=(100-g.transmission)*.004+(g.material==='Frosted'?.09:0);
  return cssRgb(rgb(g.color).map((value,i)=>value*(1-mix)+[235,221,183][i]!*mix));
}
const spread:Record<Material,number>={Cathedral:1,Frosted:.60,Rippled:.85,Opalescent:.74,Hammered:.88};

export function projectedColor(g:Glass) {
  const level=(.22+g.transmission*.0076)*spread[g.material];
  return cssRgb(rgb(g.color).map(channel=>Math.min(255,(25+channel*1.1)*level)));
}
