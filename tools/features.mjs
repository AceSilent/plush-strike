// The archived face has sculpted embroidery with matching painted shadows.
// Rebuild the small sockets on the private mesh, leaving hair, cheeks, chin,
// beauty mark and the source GLB intact. Coordinates are in model millimetres.
import sharp from 'sharp';
import assert from 'node:assert/strict';

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const fade=(v,a,b)=>{const n=clamp((v-a)/(b-a));return n*n*(3-2*n);};
const skinZ=(x,y)=>155.5-.00379*(x-2)**2-.134*(y-704)-.00116*Math.max(0,708-y)**2;
const skinN=(x,y)=>[.00758*(x-2),.134-.00232*Math.max(0,708-y),1];
const normalize=v=>{const d=Math.hypot(...v);return v.map(n=>n/d);};
const mix=(a,b,w)=>a.map((v,i)=>v+(b[i]-v)*w);
const tint=(c,f)=>c.map(v=>v*f);

function area(x,y,z) {
  if(y<661||y>816||z<61||Math.abs(x)>147)return 0;
  const side=x<2?-1:1;
  const dx=x-(side<0?-61:68);
  const eyes=fade(Math.abs(dx),81,66)*fade(y,side<0?703:709,side<0?711:718)*fade(y,815,804);
  const mouth=fade(Math.hypot((x-7)/31,(y-688)/21),1.22,.86);
  // The outer lashes of the imported mesh stand well forward of the cheek.
  // Follow their stepped tips, stopping just short of the fringe above.
  const belowFringe=fade(y,(side<0?807:818)-.34*Math.abs(x),(side<0?803:814)-.34*Math.abs(x));
  return Math.max(eyes,mouth)*fade(z-skinZ(x,y),21+20*belowFringe,10+24*belowFringe);
}

export async function prepareFace(m){
  const {pos,indices:ix,uv,normals}=m;
  const {data,info}=await sharp(m.dye).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const w=info.width,h=info.height;
  const weight=new Float32Array(pos.length/3);
  for(let i=0;i<weight.length;i++){
    const x=pos[3*i]*1000,y=pos[3*i+1]*1000,z=pos[3*i+2]*1000;
    const a=weight[i]=area(x,y,z);
    if(!a)continue;
    pos[3*i+2]=(z+(skinZ(x,y)-z)*a)/1000;
    const normal=normalize(mix(Array.from(normals.subarray(i*3,i*3+3)),normalize(skinN(x,y)),a));
    normals.set(normal,i*3);
  }
  // Rasterise the new velour in the original UV charts, including a narrow
  // bilinear gutter. Only the expression sockets need new pigmentation.
  const seen=new Uint8Array(w*h);
  let pixels=0;
  for(let k=0;k<ix.length;k+=3) {
    const a=ix[k],b=ix[k+1],c=ix[k+2];
    if(!(weight[a]||weight[b]||weight[c]))continue;
    const ax=uv[2*a]*w-.5,ay=uv[2*a+1]*h-.5;
    const bx=uv[2*b]*w-.5-ax,by=uv[2*b+1]*h-.5-ay;
    const cx=uv[2*c]*w-.5-ax,cy=uv[2*c+1]*h-.5-ay;
    const det=bx*cy-by*cx;
    if(Math.abs(det)<1e-5)continue;
    const left=Math.max(0,Math.floor(ax+Math.min(0,bx,cx))-1);
    const right=Math.min(w-1,Math.ceil(ax+Math.max(0,bx,cx))+1);
    const top=Math.max(0,Math.floor(ay+Math.min(0,by,cy))-1);
    const bottom=Math.min(h-1,Math.ceil(ay+Math.max(0,by,cy))+1);
    const pu=1.1*Math.hypot(cx,cy)/Math.abs(det),pv=1.1*Math.hypot(bx,by)/Math.abs(det);
    const pa=1.1*Math.hypot(bx-cx,by-cy)/Math.abs(det);
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const u=((i-ax)*cy-(j-ay)*cx)/det,v=((j-ay)*bx-(i-ax)*by)/det;
      if(u< -pu||v< -pv||1-u-v< -pa)continue;
      const p=j*w+i;
      if(seen[p])continue;
      const blend=d=>1000*(pos[3*a+d]*(1-u-v)+pos[3*b+d]*u+pos[3*c+d]*v);
      const x=blend(0),y=blend(1);
      const f=clamp(weight[a]*(1-u-v)+weight[b]*u+weight[c]*v);
      if(f<.002)continue;
      const keep=fade(Math.hypot(x-88,y-704),3.5,6.7);
      const blush=Math.exp(-(((Math.abs(x)-85)/34)**2+((y-696)/22)**2));
      const sx=(x-(x<0?-63:69))/48,sy=(y-(x<0?741:745))/27;
      const socket=Math.exp(-1.3*(sx*sx+sy*sy));
      const shade=fade(Math.abs(x),60,145)*10+fade(y,801,850)*12;
      const colors=[245-shade-15*socket,203-shade-36*blush-35*socket,192-shade-24*blush-29*socket];
      for(let ch=0;ch<3;ch++){
        const q=p*3+ch;
        data[q]=Math.round(data[q]+(colors[ch]-data[q])*f*keep);
      }
      seen[p]=1; pixels++;
    }
  }
  assert.ok(pixels>40000);
  m.dye=await sharp(data,{raw:info}).png().toBuffer();
}

