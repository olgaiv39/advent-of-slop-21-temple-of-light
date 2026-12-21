export const W = 944;
export const H = 560;
export const materials = ['Cathedral', 'Frosted', 'Rippled', 'Opalescent', 'Hammered'] as const;
export type Material = typeof materials[number];
export type Glass = { color: string; material: Material; transmission: number };
type Matrix = readonly [number, number, number, number, number, number];
type Point = readonly [number, number];
export type Piece = { name: string; d: string; glass: Glass; matrix?: Matrix };
export type Design = { id: string; title: string; pieces: Piece[]; detail: string };
type Add = (name:string, d:string, color:string, material?:Material, transmission?:number, matrix?:Matrix) => void;

function panel(id: string, title: string, detail: string, compose: (put:Add)=>void): Design {
  const pieces: Piece[] = [];
  const add:Add = (name,d,color,material='Cathedral',transmission=82,matrix)=>pieces.push({name,d,glass:{color,material,transmission},matrix});
  sidelights(add,id);
  compose((name,d,color,material,transmission,matrix)=>{
    const [a,b,c,e,x,y]=matrix??[1,0,0,1,0,0];
    add(name,d,color,material,transmission,[a,b,c,e,x+262,y]);
  });
  if(id==='dragonfly'){
    for(const mirror of [1,-1]){
      const transform:Matrix=[mirror,0,0,1,476,222];
      for(const [x,y,dy] of [[48,-21,4],[75,-34,5],[101,-46,6],[129,-58,5],[56,25,5],[85,32,5],[113,30,4]] as const){
        add('Fine wing vein',`M${x-10} ${y+dy}Q${x} ${y-1} ${x+12} ${y-dy}Q${x+3} ${y+2} ${x-10} ${y+dy+2}Z`,'#95c4bb','Cathedral',94,transform);
      }
    }
  }
  return {id,title,detail,pieces};
}
const elm = (x:number,y:number,scale:number,degrees=0): Matrix => {
  const t=degrees*Math.PI/180, c=Math.cos(t)*scale, s=Math.sin(t)*scale;
  return [c,s,-s,c,x,y];
};
const p = (a:Point) => a.map(x=>Math.round(x*100)/100).join(' ');
const oval = (x:number,y:number,rx:number,ry:number) =>
  `M${x-rx} ${y}a${rx} ${ry} 0 1 0 ${rx*2} 0a${rx} ${ry} 0 1 0 ${-rx*2} 0Z`;

function sidelights(put:Add,id:string){
  const set = id==='dragonfly'?['#83aba0','#abc0aa','#9fab87','#4c8c7c','#dcbd72'] :
    id==='irises'?['#dbc78c','#e4d3a8','#c5b88a','#797391','#cfa757'] :
    ['#adb180','#ddc18b','#c9ad6f','#418176','#d6ac60'];
  for(let side=0;side<2;side++){
    const at:Matrix=side?[ -1,0,0,1,W,0 ]:[1,0,0,1,0,0];
    const add:Add=(name,d,color,material,transmission)=>put(name,d,color,material,transmission,at);
    add('Sidelight surround','M0 0H264V560H0Z','#48614e','Hammered',69);
    for(let i=0;i<5;i++){
      const y=15+i*106, end=y+106;
      add('Sidelight field',`M13 ${y}C91 ${y+25} 177 ${y-32} 251 ${y}V${end}C177 ${end-32} 91 ${end+25} 13 ${end}Z`,set[(i+side)%3]!,'Opalescent',84);
    }
    const ornaments = id==='peacock' ? [
      ['Trailing feather','M37 524C74 454 119 429 157 346C180 292 162 215 198 174C227 139 245 156 238 191C228 227 201 231 191 212C174 296 201 329 171 378C131 446 83 464 53 531Z','#238374'],
      ['Lower feather eye','M73 466C30 438 38 401 63 391C95 379 126 411 105 438Q94 453 73 466Z','#176e75'],
      ['Upper feather eye','M164 311C111 297 108 257 135 240C173 219 197 263 175 290Z','#174c7c'],
      ['Crown feather eye','M198 178C161 136 181 103 210 105C240 108 248 141 222 162Z','#247d76'],
      ['Crown sapphire','M205 151C184 137 193 116 208 117C227 118 226 137 205 151Z','#294776'],
    ] : id==='irises' ? [
      ['Sweeping iris stem','M59 533C132 429 118 307 163 176Q176 131 203 86Q169 163 159 257C147 360 134 452 75 533Z','#53794d'],
      ['Long blade','M94 483C81 408 39 326 55 223C77 323 136 386 94 483Z','#749459'],
      ['Young blade','M131 420C153 333 223 288 223 205C247 282 191 357 131 420Z','#496e56'],
      ['Unopened bud','M180 144C172 111 184 76 213 47C232 84 216 122 180 144Z','#574c8a'],
      ['Bud sheath','M179 145C180 116 192 101 215 92C207 119 196 136 179 145Z','#89915e'],
    ] : [
      ['Reed above the water','M40 535C93 451 122 366 114 272C160 354 112 469 55 535Z','#507653'],
      ['Floating lily pad','M39 450C19 415 77 395 126 423L106 440L135 455C110 477 61 476 39 450Z','#428b73'],
      ['Water-lily petal','M128 424C96 401 102 376 119 355Q145 380 139 402C148 380 168 371 187 370C183 402 162 421 128 424Z','#c28da8'],
      ['Far reed','M158 476C206 418 225 343 203 287C244 339 230 413 158 476Z','#638963'],
      ['Amber reflection','M119 488C158 471 201 484 245 470C224 492 166 497 119 488Z','#c6a463'],
    ];
    for(const [name,path,color] of ornaments)add(name!,path!,color!, 'Opalescent',84);
    add('Amber plinth','M9 535Q123 524 257 535V557H9Z',set[4]!,'Hammered',81);
  }
}

