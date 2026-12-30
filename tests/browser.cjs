const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const site = process.env.PLAY_URL || 'http://127.0.0.1:4173/advent-of-slop-21-temple-of-light/';
const capture = process.env.CAPTURE === '1';

function pngSize(data) {
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  return [data.readUInt32BE(16),data.readUInt32BE(20)];
}
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  const errors=[];
  if(capture)await fs.mkdir('qa-output',{recursive:true});
  async function setup(options){
    const page=await browser.newPage({...options,reducedMotion:'reduce'});
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text()+' '+message.location().url);});
    page.on('response',response=>{if(response.url().startsWith(site)&&response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
    await page.goto(site,{waitUntil:'networkidle'});
    await page.getByRole('heading',{name:/Temple of Light/}).waitFor();
    await frames(page);
    return page;
  }
  async function frames(p){
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  }
  async function photograph(p,name,fullPage=false){
    if(!capture)return;
    await p.evaluate(()=>scrollTo(0,0)); await frames(p);
    await p.screenshot({path:`qa-output/${name}.jpg`,quality:87,fullPage});
  }
  async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  async function enter(p){await p.getByRole('button',{name:/Enter the atelier/}).click();await p.locator('#design').waitFor();}
  async function state(p){
    return p.evaluate(()=>JSON.parse(localStorage.getItem('temple-of-light-collection-v1')));
  }
  async function pickPoint(p){
    return p.evaluate(()=>{
      const svg=document.getElementById('window'),r=svg.getBoundingClientRect();
      // Sample an actual visible glass fragment, far from the lead came.
      for(const v of [.66,.45,.53,.73])for(const u of [.55,.47,.61,.41,.69]){
        const x=r.left+r.width*u,y=r.top+r.height*v;
        const g=document.elementFromPoint(x,y)?.closest('[data-piece]');
        if(g&&Number(g.dataset.piece)!==0)return {x,y,index:Number(g.dataset.piece)};
      }
      throw Error('A visible fragment could not be located');
    });
  }
  async function colour(p,value){
    await p.locator('#custom').evaluate((input,value)=>{
      input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
    },value);
    await frames(p);
  }
  async function projection(p){
    await frames(p);
    return p.evaluate(()=>{
      const floor=document.getElementById('floor-light');
      const sample=Object.assign(document.createElement('canvas'),{width:192,height:108});
      const c=sample.getContext('2d');
      c.drawImage(floor,0,0,sample.width,sample.height);
      const data=c.getImageData(0,0,sample.width,sample.height).data;
      let left=sample.width,right=-1,bottom=-1;
      for(let i=3;i<data.length;i+=4){
        if(data[i]<32)continue;
        const pixel=(i-3)/4,x=pixel%sample.width,y=Math.floor(pixel/sample.width);
        left=Math.min(left,x);right=Math.max(right,x);bottom=Math.max(bottom,y);
      }
      return {data:Array.from(data),left,right,bottom,
        stamp:document.getElementById('time').textContent,opacity:Number(floor.style.opacity)};
    });
  }
  function projectionDelta(a,b){
    let changed=0,large=0;
    for(let i=0;i<a.data.length;i+=4){
      let difference=0;
      for(let j=0;j<4;j++)difference+=Math.abs(a.data[i+j]-b.data[i+j]);
      if(difference>3)changed++;
      if(difference>12)large++;
    }
    return {changed,large};
  }
  function projectionChanged(actual,previous){
    assert(projectionDelta(actual,previous).large>0,'Expected at least one visibly changed projection sample');
  }
  function projectionRestored(actual,previous){
    assert(projectionDelta(actual,previous).changed<=2,'Expected the original projected light to return');
    assert.deepEqual([actual.left,actual.right,actual.bottom],[previous.left,previous.right,previous.bottom]);
  }

  async function exportPng(p,id,name,expected){
    const [download]=await Promise.all([p.waitForEvent('download'),p.locator(id).click()]);
    const bytes=await fs.readFile(await download.path());
    assert.deepEqual(pngSize(bytes),expected);
    const decoded=await p.evaluate(async ({url,capture})=>{
      const image=await createImageBitmap(await(await fetch(url)).blob());
      const c=Object.assign(document.createElement('canvas'),{width:720,height:Math.round(720*image.height/image.width)});
      const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);
      const samples=ctx.getImageData(0,0,c.width,c.height).data;
      const distinct=new Set(Array.from({length:260},(_,i)=>samples[i*1237*4%samples.length]));
      return {colorCount:distinct.size,preview:capture?c.toDataURL('image/jpeg',.84).split(',')[1]:null};
    },{url:'data:image/png;base64,'+bytes.toString('base64'),capture});
    assert(decoded.colorCount>40);
    if(capture) {
      await fs.writeFile(`qa-output/${name}.png`,bytes);
      await fs.writeFile(`qa-output/${name}-review.jpg`,Buffer.from(decoded.preview,'base64'));
    }
  }

  try {
    const desktop=await setup({viewport:{width:1440,height:900}});
    assert.equal(await desktop.locator('advent-badge').getAttribute('day'),'21');
    assert.equal(await desktop.locator('advent-badge').getAttribute('name'),'Temple of light');
    await desktop.getByRole('button',{name:'Share',exact:true}).click();
    await desktop.getByRole('link',{name:/LinkedIn/}).waitFor();await desktop.keyboard.press('Escape');
    await photograph(desktop,'desktop');
    await enter(desktop);await noOverflow(desktop);
    await photograph(desktop,'peacock',true);
    let point=await pickPoint(desktop);
    await desktop.mouse.click(point.x,point.y);
    assert.equal(await desktop.locator('#window .selected').getAttribute('data-piece'),String(point.index));
    const selected=desktop.locator(`#window [data-piece="${point.index}"]`);
    const originalFill=await selected.locator('.dye').getAttribute('fill');
    const originalMaterial=await desktop.locator('#material').inputValue();

    const originalProjection=await projection(desktop);
    await desktop.evaluate(()=>{
      const c=document.getElementById('floor-light');
      window.beforeLight=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    });
    await colour(desktop,'#e42828');
    assert.equal((await state(desktop)).entries[0].edits[point.index].color,'#e42828');
    assert.notEqual(await selected.locator('.dye').getAttribute('fill'),originalFill);
    const delta=await desktop.evaluate(()=>{
      const c=document.getElementById('floor-light'),before=window.beforeLight;
      const after=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let red=0, changed=0, lit=0, geometry=0;
      for(let i=0;i<after.length;i+=4) {
        if(after[i+3])lit++;
        if(after[i+3]!==before[i+3])geometry++;
        if(Math.abs(after[i]-before[i])+Math.abs(after[i+1]-before[i+1])+Math.abs(after[i+2]-before[i+2])>12){
          changed++;red+=(after[i]-after[i+1])-(before[i]-before[i+1]);
        }
      }
      delete window.beforeLight;
      return {red,changed,lit,geometry};
    });
    assert(delta.changed>8&&delta.red>0&&delta.changed<delta.lit/2&&delta.geometry<3,JSON.stringify(delta));

    const colouredProjection=await projection(desktop);
    projectionChanged(colouredProjection,originalProjection);
    let frostedProjection;
    for(const material of ['Frosted','Rippled','Opalescent','Hammered','Cathedral']){
      await desktop.locator('#material').selectOption(material);
      await selected.locator(`path[fill="url(#tex-${material})"]`).waitFor();
      if(material==='Frosted')frostedProjection=await projection(desktop);
    }
    const cathedralProjection=await projection(desktop);
    projectionChanged(cathedralProjection,frostedProjection);
    await desktop.locator('#transmission').evaluate(input=>{
      input.value='48';input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    assert.equal((await state(desktop)).entries[0].edits[point.index].transmission,48);
    const transmitted=await projection(desktop);
    projectionChanged(transmitted,cathedralProjection);
    await desktop.locator('#undo').click();
    assert.notEqual(await desktop.locator('#transmission').inputValue(),'48');
    projectionRestored(await projection(desktop),cathedralProjection);
    await desktop.locator('#redo').click();
    assert.equal(await desktop.locator('#transmission').inputValue(),'48');
    projectionRestored(await projection(desktop),transmitted);

    await desktop.locator('#eyedropper').click();
    const [x,y]=[point.x-35,point.y-60];
    await desktop.mouse.click(x,y);
    await desktop.getByText('Colour sampled. Apply it to the selected fragment.').waitFor();
    await desktop.locator('#apply').click();
    await desktop.locator('#plus').click();
    assert.notEqual(await desktop.locator('#zoom-value').textContent(),'100%');
    const beforePan=await desktop.locator('#world').getAttribute('style');
    await desktop.mouse.move(750,390);await desktop.mouse.down();
    await desktop.mouse.move(855,450,{steps:8});await desktop.mouse.up();
    assert.notEqual(await desktop.locator('#world').getAttribute('style'),beforePan);
    await desktop.locator('#fit').click();
    assert.equal(await desktop.locator('#zoom-value').textContent(),'100%');

    await desktop.locator('#blank').click();
    assert.equal(Object.keys((await state(desktop)).entries[0].edits).length,await desktop.locator('#window [data-piece]').count());
    projectionChanged(await projection(desktop),originalProjection);
    await desktop.locator('#original').click();
    projectionRestored(await projection(desktop),originalProjection);
    assert.equal(await selected.locator('.dye').getAttribute('fill'),originalFill);
    assert.equal(await desktop.locator('#material').inputValue(),originalMaterial);

    for(const [index,name] of [[1,'irises'],[2,'dragonfly']]){
      await desktop.locator('#design').selectOption(String(index));await frames(desktop);
      const count=await desktop.locator('#window [data-piece]').count();
      assert(count>=80&&count<=180,count+' pieces');
      await photograph(desktop,name,true);
    }
    await desktop.locator('#design').selectOption('0');
    await desktop.getByRole('button',{name:'Morning',exact:true}).click();await frames(desktop);
    const morning=await desktop.locator('#floor-light').evaluate(c=>c.toDataURL());
    const morningProjection=await projection(desktop);
    await photograph(desktop,'morning');
    await desktop.getByRole('button',{name:'Noon',exact:true}).click();
    const noonProjection=await projection(desktop);
    assert.equal(noonProjection.stamp,'13:00');
    assert(noonProjection.opacity>morningProjection.opacity&&noonProjection.bottom<morningProjection.bottom);
    await desktop.getByRole('button',{name:'Golden hour',exact:true}).click();await frames(desktop);
    const golden=await desktop.locator('#floor-light').evaluate(c=>c.toDataURL());
    assert.notEqual(morning,golden);
    const goldenProjection=await projection(desktop);
    assert.equal(goldenProjection.stamp,'17:24');
    assert(goldenProjection.left>morningProjection.left&&goldenProjection.right>morningProjection.right);
    await photograph(desktop,'golden-hour');

    await desktop.locator('#exhibit').click();
    assert.equal(await desktop.locator('#design').isVisible(),false);
    assert.equal(await desktop.locator('#fullscreen').isVisible(),true);
    await photograph(desktop,'exhibition');
    const time=await desktop.locator('#exhibit-time').textContent();
    await desktop.locator('#exhibit-cycle').click();
    await desktop.waitForFunction(t=>document.getElementById('exhibit-time').textContent!==t,time);
    await desktop.locator('#exhibit-cycle').click();
    await desktop.locator('#exit').click();
    await desktop.locator('#cycle').click();
    await desktop.getByRole('button',{name:'Morning',exact:true}).click();
    const manualProjection=await projection(desktop);
    assert.equal(manualProjection.stamp,'09:24');
    assert.equal(await desktop.locator('#cycle').getAttribute('aria-pressed'),'false');
    projectionRestored(manualProjection,morningProjection);
    await desktop.locator('#window').focus();
    await desktop.keyboard.press('ArrowRight');
    await colour(desktop,'#af353e');
    const finalSelected=await desktop.locator('#window .selected').getAttribute('data-piece');
    const savedProjection=await projection(desktop);
    await desktop.locator('#design').selectOption('1');
    const savedHourIrises=await projection(desktop);
    projectionChanged(savedHourIrises,savedProjection);
    assert.deepEqual((await state(desktop)).entries[1].edits,{});
    await desktop.locator('#design').selectOption('0');
    projectionRestored(await projection(desktop),savedProjection);
    await desktop.locator('#print').click();
    await desktop.locator('#title').fill('Evening at the atelier');
    await desktop.locator('#signature').fill('Studio sample');
    await exportPng(desktop,'#flat-export','window',[2800,1661]);
    await exportPng(desktop,'#framed-export','exhibition-print',[3000,2280]);

    // Give the user time to close the export dialog and switch designs while the PNG is in flight.
    await desktop.evaluate(()=>{
      const decode=Image.prototype.decode;
      Image.prototype.decode=function(){
        Image.prototype.decode=decode;
        return new Promise(resolve=>{window.resumePrint=resolve;}).then(()=>decode.call(this));
      };
    });
    const [heldDownload]=await Promise.all([
      desktop.waitForEvent('download'),
      (async()=>{
        await desktop.locator('#flat-export').click();
        await desktop.waitForFunction(()=>typeof window.resumePrint==='function');
        await desktop.locator('#close-print').click();
        await desktop.locator('#design').selectOption('1');
        await desktop.evaluate(()=>{window.resumePrint();delete window.resumePrint;});
      })(),
    ]);
    assert.equal(heldDownload.suggestedFilename(),'peacock.png');
    assert.deepEqual(pngSize(await fs.readFile(await heldDownload.path())),[2800,1661]);
    projectionRestored(await projection(desktop),savedHourIrises);
    await desktop.locator('#design').selectOption('0');

    await desktop.reload();await enter(desktop);
    assert.equal((await state(desktop)).entries[0].edits[finalSelected].color,'#af353e');
    projectionRestored(await projection(desktop),savedProjection);
    await desktop.locator('#print').click();
    assert.equal(await desktop.locator('#title').inputValue(),'Evening at the atelier');
    assert.equal(await desktop.locator('#signature').inputValue(),'Studio sample');

    const mobile=await setup({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await noOverflow(mobile);
    await photograph(mobile,'mobile');
    await mobile.getByRole('button',{name:/Enter the atelier/}).tap();
    point=await pickPoint(mobile);await mobile.touchscreen.tap(point.x,point.y);
    assert.equal(await mobile.locator('#window .selected').getAttribute('data-piece'),String(point.index));
    const mobileOriginal=await projection(mobile);
    await mobile.locator('#swatches button').nth(3).tap();
    assert((await state(mobile)).entries[0].edits[point.index]);
    const mobileEdited=await projection(mobile);
    projectionChanged(mobileEdited,mobileOriginal);
    await noOverflow(mobile);await photograph(mobile,'mobile-editing',true);
    await mobile.evaluate(()=>scrollTo(0,0));
    const pinch=await mobile.context().newCDPSession(mobile);
    const span=await mobile.locator('#window').boundingBox();
    const center={x:Math.round(span.x+span.width/2),y:Math.round(span.y+span.height/2)};
    const fingers=d=>[{x:center.x-d,y:center.y,id:1},{x:center.x+d,y:center.y,id:2}];
    await pinch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(25)});
    for(const distance of [35,47,63,80])await pinch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(distance)});
    await pinch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.notEqual(await mobile.locator('#zoom-value').textContent(),'100%');
    await pinch.detach();
    await mobile.locator('#fit').tap();
    await mobile.setViewportSize({width:844,height:390});
    await noOverflow(mobile);
    projectionRestored(await projection(mobile),mobileEdited);

    const social=await setup({viewport:{width:1200,height:630}});
    assert.match(await social.locator('meta[property="og:image"]').getAttribute('content'),/github\.io\/advent-of-slop-21-temple-of-light\/preview\.png$/);
    if(capture) assert.deepEqual(pngSize(await social.screenshot({path:'public/preview.png'})),[1200,630]);
    else {
      const result=await social.request.get(new URL('preview.png',site).href);
      assert(result.ok());assert.deepEqual(pngSize(await result.body()),[1200,630]);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed Chromium checks for all three windows, five materials, colour-specific floor projection and daylight geometry, transparency, undo/redo, persistence, exhibition, mobile touch and pinch, zoom/pan, both PNGs and Advent sharing.');
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