const size=.001675;
const round=x=>Math.round(x*1e6)/1e6;
const zero=[0,0,0,0,0,0];
const targets=zero.map((_,i)=>zero.map((_,j)=>+(i===j)));
function batch(joint){
  return {joint,pivot:[0,0,0],vertices:[],indices:[],surface:[],pile:[],shapes:targets.map(()=>[])};
}

// Sample a parametric sheet on the base pose and the six absolute targets.
// Only the displacement vectors are transported to the renderer.
function sheet(part,cols,rows,rough,velvet,sample) {
  const start=part.vertices.length/11;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    const {pos,rgb,n}=sample(u,v,zero);
    part.vertices.push(...pos.map(x=>round(x*size)),...normalize(n).map(round),.5,.5,
      ...rgb.map(x=>Math.round(clamp(x,0,255))));
    part.pile.push(round(u*1.4),round(v*.9),0,0,0);
    for(const [k,weights] of targets.entries()){
      const goal=sample(u,v,weights).pos;
      part.shapes[k].push(...goal.map((x,c)=>round((x-pos[c])*size)));
    }
    if(i&&j) {
      const d=start+j*(cols+1)+i,a=d-cols-2,b=a+1,c=d-1;
      part.indices.push(a,b,c,b,d,c,c,b,a,c,d,b);
    }
  }
  part.surface.push(start,(cols+1)*(rows+1),0,rough,velvet,0);
}
const place=(x,y,depth,rgb,n=skinN(x,y))=>({pos:[x,y,skinZ(x,y)+depth],rgb,n});

