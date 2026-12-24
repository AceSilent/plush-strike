// Continue the frontal print around the sides and back of a loft.
//
// A front projection runs out of information near the silhouette: the last few
// pixels, usually a rim light, would be smeared over a quarter of the doll. Here
// each piece looks for clean patches of its own material in the plate (not covered
// by another piece, close to its dye), separates colour from the weave, and lays
// the weave around the form at its real scale. Row by row the colour follows the
// plate, so hems and shading carry on around the waist, while a badge, a printed
// word or a face stays on the front.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const fade=(x,a,b)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f);};
const lum=(r,g,b)=>.3*r+.59*g+.11*b;
const {PI,sin,cos,abs,sqrt,exp,max,min,floor,round}=Math;
function hash(x,y){
  let n=Math.imul(x,73856093)^Math.imul(y,19349663);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  return ((n^(n>>>13))&65535)/65535;
}

// Rounded locks with sharp valleys between them. The mesh and the print use
// the same function, so every painted shadow sits in a real groove.
export function lobes(a,y,q){
  const k=q.locks??=max(7,round(q.breadth/27));
  const seed=q.y0*.37;
  const phase=a*k+1.05*sin(y*.0125+seed)+.62*sin(2*a+y*.021+seed)+.35*sin(3*a-y*.034);
  const ridge=sqrt(abs(cos(phase/2)));
  return {ridge,side:fade(abs(a),.72,1.22),phase,k};
}
export const clumps=q=>q.kind==='hair'&&q.breadth>170;

export function survey(pieces,cords,img){
  const {data,info:{width,height}}=img;
  const owner=new Int16Array(width*height).fill(-1),depth=new Float32Array(width*height).fill(-1e6);
  pieces.forEach((q,id)=>{
    const end=min(height-1,Math.ceil(q.y0+q.height));
    for(let y=max(0,floor(q.y0));y<=end;y++){
      const [,l,r,d,z]=q.at(clamp(y,q.y0,q.y0+q.height)),half=(r-l)/2,mid=(l+r)/2;
      for(let x=max(0,Math.ceil(l));x<=min(width-1,r);x++){
        const s=(x-mid)/max(.5,half),front=z+d*sqrt(max(0,1-s*s)),i=y*width+x;
        if(front>depth[i]){depth[i]=front;owner[i]=id;}
      }
    }
  });
  for(const [,,,path] of cords)for(let k=1;k<path.length;k++)for(let t=0;t<=1;t+=.1){
    const [x,y,z,r]=path[k].map((v,j)=>path[k-1][j]*(1-t)+v*t),R=r+2;
    if(z<0)continue;
    for(let v=Math.ceil(y-R);v<=y+R;v++)for(let u=Math.ceil(x-R);u<=x+R;u++){
      if(u<0||v<0||u>=width||v>=height||(u-x)**2+(v-y)**2>R*R)continue;
      const i=v*width+u;
      if(z+r>depth[i]){depth[i]=z+r;owner[i]=-2;}
    }
  }
  // Pieces of one material (two halves of a hat, a sleeve and its cuff) may
  // sample each other. Anything else is an obstruction.
  const same=(a,b)=>a===b||(b>=0&&pieces[a].kind===pieces[b].kind&&pieces[a].dye===pieces[b].dye);
  function clear(id,x,y,reach){
    x=round(x);y=round(y);
    if(x<reach||y<reach||x>=width-reach||y>=height-reach)return false;
    const at=(dx,dy)=>same(id,owner[(y+dy)*width+x+dx]);
    return at(0,0)&&(!reach||at(-reach,0)&&at(reach,0)&&at(0,-reach)&&at(0,reach));
  }
  function read(x,y,out,o){
    x=clamp(x-.5,0,width-1.001);y=clamp(y-.5,0,height-1.001);
    const a=floor(x),b=floor(y),u=x-a,v=y-b,p=(b*width+a)*3;
    for(let k=0;k<3;k++)out[o+k]=(data[p+k]*(1-u)+data[p+k+3]*u)*(1-v)+
      (data[p+k+width*3]*(1-u)+data[p+k+width*3+3]*u)*v;
  }
  return {clear,read};
}

