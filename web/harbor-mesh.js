// Surfaces for the harbour town, shared by the native bake and the browser's
// worker. Every piece of the scene factory is turned into one mesh with a
// material of its own: setts, slabs, brick, tile, planks, plaster, foliage and
// water. No layout data lives here.
import { Color, Quaternion, Vector3 } from 'three';
import { grit, lightVolume } from './courtyard-light.js';

const {floor,round,abs,min,max,sin,cos,hypot,PI,ceil,exp,sqrt}=Math;
const clamp=x=>max(0,min(1,x)), byte=x=>round(255*clamp(x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const fract=x=>x-floor(x), dice=(n,s=0)=>fract(sin(n*127.1+s*311.7)*43758.5453);

// scale is the width of one tile of the texture in metres.
export const kinds={
  street:{scale:3.2,rough:.86},plaza:{scale:4.8,rough:.8},grass:{scale:3.4,rough:.97},sand:{scale:4,rough:.96},
  plaster:{scale:4.4,rough:.92},brick:{scale:2,rough:.9},tile:{scale:2,rough:.78},wood:{scale:1.9,rough:.8},
  stone:{scale:2.6,rough:.88},ashlar:{scale:2.4,rough:.9},leaf:{scale:1.7,rough:.95},cloth:{scale:.8,rough:.94},
  water:{scale:6,rough:.07,plain:true},paint:{rough:.5,flat:true},glass:{rough:.12,flat:true},
};

// Three RGB images per material: colour, normal and occlusion/roughness/metal.
export function surfaceMaps(name,shrink=1){
  const kind=kinds[name],{width:full,data}=grit().image, n=full/shrink, m=full-1;
  const g=(x,y,c=0)=>data[4*((x*shrink&m)+(y*shrink&m)*full)+c]/255-.5;
  const rgb=new Uint8Array(n*n*3),orm=new Uint8Array(n*n*3),normal=new Uint8Array(n*n*3),height=new Float32Array(n*n);
  // Jittered cells for setts and foliage. The grid wraps with the tile.
  const cells=(u,v,count,squash)=>{
    const x=u*count,y=v*count*squash,i=floor(x),j=floor(y);let a=9,b=9,id=0;
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){
      const c=((i+p)%count+count)%count,r=((j+q)%(count*squash)+count*squash)%(count*squash),k=c+r*count;
      const dx=i+p+.5+(dice(k,1)-.5)*.62-x,dy=j+q+.5+(dice(k,2)-.5)*.62-y,d=hypot(dx,dy);
      if(d<a){b=a;a=d;id=k;}else if(d<b)b=d;
    }
    return {edge:b-a,near:a,id};
  };
  const bond=(u,v,cols,rows,wide)=>{
    const y=v*rows,row=floor(y),x=u*cols+(row&1)*.5,col=floor(x);
    const du=min(x-col,1-x+col)*wide,dv=min(y-row,1-y+row);
    return {d:min(du,dv),id:((col%cols)+cols)%cols+row*cols,x:x-col,y:y-row};
  };
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+y*n,u=x/n,v=y/n,cloud=g(x,y),grain=g(x,y,1),dust=g(x,y,2),speck=g(x*3,y*3,1),coarse=g(y*2,x*2);
    let r=.9,gg=.9,b=.9,h=0,rough=kind.rough;
    const tone=t=>{r+=t;gg+=t;b+=t;};
    if(kind===kinds.street){
      const c=cells(u,v,16,1),joint=1-smooth(.03,.17,c.edge),shade=dice(c.id,5)-.5;
      tone(.2*shade+.16*cloud+.12*grain-.4*joint+.05*smooth(.5,.1,c.near));
      r+=.05*(dice(c.id,6)-.5);b-=.06*(dice(c.id,7)-.5);h=.95*smooth(0,.3,c.edge)+.22*grain+.1*speck;rough+=.1*joint;
      if(joint>.5&&cloud>.05){gg+=.05;b-=.03;}
    }else if(kind===kinds.plaza){
      const c=bond(u,v,6,6,1),joint=1-smooth(.012,.036,c.d),shade=dice(c.id,3)-.5;
      tone(.13*shade+.14*cloud+.1*grain+.05*speck-.34*joint);r+=.05*(dice(c.id,4)-.5);
      h=1.1*smooth(.0,.05,c.d)+.16*grain+.08*speck+.2*cloud;rough+=.1*joint-.08*smooth(.1,.3,cloud);
    }else if(kind===kinds.brick){
      const c=bond(u,v,8,26,2.6),joint=1-smooth(.06,.16,c.d),shade=dice(c.id,3)-.5;
      tone(.24*shade+.12*cloud+.1*grain);
      r+=joint*(.95-r)*.8;gg+=joint*(.93-gg)*.8;b+=joint*(.9-b)*.8;if(dice(c.id,8)>.9)tone(-.16*(1-joint));
      h=.95*smooth(.04,.18,c.d)+.22*grain+.1*speck;
    }else if(kind===kinds.tile){
      // Pantiles: a rolled profile across, an overlap lip down the slope.
      const cols=8,rows=6,row=floor(v*rows),q=v*rows-row,p=fract(u*cols),id=floor(u*cols)+row*cols;
      const roll=.5+.5*cos((p-.38)*2*PI),lip=smooth(.0,.09,q);
      tone(.18*(dice(id,2)-.5)+.12*cloud+.09*grain+.13*(roll-.5)-.36*(1-lip)-.12*smooth(.78,1,q));
      if(dice(id,9)>.88)tone(-.09);h=1.5*roll+1.1*(1-q)*lip+.12*grain;rough+=.1*cloud;
    }else if(kind===kinds.wood){
      const wave=.7*g(x,y*2)+.25*g(x*2,y*4),ring=sin((v*24+wave*5)*2*PI),fine=g(x>>2,y*9,1);
      tone(.09*ring+.17*fine+.13*cloud+.05*dust);r+=.02*ring;b-=.03*ring;h=.35*ring+.65*fine+.1*speck;rough-=.05*ring;
    }else if(kind===kinds.ashlar||kind===kinds.stone){
      const cut=kind===kinds.ashlar?bond(u,v,3,6,2):{d:1,id:0},joint=1-smooth(.02,.07,cut.d);
      tone(.17*(dice(cut.id,3)-.5)*(kind===kinds.ashlar?1:0)+.18*cloud+.13*grain+.09*speck-.3*joint);
      const pit=smooth(.2,.4,grain+.3*dust);tone(-.1*pit);h=.9*smooth(0,.1,cut.d)+.42*grain+.3*speck-.4*pit+.3*cloud;
      if(coarse>.17){gg+=.02;b-=.02;}
    }else if(kind===kinds.plaster){
      const patch=smooth(.12,.2,coarse+.4*grain);
      tone(.12*cloud+.07*grain+.05*speck-.05*patch+.05*g(x*6,y));h=.5*grain+.35*speck+.35*cloud-.25*patch;
    }else if(kind===kinds.grass){
      const blade=.6*g(x*2,y*2,1)+.55*speck+.4*g(y*4,x*4,1),clump=smooth(-.12,.16,cloud+.4*coarse);
      tone(.4*blade+.18*clump-.1);r+=.1*cloud+.05*coarse;b-=.05*clump;h=1.5*blade+.5*clump;
    }else if(kind===kinds.sand){
      const wind=sin((v*9+1.6*cloud+.5*coarse)*2*PI);
      tone(.05*wind+.09*grain+.07*dust+.09*cloud);h=.55*wind+.35*grain+.15*dust;
    }else if(kind===kinds.leaf){
      // Boucle wool: small overlapping loops, softened by broad shading.
      const c=cells(u,v,27,1),leaf=smooth(.7,.08,c.near),shade=dice(c.id,3)-.5;
      tone(.13*shade+.1*(leaf-.55)+.18*cloud+.16*grain+.1*speck);r+=.07*(dice(c.id,4)-.5);h=.5*leaf+.3*shade+.6*grain+.55*speck;
    }else if(kind===kinds.cloth){
      const warp=sin(u*64*PI*2)*sin(v*64*PI*2);tone(.05*warp+.07*cloud+.05*grain);h=.4*warp+.3*grain;
    }else if(kind===kinds.water){
      h=3.4*g(x,y)+2.1*g(x*2+90,y*2)+1.3*g(y*3,x*3+40)+.5*g(y,x,1);
    }
    rgb[3*i]=byte(r);rgb[3*i+1]=byte(gg);rgb[3*i+2]=byte(b);
    orm[3*i]=255;orm[3*i+1]=byte(rough+.07*grain);orm[3*i+2]=255;height[i]=h;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const at=(p,q)=>height[(p&n-1)+(q&n-1)*n],j=3*(x+y*n);
    const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1),k=.5/hypot(dx,dy,shrink);
    normal[j]=byte(.5+dx*k);normal[j+1]=byte(.5+dy*k);normal[j+2]=byte(.5+k*shrink);
  }
  return kind.plain?{size:n,normal}:{size:n,rgb,normal,orm};
}

