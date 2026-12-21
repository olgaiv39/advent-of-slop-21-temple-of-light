import './style.css';
import { designs, H, W, materials, type Glass, type Material } from './designs';
import { clamp, glassMarkup, pieceMarkup, rebuildOptics } from './glass';
import { defaultPiece, getCollection, palettes, storeCollection, type Edits } from './collection';
import { moments, projectFloor, room, sunlight, timeText } from './light';
import { makePrint } from './print';

const state=getCollection();
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const esc=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const design=()=>designs[state.design]!;
const entry=()=>state.entries[state.design]!;
const getPiece=(i:number)=>defaultPiece(design(),i,entry().edits);
const history=designs.map(()=>({undo:[] as Edits[],redo:[] as Edits[]}));
let selected=0, palette=1, brush='#26766d', sampling=false;
let mode:'opening'|'editing'|'exhibit'='opening';
let source:HTMLCanvasElement;
let opticsDirty=true;
let frame=0, animation=0, cycle=false, lastCycle=0;
let editStart:Edits|undefined;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const button=(id:string,label:string,attrs='')=>`<button type="button" id="${id}" ${attrs}>${label}</button>`;

$('app').innerHTML=`
<header class="mast"><a href="./" class="brand"><i aria-hidden="true">◇</i> THE STAINED GLASS ATELIER</a>
  <div class="mast-tools">${button('exhibit','Exhibition','class="edit-only"')}${button('exit','Return to editing','class="exhibit-only"')}${button('fullscreen','Fullscreen','class="exhibit-only"')}</div>
</header>
<section class="scene" id="scene" aria-label="Stained-glass studio">
  <div class="world" id="world">
    <div class="photograph"></div><div class="ambient" id="ambient"></div>
    <canvas id="floor-light" width="1254" height="706" aria-label="Perspective projection of the current glass onto the floor"></canvas>
    <svg id="window" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Editable stained glass" tabindex="-1"></svg>
    <div class="dust" aria-hidden="true">${Array.from({length:13},(_,i)=>`<i style="--dx:${42+(i*19)%34}%;--dy:${36+(i*11)%42}%;--delay:${-i*.83}s;--duration:${9+(i*3)%11}s"></i>`).join('')}</div>
  </div>
  <div class="opening-copy">
    <p class="eyebrow">Brussels · 1905</p>
    <h1>Temple<br>of Light</h1>
    <p class="subtitle">The Stained Glass Atelier</p>
    <p class="intro">Choose the glass. Follow the daylight.</p>
    ${button('enter','Enter the atelier <span aria-hidden="true">↗</span>','class="primary"')}
  </div>
  <div class="view-tools edit-only"><span id="zoom-value">100%</span>${button('minus','−','aria-label="Zoom out"')}${button('plus','+','aria-label="Zoom in"')}${button('fit','Fit','aria-label="Reset zoom and pan"')}</div>
  <div class="exhibit-note exhibit-only"><p id="exhibit-title"></p><span id="exhibit-time"></span>${button('exhibit-cycle','Cycle daylight','aria-pressed="false"')}</div>
</section>
<section class="workbench edit-only" aria-label="Glass workbench">
  <div class="bench-tools">
    <div class="bench-group">
      <label class="eyebrow" for="design">Collection</label>
      <select id="design">${designs.map((d,i)=>`<option value="${i}">${d.title}</option>`).join('')}</select>
      <p class="design-detail" id="design-detail"></p>
      <div class="small-actions">${button('undo','Undo')}${button('redo','Redo')}${button('original','Restore original')}${button('blank','Start uncoloured')}</div>
    </div>
    <div class="bench-group">
      <div class="group-top"><label class="eyebrow" for="palette">Glass samples</label>
      <select id="palette">${palettes.map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}</select></div>
      <div class="swatches" id="swatches"></div>
      <div class="small-actions ink-tools"><label class="custom" for="custom"><input type="color" id="custom" aria-label="Custom glass colour"> Custom</label>
        ${button('eyedropper','Eyedropper','aria-pressed="false"')}${button('apply','Apply colour')}</div>
      <p id="sample-hint" class="hint" role="status"></p>
    </div>
    <div class="bench-group">
      <div class="group-top"><span class="eyebrow">Selected fragment</span><div class="small-actions fragment-nav">
        ${button('previous','←','aria-label="Previous glass fragment"')}${button('next','→','aria-label="Next glass fragment"')}</div></div>
      <p class="piece-name" id="piece-name" aria-live="polite"></p>
      <label class="sr-only" for="material">Glass material</label><select id="material">${materials.map(m=>`<option value="${m}">${m} glass</option>`).join('')}</select>
      <div class="range-label"><label for="transmission">Transparency</label><output id="transmission-value" for="transmission"></output></div>
      <input id="transmission" type="range" min="10" max="100">
    </div>
    <div class="bench-group sun-group">
      <div class="group-top"><label class="eyebrow" for="hour">Daylight</label><output id="time" for="hour"></output></div>
      <input id="hour" type="range" min="6" max="20" step=".05" aria-label="Time of day">
      <div class="small-actions times">${moments.map(([name,value])=>`<button type="button" data-hour="${value}">${name}</button>`).join('')}</div>
      <div class="small-actions">${button('cycle','Cycle daylight','aria-pressed="false"')}${button('print','Save & export','class="outline-accent"')}</div>
    </div>
  </div>
</section>
<dialog id="print-dialog" aria-labelledby="print-title"><form method="dialog">${button('close-print','×','aria-label="Close export"')}</form>
  <p class="eyebrow">Personal collection</p><h2 id="print-title">Exhibition print</h2>
  <label for="title">Artwork title</label><input id="title" maxlength="54" type="text">
  <label for="signature">Artist signature <span>Optional</span></label><input id="signature" maxlength="48" type="text">
  <div class="small-actions">${button('flat-export','Download artwork PNG')}${button('framed-export','Download framed print','class="primary"')}</div>
  <p id="export-status" class="hint" role="status">Edits are saved on this device.</p>
</dialog>`;