function blurRows(list,weight,h,n,sigma){
  // Masked Gaussian down the page, for `n` channels.
  const R=Math.ceil(sigma*2.6),out=new Float32Array(h*n);
  for(let y=0;y<h;y++)for(let c=0;c<n;c++){
    let sum=0,total=0;
    for(let d=-R;d<=R;d++){
      const j=y+d;if(j<0||j>=h||!weight[j])continue;
      const w=weight[j]*exp(-.5*(d/sigma)**2);
      sum+=w*list[j*n+c];total+=w;
    }
    out[y*n+c]=total>1e-6?sum/total:NaN;
  }
  // Rows without a single clean texel take the nearest known colour.
  for(let c=0;c<n;c++){
    let last=NaN;
    for(let y=0;y<h;y++){const i=y*n+c;if(Number.isNaN(out[i]))out[i]=last;else last=out[i];}
    last=NaN;
    for(let y=h-1;y>=0;y--){const i=y*n+c;if(Number.isNaN(out[i]))out[i]=last;else last=out[i];}
  }
  return out;
}
// Single-channel masked box blur, used to split folds from the weave.
function boxBlur(src,mask,w,h,rx,ry){
  const pass=(a,m,horizontal,r)=>{
    const out=new Float32Array(w*h),om=new Float32Array(w*h);
    const N=horizontal?w:h,M=horizontal?h:w,step=horizontal?1:w,jump=horizontal?w:1;
    for(let j=0;j<M;j++){
      let sum=0,total=0;
      for(let i=0;i<min(r,N);i++){sum+=a[j*jump+i*step];total+=m[j*jump+i*step];}
      for(let i=0;i<N;i++){
        const p=j*jump+i*step;
        if(i+r<N){sum+=a[p+r*step];total+=m[p+r*step];}
        out[p]=sum;om[p]=total;
        if(i-r>=0){sum-=a[p-r*step];total-=m[p-r*step];}
      }
    }
    return [out,om];
  };
  const pre=src.map((v,i)=>v*mask[i]);
  const [a,ma]=pass(pre,mask,true,rx),[b,mb]=pass(a,ma,false,ry);
  return b.map((v,i)=>mb[i]>.5?v/mb[i]:0);
}

// Distance from the dye chosen for the piece. Badges, a red cross or the skin
// seen through an opening should not tint the back of the garment.
function likeness(r,g,b,dye,width){
  const S=r+g+b+60,D=dye[0]+dye[1]+dye[2]+60;
  const c=(r/S-dye[0]/D)**2+(g/S-dye[1]/D)**2+(b/S-dye[2]/D)**2;
  const l=.10*Math.log((lum(r,g,b)+14)/(lum(...dye)+14));
  return exp(-(c+l*l)/(2*width*width));
}

