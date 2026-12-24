import * as T from 'three';
import {harbor} from '../echo/harbor.ts';
import {harborLife} from '../echo/harbor-scene.ts';
import {coastSun} from '../echo/sea-sky.ts';
import {lightVolume} from './courtyard-light.js';

// The town is requested on the first visit. Until it arrives the arena is an
// empty sky over the sea, which the rest of the renderer treats as any map.
export function harborTown(data){
  const root=new T.Group(),live=new T.Group(),fixed=[],textures={},owned=new Set();
  const sun=new T.Vector3(coastSun.x,coastSun.y,coastSun.z).normalize();
  const heaven={panorama:{value:null},painted:{value:0}};
  const dome=new T.Mesh(new T.SphereGeometry(124,32,18),new T.ShaderMaterial({side:T.BackSide,fog:false,depthWrite:false,uniforms:heaven,
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform sampler2D panorama;uniform float painted;
      void main(){
        vec3 d=normalize(dir);
        vec2 at=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
        gl_FragColor=vec4(mix(vec3(.45,.72,.95),texture2D(panorama,at).rgb,painted),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  dome.renderOrder=-2;
  root.add(dome,live);
  owned.add(dome.geometry).add(dome.material);
  const field=lightVolume({blocks:[],halfExtent:4},false);
  owned.add(field);

  // Sails, flags and gulls share two batches, rewritten every frame.
  const pose=new T.Object3D(),tone=new T.Color();
  const instances=(geometry,material,count)=>{
    const mesh=new T.InstancedMesh(geometry,material,count);
    owned.add(mesh).add(geometry).add(material);return mesh;
  };
  const place=(mesh,i,p,color)=>{
    pose.position.fromArray(p);pose.quaternion.fromArray(p,3);pose.scale.fromArray(p,7);
    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,tone.setHex(color));
  };
  const shapes={cube:new T.BoxGeometry(),sphere:new T.SphereGeometry(.5,14,9),cylinder:new T.CylinderGeometry(.5,.5,1,14)};
  const cloth=new T.MeshStandardMaterial({roughness:.88});
  const moving={};
  for(const k of ['cube','sphere']){
    const mesh=moving[k]=instances(shapes[k],cloth,160);
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;live.add(mesh);
  }
  harbor.draw((spec,p)=>{if(spec.glow)fixed.push([spec,p]);});
  const glow=new T.MeshBasicMaterial();
  for(const k of Object.keys(shapes)){
    const list=fixed.filter(([spec])=>spec.mesh===k);
    if(!list.length)continue;
    const mesh=instances(shapes[k],glow,list.length);
    list.forEach(([spec,p],i)=>{place(mesh,i,p,spec.color);tone.setHex(spec.color).multiplyScalar(1+.45*spec.glow);mesh.setColorAt(i,tone);});
    root.add(mesh);
  }
  function animate(time){
    let cube=0,sphere=0;
    harborLife((spec,p)=>place(moving[spec.mesh],spec.mesh==='cube'?cube++:sphere++,p,spec.color),time*60);
    moving.cube.count=cube;moving.sphere.count=sphere;
    for(const m of Object.values(moving)){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
    const drift=textures.water?.normalMap;
    if(drift)drift.offset.set(time*.011%1,time*.017%1);
  }

  let worker,closed=false,renderer;
  const arena={root,data,night:false,village:false,coast:true,sun,lamps:[],dome,field,animate,environment:null,ready:false,
    load(target,onReady){
      if(worker||closed)return;
      renderer=target;
      worker=new Worker(new URL('./harbor-worker.js',import.meta.url),{type:'module'});
      worker.onerror=e=>{console.warn('风车港载入失败',e.message);};
      worker.onmessage=({data:m})=>{
        if(closed)return;
        if(m.sky)sky(m.sky);
        else if(m.materials)finish(m.materials);
        else if(m.batches)sector(m);
        else if(m.done){worker.terminate();arena.ready=true;onReady?.();}
      };
    },
    dispose(){
      closed=true;worker?.terminate();
      for(const o of owned)o.dispose();
      owned.clear();
    }};
  function sky({width,height,data}){
    const map=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);
    map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;
    // Half floats filter everywhere, 32-bit floats do not.
    const half=new Uint16Array(data.length);
    for(let i=0;i<half.length;i++)half[i]=T.DataUtils.toHalfFloat(data[i]);
    const shown=new T.DataTexture(half,width,height,T.RGBAFormat,T.HalfFloatType);
    shown.wrapS=T.RepeatWrapping;shown.magFilter=shown.minFilter=T.LinearFilter;shown.needsUpdate=true;
    heaven.panorama.value=shown;heaven.painted.value=1;
    const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(map);
    pmrem.dispose();map.dispose();
    owned.add(shown).add(target);arena.environment=target.texture;
  }
  function finish(list){
    for(const [skin,{size,color,normal,roughness}] of Object.entries(list)){
      const image=(bytes,srgb)=>{
        if(!bytes)return null;
        const t=new T.DataTexture(bytes,size,size);
        t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
        t.generateMipmaps=true;t.anisotropy=8;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;
        owned.add(t);return t;
      };
      const m=textures[skin]=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness:.008,map:image(color,true),normalMap:image(normal,false)});
      owned.add(m);
    }
  }
  function sector({key,batches}){
    for(const b of batches){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(b.position,3));
      g.setAttribute('normal',new T.BufferAttribute(b.normal,4,true));
      g.setAttribute('uv',new T.BufferAttribute(b.uv,2));
      g.setAttribute('color',new T.BufferAttribute(b.color,4,true));
      g.setIndex(new T.BufferAttribute(b.index,1));
      g.computeBoundingSphere();
      const mesh=new T.Mesh(g,textures[b.skin]);
      mesh.receiveShadow=true;mesh.castShadow=key!=='far'&&!['water','street','plaza','grass','sand'].includes(b.skin);
      mesh.matrixAutoUpdate=false;
      owned.add(g);root.add(mesh);
    }
  }
  return arena;
}
