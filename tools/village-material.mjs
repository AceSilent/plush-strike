// Surface pass for the supplied night village. The map palette tags the
// architectural surfaces so that window bars and shutters stay smooth.
import sharp from 'sharp';
import { grit } from '../web/courtyard-light.js';

const road = {batch:0, scale:6.4, spacing:.43, roughness:.88};
const roof = {batch:1, scale:5.2, spacing:.54, roughness:.93};
const wall = {batch:2, scale:5.6, spacing:.56, roughness:.96};
const trim = {batch:3, scale:1.94, spacing:1.4, roughness:.88};
const surfaces = [road,roof,wall,trim];
const glass = {batch:4, scale:3.5, spacing:2.5};
const panes = new Set([0x263449,0x253046,0x364557,0x1c273b,0x334761]);
const decks = new Map([
  [0x626977,road],[0x505865,road],
  [0x46516b,roof],[0x424b61,roof],[0x565d6d,roof],
  [0x81828a,trim],[0x7c808e,trim],
]);
const plaster = new Set([0x9a9eaa,0x888d99,0x8d929c,0x868c9a,0x747f91,0x737b88,0x686f7e,0x697487]);
function layer(color,size,face) {
  if (face.y>.95) return decks.get(color) ?? trim;
  if (panes.has(color) && size[2]<.04) return glass;
  return Math.abs(face.y)<.02 && size[1]>1.3 && plaster.has(color) ? wall : trim;
}

const clamp = x=>Math.max(0,Math.min(1,x));
const byte = x=>Math.round(255*clamp(x));
function smooth(lo,hi,x){
  const t=clamp((x-lo)/(hi-lo));
  return t*t*(3-2*t);
}
const edge = x=>Math.abs(x-Math.round(x));

// Keep all the octave frequencies integral on the tile. Pigment, surface
// relief and roughness share their seam lines and patches of damp aggregate.
async function maps(kind) {
  const {width:n, data}=grit().image;
  const at=(x,y)=>((x+n)%n)+((y+n)%n)*n;
  const noise=(x,y,c=0)=>data[4*at(x,y)+c]/255-.5;
  const rgb=Buffer.alloc(n*n*3), normals=Buffer.alloc(rgb.length), orm=Buffer.alloc(rgb.length);
  const depth=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=at(x,y),j=3*i;
    const cloud=noise(x,y), grain=noise(x,y,1), dust=noise(x,y,2);
    const speck=noise(x*3,y*3,1),aggregate=noise(3*y,2*x);
    const pores=smooth(.16,.41,grain+.20*dust);
    let value=.877+.22*grain+.082*dust-.088*pores, stain=0;
    let height=.4*grain+.125*dust-.33*pores, rough=.91+.12*grain;
    if(kind===wall){
      const streak=noise(x*17,y)+.42*noise(x*41,y*2);
      const drain=smooth(.05,.32,streak+.36*cloud)*smooth(-.19,.11,aggregate-.25*grain);
      const flake=smooth(.16,.22,aggregate+.48*grain-.19*cloud+.18*speck);
      stain=.14*drain+.093*flake;
      value+=.27*cloud+.20*aggregate+.105*speck-stain;
      height+=.31*speck-.59*flake+.34*aggregate;
      rough+=.05*flake-.14*drain;
    }else if(kind===roof){
      // Six overlapping bituminous strips per tile. Stagger the end joints.
      const u=6*x/n+.019*cloud+.009*grain;
      const v=y/n+Math.floor(u)*.5+.008*grain;
      const seam=Math.min(edge(u),6*edge(v));
      const ridge=1-smooth(.01,.048,seam), joint=1-smooth(.002,.019,seam);
      const tar=smooth(.042,.20,cloud+.34*grain);
      value+=.15*cloud+.19*aggregate+.113*speck+.08*ridge-.242*joint-.075*tar;
      height+=.44*ridge-.58*joint+.23*speck;
      rough-=.13*ridge+.32*tar;
    }else if(kind===road){
      // Shallow, weathered cracks fade before crossing whole paving slabs.
      const split=Math.abs(.71*aggregate+.48*cloud+.042*grain+.015*speck);
      const crack=(1-smooth(.002,.012,split))*smooth(-.02,.18,noise(y,x));
      const damp=smooth(.08,.255,cloud+.37*aggregate+.18*grain);
      value+=.235*cloud+.192*aggregate+.132*speck-.182*crack-.11*damp;
      height+=.29*speck+.15*dust-.47*crack;
      rough-=.39*damp+.083*speck;
    }else{
      value+=.12*cloud;
      height*=.46;
    }
    rgb[j]=byte(value+.19*stain);
    rgb[j+1]=byte(value);
    rgb[j+2]=byte(value-.28*stain);
    orm[j]=255; orm[j+1]=byte(rough); orm[j+2]=255;
    depth[i]=height;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=3*at(x,y);
    const dx=depth[at(x-1,y)]-depth[at(x+1,y)];
    const dy=depth[at(x,y-1)]-depth[at(x,y+1)];
    const k=.5/Math.hypot(dx,dy,1);
    normals[j]=byte(.5+dx*k); normals[j+1]=byte(.5+dy*k); normals[j+2]=byte(.5+k);
  }
  return Promise.all([rgb,normals,orm].map(async bytes=>({
    png:await sharp(bytes,{raw:{width:n,height:n,channels:3}}).png({compressionLevel:3}).toBuffer(),
    wrapS:10497,wrapT:10497,
  })));
}

