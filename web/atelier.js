import * as T from 'three';
import {expression,faceWeights} from '../echo/expression.ts';
import {dollMotion} from '../echo/doll-motion.ts';
import {poseAt} from './motion.js';
import {form,atlas} from 'virtual:atelier';

// The display mesh uses the study's bind pose, with two extra articulated
// legs. Mesh, face targets, albedo and materials are shared across seats.
async function readCast(){
  const [buf,albedo]=await Promise.all([
    fetch(form).then(r=>{if(!r.ok)throw Error('Missing doll');return r.arrayBuffer();}),
    new T.TextureLoader().loadAsync(atlas),
  ]);
  let offset=0;
  function read(Type,n){
    const a=new Type(buf,offset,n);offset+=a.byteLength;return a;
  }
  function unpack(features){
    const [n,m]=read(Uint32Array,2);
    const g=new T.BufferGeometry();
    const attr=(key,data,d,normal=false)=>g.setAttribute(key,new T.BufferAttribute(data,d,normal));
    attr('position',Float32Array.from(read(Int16Array,n*3),v=>v/16384),3);
    attr('normal',read(Int8Array,n*3),3,true);
    const finish=read(Uint8Array,n*3);
    if(features){
      attr('color',Float32Array.from(finish,v=>(v/255)**2.2),3);
      g.morphTargetsRelative=true;
      g.morphAttributes.position=Array.from({length:6},()=>new T.BufferAttribute(
        Float32Array.from(read(Int16Array,n*3),v=>v/320000),3));
    }else{
      attr('weave',finish,3,true);
      attr('uv',read(Uint16Array,n*2),2,true);
      const indices=read(Uint8Array,n*4),weights=read(Uint8Array,n*4);
      // The study kept both boots planted. Split each walking leg at the
      // knee, preserving its total weight and all skirt influences.
      for(let i=0;i<n;i++){
        const y=g.attributes.position.getY(i);
        if(y>.268)continue;
        const bend=1-T.MathUtils.smoothstep(y,.11,.268);
        let free=-1,leg=-1;
        for(let j=4*i;j<4*i+4;j++){
          if(!weights[j])free=j;
          else if(indices[j]===16||indices[j]===18)leg=j;
        }
        if(leg<0)continue;
        if(bend===1){indices[leg]++;continue;}
        if(free<0)continue;
        indices[free]=indices[leg]+1;
        weights[free]=Math.round(weights[leg]*bend);
        weights[leg]-=weights[free];
      }
      attr('skinIndex',indices,4);
      attr('skinWeight',weights,4,true);
    }
    g.setIndex(new T.BufferAttribute(read(Uint32Array,m),1));
    return g;
  }
  albedo.flipY=false;
  albedo.colorSpace=T.SRGBColorSpace;
  albedo.anisotropy=4;
  const dress=unpack(false),eye=unpack(true);
  if(offset!==buf.byteLength)throw Error('Doll data size mismatch');
  return {dress,eye,albedo};
}