const printed=new Set(['coat','skirt','cloth','belt']);
// Read one piece's front at chart resolution. Returns row colours for the two
// sides and a stationary weave assembled from its plainest patches.
function analyse(q,id,field,dye,camo,loose=1){
  const {w,h,kind}=q,reach=q.breadth>90?3:1,turnMax=.98;
  const n=max(10,round((w-1)*turnMax/PI)),px=new Float32Array(3);
  const value=new Float32Array(n*h),mask=new Float32Array(n*h),like=new Float32Array(n*h);
  const tone=[0,1].map(()=>new Float32Array(h*3)),weight=[0,1].map(()=>new Float32Array(h));
  const width=(printed.has(kind)?.075:kind==='metal'||kind==='glow'?.12:.045)*loose;
  for(let y=0;y<h;y++){
    const [,,,,,L,R,Y]=q.at(q.y0+y/(h-1)*q.height),mid=(L+R)/2,half=(R-L)/2-min(3,(R-L)*.05);
    const sides=[[],[]];
    for(let i=0;i<n;i++){
      const a=(i/(n-1)*2-1)*turnMax,x=mid+half*sin(a),p=y*n+i;
      field.read(x,Y,px,0);
      value[p]=lum(px[0],px[1],px[2]);
      if(!field.clear(id,x,Y,reach))continue;
      mask[p]=1;
      like[p]=likeness(px[0],px[1],px[2],dye,width);
      // Lean on the outer front, which is what the side continues from.
      const outer=.25+fade(abs(a),.15,.75);
      if(like[p]>.02)sides[a<0?0:1].push([value[p],like[p]*outer,px[0],px[1],px[2]]);
    }
    sides.forEach((list,s)=>{
      list.sort((a,b)=>a[0]-b[0]);
      let total=0;
      // Trim glints and stitching as well as the darkest creases.
      for(const e of list.slice(floor(list.length*.15),max(1,Math.ceil(list.length*.82)))){
        total+=e[1];for(let c=0;c<3;c++)tone[s][y*3+c]+=e[1]*e[c+2];
      }
      if(total>.4){for(let c=0;c<3;c++)tone[s][y*3+c]/=total;weight[s][y]=total/n;}
      else for(let c=0;c<3;c++)tone[s][y*3+c]=0;
    });
  }
  const strength=weight.map(list=>list.reduce((a,b)=>a+b,0)/h);
  // The hand-picked dye may be far from the plate. Widen the match before
  // giving up, so the back never falls to a flat, unrelated colour.
  if(max(...strength)<.045&&loose<20)return analyse(q,id,field,dye,camo,loose*3);
  if(max(...strength)<.004)return null;
  const smoothing=max(2.4,h*(printed.has(kind)?.02:.075));
  const colour=tone.map((t,s)=>blurRows(t,weight[s],h,3,smoothing));
  const all=new Float32Array(h).fill(1);
  const pair=[0,1].map(s=>blurRows(strength[s]>.18*strength[1-s]?colour[s]:colour[1-s],all,h,3,smoothing*1.5));

  const P=max(8,floor(min(camo?84:54,n*.62,h*.62)/2)*2);
  const base=boxBlur(value,mask,n,h,max(3,round(P*(camo?.7:.34))),max(3,round(P*(camo?.7:.34))));
  const ratio=value.map((v,i)=>mask[i]?clamp((v+5)/(base[i]+5),.45,1.7)-1:0);
  const list=[];
  for(let y=0;y+P<=h;y+=max(2,P>>3))for(let x=0;x+P<=n;x+=max(2,P>>3)){
    let clean=0,like1=0,energy=0,peak=0;
    for(let j=0;j<P;j+=2)for(let i=0;i<P;i+=2){
      const p=(y+j)*n+x+i;
      clean+=mask[p];like1+=like[p];energy+=ratio[p]**2;peak=max(peak,abs(ratio[p]));
    }
    const N=(P/2)**2;
    clean/=N;like1/=N;
    if(clean>.93)list.push({x,y,energy:sqrt(energy/N),like:like1,peak});
  }
  const patches=[];
  let level=1;
  if(list.length){
    // The plainest patch is often out of focus and the busiest one holds a
    // buckle. Take typical cloth between them.
    list.sort((a,b)=>a.energy-b.energy);
    const goal=list[floor(list.length*(camo?.6:.22))].energy;
    const cost=e=>abs(Math.log((e.energy+.004)/(goal+.004)))+(1-e.like)*.8+e.peak*.7;
    list.sort((a,b)=>cost(a)-cost(b));
    for(const e of list){
      if(patches.length>7)break;
      if(patches.every(o=>max(abs(o.x-e.x),abs(o.y-e.y))>=P*.3))patches.push(e);
    }
    for(const e of patches){
      let sum=0;for(let j=0;j<P;j++)for(let i=0;i<P;i++)sum+=ratio[(e.y+j)*n+e.x+i];
      e.mean=sum/P/P;
    }
    // Weave, not relief: strong creases belong to the plate's own lighting.
    const rms=patches.reduce((v,e)=>v+e.energy,0)/patches.length;
    level=camo?1:min(1.15,.052/(rms+.006));
  }
  const cell=P/2,power=camo?7:3;
  // Three overlapping random patches on a triangular lattice, mixed so that
  // the contrast of the weave stays constant and nothing repeats or mirrors.
  function weave(x,y){
    if(!patches.length)return 0;
    const v=y/(cell*.8660254),u=x/cell-v*.5,i=floor(u),j=floor(v),fu=u-i,fv=v-j;
    const upper=fu+fv>1,corners=upper?[[1,1,fu+fv-1],[0,1,1-fu],[1,0,1-fv]]:[[0,0,1-fu-fv],[1,0,fu],[0,1,fv]];
    let sum=0,norm=0;
    for(const [du,dv,b] of corners){
      const gu=i+du,gv=j+dv,e=patches[floor(hash(gu*7+id*131,gv*13+17)*patches.length)%patches.length];
      const dx=x-(gu+gv*.5)*cell,dy=y-gv*cell*.8660254;
      const sx=clamp(floor(e.x+P/2+dx),e.x,e.x+P-1),sy=clamp(floor(e.y+P/2+dy),e.y,e.y+P-1);
      const k=b**power;
      sum+=k*(ratio[sy*n+sx]-e.mean);norm+=k*k;
    }
    return level*sum/sqrt(norm+1e-9);
  }
  return {pair,weave,strength:max(...strength)};
}

