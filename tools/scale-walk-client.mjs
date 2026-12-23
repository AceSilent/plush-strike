import * as T from 'three';
import {Field} from '../echo/arena.ts';
import {stairY} from '../echo/stair-view.ts';
import {villageTrial} from '../echo/village-trials.ts';

const by=id=>document.getElementById(id),view=by('view');
const map=by('map').getContext('2d');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.035,130);
const renderer=(()=>{try{return new T.WebGLRenderer({canvas:view,antialias:true});}
  catch(e){by('issue').hidden=false;throw e;}})();
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
scene.fog=new T.FogExp2(0xb8d5ed,.015);
const horizon=new T.Mesh(new T.SphereGeometry(105,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying float altitude; void main(){altitude=position.y/105.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float altitude;void main(){gl_FragColor=vec4(mix(vec3(.9,.94,1.),vec3(.27,.57,.83),smoothstep(.02,.65,altitude)),1.);}'
}));
scene.add(horizon);
const key=new T.DirectionalLight(0xffedcd,2.95);
key.position.set(-24,24,-10);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.5,far:95});
key.shadow.mapSize.set(2048,2048);
key.shadow.normalBias=.018;
key.shadow.bias=-.00018;
scene.add(key,new T.HemisphereLight(0xe5f5ff,0xabbcd7,1.37));
const geo=new T.BoxGeometry();
const surface=new T.MeshLambertMaterial();
// Only the actual collider faces are drawn. Grid lines follow absolute
// metres, including across the candidate layouts' irregular street cuts.
surface.onBeforeCompile=s=>{
  const declarations='varying vec2 gridPt; varying vec2 uvLocal; varying vec2 extent; varying float accent; varying float groundY;\n';
  s.vertexShader=declarations+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
    gridPt=abs(normal.y)>.5?p.xz:abs(normal.z)>.5?p.xy:p.zy;
    vec3 span=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    extent=abs(normal.y)>.5?span.xz:abs(normal.z)>.5?span.xy:span.zy;
    uvLocal=uv;
    groundY=p.y;
    accent=normal.y;
  `);
  s.fragmentShader=declarations+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 aa=max(fwidth(gridPt),vec2(.0001));
    vec2 dist=abs(fract(gridPt-.5)-.5);
    vec2 line=(1.-smoothstep(.003-aa,.003+aa,dist))*(1.-smoothstep(.03,.17,aa));
    diffuseColor.rgb*=1.-max(line.x,line.y)*(accent>.5?.24:.16);
    vec2 edge=min(uvLocal,1.-uvLocal)*extent;
    float trim=1.-smoothstep(.002,.012+max(aa.x,aa.y),min(edge.x,edge.y));
    diffuseColor.rgb*=1.-.34*trim;
    if(abs(accent)<.5){
      diffuseColor.rgb*=.7+.3*smoothstep(.0,.75,uvLocal.y*extent.y);
      if(extent.y>=.24&&extent.y<=4.5&&groundY>.2){
        float band=(1.-uvLocal.y)*extent.y;
        float stripe=1.-smoothstep(.022,.038+aa.y,band);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.8,.43),stripe*.66);
      }
    }
  `);
};
const palette={wall:0x586982,shop:0xdd8084,house:0x78a7cf,slab:0xc39b86,box:0xd6955e,
  roof:0x849bb7,step:0xb6c5cd,deck:0x719b9f,rail:0x3d536a,tower:0xdbac73,shed:0x516478,vent:0x627489};
