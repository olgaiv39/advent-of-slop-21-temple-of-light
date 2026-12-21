import { H, W, type Design, type Glass } from './designs';
import { glassMarkup } from './glass';

export async function makePrint(design:Design,lookup:(i:number)=>Glass,title:string,signature:string,framed:boolean){
  const prefix='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">';
  const url=URL.createObjectURL(new Blob([prefix+glassMarkup(design,lookup)+'</svg>'],{type:'image/svg+xml;charset=utf-8'}));
  const image=new Image();
  image.src=url;
  try {
    await image.decode();
    const canvas=Object.assign(document.createElement('canvas'),framed?{width:3000,height:2280}:{width:2800,height:Math.round(2800*H/W)});
    const c=canvas.getContext('2d')!;
    if(!framed)c.drawImage(image,0,0,canvas.width,canvas.height);
    else {
      c.fillStyle='#efe2c4';c.fillRect(0,0,canvas.width,canvas.height);
      c.strokeStyle='#7d6843';c.lineWidth=3;c.strokeRect(56,58,2888,2164);
      c.strokeStyle='#391f14';c.lineWidth=13;c.strokeRect(122,150,2756,1648);
      c.drawImage(image,128,156,2744,Math.round(2744*H/W));
      c.fillStyle='#614a2c';c.font='33px system-ui';c.fillText('TEMPLE OF LIGHT  ·  BRUSSELS, 1905',134,1884);
      c.fillStyle='#2e2920';c.font='96px Georgia';
      c.fillText(title||design.title,128,2011,2620);
      if(signature){
        c.fillStyle='#6c4a34';c.font='italic 53px Georgia';
        c.fillText(signature,136,2111,2530);
      }
      c.strokeStyle='#9f7a43';c.lineWidth=2;c.beginPath();c.moveTo(132,2169);c.lineTo(2868,2169);c.stroke();
    }
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('No image data');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