export async function villageSurfaces(arena){
  const textures=(await Promise.all(surfaces.map(maps))).flat();
  const batches=surfaces.map(({batch,roughness})=>({
    finish:{texture:3*batch,normal:3*batch+1,surface:3*batch+2,roughness,
      metallic:.008,sheen:[0,0,0],sheenRoughness:.65,fuzz:0,emissive:[0,0,0],doubleSided:false},
    vertices:[],indices:[],
  }));
  // Dull window glass shares the trim's dust but has a smooth, reflective surface.
  batches.push({finish:{...batches[trim.batch].finish,normal:undefined,roughness:.44},vertices:[],indices:[]});
  const lamps=[];
  for(let i=0;i<arena.sconces.length;i+=7){
    const [x,y,z,color,power,range]=arena.sconces.slice(i,i+6);
    const mix=Math.min(.32,power*.009);
    lamps.push({x,y,z,r2:range*range,
      r:mix*((color>>16&255)/255-.4),g:mix*((color>>8&255)/255-.4),b:mix*((color&255)/255-.4)});
  }
  function vertex(out,kind,p,face,normal,base,light,edgeWear,ao,centerY){
    const {x,y,z}=p;
    // Shared world-space UVs prevent mismatched patches across split walls.
    const ax=Math.abs(face.x),ay=Math.abs(face.y),az=Math.abs(face.z);
    const flat=ay>=Math.max(ax,az);
    let u=(!flat && ax>az ? z:x)/kind.scale, v=(flat?z:y)/kind.scale;
    if(kind===road){
      u+=.065*Math.sin(z*.53+x*.31);
      v+=.052*Math.sin(x*.71-z*.39);
    }
    let r=1,g=1,b=1;
    if(kind===glass){
      light*=1.02+.64*(y-centerY);
      b=1.13;
    }else if(kind!==trim){
      // The runtime lights cast the direct pools. Add only their local colour
      // bleed to the shaded concrete beside a lamp, attenuated at tight corners.
      for(const lamp of lamps){
        const d=(x-lamp.x)**2+(y-lamp.y)**2+(z-lamp.z)**2;
        if(d>=lamp.r2)continue;
        const k=(1-d/lamp.r2)**2*(1-ao);
        r+=lamp.r*k; g+=lamp.g*k; b+=lamp.b*k;
      }
      const drift=Math.sin(x*1.23+z*.51)*Math.cos(z*.77-y*.77);
      light*=1+.055*drift;
      if(kind===wall)light*=.98-.24*(1-smooth(.11,.97+.37*drift,y));
    }
    out.push(x,y,z,normal.x,normal.y,normal.z,u,v,
      clamp(base.r*light*r+edgeWear),clamp(base.g*light*g+.82*edgeWear),clamp(base.b*light*b+.94*edgeWear));
  }
  return {textures,batches,isDeck:color=>decks.has(color),layer,vertex};
}