function lattice(x,y,period,seed){
  const i=floor(x),j=floor(y),fx=fade(x-i,0,1),fy=fade(y-j,0,1);
  const h=(a,b)=>hash((((a%period)+period)%period)*31+seed,b*17+seed*7)-.5;
  return (h(i,j)*(1-fx)+h(i+1,j)*fx)*(1-fy)+(h(i,j+1)*(1-fx)+h(i+1,j+1)*fx)*fy;
}
// Fine hair runs along each sculpted lock instead of across it.
function strands(phase,y,k,seed){
  const u=phase/(2*PI);
  return .30*lattice(u*3,y/85,3*k,seed)+.34*lattice(u*9,y/60,9*k,seed+3)+.30*lattice(u*23,y/38,23*k,seed+5);
}

export function study(pieces,field,dyes,camo){
  pieces.forEach((q,i)=>{q.found=analyse(q,i,field,dyes[i],camo(q));});
  // All hair on one head was combed from the same yarn. Bring the pieces that
  // were mostly hidden towards the colour of the one seen best in the plate.
  const hair=pieces.filter(q=>q.kind==='hair'&&q.found);
  const mean=q=>[0,1,2].map(c=>{let v=0;for(let y=0;y<q.h;y++)v+=q.found.pair[0][y*3+c]+q.found.pair[1][y*3+c];return v/q.h/2;});
  const best=hair.toSorted((a,b)=>b.found.strength*b.breadth*b.height-a.found.strength*a.breadth*a.height)[0];
  if(!best)return;
  const goal=mean(best);
  for(const q of hair)if(q!==best){
    const own=mean(q),gain=goal.map((v,c)=>clamp((v+4)/(own[c]+4),.4,2.2)**.75);
    for(const side of new Set(q.found.pair))for(let i=0;i<side.length;i++)side[i]*=gain[i%3];
  }
}
export function paintWrap(q,id,atlas,field,rgbDye){
  const {W,buf,pad}=atlas,{w,h,kind}=q;
  const face=kind==='face',hard=kind==='metal'||kind==='glow',hair=kind==='hair';
  const soft=!hard,grooves=clumps(q);
  const found=q.found;
  const px=new Float32Array(3),wrapped=new Float32Array(3);
  const amount=hard?.55:face?.9:1;
  for(let iy=-pad;iy<h+pad;iy++){
    const cy=clamp(iy,0,h-1),v=cy/(h-1),y=q.y0+v*q.height;
    const [,,,,,L,R,Y]=q.at(y);
    const edge=min(3,(R-L)*.05),half=(R-L)*.5-edge,mid=(L+R)*.5;
    const rim=1-.16*exp(-min(v,1-v)*q.height/4);
    for(let ix=-pad;ix<w+pad;ix++){
      const cx=clamp(ix,0,w-1),a=(cx/(w-1)-.5)*2*PI,turn=abs(a),side=a<0?0:1;
      const X=mid+sin(a)*half,o=((iy+q.y)*W+ix+q.x)*3;
      let front=1-(face?fade(turn,1.0,1.42):hard?fade(turn,.95,1.35):fade(turn,.70,1.06));
      // Texels that belong to a covering piece never reach this surface.
      if(front>0&&!face&&!field.clear(id,X,Y,1))front=0;
      let shade=rim*(1-.08*fade(turn,1.3,2.7));
      if(front<1){
        if(grooves){
          const {ridge,side:m,phase,k}=lobes(a,y,q);
          const lock=((floor((phase+PI)/(2*PI))%k)+k)%k;
          const depth=1-m*(.46*(1-fade(ridge,.08,.70))-.05*ridge);
          shade*=depth*(1+m*.17*(hash(lock*7+3,id*11+5)-.5))*(1+strands(phase,y,k,id*19+7));
        }else if(hair)shade*=1+strands(a*9,y,9,id*19+7);
        else if(found){
          // Close the chart at the back without a visible join.
          const k=fade(a,2.5,PI);
          let detail=found.weave(cx,cy);
          if(k>0)detail=detail*(1-k)+found.weave(cx-(w-1),cy)*k;
          shade*=1+detail*amount;
        }
        if(soft&&!hair&&!face&&turn>1.2){
          // Two sewn panels meet beside the spine.
          const seam=abs(turn-2.48)*w/(2*PI);
          shade*=1-.22*exp(-seam*seam/2.4)+(iy%9<5?.20*exp(-((seam-3)**2)/1.1):0);
        }
        shade*=1+(hard?.02:found&&!hair?.05:.09)*(hash(ix,iy)-.5);
        const mix=fade(turn,1.15,PI)*.5,row=cy*3;
        for(let c=0;c<3;c++)wrapped[c]=shade*(found?found.pair[side][row+c]*(1-mix)+found.pair[1-side][row+c]*mix:rgbDye[c]);
      }
      if(front>0){
        field.read(X,Y,px,0);
        if(front<1&&found){
          // Fold the photographic rim light back to the cloth's own value.
          const t=found.pair[side],k=lum(t[cy*3],t[cy*3+1],t[cy*3+2]);
          const value=lum(px[0],px[1],px[2]),limit=k*(1.55-.35*fade(turn,.70,1.0));
          if(value>limit)for(let c=0;c<3;c++)px[c]*=limit/value;
        }
      }
      for(let c=0;c<3;c++){
        const back=front<1?wrapped[c]:0;
        buf[o+c]=clamp(round(front>0?back+(px[c]-back)*front:back),0,255);
      }
    }
  }
}

