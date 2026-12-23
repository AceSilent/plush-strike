// Art coordinates follow the approved yun-wave portrait. The head is centred
// on the neck, in its own neutral pose. Only the facial embroidery is sampled
// from the front of the plate. All hair charts follow the 3D locks root to tip.
import {eyeChart,makeEyes} from './yun-eyes.mjs';
import {Vector3, CatmullRomCurve3} from 'three';
const V=(x,y,z)=>new Vector3(x,y,z);
const {PI,sin,cos,abs,exp,sqrt,max,min}=Math;
const tau=2*PI,sat=x=>min(1,max(0,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const pow=(a,k)=>Math.sign(a)*abs(a)**k;
const shade=hex=>[hex>>16,(hex>>8)&255,hex&255].map(v=>(v/255)**2.2);
const noise=(x,y)=>{
 let v=Math.imul(x,18791)^Math.imul(y,145193);
 v=Math.imul(v^(v>>>13),0x85ebca6b);
 return ((v^(v>>>14))&65535)/65535-.5;
};
const chart=824;
const faceUV=a=>.5+Math.sign(a)*(abs(a)<1.25?.30*abs(a):.375+.125*(abs(a)-1.25)/(PI-1.25));
const bell=(x,y)=>exp(-x*x-y*y);
function stitch(x,y){
 const s=x>0?1:-1,t=(abs(x)-36)/104;
 if(t<0||t>1)return 0;
 const axis=-63-9*t-8*sin(PI*t)+s*(-10*t+2);
 const width=(3.5+3.4*sin(PI*t))*(.48+.52*smooth(0,.23,t))*(1-.95*smooth(.68,1,t));
 return smooth(width+1,width-.4,abs(y-axis))*smooth(0,.04,t);
}
function embroider(img,atlas){
 const {data,info:{width}}=img;
 const start=atlas.H;
 atlas.H+=chart+288;
 atlas.buf=Buffer.concat([atlas.buf,Buffer.alloc((chart+288)*atlas.W*3)]);
 const {W,buf}=atlas;
 const patch=(x,y)=>[(x+.5)/W,(start+y+.5)/atlas.H];
 // An independent eye baseline keeps the tilt in the head joint instead
 // of painting a high eye and a low eye on opposite sides of the skull.
 for(let i=0;i<chart;i++){
   const y=(i-8)*400/800+126,dy=y-384;
   for(let j=0;j<1016;j++){
     const x=((j-8)/999-.5)/.30*203;
     const mouth=1-smooth(.83,1.08,((x-6)/41)**2+((dy-68)/32)**2);
     const sx=531+.976*x*.89+.214*dy,sy=404-.214*x*.89+.976*dy+.03*x;
     const a=Math.floor(sx),b=Math.floor(sy),fx=sx-a,fy=sy-b;
     const brow=stitch(x,dy)*(.77+.06*cos(1.45*x-.36*dy));
     const blush=bell((abs(x)-104)/51,(dy-37)/27);
     const wool=7.5*noise(i,j)+6*noise(i>>1,j>>1)+1.3*sin(i*2.33+j*.77);
     const lid=bell((abs(x)-103)/58,(dy+28)/22);
     const nose=bell(x/11,(dy-32)/7),shade=bell((x-1)/10,(dy-37)/5);
     const rgb=[254-14*lid,197-51*blush-46*lid,166-24*blush-38*lid];
     const freckles=x>0?1-smooth(3.4,4.2,Math.hypot(x-116,dy-29)):0;
     let thread=0;
     for(const shift of [-13,0,13]){
       const line=abs(abs(x)-99-shift+(x>0?.28:-.32)*(dy-45));
       thread=max(thread,smooth(1.9,.4,line)*smooth(11,7,abs(dy-45)));
     }
     const base=(b*width+a)*3,offset=((i+start)*W+j)*3;
     for(let c=0;c<3;c++){
       const p=base+c;
       const f=(1-fy)*(data[p]*(1-fx)+data[p+3]*fx)+fy*(data[p+width*3]*(1-fx)+data[p+width*3+3]*fx);
       const ink=[129,58,53][c],red=[239,87,90][c];
       const pigment=sat((rgb[c]-f+1)/19);
       const skin=rgb[c]+(f-rgb[c])*mouth*pigment+10*nose-15*shade;
       const cheek=skin+(red-skin)*thread*.84;
       const dark=max(brow*.9,freckles*.96);
       buf[offset+c]=max(0,min(255,Math.round(cheek+(ink-cheek)*dark+wool)));
     }
   }
 }
 // A continuous greyscale yarn chart. Its highlights are small-scale
 // variations in fibre colour. Only the game's lights create the rim.
 for(let i=0;i<chart;i++)for(let j=1016;j<W;j++){
   const u=(j-1024)/501,v=i/824;
   // Broken, irregular fibres have no repeated comb spacing. Fine thread
   // direction bends with the twist and disappears into the short pile.
   const wave=u+.008*sin(v*15+u*17)+.004*sin(25*v+u*83)+.002*cos(v*91+u*33);
   const a=208+14*noise(Math.round(wave*317),i>>5)+9*noise(Math.round(wave*142),i>>6)
       +37*noise(i,j)+19*noise(i>>1,j>>1)+14*noise(i>>2,j>>2)+7*noise(i>>3,j>>3);
   const o=((start+i)*W+j)*3;
   buf[o]=buf[o+1]=buf[o+2]=Math.round(min(a,254));
 }
 return {iris:eyeChart(atlas,start+chart,noise,img),face:(a,y)=>patch(8+999*faceUV(a),8+2*(y-126)),
         yarn:(s,t)=>patch(1024+501*s,8+805*t)};
}
const finish=(fuzz,roughness)=>({texture:0,roughness,metallic:0,subsurface:.15,fabricScale:53,
  sheen:[.046,.031,.039],sheenRoughness:.78,fuzz,emissive:[0,0,0],doubleSided:false});
function batch(fuzz,roughness){
 return {finish:finish(fuzz,roughness),indices:[],vertices:[]};
}
// Closed contour sweeps. Average the normals across the UV seam and keep
// the tips finite rather than collapsing a complete ring to one vertex.
function sweep(mesh,rows,n,point,reverse=false){
 const grid=Array.from({length:rows+1},(_,i)=>Array.from({length:n},(_,k)=>point(i,k/n)));
 const {indices,vertices}=mesh;
 const face=(a,b,c)=>reverse?indices.push(a,c,b):indices.push(a,b,c);
 for(let i=0;i<=rows;i++)for(let j=0;j<=n;j++){
   const k=j%n,{pos,uv,rgb}=j===n?point(i,1):grid[i][k];
   const across=grid[i][(k+1)%n].pos.clone().sub(grid[i][(k+n-1)%n].pos);
   const down=grid[min(rows,i+1)][k].pos.clone().sub(grid[max(0,i-1)][k].pos);
   const normal=down.cross(across).normalize().multiplyScalar(reverse?-1:1);
   const a=vertices.length/11;
   vertices.push(...pos.toArray(),...normal.toArray(),...uv,...rgb.map(sat));
   if(j&&i){face(a-n-2,a-1,a);face(a-n-2,a,a-n-1);}
 }
 const base=vertices.length/11-(rows+1)*(n+1);
 for(const i of [0,rows]){
   const row=grid[i],first=base+i*(n+1);
   const centre=row.reduce((p,v)=>p.add(v.pos),V(0,0,0)).divideScalar(n);
   const other=grid[i?i-1:1].reduce((p,v)=>p.add(v.pos),V(0,0,0)).divideScalar(n);
   const normal=centre.clone().sub(other).normalize();
   const tip=vertices.length/11;
   vertices.push(...centre.toArray(),...normal.toArray(),...row[0].uv,...row[0].rgb.map(sat));
   for(let j=0;j<n;j++)if(i)face(tip,first+j+1,first+j);else face(tip,first+j,first+j+1);
 }
}
function surface(at,a,y,offset=0){
   const w=max(0,1-abs((y-325)/199)**(2/.94))**(.815/2);
   const x=202*w*sin(a)*(1+.034*bell((y-399)/45,0)-.051*smooth(431,504,y));
   const z=57+166*w*pow(cos(a),.86)+max(0,cos(a))*(4.5*bell(x/17,(y-418)/13)+11*bell(x/83,(y-458)/43)+
     4*bell((abs(x)-75)/45,(y-384)/21)+3*bell((abs(x)-90)/44,(y-437)/32));
   return at(x+offset*sin(a),y,z+offset*cos(a));
}
function cheeks(mesh,at,tex){
 const rows=82;
 sweep(mesh,rows,120,(i,u)=>{
   const a=(u-.5)*tau,t=(i/rows-.5)*(PI-.034);
   const y=325+199*pow(sin(t),.94);
   const ao=1-.18*smooth(.86,1.5,abs(a))-.12*smooth(284,199,y)-.08*smooth(470,520,y);
   return {pos:surface(at,a,y),uv:tex.face(a,y),rgb:[ao,ao*.95,ao*.966]};
 });
 for(const sign of [-1,1])sweep(mesh,18,30,(i,u)=>{
   const a=(u-.5)*tau,t=(i/18-.5)*3.05;
   const dx=sin(a)*cos(t),dy=sin(t),dz=cos(a)*cos(t);
   const inner=bell(dx/.55,dy/.6)*max(dz,0);
   return {pos:at(sign*182+35*dx,417+38*dy,86+29*dz-12*inner),
     uv:tex.face(1.34+.23*dx,380+36*dy),rgb:[.99,.83-inner*.41,.8-inner*.42]};
 });
}

// Variable cross section, oval locks. The direction transported along each
// centreline keeps the weave from sliding through a bend or flipping at a tip.
function fleece(mesh,at,tex){
 return function lock(tint,points,depth=.8,detail=18){
   const color=shade(tint);
   const path=new CatmullRomCurve3(points.map(([x,y,z])=>at(x,y,z)),false,'centripetal');
   const steps=max(12,(points.length-1)*5);
   let previous;
   const frames=Array.from({length:steps+1},(_,i)=>{
     const t=i/steps,origin=path.getPoint(t),axis=path.getTangent(t);
     let outward=previous?.clone()??origin.clone().sub(at(0,315,-40)).normalize();
     outward.addScaledVector(axis,-outward.dot(axis));
     if(outward.lengthSq()<1e-6)outward=axis.clone().cross(V(0,1,0));
     previous=outward.normalize();
     const across=outward.clone().cross(axis).normalize();
     const k=min(points.length-2,Math.floor(t*(points.length-1))),h=t*(points.length-1)-k;
     const d=j=>points[min(points.length-1,max(0,j))][3];
     const r=max(.6,d(k)+(d(k+1)-d(k))*h*h*(3-2*h)+.5*h*(1-h)*
         ((d(k+1)-d(k-1))*(1-h)-(d(k+2)-d(k))*h));
     return {origin,outward,across,r,t};
   });
   const scale=at(1,0,0).distanceTo(at(0,0,0));
   const seed=points[2][0]*31+points[3][1]*91;
   const rand=k=>.5+noise(seed,k);
   const crown=at(0,300,-18);
   const frameAt=(i,a,add=0)=>{
     const {origin,outward,across,r,t}=frames[i];
     const radial=outward.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a));
     const bulge=1.055+.037*sin(3*a+7*t+seed)+.022*sin(2*a-11*t);
     const pos=origin.clone().addScaledVector(outward,scale*(r*depth*bulge+add)*cos(a))
       .addScaledVector(across,scale*(r*bulge*1.13+add)*sin(a));
     const wrap=pos.clone().sub(crown).normalize();
     const normal=radial.lerp(wrap,.43).normalize();
     return {pos,normal,t};
   };
   const dye=(v,k)=>v*(k===0?1.04:k===1?.76:.78);
   const n=detail+4,base=mesh.vertices.length,normals=[];
   sweep(mesh,steps,n,(i,u)=>{
     const a=tau*u+.20*sin(i/steps*5.4)+.16*i/steps;
     const {pos,normal,t}=frameAt(i,a);
     normals[i*(n+1)+Math.round(n*u)]=normal;
     const tone=(.82+.18*sin(PI*t))*(.76+.24*cos(a))*(.97+.035*sin(a*2-t*11+seed));
     return {pos,uv:tex.yarn(u,t),rgb:color.map((v,k)=>dye(v,k)*tone)};
   });
   // Blend the reflection across adjoining waves so each crest shares the
   // crown's soft highlight. Keep some curvature at the turned under ends.
   for(let i=0;i<normals.length;i++){
     const k=base+11*i+3;
     V(...mesh.vertices.slice(k,k+3)).lerp(normals[i],.66).normalize().toArray(mesh.vertices,k);
   }
   if(detail<14)return;
   // Offset wisps of several lengths travel over and across neighbouring
   // locks. Geometry fades to a fine point; no transparent cards or alpha sort.
   for(let h=0;h<14;h++){
     const k=h*19,fluff=h>=4,theta=(rand(k+2)-.5)*3.87;
     const first=Math.floor(rand(k+3)*steps*(fluff?.67:.28));
     const span=min(steps-first,Math.ceil(steps*(fluff?.14+.22*rand(k+4):.35+.42*rand(k+4))));
     const phase=rand(k+5)*tau,swing=(.21+.33*rand(k+7))*(h%2?-1:1);
     const loft=fluff?2+rand(k+8)*4:.75+1.7*rand(k+8);
     const radius=fluff?.38+rand(k+9)*.49:2.3+rand(k+9)*5.7;
     const light=fluff?1.08+rand(k+11)*.24:.89+rand(k+11)*.23;
     const stripe=mesh.vertices.length/11;
     const segments=fluff?min(10,span):span,edges=fluff?3:6;
     for(let i=0;i<=segments;i++){
       const t=i/segments,along=first+Math.round(span*t);
       const f=frames[along],rise=sin(PI*t)**.69;
       const a=theta+swing*(t-.5)+.21*sin(phase+t*5)+.074*cos(phase+t*10);
       const {pos,normal}=frameAt(along,a,(loft+2*sin(phase+9*t))*rise-6*(1-rise));
       const tangent=f.across.clone().multiplyScalar(cos(a)).addScaledVector(f.outward,-sin(a)).normalize();
       const radial=f.outward.clone().multiplyScalar(cos(a)).addScaledVector(f.across,sin(a));
       const width=scale*max(.19,radius*rise*min(1,f.r/17));
       for(let j=0;j<edges;j++){
         const ang=tau*j/edges,xx=sin(ang),zz=cos(ang);
         const p=pos.clone().addScaledVector(tangent,xx*width).addScaledVector(radial,zz*width*(fluff?1:.61));
         const norm=normal.clone().addScaledVector(tangent,xx*(fluff?.06:.25)).normalize();
         const tone=light*(.89+.10*rise+.06*zz);
         mesh.vertices.push(...p.toArray(),...norm.toArray(),...tex.yarn(.1+.63*rand(k)+.07*j/edges,f.t),
           ...color.map((v,c)=>sat(dye(v,c)*tone)));
         if(i){
           const c=stripe+i*edges+j,d=stripe+i*edges+(j+1)%edges;
           mesh.indices.push(c-edges,c,d,d,d-edges,c-edges);
         }
       }
     }
     for(let j=2;j<edges;j++){
       const end=stripe+segments*edges;
       mesh.indices.push(stripe,stripe+j-1,stripe+j,end,end+j,end+j-1);
     }
   }
 };
}
function crown(m,at,tex){
 const base=shade(0xb9779d);
 sweep(m,36,64,(i,u)=>{
   const a=(u-.5)*tau,t=(i/36-.5)*3.11;
   const y=291+233*sin(t);
   const z=(cos(a)>0?180:221)*cos(t)*cos(a)-39;
   return {pos:at(251*cos(t)*sin(a),y,z),uv:tex.yarn(u,i/36),rgb:base};
 });
 const lock=fleece(m,at,tex);
 // Split the hairline into a darker root and lifted, off-centre waves.
 lock(0xd689ae,[[-14,202,167,7],[-35,187,190,24],[-78,181,194,27],[-114,211,181,26],
   [-152,265,177,24],[-178,309,154,15],[-196,345,140,1]],.75,16);
 lock(0xc7789e,[[-24,200,179,11],[12,185,187,27],[54,183,184,30],[111,196,167,34],
   [136,225,175,21],[153,255,169,8],[186,270,136,1]],.69,14);
 // Hair fans out from the crown in asymmetric, overlapping waves.
 const colors=[0xd68eb6,0xe3a3c5,0xd293b6,0xde99bc,0xc986ab];
 for(let i=-5;i<=5;i++){
   const side=i/5,j=i+5;
   const a=side*1.5+.091*sin(3*j);
   const r=(h,w,d,s,g)=>[sin(a+s)*w+10*side,h,-36-cos(a+s)*d,g];
   lock(colors[j%5],[
     [39*side-31,121,-36,21],r(90+8*sin(j),99,88,-.07,35),
     r(132+13*sin(j),182,161,.25,62),r(217+10*cos(j),226,212,.14+.09*sin(1.5*j),64),
     r(302+27*sin(j),236,221,-.13+.15*cos(j*1.9),62),r(386+21*sin(j),223,194,-.22+.16*cos(j*1.7),53),
     r(447-18*cos(j),184,160,.035+.18*sin(j),49),r(486+12*cos(j),138,93,.29,32),
     r(502+14*sin(j),84,66,-.06,2.5),
   ],.60,16);
 }
 for(const s of [-1,1]){
   const mirror=p=>p.map(([x,y,z,r])=>[s*x-9,y+(s<0?1:5),z,r]);
   lock(0xda96bc,mirror([[2,146,77,9],[28,94,2,48],[84,92,-48,48],[163,137,-69,58],
     [224,214,-99,56],[238,323,-80,44],[214,398,-83,36],[175,459,-121,6]]));
   lock(0xe19abe,mirror([[12,176,111,19],[18,107,46,53],[77,90,19,49],[157,119,9,58],
     [214,174,-7,56],[243,243,11,54],[241,314,22,42],[254,388,-9,38],[214,454,-41,20],[176,452,-76,2]]));
   lock(0xd58db3,mirror([[26,180,90,28],[65,120,92,56],[160,144,87,64],[220,201,58,59],
     [225,267,77,55],[239,324,96,45],[253,383,67,48],[218,443,35,35],[224,466,-12,5]]));
   lock(0xc184a5,mirror([[104,293,20,36],[186,271,54,67],[227,336,68,57],[223,397,25,47],
     [195,459,11,53],[155,490,-11,36],[111,483,-36,4]]));
   lock(0xcc85ab,mirror([[41,165,115,30],[102,155,146,60],[157,188,126,63],
     [211,252,111,56],[230,319,135,56],[235,380,103,28],[211,427,57,4]]));
 }
 // Swept bangs. Gaps between tips expose the ear and jaw rather than an
 // untextured back shell. The two sides are intentionally different.
 lock(0xe49ec3,[[-26,182,133,18],[-80,129,139,55],[-159,146,143,64],[-218,230,115,48],
   [-255,267,75,40],[-279,289,47,23],[-296,265,27,2]]);
 lock(0xd997b8,[[-19,184,164,28],[-80,184,183,48],[-125,237,172,48],[-182,308,147,52],
   [-241,339,109,49],[-265,385,81,33],[-243,436,61,18],[-203,446,69,3]]);
 lock(0xedaccd,[[-25,177,153,20],[-83,137,170,48],[-142,172,176,48],[-196,235,157,40],
   [-263,262,141,36],[-293,234,108,20],[-291,207,90,3]]);
 lock(0xe8a1c4,[[-6,190,191,18],[-53,172,210,36],[-115,204,201,34],[-152,276,173,33],
   [-178,331,164,37],[-217,367,154,36],[-251,375,119,18],[-261,353,92,3]],.79,24);
 lock(0xcd85a8,[[-19,198,148,28],[24,174,174,49],[99,188,160,58],[152,242,155,53],
   [183,296,126,43],[200,361,114,30],[215,415,77,4]]);
 lock(0xe49fbf,[[-22,176,153,29],[25,122,133,58],[115,146,140,69],[181,212,132,62],
   [213,280,134,55],[255,314,98,39],[269,303,61,9]]);
 lock(0xe9a7c9,[[-22,193,186,17],[6,158,210,38],[66,144,209,49],[124,196,202,43],
   [152,258,187,38],[207,302,167,39],[269,333,120,23],[277,367,92,2]],.77,24);
 lock(0xe199bf,[[159,196,97,34],[210,242,114,50],[231,301,86,44],[264,364,67,39],
   [240,415,30,39],[199,453,61,29],[207,484,100,6]]);
 // A lifted fringe and turned ends interrupt the long waves at each temple.
 lock(0xdb95b7,[[-22,191,158,7],[-49,158,216,14],[-121,175,195,18],[-192,253,184,20],
   [-254,287,162,14],[-294,281,144,10],[-319,260,101,1]],.74,13);
 lock(0xd491ba,[[-169,331,152,6],[-212,362,151,21],[-265,364,112,16],
   [-297,344,102,12],[-311,318,85,1]],.75,12);
 lock(0xd292b3,[[15,163,109,12],[39,127,170,23],[112,136,173,29],
   [172,182,173,21],[204,259,151,21],[253,296,128,13],[288,285,108,4]],.72,13);
 // A narrow rim of the loose locks catches the light as the head turns.
 lock(0xe9abcd,[[-92,168,185,9],[-133,216,213,12],[-166,287,186,11],[-208,338,179,9],
   [-262,369,136,6],[-281,360,114,1]],.9,10);
 lock(0xf1b8d5,[[31,121,176,8],[108,146,192,13],[158,211,166,12],
   [182,271,160,9],[231,314,143,6],[261,322,126,1]],.9,10);
}
function pony(mesh,at,tex){
 const lock=fleece(mesh,at,tex);
 lock(0xbd759e,[[222,335,-9,38],[214,420,32,74],[164,496,75,63],[162,539,120,62],
   [208,598,145,58],[235,640,138,42],[212,683,121,19],[176,688,123,2]]);
 lock(0xd98fb3,[[220,334,20,19],[242,398,47,47],[212,473,109,64],[165,516,143,66],
   [174,563,165,58],[216,614,169,55],[228,654,161,38],[199,697,157,21],[162,727,181,1]]);
 lock(0xe59ec3,[[239,364,51,16],[239,419,95,41],[214,467,149,42],[172,510,178,38],
   [161,555,191,44],[198,598,213,40],[210,641,203,38],[183,676,190,24],[168,710,191,2]]);
 lock(0xe09dbf,[[232,380,69,12],[264,432,100,27],[253,470,123,37],[192,531,166,32],
   [217,580,192,31],[249,619,166,29],[237,677,145,16],[225,690,141,2]]);
}