function field(put:Add, colors:string[], pond=false) {
  const ys = [26,140,263,389,534], xs = [24,119,216,315,396];
  function get(i:number,j:number):Point {
    const x=xs[j]!, y=ys[i]!;
    return [x+(j===0||j===4?0:Math.sin(i*2.7+j*3)*18), y+(i===0||i===4?0:Math.sin(j*1.6+i*.6)*26)];
  }
  const edge=(a:Point,b:Point,horizontal:boolean,reverse=false)=>{
    const x=b[0]-a[0], y=b[1]-a[1];
    const B:Point=[a[0]+x*.33+(horizontal?0:-14),a[1]+y*.33+(horizontal?-13:0)];
    const C:Point=[a[0]+x*.66+(horizontal?0:12),a[1]+y*.66+(horizontal?8:0)];
    return reverse?`C${p(C)} ${p(B)} ${p(a)}`:`C${p(B)} ${p(C)} ${p(b)}`;
  };
  put('Silvery ground','M18 18H402V542H18Z',colors[0]!,'Frosted',65);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++) {
    const a=get(i,j),b=get(i,j+1),c=get(i+1,j+1),d=get(i+1,j);
    put(`${pond&&i>=2?'Pond':'Ground'} · ${i*4+j+1}`,`M${p(a)}${edge(a,b,true)}${edge(b,c,false)}${edge(d,c,true,true)}${edge(a,d,false,true)}Z`,colors[(i*3+j)%colors.length]!,pond&&i>=2?'Rippled':'Opalescent',74+(i+j)%3*7);
  }
}

function frame(put:Add, colors: readonly [dark:string,leaf:string,amber:string,ivory:string]) {
  const [dark,leaf,amber,ivory]=colors;
  for(let s=0;s<2;s++){
    const transform:Matrix|undefined=s===0?undefined:[-1,0,0,1,W,0];
    for(let i=0;i<5;i++){
      const y=25+i*102, z=y+102;
      put(`Border vine · ${s*5+i+1}`,`M0 ${y}H26V${z}H0Z`,i%2===0?dark:leaf,'Rippled',66,transform);
      put('Leaf in the border',`M3 ${z-4}C-1 ${y+26} 23 ${y+21} 23 ${y+4}C26 ${y+32} 7 ${y+36} 3 ${z-4}Z`,i%3===0?ivory:amber,'Hammered',76,transform);
    }
  }
  for(const [side,y,step] of [[0,0,21],[1,535,25]] as const) {
    for(let i=0;i<6;i++){
      const x=i*70, next=x+70;
      put(`${side===0?'Upper':'Lower'} frieze · ${i+1}`,`M${x} ${y}H${next}V${y+step}Q${x+20} ${y+step+7} ${x} ${y+step}Z`,i%2===0?dark:leaf,'Hammered',66);
      if(i%2===0)put('Amber bud',`M${x+22} ${y+12}Q${x+34} ${y+3} ${x+48} ${y+11}Q${x+34} ${y+22} ${x+22} ${y+12}Z`,i%3===0?ivory:amber,'Cathedral',82);
    }
  }
}