const windowSvg=document.getElementById('window') as unknown as SVGSVGElement;
const scene=$('scene'), world=$('world'), floor=$<HTMLCanvasElement>('floor-light');
const printDialog=$<HTMLDialogElement>('print-dialog');
const hourInput=$<HTMLInputElement>('hour');
const custom=$<HTMLInputElement>('custom');
const material=$<HTMLSelectElement>('material');
const transparency=$<HTMLInputElement>('transmission');
const selection=()=>windowSvg.querySelector<SVGGElement>(`[data-piece="${selected}"]`);
const setText=(id:string,value:string)=>{$(id).textContent=value;};
const save=()=>storeCollection(state);
function drawWindow(){
  windowSvg.innerHTML=glassMarkup(design(),getPiece,true);
  opticsDirty=true;
  updateSelection();
  scheduleLight();
}
function updatePiece(i:number){
  const piece=windowSvg.querySelector(`[data-piece="${i}"]`);
  if(piece)piece.innerHTML=pieceMarkup(design().pieces[i]!,getPiece(i));
  opticsDirty=true;
  scheduleLight();
}
function scheduleLight(){
  if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    if(opticsDirty){source=rebuildOptics(design(),getPiece);opticsDirty=false;}
    const light=sunlight(state.hour);
    const glowX=clamp(54-light.shift*.076,18,80);
    $('ambient').style.background=`radial-gradient(ellipse at ${glowX}% 64%,rgba(247,186,100,${light.warmth*light.intensity*.27}),transparent 71%),
      rgba(${state.hour>18.35?'26,37,61':'54,49,45'},${(.09+(1-light.intensity)*.39).toFixed(3)})`;
    windowSvg.style.filter=`brightness(${.78+light.intensity*.36}) saturate(${.94+light.warmth*.19}) sepia(${light.warmth*.12})`;
    projectFloor(floor,source,light);
    const stamp=timeText(state.hour);
    setText('time',stamp);setText('exhibit-time',stamp);
    hourInput.setAttribute('aria-valuetext',stamp);
    hourInput.value=String(state.hour);
    for(const node of document.querySelectorAll<HTMLButtonElement>('[data-hour]'))
      node.setAttribute('aria-pressed',String(Math.abs(Number(node.dataset.hour)-state.hour)<.051));
  });
}
function updateSelection(){
  windowSvg.querySelector('.selected')?.classList.remove('selected');
  selection()?.classList.add('selected');
  const g=getPiece(selected);
  setText('piece-name',`${design().pieces[selected]!.name} · ${selected+1}/${design().pieces.length}`);
  material.value=g.material;
  transparency.value=String(g.transmission);
  setText('transmission-value',`${g.transmission}%`);
  const ledger=history[state.design]!;
  $<HTMLButtonElement>('undo').disabled=ledger.undo.length===0;
  $<HTMLButtonElement>('redo').disabled=ledger.redo.length===0;
}
function updatePalette(){
  $<HTMLSelectElement>('palette').value=String(palette);
  $('swatches').innerHTML=palettes[palette]![1].map((c,i)=>`<button type="button" style="--glass:${c}" data-colour="${c}" aria-label="Glass sample ${i+1}, ${c}" aria-pressed="${c===brush}" title="${c}"></button>`).join('');
  custom.value=brush;
}
function pick(index:number){
  if(sampling){
    brush=getPiece(index).color;
    sampling=false;
    $('eyedropper').setAttribute('aria-pressed','false');
    setText('sample-hint','Colour sampled. Apply it to the selected fragment.');
    updatePalette();
    return;
  }
  selected=index;
  updateSelection();
}
function record(before:Edits){
  const book=history[state.design]!;
  book.undo.push(before);
  if(book.undo.length>40)book.undo.shift();
  book.redo.length=0;
}
function replaceEdits(next:Edits){
  record(entry().edits);
  entry().edits=next;
  save();
  drawWindow();
}
function changeGlass(partial:Partial<Glass>,recordEdit=true){
  const current=getPiece(selected);
  const next={...current,...partial};
  if(next.color===current.color&&next.material===current.material&&next.transmission===current.transmission)return;
  if(recordEdit)record(entry().edits);
  entry().edits={...entry().edits,[selected]:next};
  save();updatePiece(selected);updateSelection();
}
function applyHistory(back:boolean){
  const book=history[state.design]!;
  const from=back?book.undo:book.redo,to=back?book.redo:book.undo;
  const previous=from.pop();
  if(!previous)return;
  to.push(entry().edits);
  entry().edits=previous;
  save();drawWindow();
}
function chooseDesign(index:number){
  state.design=index;
  selected=0;
  sampling=false;
  $('eyedropper').setAttribute('aria-pressed','false');
  setText('sample-hint','');
  $<HTMLSelectElement>('design').value=String(index);
  setText('design-detail',design().detail);
  setText('exhibit-title',entry().title||design().title);
  save();drawWindow();
}

