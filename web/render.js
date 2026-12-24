import {finishView,portraitPose} from '../echo/finish-view.ts';
import {attention} from '../echo/attention.ts';
import {moonGarden,moonLights} from '../echo/moon-garden.ts';
import {sunHorizon} from '../echo/sun-horizon.ts';
import {streetDistrict} from '../echo/street-district.ts';
import {lightPool} from './pool-light.js';
import {starCast} from './stars.js';
import * as T from 'three';
import { makeCast, loadProps } from './render-dolls.js';
import {teammateMarkers} from './markers.js';
import {detailedCast} from './atelier.js';
import { createResortEnvironment } from '../src/lighting.js';
import {grit,masonry,footShadows,lightVolume,clothBounce} from './courtyard-light.js';
import {supply} from './parcel.js';
import {spores} from './spores.js';
import {courtyardDetails} from './breeze.js';
import {installCanopy} from './canopy.js';
import {lookOf,useStudy} from '../online/roster.mjs';
import {portraitLibrary} from './portrait-cast.js';
import {fabricBatches} from './lint.js';
import {flinch,yarnTint} from '../echo/fabric.ts';
import {harborTown} from './harbor.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const up = new T.Vector3(0, 1, 0), tmp = new T.Vector3(), end = new T.Vector3();

// A common linear-light pass grounds the characters on both sets.
// Only the portrait camera uses depth of field.
function studioLens(renderer, camera) {
  const size = new T.Vector2();
  const post = new T.Scene(), ortho = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const depth = new T.DepthTexture(1,1,T.UnsignedIntType);
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 2, depthTexture:depth,
    type:renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
  });
  const material = new T.ShaderMaterial({
    depthTest:false, depthWrite:false,
    uniforms: {
      source:{value:target.texture}, zmap:{value:depth}, size:{value:size},
      fx:{value:new T.Vector3()},
      lens:{value:new T.Vector2(camera.near,camera.far)},
    },
    vertexShader:`
      varying vec2 coord;
      void main() { coord = uv; gl_Position = vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D source,zmap;
      uniform vec2 size,lens;
      uniform vec3 fx;
      vec3 unproject(vec2 uv) {
        float d=texture2D(zmap,uv).x;
        float z=lens.x*lens.y/(lens.y-d*(lens.y-lens.x));
        return vec3((uv-.5)*size/fx.x,-1.)*z;
      }
      float enclosure(vec3 P) {
        vec3 crossN=cross(dFdx(P),dFdy(P));
        vec3 n=crossN*inversesqrt(max(1.e-14,dot(crossN,crossN)));
        if(P.z< -32.)return 1.;
        float sum=0.;
        vec2 stepDir=vec2(.924,.383);
        float reach=clamp(-.046*P.z,.17,.68);
        vec2 extent=min(fx.x*reach/-P.z,54.)/size;
        for(int i=0;i<12;i++){
          float t=(float(i)+.8)/12.;
          stepDir=mat2(-.7374,.6755,-.6755,-.7374)*stepDir;
          vec3 r=unproject(coord+stepDir*extent*t)-P;
          float d=max(length(r),.0001);
          sum+=max(dot(n,r)/d-.102,0.)*(1.-smoothstep(.0,reach,d));
        }
        return clamp(1.-.255*sum,.44,1.);
      }
      void main() {
        vec3 P=unproject(coord);
        float blur=fx.y*smoothstep(5.2,14.,-P.z);
        float ao=enclosure(P);
        vec3 c=texture2D(source,coord).rgb;
        if(blur>.02){
          vec2 radius=vec2(size.y / size.x,1.)*.009*blur;
          vec2 stepDir=vec2(.24,0.);
          for(int i=0; i<16; ++i){
            stepDir=mat2(-.7374,.6755,-.6755,-.7374)*stepDir;
            c+=texture2D(source,coord+stepDir*radius*sqrt(float(i)+1.)).rgb;
          }
          c/=17.;
        }
        vec3 soft=vec3(0.);
        vec2 turn=vec2(.74,.67);
        for(int i=0;i<10;i++){
          turn=mat2(-.7374,.6755,-.6755,-.7374)*turn;
          vec3 tap=texture2D(source,coord+turn*(float(i)*1.65+1.4)/size).rgb;
          float glow=smoothstep(.65,2.6,max(max(tap.r,tap.g),tap.b));
          soft+=glow*min(tap,vec3(4.));
        }
        c*=vec3(.98,1.,1.025)*ao;
        c+=soft*mix(.006,.014,fx.z);
        vec2 axis=coord-vec2(.5+.12*fx.y,.53);
        c*=1.-.41*dot(axis,axis);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new T.PlaneGeometry(2,2);
  post.add(new T.Mesh(quad,material));
  return {
    render(scene,lobby,night) {
      material.uniforms.lens.value.set(camera.near,camera.far);
      renderer.getDrawingBufferSize(size);
      material.uniforms.fx.value.set(camera.projectionMatrix.elements[5]*size.y*.5,+lobby,+night);
      target.setSize(size.x,size.y);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(post,ortho);
    },
    dispose() { target.dispose(); material.dispose(); quad.dispose(); },
  };
}

function sky(night,village) {
  const material = new T.ShaderMaterial({
    side: T.BackSide, fog: false, depthWrite: false,
    uniforms: {
      high: { value: new T.Color(village ? 0x060c1c : night ? 0x0d1835 : 0x267ca9) },
      low: { value: new T.Color(village ? 0x465f7d : night ? 0x9b6984 : 0xffd5a1) },
      mist:{value:grit()},
      sun: { value: (night ? new T.Vector3(31,22,-71) : new T.Vector3(-.87,.46,-1)).normalize() },
    },
    vertexShader: `
      varying vec3 dir;
      void main(){
        dir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform vec3 high,low,sun;
      uniform sampler2D mist;
      void main(){
        vec3 d=normalize(dir);
        float h=smoothstep(.008,.55,d.y);
        float a=max(0.,dot(d,sun));
        vec3 air=mix(low,vec3(${village?'.015,.032,.085':night?'.054,.056,.162':'.21,.56,.80'}),smoothstep(-.04,.245,d.y));
        air=mix(air,high,h);
        vec2 uv=d.xz/(.19+max(.0,d.y))*.158;
        vec3 wisps=texture2D(mist,uv).rgb;
        float wind=smoothstep(.56,.765,.82*wisps.x+.24*texture2D(mist,uv*2.2).r+.12*wisps.g);
        air=mix(air,vec3(${village?'.034,.054,.106':night?'.14,.086,.18':'1.14,1.06,.96'}),wind*${night?'.38':'.76'}*smoothstep(0.,.2,d.y));
        air+=vec3(${night ? '.32,.36,.56' : '1.9,1.15,.69'})*(.21*pow(a,15.)+pow(a,146.));
        if(${night?'true':'false'}){
          vec2 luna=vec2(d.x-sun.x,d.y-sun.y)*5.;
          vec3 relief=texture2D(mist,luna+.232).rgb;
          float mare=smoothstep(.27,.64,relief.r*.74+relief.g*.26);
          vec3 core=vec3(1.14,1.19,1.34)*(.75+1.24*mare+.52*luna.y);
          air=mix(air,core,${village?'smoothstep(.9993,.99945,a)':'smoothstep(.99819,.99832,a)'});
        }
        gl_FragColor=vec4(air,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(124, 36, 20), material);
  dome.renderOrder = -2;
  return dome;
}

function buildArena(data, stage) {
  if(stage===4)return harborTown(data);
  const night = stage !== 0, village=stage===3;
  const parts=data.parts.slice();
  const decorate=[sunHorizon,moonGarden,streetDistrict][stage];
  decorate?.((spec,pose)=>parts.push([spec,pose]));
  data = {...data,parts};
  if(stage===1)data.sconces=[...data.sconces,...moonLights];
  const root = new T.Group(), dome = sky(night,village);
  // All village architecture, including the outskirts, comes from the level.
  const details=village?null:courtyardDetails(root,night);
  const foliage=village?null:installCanopy(root,data.parts,night);
  root.add(dome);
  if(village){
    // Match the survey camera's unlit ground beyond the courtyard. Without
    // this backstop the underside of the sky shows between distant blocks.
    const ground=new T.Mesh(new T.PlaneGeometry(220,220),
      new T.MeshBasicMaterial({color:0x080f21,fog:false,toneMapped:false}));
    ground.rotation.x=-Math.PI/2;
    ground.position.y=-.74;
    root.add(ground);
  }
  const batches = new Map();
  const geometry = {
    bevel:new RoundedBoxGeometry(1,1,1,1,.026), cube: new T.BoxGeometry(), sphere: new T.SphereGeometry(.5, 14, 9),
    cylinder: new T.CylinderGeometry(.5, .5, 1, 16),
  };
  const field=lightVolume(data,night,village);
  const surface=masonry(data,night,field,village);
  const glow = new T.MeshBasicMaterial();
  const stars = new T.MeshBasicMaterial({ fog: false });
  const pose = new T.Object3D(), tone = new T.Color();
  // Partition the streets into coarse tiles so meshes behind the viewer
  // are culled together. The first five panels in Echo are its sky box.
  for (const [spec, transform] of data.parts) {
    const [x,y,z] = transform;
    if ((spec.id >= 30000 && spec.id < 30005) || (night && (spec.glow === 26 || (y===25 && z===-58 && x===29)))) continue;
    if(foliage?.has(spec.id)||details?.inspect(spec,transform))continue;
    const half = data.halfExtent??18;
    const far = Math.max(Math.abs(x), Math.abs(z)) > half+5;
    const mat = far && spec.glow > 1.9 ? stars : spec.glow > .9 ? glow : surface;
    const cell = far ? 'far' : Math.floor((x+half)/12) + '/' + Math.floor((z+half)/12);
    const dims=transform.slice(7);
    const shape=spec.mesh==='cube' && !far && Math.min(...dims)>.09 &&
      Math.max(...dims)<8*Math.min(...dims) ? 'bevel':spec.mesh;
    const key = [shape, mat.id, cell].join('/');
    if (!batches.has(key)) batches.set(key, { far, geometry: geometry[shape], mat, parts: [] });
    batches.get(key).parts.push([spec,transform]);
  }
  for (const batch of batches.values()) {
    const mesh = new T.InstancedMesh(batch.geometry, batch.mat, batch.parts.length);
    mesh.castShadow = !batch.far && batch.mat === surface;
    mesh.receiveShadow = mesh.castShadow;
    for (const [i,[spec,t]] of batch.parts.entries()) {
      pose.position.fromArray(t); pose.quaternion.fromArray(t,3); pose.scale.fromArray(t,7);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      tone.setHex(spec.color).multiplyScalar(1 + spec.glow * (batch.mat === surface ? .65 : .45));
      mesh.setColorAt(i, tone);
    }
    root.add(mesh);
  }
  const lamps = [], values = data.sconces ?? [];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), glowFalloff = ctx.createRadialGradient(32,32,0,32,32,32);
  glowFalloff.addColorStop(0, '#fffee7');
  glowFalloff.addColorStop(.26, '#ffe3c07f');
  glowFalloff.addColorStop(1, '#ffd8b300');
  ctx.fillStyle = glowFalloff;
  ctx.fillRect(0,0,64,64);
  const halo = new T.SpriteMaterial({map:new T.CanvasTexture(canvas),color:0xffba65,
    transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  if(village){
    // Hang mist at the bulb itself. The illuminance centers are offset
    // from the wall and would make the glow appear to drift away.
    for(const [spec,t] of parts){
      if(spec.glow<4 || spec.glow>=26 || Math.max(...t.slice(7))>1)continue;
      const mist=halo.clone();
      mist.color.setHex(spec.color);
      mist.opacity=.18;
      const sprite=new T.Sprite(mist);
      sprite.position.fromArray(t);
      sprite.scale.setScalar(1.64);
      root.add(sprite);
    }
  }
  for (let i = 0; i < values.length; i += 7) {
    lamps.push({ position: new T.Vector3().fromArray(values,i), color: values[i+3], power: values[i+4], radius: values[i+5] });
    // At night breeze.js hangs halos on the actual lanterns. The point
    // lights here are offset for bounce and would float in open air.
    if (!night && values[i+3] >= 0xff0000) {
      const sprite = new T.Sprite(halo);
      sprite.position.fromArray(values,i);
      sprite.scale.setScalar(1.14);
      root.add(sprite);
    }
  }
  return { root, data, night, village, lamps, dome, field, animate:details?.finish()??(()=>{}) };
}

export async function createRenderer(canvas, mapData) {
  const [props,...maps] = await Promise.all([loadProps(), ...mapData.map(async (data,stage) =>
    buildArena(await data, stage))]);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.autoClear = false;
  const resources = new Set();
  function own(group) {
    group.traverse(item => {
      if (item.isInstancedMesh) resources.add(item);
      if (item.geometry) resources.add(item.geometry);
      if (item.material) {
        resources.add(item.material);
        if (item.material.map) resources.add(item.material.map);
        if (item.material.normalMap) resources.add(item.material.normalMap);
        if (item.material.bumpMap) resources.add(item.material.bumpMap);
      }
    });
  }
  const scene = new T.Scene(), overlay = new T.Scene();
  const environment = createResortEnvironment(renderer);
  scene.environment = overlay.environment = environment.texture;
  overlay.environmentIntensity = .65;
  resources.add(environment);
  const camera = new T.PerspectiveCamera(64, 1, .045, 155);
  const markers=teammateMarkers(document.getElementById('hud'));
  const studio = studioLens(renderer,camera);
  resources.add(studio);
  const viewmodel = new T.PerspectiveCamera(67, 1, .012, 6);
  const localLight=clothBounce(maps[1].field);
  const cast = makeCast(own,props,localLight.bind), drop = supply();
  const portraits=portraitLibrary(own);
  let studioCast,loadingStudy=false;
  async function fallback(){
    loadingStudy=true;
    try{
      studioCast=await detailedCast(own,props,localLight.bind);
      if(disposed)studioCast.dispose();
      else scene.add(studioCast.root);
    }catch(err){console.warn('备用模型载入失败',err);}
  }
  const contact=footShadows(),pulse=spores();
  const stars=starCast();
  own(stars.mesh);
  scene.add(contact.mesh,pulse.mesh,stars.mesh);
  const notice=attention();
  function showDoll(p,dt,time,eye,portrait=false,look,players,poseTime=time){
    let boots;
    const key=lookOf(p,players),template=portraits.request(key);
    const study=template===false&&(portrait||useStudy(p,players));
    if(study&&!loadingStudy)void fallback();
    if(study&&studioCast)boots=studioCast.doll(p,dt,time,eye,portrait,look);
    else cast.doll(p,dt,time,look,template||null,portrait,key,poseTime);
    if(portrait)canvas.dataset.model=template?key:study?'fallback':'loading';
    contact.stamp(p,arena.data.blocks,boots);
  }
  const key = new T.DirectionalLight(), bounce = new T.DirectionalLight(), skyLight = new T.HemisphereLight();
  const portrait = new T.DirectionalLight(0xffe1bb, .9);
  portrait.position.set(-1,2,3);
  bounce.position.set(6,4,-3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  key.shadow.bias = -.00022;
  key.shadow.normalBias = .022;
  Object.assign(key.shadow.camera, { left:-25, right:25, top:25, bottom:-25, near:.2, far:115 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target, bounce, portrait, skyLight, cast.root, drop.root);
  const lights = Array.from({ length: 4 }, () => new T.PointLight(0xffffff, 0, 4));
  scene.add(...lights);
  const glow = new T.MeshBasicMaterial({ color:0xffdc79, toneMapped:false });
  const streaks = new T.InstancedMesh(new T.SphereGeometry(.5,8,5),glow,12);
  streaks.frustumCulled = false;
  const marker = new T.Object3D();
  const cotton=fabricBatches();
  scene.add(streaks,...cotton.meshes);
  const soft = new T.HemisphereLight(0xfff5e8,0xb9cbe3,1.26);
  const rim = new T.DirectionalLight(0xffedd8,2.55);
  const sideLight = new T.DirectionalLight(0xefad7e,1.2);
  sideLight.position.set(4,1.2,-2);
  rim.position.set(-2,3,-1);
  overlay.add(soft, rim, sideLight,cast.foreground);
  for (const map of maps) {
    if(map.coast)resources.add(map);
    else own(map.root);
  }
  own(scene);

  let arena, previewSkin=0, previewBio, lobby = false, raf = 0, disposed = false, last = 0;
  let w = 0, h = 0, previousMode;
  // The sun's frustum follows the camera on the large map. Whole texels keep
  // the edges of the shadows from crawling while it moves.
  const sunSide=new T.Vector3(),sunUp=new T.Vector3(),aim=new T.Vector3(),span=34;
  function followSun(){
    camera.getWorldDirection(aim);
    aim.setY(0).normalize().multiplyScalar(span*.5).add(camera.position);aim.y=1;
    sunSide.crossVectors(up,arena.sun).normalize();sunUp.crossVectors(arena.sun,sunSide);
    const texel=2*span/key.shadow.mapSize.x;
    for(const axis of [sunSide,sunUp]){const k=aim.dot(axis);aim.addScaledVector(axis,Math.round(k/texel)*texel-k);}
    key.target.position.copy(aim);
    key.position.copy(aim).addScaledVector(arena.sun,60);
  }
  function stage(index) {
    const next = maps[index] ?? maps[0];
    if (next === arena) return;
    if (arena) scene.remove(arena.root);
    arena = next;
    scene.add(arena.root);
    const { night, village, coast=false } = arena;
    if(coast)arena.load(renderer);
    key.target.position.set(0,0,0);
    const street=arena===maps[2],manor=arena===maps[1];
    localLight.volume.value=arena.field;
    localLight.village.value=village;
    localLight.active.value=manor||village;
    const reach=coast?span:25*(arena.data.halfExtent??18)/18;
    Object.assign(key.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach});
    key.shadow.camera.updateProjectionMatrix();
    scene.fog = village ? new T.FogExp2(0x293e61,.014) : street ? new T.FogExp2(0x454669,.025) :
      new T.FogExp2(night ? 0x56517c : 0xf1c297, night ? .024 : .0112);
    if(manor)key.position.set(22,35,-42);
    else key.position.set(night ? 31 : -34, night ? 29 : 30, night ? -22 : -17);
    key.color.setHex(village ? 0x9bc5ff : manor ? 0xbadaff : night ? 0xc9d8ff : 0xffe3b5);
    key.intensity = village ? 1.82 : night ? 2.36 : 4.24;
    skyLight.color.setHex(village ? 0x9fbef0 : night ? 0xada7e6 : 0xb2d6ff);
    skyLight.groundColor.setHex(village ? 0x626781 : night ? 0xad6b69 : 0xe8bea3);
    skyLight.intensity = village ? .77 : night ? .82 : .94;
    bounce.color.setHex(village ? 0xb8d1ff : night ? 0xffac74 : 0xcee1ff);
    bounce.intensity = village ? .26 : manor ? .37 : night ? .51 : .52;
    renderer.toneMappingExposure = night ? 1.06 : .96;
    rim.color.copy(key.color);
    sideLight.intensity=night?1.12:.63;
    sideLight.color.setHex(night?0xffac66:0x96bcff);
    soft.intensity=night?.82:1.45;
    if(coast){
      // Noon by the sea: a high neutral sun, blue shade and pale distance.
      scene.fog=new T.Fog(0xb4daf2,64,300);
      key.color.setHex(0xfff0d6);key.intensity=3.5;
      skyLight.color.setHex(0xb9dcff);skyLight.groundColor.setHex(0xd8ccb2);skyLight.intensity=.62;
      bounce.color.setHex(0xdcebff);bounce.intensity=.34;
      renderer.toneMappingExposure=.92;
      rim.color.copy(key.color);
    }
  }
  function start(now) {
    arena.animate(now*.001);
    const dt = Math.min(.05, Math.max(0,(now-last)*.001));
    last = now;
    const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
    if (width !== w || height !== h || lobby !== previousMode) {
      previousMode = lobby;
      w = width; h = height;
      const ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(2200000/(w*h)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      camera.aspect = viewmodel.aspect = w/h;
      viewmodel.updateProjectionMatrix();
      if (lobby) camera.setViewOffset(w,h,w < 751 ? 0 : -Math.round(w*.18),w < 751 ? Math.round(h*.18) : 0,w,h);
      else camera.clearViewOffset();
      camera.near=lobby?.21:.055;
      key.shadow.normalBias = lobby ? .01 : .022;
    }
    if(lobby&&arena.village)portrait.position.set(3,1.82,.6);
    else portrait.position.set(-1,2,3);
    portrait.intensity = lobby ? (arena.night ? 1.88 : 1.3) : (arena.village ? .38 : arena.night ? .64 : .58);
    scene.environment=arena.environment??environment.texture;
    scene.environmentIntensity = arena.coast ? .62 : arena.village ? .15 : arena.night ? .21 : .25;
    camera.far=arena.coast?320:155;
    contact.mesh.count=0;
    pulse.mesh.count=stars.mesh.count=0;
    cast.hide();
    studioCast?.hide();
    drop.root.visible = false;
    streaks.count = 0;
    cotton.clear();
    return dt;
  }
  function render(first) {
    camera.updateProjectionMatrix();
    arena.dome.position.copy(camera.position);
    if(arena.coast)followSun();
    // Fixed shader light count. Let the nearest lights fade to zero before
    // assigning them to a different street, without compiling new programs.
    lightPool(arena.lamps,lights,camera.position);
    renderer.clear();
    studio.render(scene,lobby,arena.night);
    if(lobby)return;
    if (first) {
      renderer.clearDepth();
      renderer.render(overlay, viewmodel);
    }
  }
  function showcase(now) {
    if (!lobby || disposed) return;
    const dt = start(now), time = now * .001;
    const street=arena===maps[2], village=arena.village;
    const coast=!!arena.coast;
    const x = coast?-1.5:village?7.6:street?0:arena.night ? 2.2 : 0;
    const z = coast?9.5:village?6.25:street?10:arena.night ? 10.3 : -3.9, y = coast ? 1 : arena.night ? 0 : 3;
    const dx = .16 * Math.sin(time * .28);
    camera.fov = w < 751 ? 58 : 38;
    // Leave room below the character for the map selector.
    const fx=village?2/Math.sqrt(5):0,fz=village?1/Math.sqrt(5):1;
    camera.position.set(x+dx*fz+4.05*fx,y+(village?1.21:1.08)+.02*Math.cos(time*.32),z+4.05*fz-dx*fx);
    camera.lookAt(x, y+.90, z);
    showDoll({id:-7,skin:previewSkin,bio:previewBio,infected:previewBio!==undefined,
      hp:1,x,y,z,fx:fx+dx*.2*fz,fz:fz-dx*.2*fx,scale:1.14},dt,time,camera.position,true);
    render(false);
    raf = requestAnimationFrame(showcase);
  }
  function preview(index=0,skin=0,bio=undefined) {
    if (disposed) return;
    previewSkin=skin;previewBio=bio;
    stage(index);
    if (lobby) return;
    lobby = true;
    showcase(performance.now());
  }
  function draw(frame, personal, myId, players=[]) {
    if (disposed || !frame || !personal) return;
    if (lobby) { lobby = false; cancelAnimationFrame(raf); }
    stage(frame.stage);
    const now = performance.now(), dt = start(now), time = now * .001;
    const finish=finishView(frame,personal,arena.data.blocks,arena.data.halfExtent);
    const { eye, dir, first, fov } = finish ?? personal;
    camera.fov = fov;
    camera.position.copy(eye);
    camera.lookAt(tmp.copy(eye).add(dir));
    const watch = personal.watch ?? myId;
    const tick=frame.visualTick??frame.tick;
    cotton.draw(frame,tick,camera,first?watch:-1,id=>yarnTint(lookOf(frame.members[id],players)));
    pulse.draw(frame.members,eye,first?watch:-1);
    stars.draw(frame,first?watch:-1);
    let watched;
    for (const p of frame.members) {
      if (p.id === watch) watched = p;
      if ((first && p.id === watch) || (!p.hp && !p.dead)) continue;
      const look=notice(p,frame.members,arena.data.blocks,time,frame.stage,frame.round);
      const posed=portraitPose(p,finish);
      const reaction=p.infected?flinch(frame.fx,p.id,tick,p.fx,p.fz):undefined;
      showDoll(frame.phase==='fight'?{...p,alert:true,flinch:reaction}:posed===p?p:{...posed,portrait:true},dt,time,camera.position,false,look,players,tick/60);
    }
    if (first && watched?.hp) {
      const variant=watched.infected?lookOf(watched,players):null;
      const model=variant&&portraits.request(variant);
      cast.firstPerson(watched,personal,time,model||null,variant,viewmodel.aspect);
    }
    drop.draw(frame,arena.data,time);
    for (const event of frame.events ?? []) {
      const a = frame.members.find(p => p.id === event.from), b = frame.members.find(p => p.id === event.to);
      if (!a || !b || !a.hp || a.infected || streaks.count >= 12) continue;
      tmp.set(a.x+.7*a.fx,a.y+1.03,a.z+.7*a.fz);
      const hit=frame.fx?.find(e=>e.from===a.id&&e.to===b.id&&e.tick===frame.tick-5+event.time);
      if(hit)end.set(hit.x,hit.y,hit.z);
      else end.set(b.x,b.y+1.1,b.z);
      end.sub(tmp);
      const length = end.length();
      if (length < .05) continue;
      marker.position.copy(tmp).addScaledVector(end,1-event.time/6);
      marker.quaternion.setFromUnitVectors(up,end.normalize());
      marker.scale.set(.03,length*.26,.03);
      marker.updateMatrix();
      streaks.setMatrixAt(streaks.count++, marker.matrix);
    }
    if (streaks.count) streaks.instanceMatrix.needsUpdate = true;
    render(first && watched?.hp);
    markers.update(camera,arena.data,frame.members,watch,players,frame);
  }
  return { preview, draw, dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    cast.dispose();
    portraits.dispose();
    studioCast?.dispose();
    markers.dispose();
    for (const res of resources) res.dispose();
    key.shadow.dispose();
    renderer.dispose();
  } };
}