// Charts for the cords. Hair cords take the strands of the largest hair piece.
// The second is a sewn strap: weave with a stitched line along both edges.
export function paintLock(chart,atlas,hair){
  const {W,buf,pad}=atlas,{w,h}=chart,mean=[0,0,0],pair=hair?.found?.pair;
  if(pair){
    const from=floor(hair.h*.2),to=floor(hair.h*.9);
    for(let y=from;y<to;y++)for(let c=0;c<3;c++)mean[c]+=(pair[0][y*3+c]+pair[1][y*3+c])/2/(to-from);
  }
  for(let iy=-pad;iy<h+pad;iy++)for(let ix=-pad;ix<w+pad;ix++){
    const x=clamp(ix,0,w-1),y=clamp(iy,0,h-1),o=((iy+chart.y)*W+ix+chart.x)*3;
    const v=y/(h-1),t=(x/(w-1)-.5)*2*PI;
    // Shadow where the lock meets its neighbours, light along the crown.
    const shade=(1+.09*(hash(ix,iy)-.5))*(1+strands(t*2+.8*sin(v*5),y,2,41))*(.84+.22*cos(t))*(1.05-.17*v);
    for(let c=0;c<3;c++)buf[o+c]=clamp(round((pair?mean[c]:200)*shade),0,255);
  }
  return mean;
}
export function paintStrap(chart,atlas){
  const {W,buf,pad}=atlas,{w,h}=chart;
  for(let iy=-pad;iy<h+pad;iy++)for(let ix=-pad;ix<w+pad;ix++){
    const o=((iy+chart.y)*W+ix+chart.x)*3,u=clamp(ix/(w-1)),line=min(abs(u-.13),abs(u-.37));
    const stitch=line<.016?(iy%13<8?1.30:.74):line<.03?.86:1;
    const weave=1+.10*(hash(ix,iy)-.5)+.05*sin(ix*1.9)*cos(iy*1.7)+.07*(hash(ix>>3,iy>>3)-.5);
    for(let c=0;c<3;c++)buf[o+c]=clamp(round(196*stitch*weave),0,255);
  }
}
