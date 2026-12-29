// Deterministic title animation and interior door assets, rendered from actual 3D geometry.
// node apps/web-demo/scripts/last-light-menu.mjs [http://localhost:3000]
import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";

const root = "apps/web-demo/public/assets/demos/last-light", base = process.argv[2] ?? "http://localhost:3000", mode = process.argv[3] ?? "all";
await mkdir(`${root}/title`, { recursive: true }); await mkdir(`${root}/door-inside`, { recursive: true });
const { outputFiles } = await build({ stdin: { contents: `
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { PixelStudio } from './studio';
import { DEFAULTS } from './settings';
window.paintTitle = async () => {
  const studio = new PixelStudio();
  try {
    const blob = await (await fetch('/assets/lab/pixel-character/RobotExpressive.glb')).blob();
    const loaded = await studio.load([new File([blob], 'RobotExpressive.glb')]);
    const moves = [{name:'Idle',count:12,fps:6},{name:'Wave',count:16,fps:10},{name:'ThumbsUp',count:16,fps:10},{name:'Yes',count:12,fps:10}];
    const cell=192, canvas=document.createElement('canvas');canvas.width=cell*16;canvas.height=cell*moves.length;const ctx=canvas.getContext('2d');
    const colors=['#07101b','#112332','#1d3947','#315462','#56818a','#8db1af','#d0d6b7','#fff0c1','#392c2e','#604334','#8c633f','#b88e4e','#dcb965','#f2d48a','#69473d','#a56a46'];
    for(let row=0;row<moves.length;row++) {
      const move=moves[row], clip=loaded.clips.find(n=>n.endsWith(':'+move.name));
      if(!clip) throw Error('Missing '+move.name);
      const settings={...DEFAULTS,size:cell,samples:2,span:3.05,targetY:1.5,angle:340,elevation:4,frames:move.count,clip,palette:'custom',customPalette:colors,
        shading:'toon',shadeBands:5,keyLight:100,keyColor:'#ffe4b1',fillLight:26,fillColor:'#83b9d1',light:325,lightHeight:30,outline:'outside',innerLines:22,rimLight:10,orphans:false,islands:0,castShadows:true};
      for(let i=0;i<move.count;i++) {
        const frame=studio.frame(i,settings), part=document.createElement('canvas');part.width=frame.width;part.height=frame.height;
        part.getContext('2d').putImageData(new ImageData(frame.final,frame.width,frame.height),0,0);ctx.drawImage(part,i*cell,row*cell);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {image:canvas.toDataURL(),cell,columns:16,moves};
  } finally {studio.dispose();}
};
window.paintDoor = async () => {
  const outside=new Image();outside.src='/assets/demos/last-light/pier.png';await outside.decode();
  const tex=document.createElement('canvas');tex.width=64;tex.height=128;const ctx=tex.getContext('2d');ctx.imageSmoothingEnabled=false;
  // The actual rust and paint of the exterior leaf, mirrored for its interior face.
  ctx.translate(64,0);ctx.scale(-1,1);ctx.drawImage(outside,319,65,39,78,0,0,64,128);
  const texture=new THREE.CanvasTexture(tex);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=texture.minFilter=THREE.NearestFilter;
  const assembly=new THREE.Group(),leaf=new THREE.Group();leaf.name='DoorLeaf';leaf.position.x=-.5;assembly.add(leaf);
  const steel=new THREE.MeshStandardMaterial({map:texture,roughness:1,metalness:0}),rim=new THREE.MeshStandardMaterial({color:'#654330',roughness:1}),edge=new THREE.MeshStandardMaterial({color:'#30201c',roughness:1});
  const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(1,0);shape.lineTo(1,2.5);shape.absarc(.5,2.5,.5,0,Math.PI,false);shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:false,curveSegments:12});
  const pos=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i),pos.getY(i)/3);
  leaf.add(new THREE.Mesh(geometry,[steel,edge]));
  function box(x,y,w,h,mat=rim){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.035),mat);m.position.set(x,y,.13);leaf.add(m);}
  box(.5,.72,.98,.12);box(.5,1.98,.98,.12);
  for(const x of [.09,.91])for(const y of [.72,1.98]){const m=new THREE.Mesh(new THREE.SphereGeometry(.025,5,4),edge);m.position.set(x,y,.165);leaf.add(m);}
  for(const y of [.4,2.05])box(.015,y,.085,.2,edge);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.07,.014,5,10),rim);handle.position.set(.82,1.3,.17);leaf.add(handle);
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-115*Math.PI/180,0));
  const clip=new THREE.AnimationClip('Open',1,[new THREE.QuaternionKeyframeTrack('DoorLeaf.quaternion',[0,1],[0,0,0,1,q.x,q.y,q.z,q.w])]);
  const glb=await new GLTFExporter().parseAsync(assembly,{binary:true,animations:[clip]});
  const model=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([glb]));});
  const studio=new PixelStudio();studio.show(assembly);
  try{
    const settings={...DEFAULTS,size:192,samples:2,span:5.2,targetY:1.5,angle:0,elevation:8,frames:1,clip:'static',
      shading:'pbr',keyLight:90,keyColor:'#f2ddd0',fillLight:45,fillColor:'#aab9c5',light:325,lightHeight:30,palette:'custom',
      customPalette:['#160f13','#281b1a','#392725','#4b3029','#583b2e','#70402d','#87472c','#a25d39','#635244','#8b7962','#26313a','#35444b'],
      colorMode:'color',outline:'none',innerLines:0,rimLight:0,orphans:false,islands:0,castShadows:false};
    const images=[];for(const angle of [0,-23,-46,-69,-92,-115]){
      leaf.rotation.y=angle*Math.PI/180;const f=studio.frame(0,settings),canvas=document.createElement('canvas');canvas.width=f.width;canvas.height=f.height;
      canvas.getContext('2d').putImageData(new ImageData(f.final,f.width,f.height),0,0);images.push(canvas.toDataURL());
    }
    return {images,model};
  }finally{studio.dispose();texture.dispose();}
};
`, resolveDir: "apps/web-demo/app/lab/pixel-character", sourcefile: "title-assets.ts", loader: "ts" }, bundle: true, write: false, format: "iife", platform: "browser", logLevel: "silent" });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(`${base}/demos/last-light`); await page.addScriptTag({ content: outputFiles[0].text });
  if(mode !== 'doors') {
  const title = await page.evaluate(() => window.paintTitle());
  await sharp(Buffer.from(title.image.split(",")[1], "base64")).webp({ lossless: true }).toFile(`${root}/title/robot.webp`);
  delete title.image; await writeFile(`${root}/title/robot.json`, `${JSON.stringify(title, null, 2)}\n`);
  console.log("Title robot rendered:", title.moves.map((m) => m.name).join(", "));
  }
  if(mode !== 'title') {
  const painted = await page.evaluate(() => window.paintDoor()), doors=painted.images;
  await writeFile(`${root}/door-inside/model.glb`,Buffer.from(painted.model.split(',')[1],'base64'));
  const room = await sharp(`${root}/engine-room.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W=70,H=144,Y=35, mask=Buffer.alloc(W*H*4);let minX=W,minY=H,maxX=0,maxY=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(x>=8&&x<=56&&y+Y>=50&&y+Y<=166&&room.data[((y+Y)*room.info.width+x)*4+3]<128){mask.set([255,255,255,255],(y*W+x)*4);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  if(maxY<=minY)throw Error('Door aperture was not found');
  const original=await sharp(Buffer.from(doors[0].split(',')[1],'base64')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const side=original.info.width;
  let l=side,t=side,r=0,b=0;for(let y=0;y<side;y++)for(let x=0;x<side;x++)if(original.data[(y*side+x)*4+3]>127){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  const sx=(maxX-minX+1)/(r-l+1),sy=(maxY-minY+1)/(b-t+1),cw=Math.round(side*sx),ch=Math.round(side*sy),left=Math.round(minX-l*sx),top=Math.round(minY-t*sy);
  for(let i=0;i<doors.length;i++){
    const cutLeft=Math.max(0,-left),cutTop=Math.max(0,-top),width=Math.min(cw-cutLeft,W-Math.max(0,left)),height=Math.min(ch-cutTop,H-Math.max(0,top));
    const door=await sharp(Buffer.from(doors[i].split(',')[1],'base64')).resize(cw,ch,{kernel:'nearest'}).extract({left:cutLeft,top:cutTop,width,height}).png().toBuffer();
    const drawn=await sharp({create:{width:W,height:H,channels:4,background:'#0000'}}).composite([{input:door,left:Math.max(0,left),top:Math.max(0,top)}]).ensureAlpha().raw().toBuffer();
    // Closed: precisely inside the original arch. Open: in front of the left jamb, never cut to the aperture.
    for(let p=0;p<W*H;p++) drawn[p*4+3]=(i>0||mask[p*4+3])&&drawn[p*4+3]>=128?255:0;
    await sharp(drawn,{raw:{width:W,height:H,channels:4}}).png().toFile(`${root}/door-inside/${i}.png`);
  }
  console.log('Interior door rendered: 6 states, aperture',minX,minY+Y,maxX,maxY+Y);
  }
} finally { await browser.close(); }
