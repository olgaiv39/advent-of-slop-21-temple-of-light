import assert from 'node:assert/strict';
import test from 'node:test';
import { designs, H, W } from '../src/designs.ts';
import { projectedColor, visibleColor } from '../src/optics.ts';

test('Canvas and SVG use every authored path and preserve design-specific cached geometry across edits',async t=>{
  const counters={paths:0,matrices:0};
  class RecordedPath {
    constructor(d){
      counters.paths++;
      this.d=d;
    }
    addPath(path,matrix){
      this.base=path;
      this.matrix=matrix.values;
    }
  }
  class RecordedMatrix {
    constructor(values){
      counters.matrices++;
      this.values=values;
    }
  }
  function canvas(){
    const log=[];
    // Texture generation runs on import. Record the optical buffer separately.
    const textureMethods=['beginPath','moveTo','lineTo','fillRect','save','translate','rotate','scale','restore'];
    const context=Object.fromEntries(textureMethods.map(method=>[method,()=>{}]));
    Object.assign(context,{
      createRadialGradient:()=>({addColorStop(){}}),
      clearRect(...bounds){
        log.length=0;
        log.push(['clear',bounds]);
      },
      fill(path){log.push(['fill',path,this.fillStyle]);},
      stroke(path){if(path)log.push(['stroke',path,this.strokeStyle,this.lineWidth]);},
    });
    return {getContext:()=>context,toDataURL:()=>'data:image/png;base64,',log};
  }
  const doubles={document:{createElement:tag=>{assert.equal(tag,'canvas');return canvas();}},
    Path2D:RecordedPath,DOMMatrix:RecordedMatrix};
  for(const [name,value] of Object.entries(doubles)){
    const before=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{
      if(before)Object.defineProperty(globalThis,name,before);
      else delete globalThis[name];
    });
  }

  const {glassMarkup,rebuildOptics}=await import('../src/glass.ts');
  const originals=new Map();
  let buffer;
  for(const design of designs){
    const lookup=i=>design.pieces[i].glass;
    const element=rebuildOptics(design,lookup);
    buffer??=element;
    assert.equal(element,buffer);
    assert.deepEqual([element.width,element.height],[944,560]);
    assert.deepEqual(element.log[0],['clear',[0,0,W,H]]);
    const markup=glassMarkup(design,lookup,true);
    const paths=design.pieces.map(({d,matrix,glass},i)=>{
      const [fill,path,colour]=element.log[2*i+1];
      assert.equal(fill,'fill');
      assert.deepEqual(element.log[2*i+2],['stroke',path,'#16140d',2.7]);
      assert.equal(path.base?.d??path.d,d);
      assert.deepEqual(path.matrix,matrix);
      assert.equal(colour,projectedColor(glass));
      assert.ok(markup.includes(`<g data-piece="${i}"`));
      assert.ok(markup.includes(`transform="matrix(${matrix.join(' ')})"><path class="dye" d="${d}" fill="${visibleColor(glass)}"`));
      assert.ok(matrix.every(Number.isFinite));
      assert.ok(Math.abs(matrix[0]*matrix[3]-matrix[1]*matrix[2])>0);
      return path;
    });
    assert.ok(paths.some(path=>path.matrix[0]<0)); // Mirrored sidelights.
    assert.equal(element.log.length,1+2*design.pieces.length);
    originals.set(design,paths);
  }
  assert.deepEqual(designs.map(d=>d.pieces.length),[155,136,172]);
  assert.deepEqual([...originals.values()].map(paths=>paths.filter(path=>path.matrix[0]*path.matrix[3]-path.matrix[1]*path.matrix[2]<0).length),[22,22,29]);

  const afterFirstPaint={...counters};
  const edit={color:'#e42828',material:'Frosted',transmission:48};
  assert.equal(new Set([...originals.values()].map(paths=>paths[0])).size,designs.length);
  for(const design of designs){
    const paths=originals.get(design);
    for(const override of [edit,undefined]){
      const element=rebuildOptics(design,i=>i===0&&override?override:design.pieces[i].glass);
      for(const [i,expected] of paths.entries()){
        assert.equal(element.log[2*i+1][1],expected);
      }
      assert.equal(element.log[1][2],projectedColor(override??design.pieces[0].glass));
    }
  }
  assert.deepEqual(counters,afterFirstPaint);

  // The designs use explicit matrices, including identity transforms. Also exercise the
  // renderer's no-matrix branch with one original path from each design.
  for(const design of designs){
    const piece={...design.pieces[0],matrix:undefined};
    const plain={...design,pieces:[piece]};
    const element=rebuildOptics(plain,()=>piece.glass);
    assert.equal(element.log[1][1].d,piece.d);
    assert.equal(element.log[1][1].matrix,undefined);
    assert.doesNotMatch(glassMarkup(plain,()=>piece.glass),/transform="matrix\(/);
  }
  assert.equal(counters.matrices,afterFirstPaint.matrices);
  assert.equal(counters.paths,afterFirstPaint.paths+designs.length);
});