function feather(put:Add,index:number, start:Point, control:Point, end:Point, spread:number) {
  const curve = (t:number) => {
    const u=1-t;
    const x=u*u*start[0]+2*u*t*control[0]+t*t*end[0], y=u*u*start[1]+2*u*t*control[1]+t*t*end[1];
    const dx=u*(control[0]-start[0])+t*(end[0]-control[0]),dy=u*(control[1]-start[1])+t*(end[1]-control[1]);
    return {x,y,nx:-dy/Math.hypot(dx,dy),ny:dx/Math.hypot(dx,dy),rot:Math.atan2(dy,dx)*180/Math.PI};
  };
  const border=(t:number,d:number):Point=>{
    const v=curve(t);
    const w=spread*Math.pow(Math.sin(Math.PI*t),.78)*(t*.62+.47);
    return [v.x+v.nx*w*d,v.y+v.ny*w*d];
  };
  const cut=(a:number,b:number,side:number)=>{
    const start=border(a,side),end=border(b,side);
    const tangent=(t:number):Point=>{
      const lo=Math.max(0,t-.005),hi=Math.min(1,t+.005);
      const u=border(lo,side),v=border(hi,side);
      return [(v[0]-u[0])/(hi-lo),(v[1]-u[1])/(hi-lo)];
    };
    const u=tangent(a),v=tangent(b),dt=(b-a)/3;
    return [p([start[0]+u[0]*dt,start[1]+u[1]*dt]),p([end[0]-v[0]*dt,end[1]-v[1]*dt]),p(end)].join(' ');
  };
  const colors=['#135e46','#087965','#258b87','#778e39','#ad873f','#299e8b','#215367','#667e36'];
  for(const [from,to,offset] of [[.06,.40,0],[.40,.73,3],[.73,1,1]] as const) {
    put(`Tail feather ${index+1}`,`M${p(border(from,1))}C${cut(from,to,1)}L${p(border(to,-1))}C${cut(to,from,-1)}Z`,colors[(index+offset)%colors.length]!,'Opalescent',78);
  }
  const point=curve(.81);
  const matrix=elm(point.x,point.y,1,point.rot);
  put('Feather eye · gold', 'M-19 0C-12 -17 10 -16 20 -1C13 13 -8 16 -19 0Z','#ddaa4c','Hammered',80,matrix);
  put('Feather eye · turquoise','M-12 0C-7 -10 8 -11 14 -1C9 10 -5 11 -12 0Z',index%2?'#2d8e94':'#36a08c','Cathedral',88,matrix);
  put('Feather eye · sapphire','M-5 1C-5 -7 7 -6 9 -1C7 6 0 8 -5 1Z','#173565','Cathedral',88,matrix);
}