function shade(volume,p,nx,ny,nz){
  const {width:w,height:h,depth:d,data}=volume;
  const x=(p.x+.24*nx+w/8)*4-.5,z=(p.z+.24*nz+h/8)*4-.5,y=max(0,(p.y+.2*ny+.16)*3-.5);
  const i=floor(x),j=floor(z),k=floor(y);
  if(i<0||j<0||i+1>=w||j+1>=h||k+1>=d)return 0;
  let sum=0;
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)
    sum+=(1-abs(x-i-a))*(1-abs(z-j-b))*(1-abs(y-k-c))*data[4*(i+a+(j+b+(k+c)*h)*w)+1];
  return sum/255;
}

// Unit sphere from an octahedron, shared by round shapes and foliage.
const balls=[1,2,3,4].map(level=>{
  const points=[],index=new Map(),faces=[],side=2**level;
  const put=(a,b,c)=>{const l=hypot(a,b,c),q=[a/l,b/l,c/l],k=q.map(v=>v.toFixed(5)).join();if(!index.has(k)){index.set(k,points.length);points.push(q);}return index.get(k);};
  for(const sx of [1,-1])for(const sy of [1,-1])for(const sz of [1,-1]){
    const at=(i,j)=>put(sx*(side-i-j)/side,sy*i/side,sz*j/side);
    for(let i=0;i<side;i++)for(let j=0;j<side-i;j++){
      const flip=sx*sy*sz<0,t=[[at(i,j),at(i+1,j),at(i,j+1)]];
      if(i+j+2<=side)t.push([at(i+1,j),at(i+1,j+1),at(i,j+1)]);
      for(const f of t)faces.push(...(flip?[f[0],f[2],f[1]]:f));
    }
  }
  return {points,faces};
});

