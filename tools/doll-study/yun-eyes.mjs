// A curved inset of embroidered eye whites, two-tone amber irises and lashes.
// Both the open and closed contours are measured in the face's chart space.
// Only the inner grid follows gaze. The corners remain stitched to the face.
const {abs,sin,cos,PI,max,min,hypot,pow}=Math;
const sat=x=>min(1,max(0,x));
const fade=(x,a,b)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
export function eyeChart(atlas,start,noise,portrait){
  const {buf,W,H}=atlas;
  // Sample just the iris embroidery. The source pose leans about 12 degrees.
  // Fade to the thread underlay near the lashes so they cannot travel with it.
  const {data,info:{width}}=portrait;
  function sample(s,x,y){
    const X=(s<0?457:607)+.976*x+.214*y,Y=(s<0?423:390)-.214*x+.976*y;
    const i=Math.floor(X),j=Math.floor(Y),dx=X-i,dy=Y-j,k=3*(i+j*width);
    return [0,1,2].map(c=>{
      const p=k+c,q=p+width*3;
      return (1-dy)*((1-dx)*data[p]+dx*data[p+3])+dy*((1-dx)*data[q]+dx*data[q+3]);
    });
  }
  // Two charts keep the light source on the same side in both eyes.
  for(const s of [-1,1]){
    const left=s<0?0:512;
    for(let i=0;i<288;i++)for(let j=0;j<512;j++){
      const x=((j-256)*s/4+3.6*s)*.889,y=((i-144)/3.6-3)*.90;
      const r=hypot(x,y*1.015),a=Math.atan2(y,x);
      const streak=(sin(41*a+.13*r)+cos(76*a+.33*r)+.7*sin(117*a+r*.22))*5*fade(r,10,20);
      const light=fade(y,-19,22);
      const rim=fade(r,26,33);
      let iris=mix([76,30,27],[224,109,51],light).map((v,k)=>v+streak*[1,.72,.44][k]);
      iris=mix(iris,[56,20,22],rim*.83);
      iris=mix(iris,[47,18,21],fade(r,14,11));
      iris=mix(iris,[255,190,110],.32*fade(hypot(x-4,y-20),12,1));
      const measured=fade(r,33.2,28)*fade(y,-22,-15)*fade(y,24,16);
      if(measured)iris=mix(iris,sample(s,x,y),measured);
      const white=mix([157,90,78],[255,226,212],fade(y,-24,8));
      const rgb=mix(white,iris,fade(r,34.5,32.2));
      const k=((start+i)*W+left+j)*3;
      for(let c=0;c<3;c++)buf[k+c]=min(255,max(0,Math.round(rgb[c]+11*noise(i,j))));
    }
  }
  // Swatch for the dyed satin threads of the lashes.
  for(let i=0;i<16;i++)for(let j=1050;j<1070;j++){
    const k=((start+i)*W+j)*3;
    buf[k]=buf[k+1]=buf[k+2]=246;
  }
  return (s,x,y)=>s===0?[1060/W,(start+8)/H]:[((s<0?0:512)+256+4*x)/W,(start+144+3.6*y)/H];
}

export function makeEyes(mesh,surface,tex){
  const {vertices,indices}=mesh;
  const shapes=mesh.shapes=[[],[],[]];
  const dye=c=>[c>>16,(c>>8)&255,c&255].map(k=>pow(k/255,2.2));
  const dark=dye(0x522723),tip=dye(0x441c18),line=dye(0xad5e4c);
  for(const s of [-1,1]){
    const point=(x,y,z)=>surface(s*x/203,384+y-.039*(x-93),z);
    // Form the lashes independently, so blinking never scales down their thickness.
    // Relax the canthus angle as the upper and lower lids meet.
    const seam=u=>13-8*u-7*sin(PI*u);
    const top=u=>9-15*u-24*pow(max(0,sin(PI*u)),.77)-2.1*sin(2*PI*u);
    const base=u=>10-15*u+19.4*pow(max(0,sin(PI*u)),.6)-3.5*sin(2*PI*u);
    const pos=u=>34+119*u;
    function stitch(cols,rows,sample,flip=false){
      const first=vertices.length/11;
      for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
        const {x,y,z,closed,uv,rgb,dx=0,dy=0,slope=0}=sample(j/cols,i/rows);
        const p=point(x,y,z),du=point(x+.1,y,z).sub(p),dv=point(x,y+.1,z).sub(p);
        const n=dv.cross(du).normalize().multiplyScalar(s);
        vertices.push(...p.toArray(),...n.toArray(),...uv,...rgb);
        const targets=[point(x,closed,z),point(x+s*dx,y+s*dx*slope,z),point(x,y+dy,z)];
        targets.forEach((q,k)=>shapes[k].push(...q.sub(p).toArray()));
        if(i&&j){
          const d=first+i*(cols+1)+j,a=d-cols-2,b=a+1,c=d-1;
          if((s===1)!==flip)indices.push(a,c,b,b,c,d);
          else indices.push(a,b,c,b,d,c);
        }
      }
    }
    stitch(42,18,(u,v)=>{
      const x=pos(u),y=top(u)+(base(u)-top(u))*v;
      const inner=fade(min(u,1-u),0,.31),inside=fade(min(v,1-v),0,.32);
      // Slide along the curved lash on boundary rows. Inside, translate
      // the iris as a disc rather than pinching its upper and lower poles.
      const derivative=f=>(f(sat(u+.012))-f(sat(u-.012)))/2.544;
      const slope=(derivative(top)*(1-v)+derivative(base)*v)*(1-inside);
      const shadow=(.78+.22*fade(v,0,.30))*(.68+.32*fade(min(u,1-u),0,.18));
      return {x,y,z:2.35,closed:seam(u)-1+.65*v,uv:tex(s,x-93,y),
        rgb:[shadow,shadow,shadow],dx:13*inner,dy:5*inner*inside,slope};
    });
    function stripe(n,curve,color,z){
      stitch(n,2,(u,v)=>{
        const [x,y,shut,width]=curve(u);
        return {x,y:y+v*width,z,closed:shut+v*width,uv:tex(0),rgb:color};
      });
    }
    stripe(42,u=>{
      const width=1.1+14*fade(u,0,.64)+1.9*sin(PI*u)-4*fade(u,.9,1);
      return [pos(u),top(u)-width+1,seam(u)-.76*width,width];
    },dark,3.15);
    stripe(42,u=>[pos(u),base(u)-.58,seam(u)-1,.44+3.3*fade(u,.45,.96)],dye(0x914d43),2.85);
    // Tapered outer corners, three upper flicks and a narrow fold.
    for(const [root,len,rise,width] of [[.74,35,21,11],[.85,41,12,14],[.91,37,3,10],[.62,14,16,3.4]]){
      stripe(11,t=>{
        const k=rise*t*t,widthAt=.36+width*pow(1-t,1.3);
        return [pos(root)+len*t,top(root)-width-1+4.3*sin(PI*t)-k,
          seam(root)-width+2*sin(PI*t)-.68*k,widthAt];
      },tip,3.55);
    }
    stripe(32,t=>{
      const u=.03+.85*t;
      return [pos(u),top(u)-6-17*fade(u,0,.58),seam(u)-13-4*sin(PI*u),.45+1.9*sin(PI*t)];
    },line,2.6);
    for(const root of [.72,.82,.92]){
      stripe(8,t=>[pos(root)+9*t,base(root)-1+4*t*t,seam(root)-2+3*t*t,.36+2.7*(1-t)],dark,3.25);
    }
  }
  return mesh;
}