let zoom=1, left=0, top=0, scale=1, baseScale=1, panX=0,panY=0;
function layout(){
  const w=scene.clientWidth,h=scene.clientHeight;
  baseScale=Math.max(w/room.width,h/room.height);
  scale=baseScale*zoom;
  const activeCenter=mode==='opening'&&w>700?room.width*.5:(room.pane.x+room.pane.width/2);
  const x=w/2-activeCenter*scale;
  const y=zoom>1 ? h/2-(room.pane.y+room.pane.height/2)*scale : (h-room.height*scale)*(mode==='opening'?.5:.84);
  left=clamp(x+panX,w-room.width*scale,0);
  top=clamp(y+panY,h-room.height*scale,0);
  world.style.transform=`translate(${left}px,${top}px) scale(${scale})`;
  scene.dataset.zoomed=String(zoom>1);
  setText('zoom-value',Math.round(zoom*100)+'%');
  $<HTMLButtonElement>('minus').disabled=zoom<=1;
  $<HTMLButtonElement>('plus').disabled=zoom>=3.3;
}
function setZoom(next:number, x?:number,y?:number){
  const rect=scene.getBoundingClientRect();
  const sx=x===undefined ? rect.width/2 : x-rect.left, sy=y===undefined ? rect.height*.48 : y-rect.top;
  const localX=(sx-left)/scale,localY=(sy-top)/scale;
  const adjusted=clamp(next,1,3.3);
  const future=baseScale*adjusted;
  zoom=adjusted;
  panX=0;panY=0;
  layout();
  if(zoom>1){panX=sx-localX*future-left;panY=sy-localY*future-top;layout();}
}
const pointers=new Map<number,{x:number;y:number}>();
let startPiece:number|undefined, pan=false, changed=false, lastDistance=0, originX=0,originY=0;
scene.addEventListener('pointerdown',event=>{
  if(mode!=='editing'||event.button!==0||(event.target as Element).closest('button'))return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pointers.size===1){
    const target=(event.target as Element).closest<SVGGElement>('[data-piece]');
    startPiece=target?Number(target.dataset.piece):undefined;
    originX=event.clientX;originY=event.clientY;
    pan=zoom>1;changed=false;lastDistance=0;
  } else {changed=true;}
  scene.setPointerCapture(event.pointerId);
});
scene.addEventListener('pointermove',event=>{
  const before=pointers.get(event.pointerId);
  if(!before)return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pointers.size===2){
    const [a,b]=[...pointers.values()] as [{x:number;y:number},{x:number;y:number}];
    const distance=Math.hypot(a.x-b.x,a.y-b.y);
    if(lastDistance>8)setZoom(zoom*distance/lastDistance,(a.x+b.x)/2,(a.y+b.y)/2);
    lastDistance=distance;
    changed=true;
  } else if(pan&&Math.hypot(event.clientX-originX,event.clientY-originY)>4){
    changed=true;
    const oldLeft=left,oldTop=top;
    panX+=event.clientX-before.x;panY+=event.clientY-before.y;
    layout();
    panX+=left-oldLeft-(event.clientX-before.x);
    panY+=top-oldTop-(event.clientY-before.y);
  }
});
function pointerEnd(event:PointerEvent){
  if(!pointers.delete(event.pointerId))return;
  if(pointers.size===0&&event.type==='pointerup'&&!changed&&startPiece!==undefined&&Math.hypot(event.clientX-originX,event.clientY-originY)<9)pick(startPiece);
  lastDistance=0;
}
scene.addEventListener('pointerup',pointerEnd);
scene.addEventListener('pointercancel',pointerEnd);
scene.addEventListener('wheel',event=>{
  if(mode!=='editing'||!(event.ctrlKey||event.metaKey))return;
  event.preventDefault();
  setZoom(zoom*Math.exp(-event.deltaY*.004),event.clientX,event.clientY);
},{passive:false});
windowSvg.addEventListener('keydown',event=>{
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();
    cyclePiece(event.key==='ArrowRight'?1:-1);
  }
});

