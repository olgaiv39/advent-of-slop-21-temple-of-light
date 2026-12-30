import { H, W } from './designs.ts';
import { clamp } from './optics.ts';

export const room = { width:1672, height:941, pane:{x:580,y:147,width:700,height:416}, floor:694 };
export const moments = [
  ['Sunrise',6.6], ['Morning',9.4], ['Noon',13], ['Golden hour',17.4], ['Twilight',19.75],
] as const;
export type Light = { intensity:number; warmth:number; shift:number; length:number };
export function sunlight(hour:number):Light {
  const relative=(hour-6)/14;
  const elevation=Math.max(0,Math.sin(relative*Math.PI));
  const evening=Math.exp(-((hour-17.5)**2)/3.2);
  const dawn=Math.exp(-((hour-6.7)**2)/1.4);
  const warmth=clamp(.19+evening*.70+dawn*.63);
  return { intensity:.1+Math.pow(elevation,.74)*.9, warmth, shift:(hour-12.65)*39, length:66+154*(1-elevation) };
}
export function timeText(value:number){
  const minute=Math.round(value*60);
  return `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
}
export function projectFloor(canvas:HTMLCanvasElement, composition:HTMLCanvasElement, light:Light){
  const c=canvas.getContext('2d')!;
  c.setTransform(canvas.width/room.width,0,0,canvas.height/room.height,0,0);
  c.clearRect(0,0,room.width,room.height);
  const mid=room.pane.x+room.pane.width/2;
  const near=room.floor+23;
  const far=near+light.length;
  const widthAt=(t:number)=>room.pane.width*(1.17-.26*t);
  const leftAt=(t:number)=>mid+light.shift*(1.48-.98*t)-widthAt(t)/2;
  const floorY=(t:number)=>far+(near-far)*(t/(.81+.19*t));
  const sections=70;
  // Stretch the cached window into narrow projective strips on the floor plane.
  // Strip height contracts towards the sill edge, with the top of the glass
  // casting farther into the room than the sill.
  for(let i=0;i<sections;i++){
    const a=i/sections,b=(i+1)/sections,srcHeight=H/sections;
    const dx=leftAt(b)-leftAt(a),dy=floorY(b)-floorY(a);
    c.save();
    c.transform(widthAt((a+b)/2)/W,0,dx/srcHeight,dy/srcHeight,leftAt(a),floorY(a));
    c.drawImage(composition,0,i*srcHeight,W,Math.min(srcHeight+.37,H-i*srcHeight),0,0,W,srcHeight+.37);
    c.restore();
  }
  canvas.style.opacity=String(.17+light.intensity*.61);
  canvas.style.filter=`blur(${1.25+(1-light.intensity)*1.8}px) sepia(${light.warmth*.27}) saturate(1.52)`;
}