const peacock=panel('peacock','The Peacock','Sapphire plumage and a sweeping fan of emerald, amber and turquoise.',put=>{
  field(put,['#d5b97c','#cdb185','#e0cb9a','#a7aa82','#cfac6b','#b7ac76']);
  const tail: readonly [Point,Point,Point,number][] = [
    [[275,239],[156,176],[69,59],40], [[269,258],[160,217],[49,131],44],
    [[269,273],[163,262],[49,221],46], [[267,291],[147,293],[62,320],46],
    [[275,303],[190,350],[103,408],41], [[278,316],[211,395],[160,478],42],
    [[291,317],[265,418],[228,505],41], [[307,321],[303,412],[304,507],37],
    [[317,314],[354,397],[378,484],41],
  ];
  tail.forEach(([a,b,c,width],i)=>feather(put,i,a,b,c,width));
  put('Perch','M184 370C253 345 307 369 393 333L397 351C301 387 259 363 190 388Z','#785444','Rippled',60);
  put('Body','M266 293C247 269 267 236 283 218C296 200 300 181 293 163C287 146 297 136 314 138C334 140 342 159 330 173C313 188 319 204 320 226C321 247 354 262 345 289C337 322 288 344 266 293Z','#235875','Opalescent',81);
  put('Breast','M319 219C319 245 353 258 345 289C340 312 316 330 293 322C319 299 326 274 315 254C309 239 310 228 319 219Z','#2e8585','Rippled',88);
  put('Neck','M294 161C314 161 325 169 330 173C312 191 319 207 320 223C317 235 311 243 303 249C293 235 280 230 283 218C296 200 300 179 294 161Z','#315d9c','Cathedral',90);
  put('Wing · upper','M270 253C288 237 311 247 323 265C315 280 284 286 255 290C255 277 260 264 270 253Z','#478b77','Hammered',78);
  put('Wing · middle','M255 290C289 285 309 274 325 266C319 293 292 310 266 310C260 301 256 298 255 290Z','#625c90','Opalescent',80);
  put('Wing · lower','M265 309C296 303 316 287 325 270C323 300 298 318 278 322Z','#315d70','Rippled',77);
  put('Crown','M293 161C286 147 296 137 313 139C332 139 345 155 331 173C321 168 307 164 293 161Z','#286c80','Cathedral',90);
  put('Face marking','M309 150Q324 141 335 155Q324 156 314 167Q308 162 309 150Z','#ebd6a1','Cathedral',86);
  put('Eye',oval(323,153,3.8,4.1),'#222b36','Hammered',62);
  put('Beak','M333 152L354 161L334 166Q330 161 333 152Z','#c4974f','Cathedral',77);
  for(let i=0;i<4;i++){
    const x=292+i*8,y=116-Math.sin(i*.65)*13;
    put('Crest stem',`M${301+i*4} 140Q${x-4} ${y+14} ${x-1} ${y}L${x+2} ${y}Q${x-1} ${y+14} ${304+i*4} 140Z`,'#63705d','Cathedral',68);
    put('Crest jewel',oval(x,y,5,7),'#528b83','Hammered',82);
  }
  for(let i=0;i<2;i++){
    const x=300+i*22;
    put('Foot',`M${x} 317L${x+3} 353L${x+20} 350L${x+21} 354L${x-1} 360L${x-6} 319Z`,'#ba9b69','Rippled',73);
  }
  put('Perch leaf','M370 348C354 337 361 319 389 305C387 326 385 340 370 348Z','#707b4e','Opalescent',77);
  frame(put,['#3d6155','#52663d','#bd9449','#e4c78a']);
});

