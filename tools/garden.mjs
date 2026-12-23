// Build an inert, six-batch set for the private art package. Vertex colours
// and a shared texture sheet let all the scenery render with six sections.
import { BoxGeometry, Vector3, SphereGeometry, CylinderGeometry, BufferGeometry,
  Float32BufferAttribute, TubeGeometry, CatmullRomCurve3, TorusGeometry } from 'three';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { atlas } from './garden-surfaces.mjs';
import { flora, citrus } from './garden-flora.mjs';

const finishes={
  stone:[0,.83], stucco:[0,.95], wood:[0,.71], clay:[0,.8],
  leaf:[0,.71,0,.099], petal:[0,.78,0,.067], iron:[.48,.46], canvas:[0,.94],
  glaze:[.06,.39], glass:[.26,.24,0,.084], roof:[0,.86], chalk:[0,.91],
  paver:[0,.85], bark:[0,.94], brass:[.62,.4], plain:[0,.85],
};
const names=Object.keys(finishes);
const round=n=>Math.round(n*1e5)/1e5;
const saturate=n=>Math.max(0,Math.min(1,n));
const V=(...p)=>new Vector3(...p);
const {sin,cos,PI}=Math;
export function collector(natural,loft){
  const parts=['body','head','leftArm','rightArm','leftLeg','rightLeg'].map(joint=>({
    joint,pivot:[0,0,0],vertices:[],indices:[],surface:[],pile:[],
  }));
  function emit(geom,c,kind='leaf',emission) {
    const id=names.indexOf(kind);
    assert.ok(id!==-1,kind);
    const {position:p,normal:n,uv}=geom.attributes;
    const part=parts.reduce((a,b)=>a.vertices.length<=b.vertices.length?a:b);
    const offset=part.vertices.length/11;
    assert.ok(offset+p.count<=48000,'Exceeded garden art budget');
    const [metal,rough,fuzz=0,light=0]=finishes[kind];
    const rgb=[c>>16,c>>8&255,c&255];
    if(natural){
      // Pigment changes only. Calmer ceramics, faded limewash and foliage,
      // with no self illumination on daytime leaves, flowers or glass.
      const l=.23*rgb[0]+.68*rgb[1]+.09*rgb[2];
      const saturation=['leaf','glaze','petal','glass','stucco'].includes(kind) ? .68 : .86;
      for(let j=0;j<3;j++)rgb[j]=Math.round((l+(rgb[j]-l)*saturation)*.94);
    }
    if(loft && kind==='leaf'){
      // Keep some reflected sky in the dense interior of each crown.
      const shade=saturate((124-rgb[1])/68);
      for(let j=0;j<3;j++)rgb[j]+=Math.round([16,22,15][j]*shade);
    }
    if(loft && kind==='petal'){
      for(let j=0;j<3;j++)rgb[j]=Math.round(rgb[j]*.9+rgb[1]*.032);
    }
    for(let i=0;i<p.count;i++){
      const u=((id%4)*512+4.5+saturate(uv.getX(i))*503)/2048;
      const v=(Math.floor(id/4)*512+4.5+saturate(uv.getY(i))*503)/2048;
      const dye=loft && kind==='leaf' ? rgb.map(c=>Math.round(c*(.88+.21*uv.getY(i)))) : rgb;
      part.vertices.push(...[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),u,v].map(round),...dye);
      part.pile.push(0,0,0,0,0);
    }
    const ix=geom.index;
    for(let i=0;i<(ix?.count??p.count);i++)part.indices.push(offset+(ix?ix.getX(i):i));
    const a=part.surface,k=a.length,lamp=natural ? 0 : emission??light;
    if(k && a[k-4]===metal && a[k-3]===rough && a[k-2]===fuzz && a[k-1]===lamp)a[k-5]+=p.count;
    else a.push(offset,p.count,metal,rough,fuzz,lamp);
  }
  return {parts,emit};
}

