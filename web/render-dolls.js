import {yunGaze} from '../echo/yun-gaze.ts';
import * as T from 'three';
import {poseAt,carry,eyePose} from '../echo/hand-pose.ts';
import {weapons} from '../echo/equipment.ts';
import {fieldGloves} from './field-gloves.js';
import {sleeveCuts} from '../echo/sleeve-cuts.js';
import { getPlushBumpMap } from '../src/textures.js';
import { standIn } from '../echo/stand-in.ts';
import grips from '../assets/portrait-grips.json' with { type:'json' };

// The two visual tracks in the staged art are already in Three's Y-up space.
export async function loadProps() {
  return Promise.all(Array.from({ length:weapons.length }, async (_, slot) => {
    const response = await fetch('/gear/' + slot + '.json');
    if (!response.ok) throw new Error('无法加载道具 ' + slot);
    const { parts } = await response.json(), group = new T.Group();
    const finish = new T.MeshStandardMaterial({vertexColors:true});
    finish.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec2 finish; varying vec2 surf; varying vec3 brushed;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nsurf=finish; brushed=position;');
      shader.fragmentShader='varying vec2 surf; varying vec3 brushed;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 uv=brushed.zy+brushed.x*vec2(.52,.31);
          float grain=sin(uv.y*5900.)*(1.-smoothstep(.0002,.0012,fwidth(uv.y)));
          diffuseColor.rgb*=.97+.045*grain;
        `)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(surf.x,.0,.9);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(surf.y+.025*grain,.19,.91);');
    };
    for (const { vertices, indices } of parts) {
      const geometry = new T.BufferGeometry(), colors = new Float32Array(vertices.length/11*3);
      const data = new T.InterleavedBuffer(new Float32Array(vertices), 11);
      const color = new T.Color();
      for (let i = 0; i < data.count; ++i) {
        const j = i*11+8;
        color.setRGB(vertices[j]/255, vertices[j+1]/255, vertices[j+2]/255, T.SRGBColorSpace).toArray(colors,i*3);
      }
      geometry.setAttribute('position', new T.InterleavedBufferAttribute(data,3,0));
      geometry.setAttribute('normal', new T.InterleavedBufferAttribute(data,3,3));
      geometry.setAttribute('finish', new T.InterleavedBufferAttribute(data,2,6));
      geometry.setAttribute('color', new T.BufferAttribute(colors,3));
      geometry.setIndex(indices);
      geometry.computeBoundingBox();
      group.add(new T.Mesh(geometry, finish));
    }
    group.name = String(slot);
    return group;
  }));
}

function standInRig(sphere, bindCloth) {
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  const material = new T.MeshStandardMaterial({roughness:.87});
  bindCloth?.(material);
  function limb({pivot,center,radius}, side=1) {
    const joint = new T.Group(), mesh = new T.Mesh(sphere,material);
    joint.position.set(side*pivot[0],pivot[1],pivot[2]);
    mesh.position.set(side*center[0],center[1],center[2]);
    mesh.scale.fromArray(radius);
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
    body.add(joint);
    return joint;
  }
  limb(standIn.body);
  return {root,body,material,head:limb(standIn.head),
    leftArm:limb(standIn.arm,-1),rightArm:limb(standIn.arm),
    leftLeg:limb(standIn.leg,-1),rightLeg:limb(standIn.leg)};
}

// Articulated GLBs share geometry and atlases. Clone each material once per
// seat so hit flashes never bleed into another player's costume.
function portraitRig(template,bindCloth){
  const root=template.clone(), materials=new Map();
  root.traverse(node=>{
    if(!node.isMesh)return;
    if(!materials.has(node.material)){
      const local=node.material.clone();
      bindCloth?.(local);
      materials.set(node.material,local);
    }
    node.material=materials.get(node.material);
  });
  const rig={root,template,materials};
  for(const joint of ['body','head','leftArm','rightArm','leftLeg','rightLeg','hairSwing','gaze'])
    rig[joint]=root.getObjectByName(joint);
  rig.base=rig.body.position.y;
  return rig;
}

function armFrame(axis,top){
  const along=axis.clone().normalize(),across=new T.Vector3().crossVectors(along,top).normalize();
  return new T.Matrix4().makeBasis(across,along,new T.Vector3().crossVectors(across,along));
}
// Project the microfibres in arm space. The portrait UVs stretch across the
// sides of the sleeves and would enlarge each fibre in a close-up.
function gloveMaterial(source,scale){
  const mat=source.clone();
  mat.roughness=.94;
  mat.bumpMap=getPlushBumpMap();
  mat.bumpScale=.001;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pileScale={value:scale*3.8};
    shader.vertexShader='uniform float pileScale; varying vec3 pileCoord, pileAxis;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        pileCoord=position*pileScale;
        pileAxis=abs(normal);
      `);
    shader.fragmentShader='varying vec3 pileCoord, pileAxis;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 weight=pow(pileAxis,vec3(4.));
        vec3 fibre=vec3(texture2D(bumpMap,pileCoord.yz).r,texture2D(bumpMap,pileCoord.xz).r,
                        texture2D(bumpMap,pileCoord.xy).r);
        float fleck=dot(weight,fibre)/max(.001,dot(weight,vec3(1.)));
        diffuseColor.rgb*=.38+1.24*fleck;
      `);
  };
  return mat;
}
function infectedSleeves(template,key){
  const pair=new T.Group();
  pair.name=key;
  // Joint names follow the front-facing illustration. Switch sides when
  // looking out through the character's eyes so thumbs turn inward.
  for(const [index,joint] of ['rightArm','leftArm'].entries()){
    const side=index*2-1,hand=new T.Group(),cuff=new T.Group();
    const arm=template.getObjectByName(joint).clone();
    // The last value compensates for perspective in the source portrait.
    const [x,y,z,scale]=grips[key][1-index],grip=new T.Vector3(x,y,z);
    // The raised titan has the palm facing forward in its source pose.
    const up=key==='titan_b'?new T.Vector3(0,1,.15):new T.Vector3(0,0,1);
    const source=armFrame(grip,up);
    const view=armFrame(new T.Vector3(-side*.43,.66,-.67),new T.Vector3(-side*.48,1,.5));
    cuff.quaternion.setFromRotationMatrix(view.multiply(source.transpose()));
    cuff.scale.setScalar(scale);
    arm.position.copy(grip).negate();
    arm.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=node.receiveShadow=false;
      node.material=gloveMaterial(node.material,scale);
    });
    cuff.add(arm);
    hand.add(cuff);
    pair.add(hand);
  }
  return pair;
}

export function makeCast(resources, props,bindCloth) {
  const hands = new Map(), instances = new Map();
  const gloves=fieldGloves(),shortGloves=fieldGloves(true),sleeves=new Map();
  for(const g of shortGloves)resources(g);
  // Keep the complete source hands for the lobby. Only the gameplay clone
  // draws the sleeve islands up to the wrist, then fits the new hands.
  function sleeveMeshes(rig,key){
    if(!sleeveCuts[key])return [];
    return [rig.leftArm,rig.rightArm].map((arm,i)=>{
      const mesh=arm.isMesh?arm:arm.children.find(n=>n.isMesh);
      const full=mesh.geometry;
      if(!sleeves.has(full)){
        const g=full.clone();
        g.setDrawRange(0,sleeveCuts[key][i]);
        sleeves.set(full,g);
      }
      return {mesh,full,cut:sleeves.get(full)};
    });
  }
  for(const glove of gloves)for(const mesh of glove.children){
    if(mesh.material.roughness>.88){
      mesh.material.bumpMap=getPlushBumpMap();mesh.material.bumpScale=.0012;
    }
  }
  const sphere = new T.SphereGeometry(1,20,14);
  const root = new T.Group(), foreground = new T.Group();
  // Barrel clusters coast to a stop. Display only, one angle per seat.
  const rotors=new Map();
  function rotor(id,kick=0,time=0){
    const r=rotors.get(id)??{angle:0,rate:0,time};
    const dt=Math.min(.1,Math.max(0,time-r.time));
    r.rate+=((kick?32:0)-r.rate)*(1-Math.exp(-dt*(kick?14:1.9)));
    r.angle=(r.angle+r.rate*dt)%(2*Math.PI);r.time=time;
    rotors.set(id,r);
    return r.angle;
  }
  for (const prop of props) resources(prop);
  function cached(pool, key, build) {
    if (!pool.has(key)) {
      const art = build();
      resources(art);
      pool.set(key, art);
    }
    return pool.get(key);
  }
  function release(rig){
    root.remove(rig.root);
    if(rig.materials)for(const material of rig.materials.values())material.dispose();
    else rig.material.dispose();
  }
  function doll(p, dt, time, attention, template=null, portrait=false, variant=null,poseTime=time) {
    let rig = instances.get(p.id);
    if (!rig || (rig.template??null)!==template) {
      if(rig)release(rig);
      rig = template?portraitRig(template,bindCloth):standInRig(sphere,bindCloth);
      rig.sleeves=template?sleeveMeshes(rig,variant):[];
      rig.shoulders=[rig.leftArm.position.clone(),rig.rightArm.position.clone()];
      instances.set(p.id,rig);
      root.add(rig.root);
    }
    const {root:actor,body,head,leftArm,rightArm}=rig;
    actor.visible=true;
    actor.position.set(p.x,p.y,p.z);
    const heading=Math.atan2(p.fx,p.fz);
    if(p.portrait||!rig.lastTime||time-rig.lastTime>.18)actor.rotation.y=heading;
    const turn=heading-actor.rotation.y;
    const diff=Math.atan2(Math.sin(turn),Math.cos(turn));
    actor.rotation.y+=diff*(1-Math.exp(-dt*16));
    rig.lastTime=time;

    const infected=p.infected||p.mother;
    const size=portrait?1.23:(p.mother?1.32:infected?1.2:1.13)*(p.hp?1:Math.max(.06,p.dead/42));
    actor.scale.set(size*(p.mother&&!template?standIn.motherWidth:1),size,size);
    const pace=p.speed??0, phase=(p.step??0)*Math.PI;
    const stride=Math.sin(phase)*Math.min(1.3,pace/6);
    const wave=Math.sin(time*1.9+p.id*1.37);
    const hit=Math.min(1,(p.flash??0)/6);
    const age=infected?1-Math.min(1,(p.change??0)/(p.mother?39:47)):1;
    const smooth=T.MathUtils.smoothstep;
    const fold=smooth(age,0,.19)-smooth(age,.24,.52);
    const flare=smooth(age,.22,.47)-smooth(age,.58,1);
    const {bend=0,roll:tilt=0,squash=0,side=0}=p.flinch??{};
    const stretch=.087*flare-.14*fold-.123*squash;
    if(rig.materials){
      for(const [source,local] of rig.materials){
        const glow=source.emissive;
        local.emissive.setRGB(glow.r+.082*hit,glow.g+.15*flare+.034*hit,glow.b+.085*flare+.012*hit);
      }
    }else{
      rig.material.color.setHex(infected?standIn.green:standIn.blue);
      rig.material.emissive.setRGB(.34*hit,.15*flare+.06*hit,.085*flare);
    }
    body.scale.set(1-.48*stretch,1+stretch,1-.096*squash);
    body.position.y=(rig.base??0)+.009*(1+wave)+.08*Math.abs(Math.cos(phase))*Math.min(1.3,pace/6);
    body.rotation.set(.025*pace-.07*hit+.105*fold-.066*flare-(attention?.lean??0)-.34*bend,(attention?.twist??0)-.14*tilt,.11*stride+.31*tilt);
    head.rotation.set(.165*fold-.091*flare+(attention?.pitch??0)+.52*(attention?.lean??0)+.16*bend,
      .035*wave+T.MathUtils.clamp(diff*.48,-.42,.42)+(attention?.yaw??0)-.18*tilt,.12*tilt);
    rig.leftLeg.rotation.x=stride*.65-.38*squash;
    rig.rightLeg.rotation.x=-stride*.65+.38*squash;
    if(rig.gaze){
      const weights=yunGaze(poseTime,p.id,attention,diff,Math.min(1,(p.flash??0)/6));
      for(let i=0;i<weights.length;i++)rig.gaze.morphTargetInfluences[i]=weights[i];
    }
    if(rig.hairSwing)rig.hairSwing.rotation.set(-.08*stride,.03*wave-T.MathUtils.clamp(diff*.2,-.22,.22)
      +(rig.gaze?.isMesh?(attention?.trail??0)*.49:0),.028*wave);
    for(const {mesh,full,cut} of rig.sleeves)mesh.geometry=portrait||infected?full:cut;
    if(portrait||infected){
      if(rig.accessory)rig.accessory.visible=false;
      leftArm.position.copy(rig.shoulders[0]);rightArm.position.copy(rig.shoulders[1]);
      leftArm.quaternion.identity();rightArm.quaternion.identity();
      leftArm.scale.setScalar(1);rightArm.scale.setScalar(1);
    }
    if(portrait){
      const sway=Math.sin(time*.94);
      body.rotation.y=.14*sway;
      head.rotation.y-=.07*sway;
      head.rotation.z=.044*Math.sin(time*.84);
      leftArm.rotation.z=-.026*(wave+1);
      rightArm.rotation.z=.026*(1-wave);
      return;
    }
    if (infected) {
      if(rig.accessory)rig.accessory.visible=false;
      const swing=Math.sin(Math.PI*(p.swing??0)/21);
      const reach=.66*fold+.49*flare;
      leftArm.rotation.set((swing>0?-.35-1.3*swing:-.25+.28*stride)-reach,0,-.36*flare-.31*squash);
      rightArm.rotation.set((swing>0?-.35-1.45*swing:-.25-.28*stride)-reach,0,.36*flare+.31*squash);
      if(template){
        leftArm.scale.setScalar(1-(side===-1?.16:0)*Math.max(0,squash));
        rightArm.scale.setScalar(1-(side===1?.16:0)*Math.max(0,squash));
      }
    } else {
      const held=carry(template?variant:'standIn',{...p,rotor:rotor(p.id,p.kick,time)},...rig.shoulders,stride,wave);
      const prop=props[held.model]??props[0];
      if(rig.accessory?.name!==prop.name){
        rig.accessory?.removeFromParent();rig.accessory=prop.clone();
        if(template)for(const glove of shortGloves)rig.accessory.add(glove.clone());
        body.add(rig.accessory);
      }
      rig.accessory.visible=true;
      rig.accessory.position.copy(held.at);
      rig.accessory.quaternion.set(held.q.x,held.q.y,held.q.z,held.q.w);
      rig.accessory.scale.setScalar(held.factor);
      rig.accessory.children[1].position.copy(held.travel);
      rig.accessory.children[1].quaternion.set(held.turn.x,held.turn.y,held.turn.z,held.turn.w);
      if(template){
        const {main,support,supportTurn:r,size}=held.gloves;
        const [, ,hand,off]=rig.accessory.children;
        hand.position.copy(main);off.position.copy(support);
        hand.scale.setScalar(size);off.scale.setScalar(size);
        off.quaternion.set(r.x,r.y,r.z,r.w);
      }
      for(const [arm,joint] of [[leftArm,held.main],[rightArm,held.support]]){
        arm.position.copy(joint.at);arm.scale.copy(joint.s);
        arm.quaternion.set(joint.q.x,joint.q.y,joint.q.z,joint.q.w);
      }
    }
  }
  function firstPerson(p, view, time, template=null, variant=null, aspect=16/9) {
    view={...view,rack:p.rack,ammo:p.ammo,rotor:p.infected?0:rotor('eye',view.kick,time)};
    const {model}=poseAt(view);
    const key = p.infected ? template??'infected' : model;
    const item = cached(hands, key, () => {
      if (p.infected) {
        if(template)return infectedSleeves(template,variant);
        const pair = new T.Group();
        const material = new T.MeshStandardMaterial({color:standIn.green,roughness:.87});
        for (let i=0;i<2;i++) {
          const hand=new T.Group(), arm=new T.Mesh(sphere,material);
          arm.scale.set(.09,.36,.083);
          arm.position.y=-.24;
          hand.add(arm);
          pair.add(hand);
        }
        return pair;
      }
      const group=props[model].clone();
      for(const glove of gloves)group.add(glove.clone());
      return group;
    });
    if (foreground.children[0] !== item) foreground.clear().add(item);
    const move = Math.min(1, p.speed / 5), phase = p.step * Math.PI;
    if (p.infected) {
      const swing = Math.sin(Math.PI * (p.swing ?? 0) / 21);
      const rise = Math.sin(Math.PI * (p.change ?? 0) / (p.mother ? 39 : 47));
      foreground.position.set(.009*move*Math.sin(phase),-.009*move*Math.cos(phase*2),0);
      foreground.rotation.set(0,0,0);
      for(let i=0;i<2;i++) {
        const s = i*2-1, paw = item.children[i];
        const breathe = Math.sin(time*2.7+s*.64);
        const reach = (s>0 ? 1 : .61)*swing;
        if(template){
          const width=Math.min(1.18,aspect/(16/9));
          // Keep the shoulder below the viewport, even on the short red
          // sleeves at full extension. Allow a little give in the stuffing.
          paw.scale.set(1,1+.09*reach,1+.09*reach);
          paw.position.set(s*width*(.398-.158*reach+.005*breathe),
            -.166+.071*reach+.025*rise+.012*s*move*Math.sin(phase)+.005*breathe,
            -.66-.073*reach-.012*rise);
          paw.rotation.set(.031*breathe+.136*reach,-s*.16*reach,
            s*(.024*breathe+.094*rise-.21*reach),'ZXY');
          continue;
        }
        paw.position.set(s*(.43-.089*reach+.004*breathe),
          -.246+.053*reach+.014*rise+.014*s*move*Math.sin(phase)+.004*breathe,
          -.641-.076*reach-.012*rise);
        paw.rotation.set(-.78-.54*reach+.026*breathe,-s*(.39+.16*reach),
          s*(.83+.021*breathe+.095*rise-.17*reach),'ZXY');
      }
      return;
    }
    const {at,q,travel,turn,main,support,supportTurn:r}=eyePose(view,time,p.speed,p.step,p.dash??0);
    foreground.position.copy(at);
    foreground.quaternion.set(q.x,q.y,q.z,q.w);
    item.children[1].position.copy(travel);
    item.children[1].quaternion.set(turn.x,turn.y,turn.z,turn.w);
    item.children[2].position.copy(main);
    item.children[3].position.copy(support);
    item.children[3].quaternion.set(r.x,r.y,r.z,r.w);
  }
  function hide() { for (const rig of instances.values()) rig.root.visible = false; }
  return { root, foreground, doll, firstPerson, hide, dispose() {
    for (const rig of instances.values()) release(rig);
    instances.clear();
    for(const g of sleeves.values())g.dispose();
    sleeves.clear();hands.clear();
    foreground.clear();
    sphere.dispose();
  } };
}