function plantLeaf(put:Add,name:string, x:number,y:number,tx:number,ty:number,bend:number,color:string,light:string) {
  const dx=tx-x, dy=ty-y;
  const spine=`C${x+dx*.32+bend} ${y+dy*.40} ${tx+bend*.23} ${ty-dy*.20} ${tx} ${ty}`;
  put(name,`M${x} ${y}${spine}C${tx+bend*.86} ${ty-dy*.19} ${x+dx*.35+bend+30} ${y+dy*.43} ${x} ${y}Z`,color,'Rippled',75);
  put(`${name} · vein`,`M${x} ${y}C${x+dx*.33+bend*.17-15} ${y+dy*.43} ${tx+bend*.11-16} ${ty-dy*.12} ${tx} ${ty}C${tx+bend*.23} ${ty-dy*.20} ${x+dx*.32+bend} ${y+dy*.40} ${x} ${y}Z`,light,'Cathedral',81);
}
function iris(put:Add,x:number,y:number,s:number,angle:number,shade:number){
  const at=elm(x,y,s,angle);
  const blues=['#60418d','#244b91','#456bc4','#ad8dcc','#323b83','#7759ab'];
  const pieces: readonly [string,string][]=[
    ['Upright petal','M0 11C-28 3 -23 -40 -6 -66C10 -81 26 -68 25 -45C25 -18 13 -5 0 11Z'],
    ['Upright fold','M-3 -21C-12 -35 -6 -59 5 -72C21 -70 26 -59 24 -43C19 -34 9 -28 -3 -21Z'],
    ['Side standard','M-4 7C-21 -10 -63 -20 -63 -47C-40 -52 -13 -50 2 -20Z'],
    ['Side standard fold','M-61 -46C-40 -45 -23 -29 -14 -13Q-50 -21 -61 -46Z'],
    ['Far standard','M3 9C8 -16 38 -51 60 -49C66 -33 42 -10 3 9Z'],
    ['Left fall','M-3 3C-25 -9 -52 -1 -64 16C-79 39 -71 57 -53 54C-35 50 -34 26 -20 17Q-8 12 -3 3Z'],
    ['Left fall rim','M-64 23C-53 34 -43 30 -28 18C-37 33 -39 48 -54 45C-62 43 -67 34 -64 23Z'],
    ['Right fall','M3 3C27 -9 53 -2 65 15C86 42 65 59 50 50C38 44 40 29 24 20Q11 14 3 3Z'],
    ['Right fall rim','M33 19C45 30 55 27 66 22C66 43 50 50 37 34Z'],
    ['Central fall','M-10 5C-3 -8 8 -7 19 6C11 25 25 46 8 61C-4 69 -21 54 -17 34Z'],
    ['Beard','M-6 7Q5 -1 13 7Q6 16 6 36Q-5 30 -6 7Z'],
  ];
  pieces.forEach(([name,d],i)=>put(`Iris ${name.toLowerCase()}`,d,i===10?'#d8b15c':blues[(i+shade)%blues.length]!,i%3===0?'Rippled':'Opalescent',i===10?83:79,at));
}
const irises=panel('irises','Blue Irises','Blue and violet petals rise through curving leaves against honey-coloured glass.', put=>{
  field(put,['#ead29a','#debf77','#ebd9aa','#d9be8c','#e4cb98','#b4ac74']);
  plantLeaf(put,'Iris stalk',147,532,125,179,34,'#496950','#718b52');
  plantLeaf(put,'Iris stalk',199,536,239,130,-16,'#3e6657','#738e65');
  plantLeaf(put,'Iris stalk',275,541,302,244,28,'#4c7049','#8b9555');
  for(const [x,y,tx,ty,b] of [[101,531,52,365,-43],[170,529,57,263,42],[201,537,143,291,-37],[217,538,174,257,40],[243,540,313,308,-30],[269,542,364,333,56],[289,541,330,183,-15],[191,534,107,401,42]] as const)
    plantLeaf(put,'Sword leaf',x,y,tx,ty,b,'#437460','#7c9a67');
  iris(put,128,203,.93,-14,0);iris(put,237,131,1.08,11,2);iris(put,306,269,1,17,1);
  put('Closed iris bud','M333 201Q308 186 319 154Q339 151 343 174Z','#5d5891','Opalescent',82);
  put('Bud sheath','M332 204C341 188 346 171 339 159Q357 178 347 197Z','#679470','Rippled',80);
  frame(put,['#58644e','#736648','#aa894a','#e9cf83']);
});

function wing(put:Add, left:boolean, hind:boolean) {
  const scale=left?-1:1;
  const top: Point[]=hind?[[7,7],[37,18],[77,28],[116,25],[144,5]]:[[7,-2],[36,-22],[77,-48],[129,-75],[160,-66]];
  const bottom: Point[]=hind?[[7,7],[39,44],[83,59],[125,39],[144,5]]:[[7,-2],[42,-4],[85,-17],[140,-48],[160,-66]];
  const P=(station:number,fraction:number):Point=>{
    const [xa,ya]=top[station]!, [xb,yb]=bottom[station]!;
    return [214+scale*(xa+(xb-xa)*fraction),222+ya+(yb-ya)*fraction+(left?5*(station/4):0)];
  };
  function join(a:Point,b:Point,curve:number) {
    return `Q${(a[0]+b[0])/2} ${(a[1]+b[1])/2+curve} ${p(b)}`;
  }
  const colors=['#a1beab','#b8cdb5','#c6d6c3','#a0beb3','#c8cfad','#a3c4c0','#8fb6b5','#bed4c4'];
  for(let s=0;s<4;s++)for(let r=0;r<2;r++) {
    const a=P(s,r/2),b=P(s+1,r/2),c=P(s+1,(r+1)/2),d=P(s,(r+1)/2);
    put(`${hind?'Hindwing':'Forewing'} vein · ${(left?8:0)+s*2+r+1}`,`M${p(a)}${join(a,b,-4)}${join(b,c,1)}${join(c,d,-4)}${join(d,a,1)}Z`,
      colors[(s*3+r+(hind?2:0)+(left?1:0))%colors.length]!,r===1?'Rippled':'Cathedral',93);
  }
  const tip=P(3,.19);
  put('Amber wing spot',oval(tip[0],tip[1],5,3.5),'#d0a260','Cathedral',92);
}