function setMode(next:typeof mode,focus=true){
  mode=next;
  document.body.dataset.mode=mode;
  windowSvg.setAttribute('tabindex',next==='editing'?'0':'-1');
  windowSvg.setAttribute('aria-label',next==='editing'?'Editable stained glass. Use left and right arrow keys to select fragments.':'Stained glass artwork');
  zoom=1;panX=0;panY=0;layout();
  setText('exhibit-title',entry().title||design().title);
  if(focus){
    window.scrollTo(0,0);
    if(next==='exhibit')$('exit').focus();
    if(next==='editing')windowSvg.focus({preventScroll:true});
  }
}
function cyclePiece(by:number){
  const count=design().pieces.length;
  pick((selected+by+count)%count);
}
function tick(now:number){
  if(!cycle)return;
  if(!document.hidden&&lastCycle&&now-lastCycle>80){
    state.hour=6+((state.hour-6+(now-lastCycle)*.000102)%14);
    lastCycle=now;scheduleLight();
  } else if(!lastCycle||document.hidden)lastCycle=now;
  animation=requestAnimationFrame(tick);
}
function toggleCycle(next=!cycle){
  cycle=next;
  lastCycle=0;
  for(const id of ['cycle','exhibit-cycle']){
    $(id).setAttribute('aria-pressed',String(cycle));
    setText(id,cycle?'Pause daylight':'Cycle daylight');
  }
  cancelAnimationFrame(animation);
  if(cycle)animation=requestAnimationFrame(tick);else save();
}
function setHour(hour:number){
  if(cycle)toggleCycle(false);
  state.hour=clamp(hour,6,20);
  save();scheduleLight();
}
function exportDialog(){
  $<HTMLInputElement>('title').value=entry().title;
  $<HTMLInputElement>('title').placeholder=design().title;
  $<HTMLInputElement>('signature').value=entry().signature;
  setText('export-status','Edits are saved on this device.');
  printDialog.showModal();
}
async function download(framed:boolean){
  const active=$<HTMLButtonElement>(framed?'framed-export':'flat-export');
  active.disabled=true;
  setText('export-status','Preparing your PNG…');
  try {
    const blob=await makePrint(design(),getPiece,entry().title,entry().signature,framed);
    const url=URL.createObjectURL(blob);
    const anchor=Object.assign(document.createElement('a'),{href:url,download:design().id+(framed?'-exhibition-print.png':'.png')});
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),20000);
    setText('export-status','PNG ready.');
  } catch {setText('export-status','The PNG could not be prepared. Please try again.');}
  finally {active.disabled=false;}
}