export function makeYunHead(atlas,img){
 const tex=embroider(img,atlas);
 return (joint,local)=>{
   // Slight natural tilt of the complete scalp about the neck pivot.
   const a=.065;
   const at=(x,y,z)=>local(515+.922*(x*cos(a)+(y-463)*sin(a)),434+.928*((y-463)*cos(a)-x*sin(a)),z*.963);
   // The swept part has a low curved root. Keep volume over the crown
   // and let the nearer temple curl fall past the tail of the eyebrow.
   const scalp=(x,y,z)=>{
     const fringe=smooth(100,185,z)*smooth(118,206,y)*smooth(365,229,y);
     const temple=smooth(-25,-119,x)*smooth(-248,-149,x)*smooth(106,170,z)*smooth(195,254,y)*smooth(387,321,y);
     return at(x+16*fringe-35*temple,y+fringe*(39-9*smooth(-40,-130,x))+7*temple,z+10*fringe-13*temple);
   };
   if(joint==='gaze')return [makeEyes(batch(.18,.78),(a,y,z)=>surface(at,a,y,z),tex.iris)];
   const hair=batch(.60,.89);
   if(joint==='hairSwing'){
     pony(hair,(x,y,z)=>at(x+10,y+64*smooth(380,725,y),z+12),tex);
     return [hair];
   }
   const face=batch(.35,.94);
   cheeks(face,at,tex);
   crown(hair,scalp,tex);
   // Preserve the shared standing height even at the fine halo of the part.
   const ceiling=local(515,40,0).y;
   for(let i=1;i<hair.vertices.length;i+=11){
     const d=ceiling-hair.vertices[i];
     if(d<.013)hair.vertices[i]=ceiling-.013*exp((d-.013)/.013);
   }
   return [face,hair];
 };
}
