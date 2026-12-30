import { designs, materials, type Design, type Glass } from './designs.ts';

export type Edits = Record<number,Glass>;
type Entry = { edits:Edits; title:string; signature:string };
export type Collection = { design:number; hour:number; entries:Entry[] };
const key='temple-of-light-collection-v1';
export const defaultHour=17.4;
const defaultState=():Collection=>({
  design:0,hour:defaultHour,entries:designs.map(()=>({edits:{},title:'',signature:''})),
});
const isGlass=(data:unknown):data is Glass=>{
  if(!data||typeof data!=='object')return false;
  const g=data as Glass;
  return typeof g.color==='string'&&/^#[0-9a-f]{6}$/i.test(g.color)&&materials.includes(g.material)&&
    Number.isFinite(g.transmission)&&g.transmission>=10&&g.transmission<=100;
};
export function getCollection(){
  const initial=defaultState();
  try {
    const saved=JSON.parse(localStorage.getItem(key)??'null');
    if(!saved)return initial;
    if(Number.isInteger(saved.design)&&saved.design>=0&&saved.design<designs.length)initial.design=saved.design;
    if(Number.isFinite(saved.hour)&&saved.hour>=6&&saved.hour<=20)initial.hour=saved.hour;
    designs.forEach((design,i)=>{
      const source=saved.entries?.[i];
      const entry=initial.entries[i]!;
      if(!source)return;
      if(typeof source.title==='string')entry.title=source.title.slice(0,54);
      if(typeof source.signature==='string')entry.signature=source.signature.slice(0,48);
      design.pieces.forEach((_,n)=>{
        const value=source.edits?.[n];
        if(isGlass(value))entry.edits[n]=value;
      });
    });
  } catch { /* Start with the displayed collection when storage is unavailable. */ }
  return initial;
}
export function storeCollection(value:Collection) {
  try { localStorage.setItem(key,JSON.stringify(value)); return true; }
  catch { return false; }
}
export const palettes = [
  ['Belgian Spring',['#537359','#92a76d','#c2cc87','#cfad5b','#e6ce9d','#ad7c80','#814f64','#416684','#a9c5b2','#f4e3bf']],
  ['Peacock Blue',['#205454','#26766d','#369693','#52abc0','#294d76','#2d4263','#6b7b47','#a28a48','#ca994e','#ecd4a0']],
  ['Golden Autumn',['#63302d','#903e28','#bb5e33','#dc913e','#e7b45b','#ecd094','#aa8648','#7f6a39','#455e4c','#e5c498']],
  ['Twilight Garden',['#303952','#545a8c','#7976a2','#9a7ba6','#bd8a9e','#755169','#395d67','#6a8b7b','#9db5a8','#dacaaf']],
  ['Winter Morning',['#2d4d69','#557291','#839db7','#a8becc','#ccd8d5','#dce2d6','#767c92','#a99fa7','#bf9a8b','#e9d9bb']],
] as const;
export function defaultPiece(design:Design,index:number,edits:Edits){return edits[index]??design.pieces[index]!.glass;}
