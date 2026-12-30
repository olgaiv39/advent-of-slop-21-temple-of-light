import assert from 'node:assert/strict';
import test from 'node:test';
import { designs, H, W, materials } from '../src/designs.ts';
import { getCollection, defaultPiece, storeCollection } from '../src/collection.ts';
import { moments, projectFloor, room, sunlight, timeText } from '../src/light.ts';
import { projectedColor, rgb, visibleColor } from '../src/optics.ts';

const sliderHours=Array.from({length:281},(_,i)=>(120+i)/20);
// Reference samples express elevation as a cosine centered at solar noon.
const lightFixtures=[
  [6.6,.303638094802703,.815516033231499,-235.95,199.328077064081],
  [9.4,.784676466465562,.193450700365917,-126.75,113.576352056023],
  [13,1,.191249764752108,13.65,66],
  [17.4,.678941390752318,.887815914411145,185.25,135.161864856376],
  [19.75,.206734712443822,.333889995146314,276.9,211.365151125472],
  [7.127,.422841442096925,.74307013472545,-215.397,181.467501903278],
  [12.649,.997934368554924,.190448102865387,-.039,66.4774458221738],
  [12.651,.997957838819274,.190450827740288,.039,66.4720231188068],
  [18.375,.519639253158165,.741048332197819,223.275,165.080283970004],
];
const extraHours=[6.001,...lightFixtures.slice(5).map(([hour])=>hour),19.999];
const close=(actual,expected,tolerance=1e-10)=>assert.ok(
  Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected} by more than ${tolerance}`,
);

test('authored presets and fractional samples match independent daylight values',()=>{
  assert.deepEqual(moments,[
    ['Sunrise',6.6],['Morning',9.4],['Noon',13],['Golden hour',17.4],['Twilight',19.75],
  ]);
  for(const [hour,intensity,warmth,shift,length] of lightFixtures){
    const light=sunlight(hour);
    close(light.intensity,intensity);close(light.warmth,warmth);
    close(light.shift,shift);close(light.length,length);
  }
  assert.ok(sunlight(6.7).warmth>sunlight(9.4).warmth);
  assert.ok(sunlight(17.5).warmth>sunlight(19.75).warmth);
  assert.ok(sunlight(12.649).shift<0&&sunlight(12.651).shift>0);
});

test('all 281 slider values have bounded and continuous daylight with a noon elevation peak',()=>{
  const domain=sliderHours.map(sunlight);
  const mid=140;
  close(domain[mid].intensity,1);close(domain[mid].length,66);
  for(const endpoint of [domain[0],domain.at(-1)]){
    // sin(pi) retains a tiny positive residue at the latest setting.
    close(endpoint.intensity,.1,2e-12);
    close(endpoint.length,220);
  }
  close(domain[0].shift,-259.35);close(domain.at(-1).shift,286.65);
  const warmth=domain.map(light=>light.warmth);
  assert.equal(sliderHours[warmth.indexOf(Math.max(...warmth))],17.5);
  assert.ok(Math.min(...warmth)>.19&&Math.min(...warmth)<.191);
  close(Math.max(...warmth),.89);
  domain.forEach((light,i)=>{
    const {intensity,length,shift}=light;
    assert.ok(Object.values(light).every(Number.isFinite));
    assert.ok(intensity>=.1&&intensity<=1&&length>=66&&length<=220);
    assert.ok(light.warmth>=.19&&light.warmth<=.89);
    close(intensity,domain[280-i].intensity,2e-12);
    close(length,domain[280-i].length);
    if(!i)return;
    const previous=domain[i-1];
    close(shift-previous.shift,1.95);
    assert.ok(Math.abs(light.warmth-previous.warmth)<.025);
    assert.ok(Math.abs(intensity-previous.intensity)<.04);
    assert.ok(Math.abs(length-previous.length)<1.75);
    assert.ok(i<=mid ? intensity>previous.intensity : intensity<previous.intensity);
    assert.ok(i<=mid ? length<previous.length : length>previous.length);
  });
});

test('clock rounds to minutes across half-minute and hour boundaries',()=>{
  sliderHours.forEach((value,i)=>{
    const minutes=360+i*3;
    assert.equal(timeText(value),`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`);
  });
  assert.deepEqual([6,6+29/3600,6+30/3600,6+59.49/60,6+59.5/60,9.999,12.649,18.375,20].map(timeText),
    ['06:00','06:00','06:01','06:59','07:00','10:00','12:39','18:23','20:00']);
});

function recordProjection(light,width,height){
  const composition={width:W,height:H};
  const calls=[];
  const context=Object.fromEntries(['setTransform','clearRect','save','transform','drawImage','restore']
    .map(name=>[name,(...args)=>calls.push([name,...args])]));
  const canvas={width,height,style:{},getContext(kind){assert.equal(kind,'2d');return context;}};
  projectFloor(canvas,composition,light);
  return {calls,canvas,composition};
}

test('all 70 strips cover the glass and follow an independently reconstructed floor quadrilateral',()=>{
  assert.deepEqual(room,{width:1672,height:941,pane:{x:580,y:147,width:700,height:416},floor:694});
  assert.deepEqual([W,H],[944,560]);
  let clippingCases=0;
  for(const hour of [...sliderHours,...extraHours]){
    const light=sunlight(hour);
    const {calls,canvas,composition}=recordProjection(light,1254,706);
    assert.deepEqual(calls.shift(),['setTransform',.75,0,0,706/941,0,0]);
    assert.deepEqual(calls.shift(),['clearRect',0,0,1672,941]);
    assert.equal(calls.length,70*4);
    const near=717,far=near+light.length;
    const midFar=930+1.48*light.shift, midNear=930+.5*light.shift;
    const farWidth=819,nearWidth=637;
    const farLeft=midFar-farWidth/2,nearLeft=midNear-nearWidth/2;
    const interp=(u,v,t)=>u*(1-t)+v*t;
    const left=t=>interp(farLeft,nearLeft,t);
    // Cross-ratio on the centerline fixes the vertical position between endpoints.
    function floorAt(t){
      if(t===1)return near;
      const ratio=t/(.81*(1-t));
      return (far+ratio*near)/(1+ratio);
    }
    let previous,clipped=false;
    for(let i=0;i<70;i++){
      const [save,transform,draw,restore]=calls.slice(4*i,4*i+4);
      assert.deepEqual(save,['save']);assert.deepEqual(restore,['restore']);
      const [op,a,b,c,d,e,f]=transform;
      const [image,source,sx,sy,sw,sh,dx,dy,dw,dh]=draw;
      assert.equal(op,'transform');assert.equal(image,'drawImage');assert.equal(source,composition);
      assert.ok([a,b,c,d,e,f,sx,sy,sw,sh,dx,dy,dw,dh].every(Number.isFinite));
      const t=i/70,next=(i+1)/70;
      assert.deepEqual([sx,sy,sw,dx,dy,dw,dh],[0,8*i,944,0,0,944,8.37]);
      close(sh,i===69?8:8.37);
      close(a*W,interp(farWidth,nearWidth,(i+.5)/70),1e-9);
      assert.equal(b,0);
      close(e,left(t),1e-9);close(e+c*8,left(next),1e-9);
      close(f,floorAt(t),1e-9);close(f+d*8,floorAt(next),1e-9);
      assert.ok(a>0&&d<0&&a*d<0&&f<=941&&f+d*dh>716);
      if(previous){
        close(previous.e+previous.c*8,e,1e-9);
        close(previous.f+previous.d*8,f,1e-9);
        assert.ok(previous.a>a&&previous.d<d);
        assert.ok(previous.sy+previous.sh>sy); // Overlap covers the seam.
        assert.ok(previous.f+previous.d*previous.dh<f);
      }
      clipped ||= Math.max(e,e+c*dh)+a*W>1672;
      if(i===0){close(f,far);close(e,farLeft);}
      if(i===69){
        close(f+d*8,near);close(e+c*8,nearLeft);
        close(sy+sh,H);
      }
      previous={a,c,d,e,f,sy,sh,dh};
    }
    const firstStripInset=(farWidth-nearWidth)/140;
    assert.equal(clipped,midFar+farWidth/2-firstStripInset>room.width);
    clippingCases+=Number(clipped);
    assert.ok(Number(canvas.style.opacity)>=.23&&Number(canvas.style.opacity)<=.78);
    assert.match(canvas.style.filter,/^blur\([\d.]+px\) sepia\([\d.]+\) saturate\(1\.52\)$/);
  }
  assert.ok(clippingCases>0&&clippingCases<sliderHours.length/2);
});

test('pixel scaling clears the room and preserves strip coordinates at desktop, mobile and double resolution',()=>{
  for(const hour of [6,9.4,13,17.4,19.75,20]){
    const light=sunlight(hour);
    const normal=recordProjection(light,1254,706);
    for(const [w,h] of [[1440,900],[390,844],[2508,1412]]){
      const resized=recordProjection(light,w,h);
      const [transform,...strips]=resized.calls;
      assert.deepEqual(transform,['setTransform',w/room.width,0,0,h/room.height,0,0]);
      close(w/transform[1],room.width);close(h/transform[4],room.height);
      assert.deepEqual(strips,normal.calls.slice(1));
      assert.deepEqual(resized.canvas.style,normal.canvas.style);
    }
  }
});

const colors=['#000000','#ffffff','#808080','#ff0000','#00ff00','#0000ff','#7a412e','#75b9e2'];
function channels(output){
  assert.match(output,/^rgb\(\d{1,3} \d{1,3} \d{1,3}\)$/);
  const result=output.slice(4,-1).split(' ').map(Number);
  assert.ok(result.every(v=>Number.isInteger(v)&&v>=0&&v<=255));
  return result;
}

test('all five materials and 91 transmission settings preserve channel bounds and monotonicity',()=>{
  assert.deepEqual(materials,['Cathedral','Frosted','Rippled','Opalescent','Hammered']);
  assert.deepEqual(rgb('#75B9E2'),[117,185,226]);
  for(const material of materials)for(const color of colors){
    let before,visibleBefore;
    for(const transmission of [10,10.125,10.5,...Array.from({length:90},(_,i)=>11+i)]){
      const glass={material,color,transmission};
      const projected=channels(projectedColor(glass)), visible=channels(visibleColor(glass));
      if(before){
        assert.ok(projected.every((current,i)=>current>=before[i]));
        rgb(color).forEach((input,i)=>{
          const warm=[235,221,183][i];
          assert.ok(Math.abs(visible[i]-input)<=Math.abs(visibleBefore[i]-input));
          assert.ok(visible[i]>=Math.min(input,warm)&&visible[i]<=Math.max(input,warm));
        });
      }
      before=projected;visibleBefore=visible;
    }
  }
});

test('rational reference samples distinguish visible glass from projected colours and exercise saturation',()=>{
  // Values are independently rounded from rational channel gains for the warm, asymmetric sample.
  const projected=[
    [[45,68,81],[98,146,175],[151,224,255]],
    [[27,41,49],[59,87,105],[90,134,161]],
    [[39,57,69],[83,124,148],[128,190,228]],
    [[34,50,60],[73,108,129],[111,166,198]],
    [[40,60,71],[86,128,154],[133,197,236]],
  ];
  materials.forEach((material,i)=>[10,55,100].forEach((transmission,j)=>{
    assert.deepEqual(channels(projectedColor({material,transmission,color:'#75b9e2'})),projected[i][j]);
  }));
  assert.equal(projectedColor({material:'Cathedral',transmission:100,color:'#ffffff'}),'rgb(255 255 255)');
  assert.equal(projectedColor({material:'Rippled',transmission:100,color:'#ffffff'}),'rgb(254 254 254)');
  assert.equal(projectedColor({material:'Frosted',transmission:100,color:'#000000'}),'rgb(15 15 15)');
  assert.equal(projectedColor({material:'Hammered',transmission:10,color:'#000000'}),'rgb(7 7 7)');
  assert.equal(visibleColor({material:'Cathedral',transmission:10,color:'#000000'}),'rgb(85 80 66)');
  assert.equal(visibleColor({material:'Cathedral',transmission:100,color:'#75b9e2'}),'rgb(117 185 226)');
  assert.equal(visibleColor({material:'Frosted',transmission:100,color:'#75b9e2'}),'rgb(128 188 222)');
  assert.notEqual(visibleColor({material:'Frosted',transmission:100,color:'#75b9e2'}),
                  projectedColor({material:'Frosted',transmission:100,color:'#75b9e2'}));
});

test('restored collection filters invalid optical inputs and preserves valid per-design edits',t=>{
  let saved=null;
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>{assert.equal(key,'temple-of-light-collection-v1');return saved;},
    setItem:(key,value)=>{assert.equal(key,'temple-of-light-collection-v1');saved=value;},
  }});
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  });
  const clean=getCollection();
  assert.equal(clean.hour,17.4);
  const g={color:'#0d8cb7',material:'Rippled',transmission:10.125};
  saved='{"hour":1e309,"design":8,"entries":[{"edits":{"0":{"color":"#ffffff","material":"Frosted","transmission":1e309}}}]}';
  assert.deepEqual(getCollection(),clean);
  saved=JSON.stringify({design:2,hour:6.001,entries:[{edits:{
    0:g,1:{...g,transmission:9.99},2:{...g,transmission:100.1},3:{...g,material:'broken'},4:{...g,color:'#abc'},
  }},{edits:{0:{...g,color:'#ff0000'}}}]});
  const restored=getCollection();
  assert.equal(restored.design,2);assert.equal(restored.hour,6.001);
  assert.deepEqual(restored.entries[0].edits,{0:g});
  assert.equal(defaultPiece(designs[1],0,restored.entries[1].edits).color,'#ff0000');
  assert.equal(defaultPiece(designs[2],0,restored.entries[2].edits),designs[2].pieces[0].glass);
  assert.ok(storeCollection(restored));
  assert.deepEqual(getCollection(),restored);
});