const markers=new T.Group();
scene.add(markers);
const rings=new T.InstancedMesh(new T.RingGeometry(.39,.47,48),new T.MeshBasicMaterial({color:0xffd477,side:T.DoubleSide}),6);
scene.add(rings);
const goalNames=['中央屋顶','西侧商店','南台','东廊','北桥','南梯'];
for(const [i,text] of goalNames.entries()){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#1b263a';ctx.beginPath();ctx.roundRect(0,0,384,96,20);ctx.fill();
  ctx.fillStyle='#ffdb80';ctx.font='bold 49px "Microsoft YaHei", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('0'+(i+1)+'  '+text,192,49);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const label=new T.Sprite(new T.SpriteMaterial({map:tex,alphaTest:.6,depthWrite:false}));
  label.scale.set(1.82,.455,1);markers.add(label);
}
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);resize();
let size,arena,field,blocks,stations,index=0,actor,yaw,pitch,distance,trace;
const keys=new Set();
let jump=false,drag=null;
const start=(label,note,x,z,y=0,angle=0,tilt=-.11)=>({label,note,x,z,y,angle,tilt});
function change(width){
  size=width;
  const variant=villageTrial(width);
  arena=variant.arena;field=new Field(arena);
  if(blocks){scene.remove(blocks);blocks.dispose();}
  blocks=new T.InstancedMesh(geo,surface,arena.blocks.length+1);
  blocks.castShadow=blocks.receiveShadow=true;
  const cube=new T.Object3D();
  const add=(i,x,y,z,w,h,d,color)=>{
    cube.position.set(x,y,z);cube.scale.set(w,h,d);cube.updateMatrix();
    blocks.setMatrixAt(i,cube.matrix);blocks.setColorAt(i,new T.Color(color));
  };
  add(0,0,-.1,0,width,.2,width,0x8795a3);
  for(const [i,b] of arena.blocks.entries()){
    add(i+1,b.x,(b.h+b.bottom)/2,b.z,b.w,b.h-b.bottom,b.d,palette[b.kind]);
  }
  scene.add(blocks);
  for(const [i,h] of arena.holds.entries()){
    rings.setMatrixAt(i,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(h.x,h.y+.012,h.z));
    markers.children[i].position.set(h.x,h.y+1.15,h.z);
  }
  rings.instanceMatrix.needsUpdate=true;rings.computeBoundingSphere();
  renderer.shadowMap.needsUpdate=true;
  const origin=arena.spawns[0],east=15.5+variant.arcade;
  stations=[
    start('中央街','向前走，比较街口到中央矮台的距离。',5.4,origin.z,0,.46,-.1),
    start('矮台连跳','面向矮台起跳，到另一侧边沿再次起跳。',-1.5,7.5,0,0,-.22),
    start('西侧长梯','沿 17 级台阶往返，体验临街高差。',-7.5,6.33),
    start('商店跨巷','从机座边缘向前起跳，落在中央楼梯顶端。',-6.69,-6.53,4,-Math.PI/2,-.4),
    start('东侧断桥','起跳越过断口，沿东廊走到钟楼侧面。',east,4.1,2.5,0,-.45),
    start('桥箱上顶','从北桥箱顶起跳，越过围栏缺口上屋顶。',3,-10.15,3.55,Math.PI,-.28),
    start('东侧街巷','沿街走向中央楼，留意钟楼和矮台的间距。',arena.spawns[4].x,3,0,Math.PI/2),
    start('后巷楼梯','穿过狭窄的后巷楼梯，登上商店屋顶。',-9.5,-12,0,Math.PI)
  ];
  for(const p of stations)if(field.floor(p.x,p.z,p.y)!==p.y)throw Error('Invalid station: '+p.label);
  for(const el of document.querySelectorAll('[data-width]'))el.setAttribute('aria-pressed',String(Number(el.dataset.width)===size));
  reset(index);
}
function reset(i){
  index=i;
  const {label,note,x,y,z,angle,tilt}=stations[i];
  actor={x,y,z,vy:0,grounded:true};yaw=angle;pitch=tilt;trace=[[x,z]];distance=0;
  keys.clear();jump=false;
  by('station').textContent=label;by('hint').textContent=note;
  for(const [j,el] of [...by('stops').children].entries())el.setAttribute('aria-pressed',String(i===j));
}
change(45);
for(const [i,p] of stations.entries()){
  const b=document.createElement('button');
  b.textContent=p.label;b.onclick=()=>{reset(i);view.focus();};
  by('stops').appendChild(b);
}
for(const el of document.querySelectorAll('[data-width]'))el.onclick=()=>{
  change(Number(el.dataset.width));view.focus();
};
by('reset').onclick=()=>{reset(index);view.focus();};
reset(index);
function aim(dx,dy){
  yaw-=dx;pitch=Math.min(1.36,Math.max(-1.36,pitch-dy));
}
function clearInput(){keys.clear();jump=false;drag=null;}
by('lock').onclick=async()=>{
  try{view.focus();await view.requestPointerLock();}
  catch{by('lock').textContent='请拖动转向';}
};
document.addEventListener('pointerlockchange',()=>{
  clearInput();by('lock').textContent=document.pointerLockElement===view?'Esc 释放':'锁定鼠标';
});
document.addEventListener('pointerlockerror',()=>{by('lock').textContent='请拖动转向';});
view.addEventListener('pointerdown',e=>{
  if(e.button!==0||document.pointerLockElement)return;
  view.focus();view.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
});
view.addEventListener('lostpointercapture',()=>drag=null);
view.addEventListener('pointermove',e=>{
  if(!drag||document.pointerLockElement)return;
  aim((e.clientX-drag[0])*.005,(e.clientY-drag[1])*.005);drag=[e.clientX,e.clientY];
});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===view)aim(e.movementX*.003,e.movementY*.003);});
window.addEventListener('blur',()=>{clearInput();if(document.pointerLockElement===view)document.exitPointerLock();});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Escape'){
    clearInput();if(document.pointerLockElement===view)document.exitPointerLock();return;
  }
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return;
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
  if(e.repeat)return;
  keys.add(e.code);
  if(e.code==='Space')jump=true;
  if(e.code==='KeyR')reset(index);
  if(/^Digit[123]$/.test(e.code))change([36,45,54][Number(e.code.at(-1))-1]);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function step(){
  const held=k=>Number(keys.has(k));
  aim((held('ArrowRight')-held('ArrowLeft'))*.035,(held('ArrowDown')-held('ArrowUp'))*.026);
  const f=held('KeyW')-held('KeyS'),s=held('KeyD')-held('KeyA');
  const speed=5/60/Math.max(1,Math.hypot(f,s)),co=Math.cos(yaw),si=Math.sin(yaw);
  const {x,z}=actor;
  field.move(actor,(s*co-f*si)*speed,(-s*si-f*co)*speed,jump);
  jump=false;
  distance+=Math.hypot(x-actor.x,z-actor.z);
  const prev=trace.at(-1);
  if(Math.hypot(actor.x-prev[0],actor.z-prev[1])>.15){
    trace.push([actor.x,actor.z]);if(trace.length>500)trace.shift();
  }
}
function radar(){
  const m=map;
  m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,560,560);
  const k=552/size;
  m.setTransform(k,0,0,k,280,280);m.fillStyle='#2f4057';m.fillRect(-size/2,-size/2,size,size);
  for(const b of arena.blocks){
    m.fillStyle=b.kind==='wall'?'#192437':'#'+palette[b.kind].toString(16).padStart(6,'0');
    m.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  }
  for(const goal of arena.holds){
    m.save();m.translate(goal.x,goal.z);m.rotate(Math.PI/4);
    m.fillStyle='#ffdc86';m.strokeStyle='#523718';m.lineWidth=2/k;m.fillRect(-.53,-.53,1.06,1.06);m.strokeRect(-.53,-.53,1.06,1.06);m.restore();
  }
  m.lineWidth=5/k;m.strokeStyle='#7fead9';m.beginPath();for(const [x,z] of trace)m.lineTo(x,z);m.stroke();
  m.translate(actor.x,actor.z);m.rotate(-yaw);m.fillStyle='#75ffe1';m.strokeStyle='#092d34';m.lineWidth=3/k;
  m.beginPath();m.moveTo(0,-20/k);m.lineTo(14/k,14/k);m.lineTo(0,8/k);m.lineTo(-14/k,14/k);m.closePath();m.fill();m.stroke();
  by('telemetry').textContent='行走 '+distance.toFixed(1)+' m　高度 '+actor.y.toFixed(2)+' m';
}
let last=0,acc=0;
function draw(t){
  acc+=Math.min((t-last)/1000,.2);last=t;
  while(acc+1e-9>=1/60){acc-=1/60;step();}
  camera.rotation.set(pitch,yaw,0,'YXZ');
  camera.position.set(actor.x,stairY(arena,actor)+1.39,actor.z);
  horizon.position.copy(camera.position);
  for(const label of markers.children)label.visible=label.position.distanceToSquared(camera.position)>6;
  radar();renderer.render(scene,camera);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
