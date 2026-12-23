import * as T from 'three';
import { canvasMap } from '../src/atelier.js';

// Both irises share a texture, including the daylight glint on the same
// side of each pupil. Their outline comes from the curved lid geometry.
function irises(look) {
  const palette={
    rook:['#321c40','#6d376d','#dd86b6','#ffdcc0'],
    sable:['#33182a','#a74a21','#ff9c3a','#fff598'],
    kestrel_b:['#10233b','#146071','#26c8b1','#ffedb6'],
    breakwater:['#112536','#164269','#40a4d1','#8efaf1'],
    tundra:['#291427','#8a412c','#e9a440','#ffebb8'],
    apricot:['#411934','#962d27','#ff7c25','#ffd686'],
    camellia:['#31132d','#822853','#fa5673','#ffc3aa'],
    comet:['#201349','#514491','#61cfff','#b8fff5'],
  }[look];
  return canvasMap(768,256,c=>{
    for(const side of [-1,1]){
      c.save();
      c.translate(384+side*192,128);
      c.fillStyle='#fff9eb';
      c.fillRect(-192,-128,384,256);
      c.translate(-side*10,-9);
      const ellipse=(x,y,w,h,dye)=>{
        c.fillStyle=dye;
        c.beginPath();
        c.ellipse(x,y,w,h,0,0,Math.PI*2);
        c.fill();
      };
      const ramp=c.createLinearGradient(0,-52,0,106);
      palette.forEach((col,i)=>ramp.addColorStop([0,.5,.85,1][i],col));
      ellipse(0,0,119,124,'#301626');
      ellipse(0,0,111,117,ramp);
      c.lineCap='round';
      for(let i=0;i<123;++i){
        const angle=(i+.5)*Math.PI*2/123,x=Math.cos(angle),y=Math.sin(angle);
        const n=.68+.11*Math.cos(5.29*i);
        c.beginPath();
        c.moveTo(100*x*n,109*y*n);
        c.quadraticCurveTo(83*x-3*y,91*y+3*x,99*x,108*y);
        c.lineWidth=i%3===0?3.2:1.9;
        c.strokeStyle=i%2?'#280f285a':'#fff3cb70';
        c.stroke();
      }
      ellipse(0,-13,72,79,'#341c30');
      ellipse(0,-17,67,78,'#1c1426');
      const reflection=c.createLinearGradient(0,-98,0,66);
      reflection.addColorStop(0,'#201123b8');
      reflection.addColorStop(.47,'#2c1b360d');
      reflection.addColorStop(1,'#ffc0b112');
      c.fillStyle=reflection;
      c.fillRect(-180,-117,360,237);
      ellipse(-32,-33,22,22,'#fff8e6');
      ellipse(12,-45,9,9,'#fff');
      ellipse(46,53,7,6,'#ffeac1');
      ellipse(-80,31,4,4,'#fff1e9');
      c.restore();
    }
  });
}