function lily(put:Add,x:number,y:number,size:number){
  const at=elm(x,y,size);
  put('Lily pad','M-5 1C-21 -14 -72 -17 -70 8C-59 32 -16 29 6 15Z','#4a8374','Rippled',74,at);
  put('Lily pad','M-5 2C19 -24 74 -14 69 11C60 28 20 30 3 16Z','#6e9568','Rippled',75,at);
  const petals=[
    'M0 14C-29 17 -34 6 -39 -16C-17 -12 -8 1 0 14Z','M0 14C-16 5 -23 -8 -20 -26C-3 -14 2 0 0 14Z',
    'M-1 14C-6 0 -7 -12 2 -32C15 -16 17 2 -1 14Z','M2 14C10 -4 23 -18 34 -22C34 -5 21 9 2 14Z',
    'M1 14C9 4 25 -5 45 -6C36 15 18 18 1 14Z','M-16 10Q1 -2 17 10Q5 21 -16 10Z',
  ];
  const color=['#c69fb0','#d3b5bf','#dde0ca','#e0cbc9','#b999a9','#d3a656'];
  petals.forEach((d,i)=>put('Water lily petal',d,color[i]!,'Opalescent',84,at));
}
const dragonfly=panel('dragonfly','The Dragonfly','Veined wings, green lily pads and amber light across the pond.',put=>{
  field(put,['#dbca94','#cbd5b3','#a9c5b2','#8eb5a5','#73a999','#76b2ac','#92bcb0','#448d93'],true);
  for(let i=0;i<3;i++) {
    const y=353+i*52;
    for(let j=0;j<2;j++){
      const x=22+j*188;
      put('Pond ripple',`M${x} ${y}C${x+62} ${y-15} ${x+96} ${y+17} ${x+188} ${y-4}C${x+113} ${y+31} ${x+52} ${y-1} ${x} ${y+15}Z`,
        ['#6c9e8d','#91bca5','#b4bf8e','#5e9f9e','#90ab99'][(i+j*2)%5]!,'Rippled',85);
    }
  }
  for(const [x,y,tx,ty,b] of [[51,535,52,279,-22],[43,528,28,349,17],[364,531,357,319,-14],[392,536,375,297,24]] as const)
    plantLeaf(put,'Pond reed',x,y,tx,ty,b,'#507b62','#6f9171');
  lily(put,113,407,.92);lily(put,290,469,1.03);
  wing(put,true,true);wing(put,false,true);wing(put,true,false);wing(put,false,false);
  for(let i=0;i<8;i++){
    const x=214-Math.sin(i*.27)*16, y=252+i*12, w=11-i*.8;
    put('Abdomen segment',`M${x-w} ${y}Q${x} ${y-6} ${x+w} ${y}L${x+w-1} ${y+11}Q${x} ${y+15} ${x-w+1} ${y+11}Z`,
      i%2?'#315f69':'#2e827b','Hammered',80);
  }
  put('Thorax','M197 225Q213 200 230 225L224 252Q212 263 200 251Z','#406f72','Opalescent',87);
  put('Thorax gleam','M207 220Q212 212 217 217Q223 230 215 249L207 249Z','#8eb692','Rippled',82);
  put('Dragonfly head',oval(213,209,18,13),'#557b71','Hammered',83);
  put('Compound eye',oval(200,206,8,8),'#333f61','Hammered',82);
  put('Compound eye',oval(226,206,8,8),'#333f61','Hammered',82);
  frame(put,['#41605c','#5b795a','#ba9455','#e3c88a']);
});

export const designs = [peacock,irises,dragonfly] as const;