const tau=2*Math.PI;
function eye(shell,iris,side) {
  const cx=side<0 ? -63 : 69, cy=side<0 ? 739.6 : 744;
  const width=side<0 ? 45 : 43.5;
  const top=d=>21.9*(1-d*d)+2.7*d;
  const bottom=d=>-21.3*(1-d**4)+2.7*d;
  const closed=d=>-5+12*(1-d*d)+2.7*d;
  const dome=(dx,dy)=>2.3+5.9*(1-(dx/51)**2-(dy/34)**2);
  const eyePoint=(dx,dy,offset,rgb,w,inside=false)=>{
    const d=dx/width, x=cx+side*dx;
    const y=cy+dy+(closed(d)-dy)*w[2];
    const z=dome(dx,dy)+offset;
    const n=skinN(x,y);
    n[0]+=side*dx*.0046; n[1]+=dy*.0102;
    return place(x,y,z*(1-w[2])+(inside?-2:1)*w[2],rgb,n);
  };
  sheet(shell,48,16,.56,.1,(u,v,w)=>{
    const d=u*2-1,dy=bottom(d)+(top(d)-bottom(d))*v;
    const occlusion=1-.30*v**3-.25*d**6-.09*(1-v)**5;
    return eyePoint(d*width,dy,0,tint([255,243,236],occlusion),w,true);
  });

  // The iris moves separately over the curved white. Keep the top tucked
  // under the lash line. Ring stitches radiate out of the velvet pupil.
  function disk(x0,y0,rx,ry,bias,cols,rows,rough,color) {
    sheet(iris,cols,rows,rough,.21,(u,v,w)=>{
      const phi=tau*u;
      const xx=x0+rx*Math.cos(phi)*v, yy=y0+ry*Math.sin(phi)*v;
      const dx=xx-2.5+side*10.2*w[0];
      const d=clamp(dx/width,-1,1);
      const dy=clamp(yy,bottom(d)+.08,top(d)-.06);
      const result=eyePoint(dx,dy,bias,color(phi,v,xx,yy),w,true);
      if(w[1]){
        // At half closure keep the round pupil and highlights in place.
        // Clip each ring to the eyelid arc and match the exposed sclera's
        // depth. This is an additive correction to the linear half blend.
        const hi=.5*(top(d)+closed(d)),lo=.5*(bottom(d)+closed(d));
        const clipped=clamp(dy,lo,hi);
        const half=eyePoint(dx,dy,bias,result.rgb,[0,0,.5]);
        const desired=eyePoint(dx,2*clipped-closed(d),bias,result.rgb,[0,0,.5]);
        result.pos[1]+=desired.pos[1]-half.pos[1];
        result.pos[2]+=desired.pos[2]-half.pos[2];
      }
      return result;
    });
  }
  disk(0,1.4,29.8,27.6,.56,172,28,.48,(phi,r,x,y)=>{
    const amber=fade(y,17,-20);
    const fleck=.96+.24*Math.sin(51*phi+1.7*r)+.13*Math.cos(72*phi)+.09*Math.cos(35*phi-3*r);
    const base=tint(mix([55,22,29],[167,72,56],amber),fleck);
    return mix(base,[56,22,32],fade(r,.83,.985));
  });
  disk(0,2.8,16.1,16.2,1.04,64,8,.45,(_,r)=>mix([31,11,21],[61,25,31],fade(r,.55,1)));
  const ivory=[255,255,249];
  disk(side*7.6,10.2,4.95,4.98,1.55,36,5,.27,(_,r)=>tint(ivory,1-.24*r**3));
  disk(side*-5.8,6.7,2.26,2.32,1.55,24,3,.27,()=>ivory);
  disk(side*-12,-11,1.5,.69,1.32,24,3,.44,()=>[244,160,117]);

  // Raised satin borders sweep into tapered lashes at the outer corner.
  function line(curve,thick,color,above){
    sheet(shell,164,9,.79,.64,(u,v,w)=>{
      const d=u*2-1, dx=d*width;
      const h=curve(d),q=closed(d),blink=w[2];
      const taper=.2+.8*Math.pow(Math.max(0,1-d*d),.37);
      const thread=Math.sin(tau*(u*56+v*.34+.16*Math.sin(u*41)));
      const height=thick*(above?1+d*.41:1)*taper*(1+.067*thread);
      const y=cy+h*(1-blink)+q*blink+height*(v-(above ? .26+.22*blink : .74));
      const x=cx+side*dx;
      const depth=(dome(dx,h)+1.45)*(1-blink)+2.1*blink+1.36*Math.sin(v*Math.PI)+.29*thread;
      const n=skinN(x,y);
      n[0]+=.23*thread; n[1]+=(v-.5)*.74;
      return place(x,y,depth-(above?0:3.5*blink)+(!above?1.4*w[1]:0),tint(color,.93+.34*Math.sin(Math.PI*v)+.29*thread),n);
    });
  }
  line(top,8.2,[54,25,30],true);
  line(bottom,1.43,[111,52,52],false);
  // Slim warm fold above the satin border, following the upper eyelid.
  sheet(shell,68,6,.91,.42,(u,v,w)=>{
    const d=u*1.59-.82,x=cx+side*d*width;
    const arch=Math.sin(Math.PI*u);
    const y=cy+top(d)+8.4+2.25*arch+(v-.5)*3.5*arch-4*w[2];
    const shadow=Math.sin(Math.PI*v)*arch;
    return place(x,y,1.75+shadow*.43-5*w[2]+1.94*w[1],mix([238,193,179],[155,79,64],shadow*.84));
  });
  for(const [d,l,rise,thickness] of [[.56,8,10,3],[.74,13.5,10.5,4.3],[.89,15,6.5,4.4],[.52,5,-4,1.8],[.69,5.4,-3.4,1.65],[.81,4,-2.1,1.3]]){
    sheet(shell,12,2,.76,.18,(u,v,w)=>{
      const upper=rise>0;
      const height=upper?top(d):bottom(d);
      const y0=(height+(upper?3:0))*(1-w[2])+closed(d)*w[2];
      const x=cx+side*(d*width+l*u);
      const y=cy+y0+rise*(upper?u*u:u)*(1-(upper?1.88:.65)*w[2])+(v-.5)*thickness*(1-u*u)*1.38;
      return place(x,y,(dome(d*width,height)+1.76)*(1-w[2])+(upper?3.1:-3)*w[2]+u*.8,upper?[48,21,28]:[92,45,43]);
    });
  }

  // Tapered, asymmetric brows preserve the attitude of the reference face.
  sheet(shell,96,9,.83,.55,(u,v,w)=>{
    const x=cx+side*(-32+66*u);
    const rib=Math.sin(tau*(30*u+.7*v+.16*Math.sin(23*u)));
    const thickness=(side<0 ? 5.9:7.4)*(.16+.84*Math.sin(u*Math.PI)**.55)*(1+.088*rib);
    const y=cy+37.4+7.4*u+Math.sin(u*Math.PI)*5.6+(v-.5)*thickness+(side<0?-1.8:1)
      +7.6*w[5]*(1-u*.77)-1.9*w[2];
    const n=skinN(x,y);n[0]+=.18*rib; n[1]+=(v-.5)*.45;
    return place(x,y,2.35+1.28*Math.sin(v*Math.PI)+.31*rib,tint([101,53,47],.99+.14*Math.sin(v*Math.PI)+.21*rib),n);
  });
}

