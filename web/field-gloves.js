// Glove-space origins are at the inner palm, where the tool touches the hand.
// Both renderers use the same curved seams, sculpted padding and rib knit.
import * as T from 'three';
// One continuous glove per hand. A smooth union of tapered, elliptical sections
// leaves flex grooves between digits without separate spheres at the joints.
// Work in millimetres in grip space, then export indexed geometry in metres.
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js';
function sculpt(main,material,seam,short){
  const size=short?34:72,radius=112,step=radius*2/size,mid=size/2;
  const form=new MarchingCubes(size,material,false,false,39000);
  const f=form.field,ids=new Uint8Array(f.length);
  form.isolation=0;f.fill(-64);
  function stroke(id,k,...sections){
    function press([x,y,z,a,b,c]){
      const cx=mid+x/step,cy=mid+(y+10)/step,cz=mid+(z-8)/step;
      const lo=(p,h)=>Math.max(1,Math.floor(p-(h+12)/step));
      const hi=(p,h)=>Math.min(size-2,Math.ceil(p+(h+12)/step));
      const x1=lo(cx,a),x2=hi(cx,a),y1=lo(cy,b),y2=hi(cy,b),z1=lo(cz,c),z2=hi(cz,c);
      const s=Math.min(a,b,c);
      for(let w=z1;w<=z2;++w){
        const dz=((w-cz)*step/c)**2;
        for(let v=y1;v<=y2;++v){
          const yz=dz+((v-cy)*step/b)**2;
          let j=(w*size+v)*size+x1;
          for(let u=x1;u<=x2;++u,++j){
            const value=(1-Math.sqrt(yz+((u-cx)*step/a)**2))*s;
            const old=f[j],gap=Math.abs(old-value);
            if(value>old)ids[j]=id;
            f[j]=Math.max(old,value)+(gap<k?(k-gap)**2/(4*k):0);
          }
        }
      }
    }
    press(sections[0]);
    for(let i=1;i<sections.length;i++){
      const p=sections[i-1],q=sections[i],steps=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])/4);
      for(let j=1;j<=steps;j++)press(p.map((a,k)=>a+(q[k]-a)*j/steps));
    }
  }
  if(main){
    // Heel of palm, thenar fold, web and thumb wrap around the backstrap.
    stroke(1,5,short?[43,-26,49,32,34,30]:[48,-47,61,37,36,36],[37,-24,45,37,35,30],[34,-7,24,26,44,35],[38,-5,0,18,44,28]);
    stroke(2,4,[21,-24,55,28,32,26],[2,-10,49,27,30,25],[-11,2,40,23,25,19],
      [-26,15,31,18,19,17],[-32,22,16,15,15,15],[-34,24,9,13,13,13],[-35,26,-10,12,13,12]);
    for(let i=0;i<4;i++){
      const y=29-21*i,z=(i-1)*8,r=11.8-i*.58;
      // The index finger reaches forward. The last three curl toward the thumb.
      stroke(3+i,2.5,[39,y,3+z,15,r+3,17],[36,y+1,-21+z,14,r+2,13],
        [27,y+1,-36+z,13,r,12],[5,y,-44+z,13,r,11],[-13,y-1,-42+z,11,r,10],
        [-26+i*.8,y-2,-35+z,9,r-1,10]);
    }
  }else{
    // Support hand cups the underside. Fingers rise along the far side.
    stroke(1,4,short?[-43,-26,44,34,31,31]:[-49,-46,58,37,36,36],[-43,-23,37,34,30,35],[-39,-15,13,28,24,42],
      [-22,-11,-2,23,18,48],[-2,-10,-4,23,14,46]);
    stroke(2,4,[-53,-10,31,22,24,27],[-49,6,20,18,22,25],[-42,21,6,16,16,20],
      [-39,29,-12,14,14,15],[-38,31,-21,12,12,14],[-36,31,-37,12,12,12]);
    for(let i=0;i<4;i++){
      const z=-39+22*i,r=12-i*.55;
      stroke(3+i,2,[-14,-11,z,15,r+3,r],[14,-9,z,16,r+2,r],[30,-2,z,13,r+1,r],
        [37,10,z,12,13,r],[36,28-i*3,z-1,11,12,r],[31,36-i*4,z-3,10,10,r-1]);
    }
  }
  // Fit the welt to the outside of the actual surface. Sample the field
  // bilinearly in the YZ plane and locate its first crossing along X.
  const at=(y,z)=>{
    const py=mid+(y+10)/step,pz=mid+(z-8)/step;
    const b=(Math.floor(pz)*size+Math.floor(py))*size;
    const q=py%1,t=pz%1;
    const line=i=>(1-q)*f[i]+q*f[i+size];
    let prev=-64;
    for(let i=1;i<size;i++){
      const cur=(1-t)*line(b+i)+t*line(b+i+size*size);
      if(cur>=0)return vec((i-mid-cur/(cur-prev))*step*.001,y*.001,z*.001);
      prev=cur;
    }
    throw Error('Missing glove seam');
  };
  const panel=main?[[17,-12],[16,1],[15,12],[11,20],[3,30],[-6,37],[-16,43],[-26,46],[-34,51]]:
    [[19,-39],[19,-24],[17,-12],[14,-1],[9,7],[0,13],[-12,18],[-26,25],[-34,31]];
  if(!short)seam(panel.map(p=>at(...p)),.00112,0x262833);
  for(let i=0;!short&&i<panel.length-1;i++){
    const [y,z]=panel[i],[a,b]=panel[i+1];
    seam([0,.3,.61].map(t=>at(y+(a-y)*t-3.6,z+(b-z)*t-2.5)),.00079,0x8b8380);
  }
  form.update();
  if(!form.count||form.count>form.positionArray.length/3)throw Error('Glove surface budget');
  const indices=[],verts=[],normals=[],uv=[],tones=[],lookup=new Map();
  for(let i=0;i<form.count;i++){
    const x=form.positionArray[i*3]*radius,y=form.positionArray[i*3+1]*radius-10,z=form.positionArray[i*3+2]*radius+8;
    const key=Math.round(x*100)+Math.round(y*100)*32768+Math.round(z*100)*1073741824;
    if(lookup.has(key)){indices.push(lookup.get(key));continue;}
    const j=verts.length/3;lookup.set(key,j);indices.push(j);
    const n=vec().fromArray(form.normalArray,i*3).normalize();
    verts.push(x*.001,y*.001,z*.001);normals.push(n.x,n.y,n.z);
    uv.push((x+z*.53)*.013,(y+z*.41)*.013);
    // Seams, inset grip panels and occlusion in the finger folds. Vary the
    // backing colour subtly in object space to break up the leather highlight.
    const u=Math.round(mid+x/step),v=Math.round(mid+(y+10)/step),w=Math.round(mid+(z-8)/step);
    const id=ids[(w*size+v)*size+u];
    const thumb=main?x<0&&y>-16&&z>-28:x<-32&&y>1;
    const finger=id>=3;
    const crease=main?z-9:.23*y+z+16;
    const flex=thumb&&Math.abs(crease)<1.6;
    const inset=finger&&Math.abs(n.y)>.52;
    const shade=.95+.046*Math.sin(x*1.87-y*.664+z*.52);
    tones.push(shade*(flex?.64:thumb?1.11:inset?.51:finger?.97:.77));
  }
  const g=new T.BufferGeometry();
  for(const [key,data,len] of [['position',verts,3],['normal',normals,3],['uv',uv,2],['tone',tones,1]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,len));
  g.setIndex(indices);
  form.geometry.dispose();
  return g;
}
const vec=(...c)=>new T.Vector3(...c);
export function fieldGloves(short=false){
 const cloth=new T.MeshStandardMaterial({color:0xffffff,roughness:.91,vertexColors:true});
 const leather=new T.MeshStandardMaterial({color:0xffffff,roughness:.63,vertexColors:true});
 const buckle=new T.MeshStandardMaterial({color:0xffffff,roughness:.34,metalness:.48,vertexColors:true});
 const pair=[];
 for(const side of [1,-1]){
   const group=new T.Group();
   const axis=vec(side*.54,-.62,.59).normalize();
   const basis=new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis);
   const pos=vec(side*.019,-.016,.032);
   const surface=(x,y,z)=>vec(x,y,z).applyQuaternion(basis).add(pos);
   const stacks=new Map();
   function piece(g,mat,col,at,stretch=[1,1,1],rotation=null){
     if(rotation)g.applyQuaternion(rotation);
     const {position:p,normal:n}=g.attributes;
     let dst=stacks.get(mat);if(!dst){dst={p:[],n:[],c:[],uv:[],i:[]};stacks.set(mat,dst);}
     const base=dst.p.length/3,tint=new T.Color(col);
     for(let i=0;i<p.count;i++){
       const pt=vec().fromBufferAttribute(p,i).multiply(vec(...stretch)).add(at);
       const normal=vec().fromBufferAttribute(n,i).divide(vec(...stretch)).normalize();
       dst.p.push(pt.x,pt.y,pt.z);dst.n.push(normal.x,normal.y,normal.z);
       const dark=(.83+.17*Math.max(-1,normal.y)+.025*Math.cos(i*10.5))*(g.attributes.tone?.getX(i)??1);
       dst.c.push(tint.r*dark,tint.g*dark,tint.b*dark);
       dst.uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i));
     }
     for(const i of g.index.array)dst.i.push(base+i);
     g.dispose();
   }
   const cord=(material,color,points,width,detail=10)=>{
     const path=new T.CatmullRomCurve3(points);
     piece(new T.TubeGeometry(path,detail,width,8,false),material,color,vec(0,0,0));
   };
   if(!short){
   // Folded, slightly tapered cloth. Ribbing is concentric with the wrist.
   const rows=[[.058,.115],[.069,.128],[.081,.137],[.077,.145],
    [.082,.159],[.084,.171],[.082,.19],[.078,.2],[.089,.21],[.094,.229],[.089,.259],[.092,.277],[.097,.29],[.1,.35],[.106,.49],[.116,.72]];
   const sleeve=new T.LatheGeometry(rows.map(v=>new T.Vector2(...v)),40);
   const p=sleeve.attributes.position;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x);
     const dr=1+.019*Math.sin(7*a+y*38)+.014*Math.cos(3*a-y*62);
     p.setXYZ(i,x*dr,y+.005*Math.sin(3*a+y*19),z*dr);
   }
   sleeve.computeVertexNormals();
   piece(sleeve,cloth,0x364260,pos,[1,1,1],basis);
   const ring=(y,r,w,col,material)=>{
     const g=new T.TorusGeometry(r,w,8,36);g.rotateX(Math.PI/2);
     piece(g,material,col,surface(0,y,0),[1,1,1],basis);
   };
   piece(new T.CylinderGeometry(.073,.041,.109,40),leather,0x272831,surface(0,.078,0),[1,1,1],basis);
   ring(.054,.05,.0026,0x484654,leather);
   piece(new T.CylinderGeometry(.068,.055,.034,40),cloth,0x343746,surface(0,.084,0),[1,1,1],basis);
   ring(.067,.055,.002,0x151823,leather);
   ring(.101,.068,.0023,0x161925,leather);ring(.135,.079,.005,0x252630,leather);
   for(let j=0;j<30;j++){
     const a=j*Math.PI/15;
     const pt=(r,y)=>surface(r*Math.sin(a),y,r*Math.cos(a));
     cord(cloth,0x4e6080,[pt(.081,.146),pt(.085,.165),pt(.082,.191)],.0025,4);
     for(const [r,y] of [[.0705,.122],[.058,.074],[.066,.096]])cord(leather,0x87807a,
       [pt(r,y),surface(r*Math.sin(a+.114),y,r*Math.cos(a+.114))],.00084,2);
   }
   ring(.196,.08,.003,0xbc945e,buckle);
   ring(.205,.084,.003,0x263651,leather);
   }
   piece(sculpt(side===1,leather,(pts,width,col)=>cord(leather,col,pts,width,pts.length*2),short),short?cloth:leather,short?0x4a4050:0x424351,vec(0,0,0));
   for(const [m,a] of stacks){
     const g=new T.BufferGeometry();
     for(const [name,v,len] of [['position',a.p,3],['normal',a.n,3],['color',a.c,3],['uv',a.uv,2]])
       g.setAttribute(name,new T.Float32BufferAttribute(v,len));
     g.setIndex(a.i);
     group.add(new T.Mesh(g,m));
   }
   pair.push(group);
 }
 return pair;
}