function fibreMaterial(map,layer){
  const material=new T.MeshStandardMaterial({map,roughness:.86,metalness:0});
  material.customProgramCacheKey=()=> 'velvet-'+layer;
  material.onBeforeCompile=shader=>{
    const declarations='varying vec3 finish; varying vec3 restCoord; const float layer='+layer.toFixed(3)+';\n';
    shader.vertexShader='attribute vec3 weave;\n'+declarations+shader.vertexShader
      .replace('#include <begin_vertex>',`
        finish=weave;
        restCoord=position;
        float len=smoothstep(.2,.6,weave.z)*.008+.00035;
        vec3 transformed=position+normal*len*layer;
        transformed.y-=len*.46*layer*layer;
      `);
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 coord=restCoord;
        coord.x+=sin(restCoord.y*22.+restCoord.x*7.)*.007;
        coord.z+=sin(restCoord.y*19.+restCoord.z*11.)*.008;
        vec3 g=fract(floor(coord*vec3(681.,246.,680.))*vec3(.1031,.103,.0973));
        g+=dot(g,g.yzx+33.33);
        float lint=fract((g.x+g.y)*g.z);
        float distanceToEye=length(vViewPosition);
        float shellVisibility=1.-smoothstep(6.5-layer*3.78,7.2-layer*4.0,distanceToEye);
        if(layer>0. && (finish.z<.30 || lint<1.-(.44-.39*layer)*shellVisibility))discard;
        // The exported study has dense, narrow UV islands at the old lashes
        // and mouth. Lay continuous cheek dye on the smooth face in bind
        // space, preserving the embroidery and the individual beauty mark.
        float skin=(1.-smoothstep(.192,.235,finish.z))*smoothstep(1.04,1.07,restCoord.y)
          *smoothstep(.068,.177,restCoord.z)*(1.-smoothstep(1.292,1.387,restCoord.y))
          *(1.-smoothstep(.16,.226,abs(restCoord.x)));
        if(skin>0.){
          vec2 p=restCoord.xy;
          vec2 cheek=(vec2(abs(p.x),p.y)-vec2(.141,1.165))/vec2(.067,.045);
          vec2 socket=(vec2(abs(p.x-.005),p.y)-vec2(.111,1.249))/vec2(.087,.043);
          float edge=smoothstep(.12,.29,abs(p.x))+.82*(1.-smoothstep(1.04,1.125,p.y));
          vec3 peach=vec3(.898,.594,.529)-vec3(.082,.091,.081)*edge;
          peach-=vec3(.038,.231,.156)*exp(-dot(cheek,cheek));
          peach-=vec3(.117,.18,.139)*exp(-dot(socket,socket));
          peach*=.88+.12*smoothstep(1.46,1.53,2.868-p.y);
          float mole=distance(p,vec2(.1474,1.1792));
          peach=mix(vec3(.098,.031,.039),peach,smoothstep(.0037,.0065,mole));
          diffuseColor.rgb=mix(diffuseColor.rgb,peach,skin);
        }
        float fleece=smoothstep(.24,.54,finish.z);
        diffuseColor.rgb *= (1.+(.034+.112*fleece)*(lint-.5))*(1.+layer*.103);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=finish.y;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.x;')
      .replace('#include <opaque_fragment>',`
        float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=glint*finish.z*(.023+.184*sqrt(diffuseColor.rgb));
        outgoingLight+=skin*diffuseColor.rgb*vec3(.049,.028,.024);
        #include <opaque_fragment>
      `);
  };
  return material;
}

const pivots=[
  [0,0,0], [0,.58,0], [0,.675,0], [0,.98,.032], [.002,1.054,.027],
  [-.185,.949,.018],[-.305,.75,.05],[-.358,.598,.093],
  [.198,.939,.012],[.294,.752,.045],[.359,.596,.087],
  [.294,1.305,.061],[.308,1.062,.107],[-.29,1.294,.093],[0,1.195,-.225],[0,.669,0],
  [-.118,.39,0],[-.118,.18,0],[.118,.39,0],[.118,.18,0]
];
const parents=[-1,0,1,2,3,2,5,6,2,8,9,4,11,4,4,1,0,16,0,18];
const clamp=(v,n)=>Math.max(-n,Math.min(n,v));
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);