function mouth(cavity,lip){
  const at=(d,t,w,bias,rgb)=>{
    const smile=w[3],open=w[4],arc=1-d*d;
    const x=6.7+d*(18.4+smile*10);
    const edge=690+(2.2+7.5*smile)*d*d+1.15*d;
    const y=edge-arc*t*(1.6+open*24.8)+open*arc*1.5+Math.sin(d*5)*.55*arc;
    return place(x,y,1.74+arc*1.08+bias,rgb);
  };
  sheet(cavity,48,14,.87,.25,(u,v,w)=>{
    const d=u*2-1;
    const col=mix([52,14,30],[143,41,55],v*v);
    return at(d,v,w,0,col);
  });
  sheet(cavity,34,8,.81,.29,(u,v,w)=>{
    const dx=2*u-1;
    const t=.98-(1-v)*(.56*(1-dx*dx)**.64);
    const sample=at(dx*.79,t,w,.7,tint([244,116+v*28,142+v*12],.96-.24*dx*dx));
    sample.pos[2]-=.26*(1-w[4]);
    return sample;
  });
  for(const lower of [false,true])sheet(lip,48,4,.82,.27,(u,v,w)=>{
    const d=u*2-1;
    const sample=at(d,lower?1:0,w,.72+.4*Math.sin(Math.PI*v),lower?[147,56,73]:[62,22,29]);
    sample.pos[1]+=(v-.5)*(lower?1.92:2.7)*(.34+.66*(1-d*d));
    return sample;
  });
}

export function makeFeatures(){
  const parts=['body','head','leftArm','rightArm','leftLeg','rightLeg'].map(batch);
  eye(parts[0],parts[1],-1);
  eye(parts[2],parts[3],1);
  mouth(parts[4],parts[5]);
  console.log('Facial mesh',parts.map(p=>p.vertices.length/11));
  return {naturalFibre:true,parts};
}