// Follow the head's actual cross sections at the tear ducts. Adding depth
// only in the middle keeps the eye flush with the fabric in profile.
export function eyes(rig,kit,look,rows) {
  const scout=look==='sable', sand=look==='kestrel_b';
  const {head,join,group,cord,fabric}=kit;
  const sclera=fabric(0xffffff,0,irises(look),{roughness:.45});
  const dye=0x321927;
  rig.eyes=group(head,0,-.01,0);
  const boy=look==='breakwater'||look==='tundra';
  const height=boy?.067:scout||look==='apricot'?.078:sand?.072:.074;
  for(const s of [-1,1]){
    const point=(u,v)=>{
      const x=s*(.159+.106*u),y=v*height+(boy?.003:.005)*u;
      const b=rows.findIndex(row=>row[0]>y-.01);
      const lo=rows[b-1],hi=rows[b],t=(y-.01-lo[0])/(hi[0]-lo[0]);
      const w=lo[1]+(hi[1]-lo[1])*t,d=lo[2]+(hi[2]-lo[2])*t;
      const z=d*Math.pow(1-Math.pow(Math.abs(x)/w,2/.96),.48);
      return [x,y,z+.0036+.012*Math.max(0,1-u*u-v*v)];
    };
    const xyz=[],uv=[],triangles=[],upper=[],lower=[];
    const nx=28,ny=10;
    for(let j=0;j<=nx;j++){
      const theta=j*Math.PI/nx,u=-Math.cos(theta),core=Math.max(.012,Math.sin(theta));
      const high=core**1.08*(1+.06*u),low=-(core**1.21)*(scout?.89:.82);
      for(let k=0;k<=ny;k++){
        const v=low+(high-low)*k/ny;
        xyz.push(...point(u,v));
        uv.push(.5+s*(.25+.21*u),.5+.39*v);
        const i=j*(ny+1)+k;
        if(j && k){
          const a=i-ny-2,b=i-1,c=i-ny-1;
          if(s>0)triangles.push(a,b,i,a,i,c);
          else triangles.push(a,i,b,a,c,i);
        }
      }
      upper.push(point(u,high));
      lower.push(point(u,low));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(triangles);
    geo.computeVertexNormals();
    // Keep the normals continuous through the pinched corners, even after
    // quantisation into a native vertex stream.
    const normal=geo.attributes.normal;
    for(const j of [0,nx])for(let k=0;k<=ny;k++){
      const at=j*(ny+1)+k,inner=at+(j? -1:1)*(ny+1);
      normal.setXYZ(at,normal.getX(inner),normal.getY(inner),normal.getZ(inner));
    }
    join(rig.eyes,sclera,geo);
    cord(rig.eyes,dye,upper,.006,26,6);
    cord(rig.eyes,dye,upper.slice(10,27),.009,18,6);
    cord(rig.eyes,0x672f39,lower,.0026,21,5);
    for(let j=0;j<(boy?0:3);++j){
      const [x,y,z]=upper[18+j*3];
      const lash=cord(rig.eyes,dye,[[x,y,z],[x+s*.012,y+.001,z+.001],
        [x+s*(.021+.003*j),y+.009-.001*j,z-.003],
        [x+s*(.025+.004*j),y+.022-.003*j,z-.004]],.0065,7,5).geometry;
      const {position}=lash.attributes;
      const point=new T.Vector3();
      for(let k=0;k<=7;k++) {
        const u=k/7,center=lash.parameters.path.getPointAt(u);
        for(let m=0;m<=5;m++){
          const index=k*6+m;
          point.fromBufferAttribute(position,index).lerp(center,.94*u**1.4);
          position.setXYZ(index,point.x,point.y,point.z);
        }
      }
      lash.computeVertexNormals();
      const [a,b,d]=lower[17+j*2];
      cord(rig.eyes,0x5a2833,[[a,b,d],[a+.006*s,b-.005,d-.002],[a+.009*s,b-.006,d-.003]],.0019,4,4);
    }
  }
}

// A single woven map follows the length of all the locks. It contains
// longitudinal floss, seam shadows, and a broad highlight over each bend.
function floss() {
  return canvasMap(256,256,c=>{
    const im=c.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const u=x+2*Math.sin(.021*y+.042*x)+.8*Math.sin(.064*y);
      const wave=13*Math.sin(.48*u)+8*Math.cos(.97*u)+10*Math.sin(2.6*u)+8*Math.sin(3.7*u);
      const grain=8*Math.sin(11.47*x+2.003*y)+6*Math.sin(.12*x*y+3);
      const n=217+wave+grain-27*Math.cos(.027*y)-18*Math.cos(.051*y+u*.09);
      const i=4*(y*256+x);
      im.data[i]=im.data[i+1]=im.data[i+2]=n;
      im.data[i+3]=255;
    }
    c.putImageData(im,0,0);
  });
}

export function locks(kit,look) {
  const palette={
    rook:[0x442439,0x672f4c,0x925371,0xd38a99],
    sable:[0x8f321c,0xbd4828,0xf37f3d,0xffc072],
    kestrel_b:[0xb86c43,0xf3a958,0xffd88a,0xffefbb],
  }[look];
  const silk=floss();
  const colours=palette.map(c=>kit.fabric(c,.006,silk,{roughness:.59,sheen:.52}));
  // Interpolate both the spine and its changing section. Part of each
  // ridgeline is raised into a second thread so highlights follow motion.
  function curl(parent,dye,sections,turn=0,n=13) {
    const bundle=kit.group(parent);
    bundle.rotation.y=turn;
    const spine=new T.CatmullRomCurve3(sections.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const width=new T.CatmullRomCurve3(sections.map(([,,,w,h],i)=>new T.Vector3(w,h,i*.1)));
    const rows=[],ridge=[];
    for(let j=0;j<=n;j++){
      const f=j/n,{x,y,z}=spine.getPoint(f),{x:w,y:d}=width.getPoint(f);
      rows.push([y,Math.max(w,.002),Math.max(d,.002),x,z]);
      const a=-.42+.27*Math.sin(f*5);
      if(j>0 && j<n)ridge.push([x+w*Math.sin(a),y,z+d*Math.cos(a)]);
    }
    kit.loft(bundle,colours[dye],rows,18,(p,a,j,u,v)=>{
      const groove=(Math.cos(7*a+.21*j)+.38*Math.cos(4*a-.37*j))*.052;
      p.x+=u*rows[j][1]*groove;
      p.z+=v*rows[j][2]*groove;
    });
    if(n>7)kit.cord(bundle,colours[Math.min(3,dye+1)],ridge,.0037,n,4);
  }
  return {colours,curl};
}