export async function detailedCast(own,props,bindCloth){
  const {dress,eye,albedo}=await readCast();
  const root=new T.Group(),actors=new Map();
  const cloth=[0,.31,.64,.96].map(x=>fibreMaterial(albedo,x));
  const silk=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  silk.onBeforeCompile=shader=>{
    // The iris and the two bright pinpoints are already separate stitched
    // meshes in the face. Preserve dark velvet on the surrounding lash.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float pearl=smoothstep(.78,.97,diffuseColor.b);
      float thread=smoothstep(.006,.13,diffuseColor.r)*(1.-smoothstep(.1,.31,diffuseColor.g));
      outgoingLight+=pearl*vec3(.51,.506,.488)+thread*vec3(.047,.012,.004);
      #include <opaque_fragment>
    `);
  };
  if(bindCloth)for(const layer of cloth)bindCloth(layer);
  function spawn(id){
    const group=new T.Group();
    const bones=pivots.map(()=>new T.Bone());
    bones.forEach((bone,i)=>{
      const parent=parents[i];
      bone.position.fromArray(pivots[i]);
      if(parent>=0)bone.position.sub(new T.Vector3().fromArray(pivots[parent]));
      (bones[parent]??group).add(bone);
    });
    group.updateMatrixWorld(true);
    const skeleton=new T.Skeleton(bones);
    const layers=cloth.map((mat,i)=>{
      const skin=new T.SkinnedMesh(dress,mat);
      skin.castShadow=i===0;
      skin.receiveShadow=true;
      skin.bind(skeleton,new T.Matrix4());
      group.add(skin);
      return skin;
    });
    const face=new T.Mesh(eye,silk);
    face.position.fromArray(pivots[4]).negate();
    face.receiveShadow=true;
    bones[4].add(face);
    const grip=new T.Group();
    bones[7].add(grip);
    own(group);
    root.add(group);
    const state={group,bones,layers,face,skeleton,grip,motion:dollMotion(),ready:0,propQ:new T.Quaternion(),tilt:new T.Euler()};
    actors.set(id,state);
    return state;
  }
  function doll(p,dt,t,eye,lobby,look){
    const a=actors.get(p.id)??spawn(p.id);
    const {bones:b,group:g,face,layers,grip}=a;
    g.visible=true;
    const d=Math.min(.06,dt);
    const pose=a.motion(p,t,p.id,lobby);
    const {pace,heading,turn,wave,air,glance,stride,head,sway,land,jump,heave}=pose;
    const mood=expression(t,p.id,pace,turn,jump,land,lobby,look);
    const {yaw=0,pitch=0,twist=0,lean=0,trail=0}=look??{};
    g.position.set(p.x,p.y+.006,p.z);
    g.rotation.y=heading;
    g.scale.setScalar((lobby?(p.scale>1.1?1.23:1.04):1.035)*(p.hp?1:Math.max(.02,p.dead/42)));
    const close=eye.distanceToSquared(g.position);
    for(let i=1;i<layers.length;i++)layers[i].visible=lobby||close<=(i===1?37:i===2?22:12);
    b[1].position.y=.58+pose.hip;
    b[1].rotation.set(pose.bend,.093*stride+.16*sway,.039*stride-.075*sway);
    b[2].rotation.set(.009*wave-.04*(p.flash??0)/6-lean,-.136*stride+.04*glance-.15*sway+twist,-.022*wave-.032*pose.rootSwing+lean*yaw*.58);
    b[3].rotation.set(pose.nod+.41*pitch,(head+yaw)*.32,.029*glance);
    b[4].rotation.set(-.038+.014*air+.59*pitch+.52*lean,(head+yaw)*.68,.029*glance-.019*wave+mood.tilt);
    pose.curls.forEach((angles,i)=>b[11+i].rotation.set(...angles));
    b[11].rotation.z+=trail*.4;
    b[12].rotation.z+=trail*.36;
    b[13].rotation.y+=trail*.49;
    b[14].rotation.y+=trail*.72;
    for(const leg of [16,18]){
      const foot=leg===16?pose.left:pose.right;
      b[leg].rotation.set(foot.flex,0,foot.spread);
      b[leg+1].rotation.x=foot.knee;
      b[leg].position.y=.39+foot.offset;
    }
    const weights=face.morphTargetInfluences;
    faceWeights(mood).forEach((value,i)=>weights[i]=value);
    const hold=lobby?0:1;
    const {model,dip,roll,pull}=lobby?{model:0,dip:0,roll:0,pull:0}:poseAt(p);
    const active=!!p.kick||!!p.alert;
    a.ready+=((active?1:0)-a.ready)*(1-Math.exp(-d*14));
    const raise=hold*a.ready*(1-dip)*(1-roll);
    const swing=hold*(.02*wave+.045*stride+.047*heave+.12*land-.055*jump);
    b[5].rotation.set(-.038*wave-.44*hold-.35*raise+swing,.15*hold,.30*hold-.02*air);
    b[6].rotation.set(-1.51*hold+.69*raise,.70*hold-.21*raise,.60*hold-.22*raise);
    b[8].rotation.set(.029*wave-.91*hold-.12*raise+swing,-.54*hold,-.38*hold+.023*air);
    b[9].rotation.set(-.48*hold+.46*pull,-.52*hold-.21*roll,-.5*hold);
    b[5].rotation.x+=.84*dip-.14*roll;
    b[8].rotation.x+=.61*dip+.44*pull;
    grip.visible=!lobby;
    if(!lobby){
      const item=props[model]??props[0];
      if(grip.children[0]?.name!==item.name)grip.clear().add(item.clone());
      grip.position.set(.016,-.038,.044);
      grip.scale.setScalar(.9);
      grip.quaternion.copy(b[5].quaternion).multiply(b[6].quaternion).invert()
        .multiply(a.propQ.setFromEuler(a.tilt.set(.082+.02*(p.kick??0)-.12*raise-.84*dip,
          Math.PI+1.09-.86*raise,-.14+.036*stride+.26*roll)));
    }
    return {left:pose.left,right:pose.right,heading,scale:g.scale.x};
  }
  return {root,doll,hide(){for(const a of actors.values())a.group.visible=false;},
    dispose(){for(const a of actors.values())a.skeleton.dispose();}};
}