export function harborParts(arena){
  const field=lightVolume(arena,false),sectors=new Map(),ids=[];
  const batchFor=(x,z,skin)=>{
    const far=max(abs(x),abs(z))>52,key=far?'far':floor((x+52)/26)+'-'+floor((z+52)/26);
    if(!sectors.has(key))sectors.set(key,Object.fromEntries(Object.keys(kinds).map(k=>[k,{skin:k,vertices:[],indices:[]}])));
    return sectors.get(key)[skin];
  };
  const base=new Color(),rot=new Quaternion(),center=new Vector3(),p=new Vector3(),q=new Vector3(),ax=[new Vector3(),new Vector3(),new Vector3()];

  arena.draw((spec,pose)=>{
    if(spec.glow)return;
    ids.push(spec.id);
    const [x,y,z,qx,qy,qz,qw,w,h,d]=pose,size=[w,h,d],long=max(w,h,d);
    let skin=spec.skin;
    if(skin==='stone'&&spec.shape==='cube'&&h>.7&&max(w,d)>1.9)skin='ashlar';
    const kind=kinds[skin],batch=batchFor(x,z,skin),out=batch.vertices,index=batch.indices;
    base.set(spec.color);rot.set(qx,qy,qz,qw).normalize();center.set(x,y,z);
    for(let k=0;k<3;k++)ax[k].set(0,0,0).setComponent(k,1).applyQuaternion(rot);
    const seed=dice(spec.id),drift=spec.shape==='patch'?1:.955+.09*seed,scale=kind.scale??1;
    // Grain follows the longest side. Everything else keeps vertical courses.
    const slab=skin==='tile'&&spec.shape==='cube';
    const vertex=(local,n,uAxis,vAxis,dim=1)=>{
      p.copy(local).applyQuaternion(rot).add(center);q.copy(n).applyQuaternion(rot).normalize();
      const a=ax[uAxis],b=ax[vAxis],off=skin==='wood'?seed*7:0;
      const u=(p.x*a.x+p.y*a.y+p.z*a.z)/scale+off,v=((vAxis===1||slab?-1:1)*(p.x*b.x+p.y*b.y+p.z*b.z))/scale+off*1.7;
      const ao=shade(field.image,p,q.x,q.y,q.z);
      const damp=skin==='plaster'||skin==='brick'?1-.17*exp(-max(0,p.y-1)*2.4):1;
      const light=drift*dim*(1-.74*ao)*damp;
      out.push(p.x,p.y,p.z,q.x,q.y,q.z,u,v,clamp(base.r*light),clamp(base.g*light),clamp(base.b*light));
      return out.length/11-1;
    };
    const local=new Vector3(),n=new Vector3();
    if(spec.shape==='patch'){
      // World-aligned rows keep neighbouring strips of one paving continuous.
      const water=skin==='water',step=water?1.25:.8;
      const line=(c,s)=>{
        const a=c-s/2,b=c+s/2,v=[a];
        for(let t=ceil((a+.01)/step)*step;t<b-.01;t+=abs(t)>54?22:step)v.push(t);
        v.push(b);return v;
      };
      const xs=line(x,w),zs=line(z,d),at=[];n.set(0,1,0);
      for(const pz of zs)for(const px of xs){
        local.set(px-x,h/2,pz-z);
        let dim=1;
        if(water){
          // Shallows are paler, the open sea is deeper and bluer.
          p.set(px,0,pz);const near=shade(field.image,p,0,1,0),deep=smooth(6,60,hypot(max(0,abs(px)-40),max(0,pz-30)));
          const wave=.5+.5*sin(px*.31+pz*.17)*sin(pz*.23-px*.11);
          base.set(spec.color).multiplyScalar(1+.18*wave).lerp(new Color(0x6fbfc2),clamp(near*1.35-.12)).lerp(new Color(0x174f74),deep*.85);
          if(px<-22&&pz>20)base.lerp(new Color(0x86cbbd),.6*smooth(-16,-32,px));
          dim=1/(1-.74*near)*(1-.1*near);
        }else dim=.94+.12*(.5+.5*sin(px*.7+pz*.31)*sin(pz*.53-px*.27));
        at.push(vertex(local,n,0,2,dim));
      }
      for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){const k=at[j*xs.length+i],l=at[(j-1)*xs.length+i];index.push(l-1,k,l,l-1,k-1,k);}
      return;
    }
    if(spec.shape==='cube'){
      const mid=size.slice().sort((a,b)=>a-b),r=mid[0]<.045?0:min(.035,mid[0]*.2),half=size.map(s=>s/2-r);
      const spacing=skin==='paint'||skin==='glass'||long<2.2?99:1.7,count=size.map(s=>max(1,ceil(s/spacing-.2)));
      const at={};
      for(let k=0;k<3;k++)for(const s of [1,-1]){
        const i=(k+1)%3,j=(k+2)%3;
        if(!r&&k!==size.indexOf(mid[0])&&mid[0]<.03&&mid[1]>.4)continue;
        let ua=i,va=j;
        if(skin==='wood'){ua=size[i]>size[j]?i:j;va=ua===i?j:i;}
        else if(slab){ua=2;va=ua===i?j:i;if(k===2){ua=0;va=1;}}
        else if(k!==1){va=1;ua=k===0?2:0;}else{ua=0;va=2;}
        n.set(0,0,0).setComponent(k,s);
        for(let b=0;b<=count[j];b++)for(let a=0;a<=count[i];a++){
          local.setComponent(k,s*size[k]/2).setComponent(i,half[i]*(2*a/count[i]-1)).setComponent(j,half[j]*(2*b/count[j]-1));
          at[k+','+s+','+a+','+b]=vertex(local,n,ua,va,k===1&&s<0?.82:1);
        }
        for(let b=0;b<count[j];b++)for(let a=0;a<count[i];a++){
          const f=(c,e)=>at[k+','+s+','+c+','+e],v=[f(a,b),f(a+1,b),f(a+1,b+1),f(a,b+1)];
          index.push(...(s>0?[v[0],v[1],v[2],v[0],v[2],v[3]]:[v[0],v[2],v[1],v[0],v[3],v[2]]));
        }
      }
      if(!r)return;
      // Join the rims of adjacent faces. The normals blend across the chamfer.
      const rim=(k,s,other,t,step,c)=>{
        const i=(k+1)%3,end=count[other]*(t>0?1:0);
        return at[k+','+s+','+(other===i?end+','+c:c+','+end)];
      };
      for(let e=0;e<3;e++){
        const a=(e+1)%3,b=(e+2)%3;
        for(const s of [1,-1])for(const t of [1,-1])for(let c=0;c<count[e];c++){
          const v=[rim(a,s,b,t,0,c),rim(a,s,b,t,0,c+1),rim(b,t,a,s,0,c+1),rim(b,t,a,s,0,c)];
          index.push(...(s*t>0?[v[0],v[2],v[1],v[0],v[3],v[2]]:[v[0],v[1],v[2],v[0],v[2],v[3]]));
        }
      }
      for(const s of [1,-1])for(const t of [1,-1])for(const u of [1,-1]){
        const c=(k,q)=>{const i=(k+1)%3,j=(k+2)%3;return at[k+','+q[k]+','+(q[i]>0?count[i]:0)+','+(q[j]>0?count[j]:0)];},q3=[s,t,u];
        const v=[c(0,q3),c(1,q3),c(2,q3)];index.push(...(s*t*u>0?v:[v[0],v[2],v[1]]));
      }
      return;
    }
    if(spec.shape==='prism'){
      // Triangular section in x and y, extruded along z.
      const e=[[-w/2,-h/2],[w/2,-h/2],[0,h/2]];
      for(const s of [1,-1]){n.set(0,0,s);const v=e.map(([a,b])=>vertex(local.set(a,b,s*d/2),n,0,1));index.push(...(s>0?v:[v[0],v[2],v[1]]));}
      for(let k=0;k<3;k++){
        const a=e[k],b=e[(k+1)%3],l=hypot(b[0]-a[0],b[1]-a[1]);n.set((b[1]-a[1])/l,-(b[0]-a[0])/l,0);
        const v=[vertex(local.set(...a,-d/2),n,2,1),vertex(local.set(...b,-d/2),n,2,1),vertex(local.set(...b,d/2),n,2,1),vertex(local.set(...a,d/2),n,2,1)];
        index.push(v[0],v[1],v[2],v[0],v[2],v[3]);
      }
      return;
    }
    if(spec.shape==='cone'||spec.shape==='cylinder'){
      const taper=spec.taper??1,sides=spec.sides??(max(w,d)>1.5?28:max(w,d)>.3?16:max(w,d)>.1?9:6),facet=spec.sides&&spec.sides<=8&&max(w,d)>.5;
      const rows=skin==='paint'||h<2?1:min(6,ceil(h/1.6)),slope=(1-taper)*.5*(w+d)/2/h,edge=facet?2:1;
      const ring=[];
      for(let j=0;j<=rows;j++){
        const k=1+(taper-1)*j/rows,line=[];
        for(let i=0;i<=sides;i++)for(let e=0;e<edge;e++){
          const a=2*PI*i/sides,m=facet?2*PI*(i+(e?.5:-.5))/sides:a;
          n.set(cos(m),slope,sin(m));local.set(cos(a)*w/2*k,-h/2+h*j/rows,sin(a)*d/2*k);
          const id=vertex(local,n,0,1),o=out.length-11;
          // Wrap the texture around the barrel in whole tiles.
          const around=max(1,round(PI*w/scale));out[o+6]=i/sides*around;out[o+7]=-(local.y+y)/scale;
          line.push(id);
        }
        ring.push(line);
      }
      for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
        const a=facet?2*i+1:i,b=facet?2*i+2:i+1,v=[ring[j][a],ring[j][b],ring[j+1][b],ring[j+1][a]];
        index.push(v[0],v[2],v[1],v[0],v[3],v[2]);
      }
      for(const s of [1,-1]){
        const k=s>0?taper:1;if(k<.06)continue;
        n.set(0,s,0);const c=vertex(local.set(0,s*h/2,0),n,0,2),v=[];
        for(let i=0;i<sides;i++){const a=2*PI*i/sides;v.push(vertex(local.set(cos(a)*w/2*k,s*h/2,sin(a)*d/2*k),n,0,2));}
        for(let i=0;i<sides;i++){const a=v[i],b=v[(i+1)%sides];index.push(...(s>0?[c,b,a]:[c,a,b]));}
      }
      return;
    }
    // Spheres, and the puffy, slightly lumpy masses of foliage, rock and hills.
    const soft=spec.shape==='blob',ball=balls[long>9?3:long>1.05?(soft?2:2):long>.35?1:0],lump=soft?(skin==='stone'?.2:long>9?.06:.085):0,ids3=[];
    const bump=(a,b,c)=>1+lump*(sin(a*4.1+seed*40)*cos(b*3.7+seed*17)+.7*sin(c*5.3+seed*29+a*2)+.45*sin((a+b-c)*8.3+seed*11));
    for(const [a,b,c] of ball.points){
      const k=bump(a,b,c);local.set(a*w/2*k,b*h/2*k,c*d/2*k);
      if(lump){
        const e=.04,t=Math.abs(b)<.9?[-c,0,a]:[1,0,0],tl=hypot(...t),t1=t.map(v=>v/tl),t2=[b*t1[2]-c*t1[1],c*t1[0]-a*t1[2],a*t1[1]-b*t1[0]];
        const at=v=>{const q=[a+v[0]*e,b+v[1]*e,c+v[2]*e],l=hypot(...q),f=bump(q[0]/l,q[1]/l,q[2]/l);return new Vector3(q[0]/l*w/2*f,q[1]/l*h/2*f,q[2]/l*d/2*f).sub(local);};
        n.copy(at(t1).cross(at(t2)));if(n.dot(local)<0)n.negate();
      }else n.set(a/w,b/h,c/d);
      n.normalize();
      const dim=skin==='leaf'?.6+.3*(b*.5+.5)+.24*max(0,b):skin==='stone'||skin==='sand'||skin==='grass'?.84+.2*b:1;
      const id=vertex(local,n,0,1,dim),o=out.length-11;
      if(soft){
        // A blended box projection has no poles and no stretched seam.
        const m=max(abs(a),abs(b),abs(c)),s=long>9?scale*3:scale;
        [out[o+6],out[o+7]]=m===abs(b)?[local.x/s,local.z/s]:m===abs(a)?[local.z/s+.37,local.y/s]:[local.x/s,local.y/s+.61];
      }
      ids3.push(id);
    }
    for(let i=0;i<ball.faces.length;i+=3)index.push(ids3[ball.faces[i]],ids3[ball.faces[i+1]],ids3[ball.faces[i+2]]);
  });
  field.dispose();
  const parts=[...sectors].map(([key,list])=>({key,batches:Object.values(list).filter(b=>b.indices.length)}));
  return {ids,parts};
}