$('app').addEventListener('click',event=>{
  const hit=(event.target as Element).closest<HTMLButtonElement>('button');
  if(!hit)return;
  if(hit.dataset.colour){brush=hit.dataset.colour;changeGlass({color:brush});updatePalette();return;}
  if(hit.dataset.hour){setHour(Number(hit.dataset.hour));return;}
  switch(hit.id){
    case 'enter':setMode('editing');break;
    case 'exhibit':setMode('exhibit');break;
    case 'exit':if(document.fullscreenElement)void document.exitFullscreen().catch(()=>undefined);setMode('editing');break;
    case 'fullscreen':
      if(document.fullscreenElement)void document.exitFullscreen().catch(()=>undefined);
      else void document.documentElement.requestFullscreen?.().catch(()=>setText('fullscreen','Fullscreen unavailable'));
      break;
    case 'plus':setZoom(zoom+.35);break;
    case 'minus':setZoom(zoom-.35);break;
    case 'fit':setZoom(1);break;
    case 'previous':cyclePiece(-1);break;
    case 'next':cyclePiece(1);break;
    case 'undo':applyHistory(true);break;
    case 'redo':applyHistory(false);break;
    case 'original':replaceEdits({});break;
    case 'blank':replaceEdits(Object.fromEntries(design().pieces.map((p,i)=>[i,{...p.glass,color:'#d4d0b8',transmission:88}])));break;
    case 'eyedropper':
      sampling=!sampling;
      hit.setAttribute('aria-pressed',String(sampling));
      setText('sample-hint',sampling?'Select the fragment you want to sample.':'');
      break;
    case 'apply':changeGlass({color:brush});setText('sample-hint','');break;
    case 'cycle':case 'exhibit-cycle':toggleCycle();break;
    case 'print':exportDialog();break;
    case 'close-print':printDialog.close();break;
    case 'flat-export':void download(false);break;
    case 'framed-export':void download(true);break;
  }
});
$('app').addEventListener('input',event=>{
  const control=event.target as HTMLInputElement;
  if(control.id==='hour')setHour(Number(control.value));
  if(control.id==='transmission'){
    editStart??=entry().edits;
    changeGlass({transmission:Number(control.value)},false);
  }
  if(control.id==='title'||control.id==='signature'){
    entry()[control.id]=control.value;
    setText('export-status',save()?'Edits are saved on this device.':'Storage is unavailable. You can still download your print.');
  }
});
$('app').addEventListener('change',event=>{
  const control=event.target as HTMLInputElement;
  if(control.id==='design')chooseDesign(Number(control.value));
  if(control.id==='palette'){palette=Number(control.value);updatePalette();}
  if(control.id==='material')changeGlass({material:control.value as Material});
  if(control.id==='custom'){brush=control.value;changeGlass({color:brush});updatePalette();}
  if(control.id==='transmission'&&editStart){
    if(editStart!==entry().edits)record(editStart);
    editStart=undefined;
    updateSelection();
  }
});
window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&mode==='exhibit'&&!document.fullscreenElement)setMode('editing');
});
document.addEventListener('visibilitychange',()=>{lastCycle=0;});
document.addEventListener('fullscreenchange',()=>setText('fullscreen',document.fullscreenElement?'Leave fullscreen':'Fullscreen'));
new ResizeObserver(layout).observe(scene);
chooseDesign(state.design);
updatePalette();
setMode('opening',false);
if(reduced.matches)document.body.classList.add('still');
