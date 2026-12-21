import { H, W, materials, type Design, type Glass, type Material } from './designs';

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
const strength:Record<Material,number>={Cathedral:.46,Frosted:.68,Rippled:.73,Opalescent:.76,Hammered:.71};
const spread:Record<Material,number>={Cathedral:1,Frosted:.60,Rippled:.85,Opalescent:.74,Hammered:.88};

function makeTexture(material:Material) {
  const size=material==='Opalescent'?212:128;
  const canvas=Object.assign(document.createElement('canvas'),{width:size,height:size}), ctx=canvas.getContext('2d')!;
  let seed=1531;
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  for(let i=0;i<(material==='Frosted'?3200:910);i++) {
    ctx.fillStyle=i%2?`rgba(255,244,204,${rand()*.28})`:`rgba(23,25,32,${rand()*.21})`;
    const v=material==='Frosted'?.5+rand()*1.25:.25+rand()*.9;
    ctx.fillRect(rand()*size,rand()*size,v,v);
  }
  if(material==='Rippled'||material==='Cathedral') {
    for(let y=-12;y<=size+22;y+=material==='Rippled'?7:27) {
      ctx.beginPath();
      for(let x=0;x<=size;x+=3) {
        const Y=y+Math.sin(x*.053+y*.073)*8+Math.cos(x*.018-y*.07)*11;
        if(x===0)ctx.moveTo(x,Y);else ctx.lineTo(x,Y);
      }
      ctx.strokeStyle=material==='Rippled'?'#ffebc35c':'#f8eab922';
      ctx.lineWidth=material==='Rippled'?1.1:2.7;
      ctx.stroke();
    }
  } else if(material==='Hammered') {
    for(let i=0;i<70;i++){
      const x=rand()*size,y=rand()*size,r=3+rand()*11;
      const d=ctx.createRadialGradient(x-r*.28,y-r*.38,0,x,y,r);
      d.addColorStop(0,'#ffecb755');d.addColorStop(.63,'#fff0c51b');d.addColorStop(.89,'#191a2160');d.addColorStop(1,'#191a2100');
      ctx.fillStyle=d;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
  } else {
    for(let i=0;i<46;i++){
      const x=rand()*size,y=rand()*size,r=14+rand()*(material==='Opalescent'?66:24);
      const d=ctx.createRadialGradient(x,y,0,x,y,r);
      d.addColorStop(0,i%3===0?'#281e3344':'#fff0c972');d.addColorStop(1,'#ffedc900');
      ctx.save();ctx.translate(x,y);ctx.rotate(-.53+i*.023);ctx.scale(1,.51);ctx.translate(-x,-y);
      ctx.fillStyle=d;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
    }
  }
  return {url:canvas.toDataURL(),span:material==='Opalescent'?191:material==='Frosted'?71:104};
}
const textures = Object.fromEntries(materials.map(m=>[m,makeTexture(m)])) as Record<Material,{url:string;span:number}>;
const defs = '<defs>'+materials.map(m=>`<pattern id="tex-${m}" width="${textures[m].span}" height="${textures[m].span}" patternUnits="userSpaceOnUse"><image width="${textures[m].span}" height="${textures[m].span}" href="${textures[m].url}"/></pattern>`).join('')+
  '<linearGradient id="glass-shine" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff5ce" stop-opacity=".25"/><stop offset=".45" stop-color="#fcf1d2" stop-opacity=".04"/><stop offset="1" stop-color="#171e2b" stop-opacity=".25"/></linearGradient></defs>';
export function pieceMarkup(piece:Design['pieces'][number], g:Glass) {
  return `<path class="dye" d="${piece.d}" fill="${visibleColor(g)}" stroke="#262820" stroke-width="2.15" stroke-linejoin="round"/>
    <path d="${piece.d}" fill="url(#tex-${g.material})" opacity="${strength[g.material]}" pointer-events="none"/>
    <path d="${piece.d}" fill="none" stroke="#b09a6b" opacity=".38" stroke-width=".58" pointer-events="none"/>`;
}
export function glassMarkup(design:Design, lookup:(i:number)=>Glass, interactive=false){
  return `${defs}<rect width="${W}" height="${H}" fill="#b3a57b"/>
    ${design.pieces.map((piece,i)=>`<g ${interactive?`data-piece="${i}" role="button" aria-label="${piece.name}" tabindex="-1"`:''}${piece.matrix?` transform="matrix(${piece.matrix.join(' ')})"`:''}>${pieceMarkup(piece,lookup(i))}</g>`).join('')}
    <rect width="${W}" height="${H}" fill="url(#glass-shine)" pointer-events="none"/>
    <rect x="1.5" y="1.5" width="${W-3}" height="${H-3}" fill="none" stroke="#302a20" stroke-width="3" pointer-events="none"/>`;
}

const pathCache=new WeakMap<Design,Path2D[]>();
function pathsFor(design:Design) {
  let paths=pathCache.get(design);
  if(!paths) {
    paths=design.pieces.map(piece=>{
      const shape=new Path2D(piece.d);
      if(!piece.matrix)return shape;
      const output=new Path2D();
      output.addPath(shape,new DOMMatrix([...piece.matrix]));
      return output;
    });
    pathCache.set(design,paths);
  }
  return paths;
}
const optical=Object.assign(document.createElement('canvas'),{width:W,height:H});
export function rebuildOptics(design:Design,lookup:(i:number)=>Glass){
  const c=optical.getContext('2d')!;
  c.clearRect(0,0,W,H);c.fillStyle='#777052'; c.fillRect(0,0,W,H);
  pathsFor(design).forEach((path,i)=>{
    const g=lookup(i), level=(.22+g.transmission*.0076)*spread[g.material];
    c.fillStyle=cssRgb(rgb(g.color).map(channel=>Math.min(255,(25+channel*1.1)*level)));
    c.fill(path);c.strokeStyle='#16140d';c.lineWidth=2.7;c.stroke(path);
  });
  return optical;
}