// Curved edges around a cheap, planar centre. Normal continuity gives the
// sill, shutters and cornice a soft highlight even at shallow sun angles.
export function bevel(w,h,d,r){
  if(!r)return new BoxGeometry(w,h,d);
  const size=[w,h,d];
  const box=new BoxGeometry(w,h,d,3,3,3);
  const {position,normal,uv}=box.attributes;
  for(let i=0;i<position.count;i++){
    const a=V().fromBufferAttribute(position,i),delta=V();
    for(let j=0;j<3;j++){
      const v=a.getComponent(j);
      const edge=size[j]/2;
      a.setComponent(j,Math.sign(v)*(edge-r));
      delta.setComponent(j,Math.abs(v)>.9*edge?Math.sign(v):0);
    }
    delta.normalize();
    a.addScaledVector(delta,r);
    normal.setXYZ(i,...delta.toArray());
    position.setXYZ(i,...a.toArray());
    const trim=t=>t===1||t===0?t:t<.5 ? .022 : .978;
    uv.setXY(i,trim(uv.getX(i)),trim(uv.getY(i)));
  }
  return box;
}

export function geometry(pos,indices,uv){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function garden(natural=false,loft=false){
  const {parts,emit}=collector(natural,loft);
  let seed=407;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(a.length*rand())];
  const sand=[0xffdfa9,0xffdfb8,0xfad4a2,0xf4c890], cream=0xffedc8;
  const oak=0x874528, dark=0x482c25,blue=0x167780, navy=0x164356, mint=0x45a095;
  const box=(x,y,z,w,h,d,c,k='stone',r=0,angle=0,light)=>{
    const g=bevel(w,h,d,r).rotateZ(angle).translate(x,y,z);
    emit(g,c,k,light);
  };
  const orb=(x,y,z,r,c,k='brass',light,sides=9)=>emit(
    new SphereGeometry(r,sides,6).translate(x,y,z),c,k,light);
  const pipe=(points,r,c,k='iron',segments=12,radial=6)=>{
    const path=new CatmullRomCurve3(points.map(p=>V(...p)));
    emit(new TubeGeometry(path,segments,r,radial,false),c,k);
  };
  // One annular strip in the wall plane. Separate keystones have their
  // own straight UVs and return faces, even on the inside of the arch.
  function arch(x,y,z,ri,ro,t0,t1,c,k,d=.09,n=5){
    for(const [ra,rb,za,zb] of [[ri,ro,z,z],[ri,ri,z-d,z],[ro,ro,z,z-d]]){
      const p=[],ix=[],uv=[];
      for(let i=0;i<=n;i++){
        const t=t0+(t1-t0)*i/n;
        p.push(x+ra*cos(t),y+ra*sin(t),za,x+rb*cos(t),y+rb*sin(t),zb);
        uv.push(i/n,0,i/n,1);
        const j=i*2;
        if(i<n)ix.push(j,j+1,j+3,j,j+3,j+2);
      }
      emit(geometry(p,ix,uv),c,k);
    }
  }
  // COURT
  box(0,-.095,0,19,.12,12,0xb69375);
  const pavings=[0xdcc29d,0xdac7ab,0xd2b791,0xe1ccad,0xd1b396,0xeac9a1,0xd6b795];
  for(let j=-6;j<=7;j++)for(let i=-13;i<=13;i++){
    const x=i*.676+(j%2===0?.338:0),z=j*.504;
    if(Math.abs(x)>5.73-1.02*z)continue;
    box(x,-.042-rand()*.002,z,.670,.083,.498,pick(pavings),'paver',.009);
  }
  // BUILDINGS
  for(let i=-5;i<=5;i++){
    const x=i*1.75;
    box(x,2.42,-3.1,1.75,4.9,.4,pick([0xe7ad79,0xebaf7c,0xe9af79]),'stucco');
    box(x,.275,-2.869,1.75,.55,.1,0xc08652,'stucco');
    for(const y of [.055,.558,2.983,3.044,4.725]){
      box(x,y,-2.818,1.75,.07,.19,y>3?0xb6754a:pick(sand),'stone',.008);
    }
    for(let j=0;j<8;j++){
      const cx=x+(j-3.5)*1.75/8;
      box(cx,.402,-2.81,.212,.207,.028,j%2===1?blue:navy,'glaze');
      box(cx,.402,-2.79,.119,.119,.02,j%2===1?cream:mint,'glaze',0,PI/4);
      box(cx,.402,-2.778,.070,.070,.018,j%2===1?mint:cream,'glaze');
    }
    box(x,3.946,-2.85,.89,1.28,.145,0x773e28,'wood',.028);
    box(x,3.95,-2.772,.776,1.16,.045,0x285868,'glass');
    for(const dx of [-.29,0,.29])box(x+dx,3.95,-2.72,.026,1.17,.036,oak,'wood');
    for(const y of [3.55,3.94,4.335])box(x,y,-2.72,.79,.03,.036,oak,'wood');
    for(const side of [-1,1]){
      box(x+side*.591,3.944,-2.782,.32,1.239,.072,mint,'wood');
      for(let j=0;j<13;j++)box(x+side*.591,3.44+.082*j,-2.733,.275,.063,.038,blue,'wood');
    }
    box(x,3.292,-2.67,1.45,.107,.487,cream,'chalk',.018);
    for(let j=0;j<10;j++){
      const g=new CylinderGeometry(.083,.096,.73,9).rotateX(1.81);
      emit(g.translate(x+(j-4.5)*.175,4.871,-2.82),pick([0xcb6139,0xc5784d,0xa54430]),'roof');
    }
  }
  // ARCHES
  for(const x of [-7.12,-4.36,-1.57,1.52,4.33,7.14]){
    const door=x>0 && x<3, bottom=door ? .07 : .73,top=1.89;
    const h=top-bottom;
    const r=.578,outer=.751;
    box(x,(bottom+top)*.5,-2.727,r*2,h,.136,navy,'wood');
    arch(x,top,-2.65,.001,r,0,PI,0x214c53,'glass',.05,40);
    arch(x,top,-2.618,.507,r,0,PI,dark,'wood',.082,36);
    arch(x,top,-2.602,.485,.506,0,PI,0xe6ba7b,'brass',.024,24);
    for(let j=1;j<8;j++){
      const t=PI*j/8;
      box(x+.248*cos(t),top+.248*sin(t),-2.609,.49,.018,.043,0xb88243,'brass',0,t);
    }
    for(const radius of [.17,.349])arch(x,top,-2.6,radius-.012,radius+.012,0,PI,0xeab26c,'brass',.04,16);
    for(let j=0;j<13;j++){
      const t=j*PI/13;
      arch(x,top,-2.57-rand()*.012,r,outer+(j===6?.049:0),t+.003,t+PI/13-.003,
        j===6?cream:pick(sand),'stone',.347);
    }
    for(const side of [-1,1]){
      const xp=x+side*(r+outer)*.5;
      for(let j=0;j<5;j++)box(xp,bottom+h*(j+.5)/5,-2.729,outer-r,h/5-.005,.313,pick(sand),'stone',.009);
      box(xp,top-.037,-2.693,.253,.114,.371,cream,'chalk',.013);
      box(x+side*.535,top-h/2,-2.622,.093,h,.117,door?navy:oak,'wood',.009);
      box(xp,bottom+.08,-2.682,.245,.16,.382,pick(sand),'stone',.012);
    }
    box(x,top-.032,-2.574,1.203,.095,.099,door?navy:oak,'wood',.01);
    box(x,bottom-.018,-2.615,1.687,.124,.557,cream,'stone',.018);
    if(door){
      for(let i=-4;i<=4;i++)box(x+i*.106,.955,-2.632,.101,1.721,.077,pick([blue,0x16757b,0x148180]),'wood',.006);
      for(const y of [.235,1.101,1.68]){
        box(x,y,-2.558,1.02,.102,.073,navy,'wood',.01);
        for(let j=-4;j<=4;j++)orb(x+j*.108,y,-2.509,.017,0xe5b454);
      }
      box(x-.324,.868,-2.562,.115,.185,.067,0xd59b53,'brass',.012,PI/4);
      emit(new TorusGeometry(.067,.011,6,20).translate(x-.324,.81,-2.491),0xecb864,'brass');
      box(x,.022,-2.149,1.98,.042,.63,0xdeaf7a,'stone',.01);
    } else {
      for(const dx of [-1,1])for(let j=0;j<2;j++){
        box(x+dx*.243,1.023+j*.519,-2.635,.438,.462,.052,pick([0x3b848d,0x28626a,0x386771]),'glass');
      }
      box(x,1.304,-2.59,.055,1.147,.12,oak,'wood',.008);
      box(x,1.287,-2.585,1.048,.055,.103,oak,'wood',.007);
      for(const side of [-1,1]){
        const xo=x+side*.978;
        box(xo,1.34,-2.791,.394,1.245,.092,navy,'wood',.012);
        for(let i=0;i<12;i++)box(xo,.85+.089*i,-2.72,.34,.072,.071,mint,'wood');
      }
    }
  }
  // EXTRAS
  // Canvas shades with individual scallops. The frame is outside the
  // portrait gate but catches the low sunlight in the gameplay lens.
  for(const side of [-1,1]){
    const x=4.85*side;
    const linen=side<0 ? 0xc55937 : 0x32878c;
    for(let j=-6;j<=6;j++) {
      const cx=x+j*.315, c=j%2===0?cream:linen;
      emit(new BoxGeometry(.315,.039,1.455).rotateX(.37).translate(cx,2.665,-2.116),c,'canvas');
      box(cx,2.345,-1.454,.315,.147,.034,c,'canvas');
      emit(new CylinderGeometry(.157,.157,.034,14).rotateX(PI/2).translate(cx,2.314,-1.454),c,'canvas');
    }
    box(x,2.368,-1.506,4.235,.069,.065,dark,'wood');
    for(const dx of [-1.908,1.908]){
      box(x+dx,1.16,-1.51,.073,2.385,.077,dark,'wood',.012);
      orb(x+dx,2.443,-1.51,.083,0xbb7a3d);
    }
    for(const u of [-1,1]){
      box(x+u*.86,.4,-1.82,.106,.8,.098,navy,'iron');
      box(x+u*.86,.222,-1.618,.122,.446,.122,navy,'iron');
    }
    for(let i=0;i<5;i++){
      box(x,.44,-1.87+i*.105,2.18,.062,.092,0xbb7343,'wood',.01);
      if(i<3)box(x,.582+i*.112,-1.886,2.18,.093,.062,0xab5627,'wood',.01);
    }
  }
  // Low strings at the far wall. Keep the centre clear around the hair.
  const cable=t=>[t,2.025+.063*(t+.26)**2,-2.018+.127*Math.cos(t)];
  pipe(Array.from({length:13},(_,i)=>cable((i-6)*.524)),.006,0x574233,'iron',40);
  for(let i=-8;i<=8;i++){
    const [x,y,z]=cable(i*.362-.06);
    box(x,y-.03,z,.037,.064,.037,0x987135,'brass');
    orb(x,y-.091,z,.043,0xffcf7b,'plain',1);
  }
  // Mosaic inlays set flush with the limestone.
  for(const z of [1.762,-1.761]){
    box(0,0,z,9,.005,.171,0x215c64,'glaze');
    for(const dz of [-.076,.076])box(0,.003,z+dz,9,.005,.015,0xffc575,'glaze');
    for(let i=-26;i<27;i++){
      const x=i*.165;
      const diamond=new BoxGeometry(.084,.004,.084).rotateY(PI/4).translate(x,.004,z);
      emit(diamond,i%2===0?0xecc795:0x5ab4b1,'glaze');
      box(x,.007,z,.033,.003,.033,0x337b81,'glaze');
    }
  }
  // Keep the same leaf centres, random stream and broken canopy in both sets.
  function blade(x,y,z,l,angle,pitch,c){
    if(loft){
      const grass=y<.2;
      const at=grass ? V(x-.061*cos(angle),y,z+.061*sin(angle)) : V(x,y,z);
      return emit(citrus(at,angle,pitch,rand()*1.92-.96,grass?l*.78:l*.94),c,'leaf');
    }
    const p=[0,0,0, .42,-.04,.219, .51,.12,0, .42,-.04,-.219, 1,.03,0];
    const uv=[0,0,0,.42,.5,.51,1,.42,.5,1];
    const ix=[0,1,2,2,1,4,0,2,3,2,4,3];
    const g=geometry([...p,...p],[...ix,...ix.reverse().map(i=>i+5)],[...uv,...uv]);
    emit(g.scale(l,l,l).rotateX(rand()*1.92-.96).rotateZ(pitch).rotateY(angle).translate(x,y,z),c,'leaf');
  }
  // Taper the wood on the local spline, widening the roots at the soil.
  // The cambium follows the trunk, with shallow flutes along the grain.
  function limb(points,r0,r1,steps,sides,col){
    const curve=new CatmullRomCurve3(points);
    const g=new TubeGeometry(curve,steps,1,sides);
    const {normal,position,uv}=g.attributes;
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const center=curve.getPointAt(t);
      const r=r0+(r1-r0)*t;
      const flare=r0>.1 ? .069*Math.exp(-12*t) : 0;
      for(let j=0;j<=sides;j++){
        const index=i*(sides+1)+j;
        const a=j*2*PI/sides;
        const radius=(r+flare)*(1+.055*sin(4*a+t*5)+.065*cos(3*a-2*t));
        const pos=V().fromBufferAttribute(normal,index).multiplyScalar(radius).add(center);
        position.setXYZ(index,pos.x,pos.y,pos.z);
        uv.setXY(index,j/sides,t);
      }
    }
    emit(g,col,'bark');
    return curve;
  }
  for(const side of [-1,1]){
    const x=side<0?-3.472:3.57,z=side<0?-.38:.09;
    box(x,.064,z,1.417,.128,1.246,0xdfad7f,'stone',.022);
    box(x,.14,z,1.259,.063,1.088,0x6e4938,'bark');
    for(const s of [-1,1]){
      box(x+.655*s,.184,z,.119,.16,1.273,cream,'stone',.016);
      box(x,.184,z+.579*s,1.238,.16,.119,cream,'stone',.016);
    }
    let trunk;
    if(loft){
      trunk=limb([V(x,.14,z),V(x-.094*side,.48,z+.05),V(x-.12*side,.79,z+.086),
        V(x+.05*side,1.35,z-.132),V(x+.083*side,1.71,z-.118),
        V(x-.123*side,2.307,z+.057),V(x+.17,2.83,z-.163)],.153,.025,32,14,0x90684b);
    }else pipe([[x,.067,z],[x+.055,.727,z],[x-.104,1.32,z-.073],[x,2.022,z],[x+.17,2.83,z-.163]],.132,0x7d5236,'bark',15,10);
    for(let i=0;i<15;i++){
      const a=i*2.4,d=.43+.78*rand();
      const bx=x+d*cos(a),bz=z+d*sin(a),by=1.682+i*.115;
      if(trunk){
        const base=trunk.getPointAt(.206+.042*i+.025*sin(3*a));
        limb([base,base.clone().add(V(.31*d*cos(a-.36),.19,.37*d*sin(a-.36))),
          V(x+d*.61*cos(a+.12),by-.55,z+d*.65*sin(a+.12)),
          V(bx-.04*cos(a+.62),by-.24,bz-.15*sin(a)),V(bx,by,bz)],
          .064-.0019*i,.019,10,7,0x875f42);
      }else pipe([[x,by-.97,z],[x+d*cos(a)*.6,by-.576,z+d*sin(a)*.53],[bx,by,bz]],.037,0x765033,'bark',6,6);
      for(let j=0;j<4;j++){
        const yaw=a+j*2.4,px=bx+cos(yaw)*.39,pz=bz+sin(yaw)*.39,py=by+.199+rand()*.24;
        if(loft)limb([V(bx,by,bz),V(bx+cos(yaw+.23)*.24,by+.10,bz+sin(yaw+.23)*.24),
          V(px,py,pz)],.018,.006,4,4,0x765134);
        else pipe([[bx,by-.206,bz],[px,py,pz]],.018,0x6b4935,'bark',3,4);
        for(let k=0;k<33;k++){
          const t=k*2.399,rx=rand()*.34,ry=rand()*.413-.217;
          const tone=pick(ry>0?[0x688b31,0x80a448,0x71953d,0xb5b83b]:[0x365826,0x285444,0x4b7c4c]);
          blade(px+cos(t)*rx,py+ry,pz+sin(t)*rx,.204+rand()*.253,-t,rand()*1.922-1.045,tone);
        }
        if(rand()<.61){
          const dye=pick([0xe8a12a,0xffc127,0xe68a1d]);
          if(loft){
            const lemon=new SphereGeometry(.072,11,7).scale(.98,1.28,.98).rotateZ(.36*sin(yaw));
            emit(lemon.translate(px,py-.22,pz),dye,'petal',.046);
            pipe([[px,py,pz],[px-.03*sin(yaw),py-.15,pz]],.004,0x62703d,'leaf',1,3);
          }else orb(px,py-.22,pz,.076,dye,'petal',.046);
        }
      }
    }
    for(let j=0;j<142;j++){
      const t=j*2.4;
      blade(x+.36*cos(t),.164,z+.333*sin(t),.14+rand()*.264,-t,rand()*1.3,pick([0x688a38,0x407454,0x87ad49]));
    }
  }
  flora({emit,seed:1314,loft});
  return {parts};
}

export async function exportGarden(folder,natural=false,loft=false,name='rook'){
  const model=garden(natural,loft);
  if(natural) model.naturalFibre=true;
  const json=JSON.stringify(model);
  assert.ok(json.length<40*1024**2);
  console.log('Garden',json.length,'bytes',model.parts.map(p=>p.vertices.length/11));
  writeFileSync(join(folder,name+'.json'),json);
  writeFileSync(join(folder,name+'.png'),await atlas());
}
