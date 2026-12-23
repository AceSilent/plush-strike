import {yunGaze} from '../../echo/yun-gaze.ts';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const items=window.dolls;
const $=s=>document.querySelector(s);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const canvas=renderer.domElement;
$('#stage').append(canvas);
const scene=new T.Scene();
const env=new RoomEnvironment();
const pmrem=new T.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(env,.05).texture;scene.environmentIntensity=.23;
env.dispose();pmrem.dispose();
const camera=new T.PerspectiveCamera(26,1,.05,25);
const light=(c,p,x,y,z)=>{
 const l=new T.DirectionalLight(c,p);
 l.position.set(x,y,z);scene.add(l);
 return l;
};
scene.add(new T.HemisphereLight(0xfff2ec,0xf8dada,1.22));
light(0xffefdf,1.83,-3,4,5);
light(0xddeaff,1.14,4,1,3);
light(0xffc38b,2.78,-3,3,-4);
light(0xffdab9,1.11,4,3,-4);
const pivot=new T.Group();scene.add(pivot);
const shadow=(w,d,alpha,z)=>{
 const tex=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const a=((x-64)**2+(y-64)**2)/3800;
  tex.set([255,255,255,Math.round(Math.exp(-a*4)*255)],4*(x+128*y));
 }
 const t=new T.DataTexture(tex,128,128);t.needsUpdate=true;t.magFilter=T.LinearFilter;
 const p=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:t,color:0x351a21,opacity:alpha,transparent:true,depthWrite:false}));
 p.rotation.x=-Math.PI/2;p.position.z=z;p.position.y=-.002;pivot.add(p);return p;
};
shadow(2.35,1.54,.34,0);shadow(1.62,.9,.52,.01);
const loader=new GLTFLoader();
let fit=3.25,heading=0,elev=.075,scale=1,auto=false,walk=false,focus=null,held=null,loaded,serial=0;
function draw(){
 const r=Math.max(3.68,fit/camera.aspect)/scale;
 camera.position.set(0,.736+r*Math.sin(elev),r*Math.cos(elev));
 camera.lookAt(0,.736,0);
 pivot.rotation.y=heading;
 renderer.render(scene,camera);
}
function resize(){
 const w=$('#stage').clientWidth,h=$('#stage').clientHeight;
 camera.aspect=w/h;camera.updateProjectionMatrix();
 renderer.setSize(w,h);draw();
}
new ResizeObserver(resize).observe($('#stage'));
function clear(){
 if(!loaded)return;
 pivot.remove(loaded);
 const res=new Set();
 loaded.traverse(node=>{if(node.geometry)res.add(node.geometry);if(node.material){res.add(node.material);if(node.material.map)res.add(node.material.map);}});
 res.forEach(q=>q.dispose());
 loaded=null;
}
async function select(id){
 const key=++serial;
 delete document.body.dataset.ready;
 if(!Object.hasOwn(items,id))id=Object.keys(items)[0];
 const item=items[id];
 document.querySelectorAll('[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(id===b.dataset.id)));
 $('#name').textContent=item.label;
 $('#list [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
 $('#stats').textContent='载入中';
 const download=$('#download');
 if(download.protocol==='blob:')URL.revokeObjectURL(download.href);
 download.removeAttribute('href');
 const bin=Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0));
 const obj=await loader.parseAsync(bin.buffer,'');
 if(key!==serial){
   obj.scene.traverse(n=>{n.geometry?.dispose();n.material?.map?.dispose();n.material?.dispose()});
   return;
 }
 download.href=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}));
 download.download=id+'.glb';
 clear();
 loaded=obj.scene;
 const bounds=new T.Box3().setFromObject(loaded);
 fit=Math.max(2.18,Math.max(-bounds.min.x,bounds.max.x)*5.1+Math.max(-bounds.min.z,bounds.max.z));
 scale=1;
 pivot.add(loaded);
 loaded.traverse(n=>{if(n.material){
   n.material.side=T.FrontSide;
   if(n.material.map)n.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 }});
 focus=Object.fromEntries(['body','head','leftArm','rightArm','leftLeg','rightLeg','hairSwing','gaze'].map(k=>[k,loaded.getObjectByName(k)]));
 $('#stats').textContent=item.tris.toLocaleString('zh-CN')+' 三角面　·　'+item.joints+' 关节';
 resize();document.body.dataset.ready=id;
}
function pose(t){
 if(!focus)return;
 const s=walk?Math.sin(t):0,z=walk?Math.cos(t):0;
 focus.head.rotation.set(-.048*s,.175*s,-.055*z);
 focus.body.rotation.set(.03*s*s,-.052*s,.035*z);
 focus.body.position.y=focus.body.userData.base??=focus.body.position.y;
 focus.body.position.y+=.026*s*s;
 for(const [i,side] of ['left','right'].entries()){
   const a=(i?1:-1)*s;
   focus[side+'Leg'].rotation.x=.53*a;
   focus[side+'Arm'].rotation.x=-.39*a;
 }
 if(focus.hairSwing)focus.hairSwing.rotation.set(.085*z,.052*s,-.081*z);
}
for(const [id,item] of Object.entries(items)){
 const b=document.createElement('button');b.dataset.id=id;b.textContent=item.label;
 b.onclick=()=>select(id);$('#list').append(b);
}
const params=new URLSearchParams(location.search);
heading=Number(params.get('angle')||0)*Math.PI/180;
canvas.onpointerdown=e=>{held=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);auto=false;buttons();};
canvas.onpointermove=e=>{
 if(!held)return;
 heading+=(e.clientX-held[0])*.009;elev=Math.max(-.42,Math.min(.72,elev+(e.clientY-held[1])*.005));
 held=[e.clientX,e.clientY];draw();
};
canvas.onlostpointercapture=()=>{held=null};
canvas.onwheel=e=>{e.preventDefault();scale=Math.max(.7,Math.min(2,scale*Math.exp(-e.deltaY*.001)));draw()};
const buttons=()=>{for(const id of ['spin','walk'])$('#'+id).setAttribute('aria-pressed',String(id==='spin'?auto:walk))};
$('#spin').onclick=()=>{auto=!auto;buttons()};
$('#walk').onclick=()=>{walk=!walk;buttons();pose(0);draw()};
for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>{
 auto=false;buttons();scale=1;elev=.075;heading=Number(b.dataset.angle)*Math.PI/180;draw();
};
let prev=0;
function loop(ms){
 if(auto)heading+=Math.min(50,ms-prev)*.00067;
 if(focus?.gaze){
   const weights=yunGaze(ms*.001,0);
   weights.forEach((value,i)=>{focus.gaze.morphTargetInfluences[i]=value;});
 }
 if(walk)pose(ms*.0053);
 if(auto||walk||focus?.gaze)draw();
 prev=ms;requestAnimationFrame(loop);
}
select(params.get('id')||Object.keys(items)[0]).catch(err=>{$('#stats').textContent=String(err);console.error(err)});
loop(0);
