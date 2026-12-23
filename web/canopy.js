import * as T from 'three';

const { sin, cos, PI } = Math;
const colour = hex => new T.Color(hex);

// Bake the folds, hems and colour gradients once per sector. No alpha cards
// or per-leaf objects in the render loop, including the shadow pass.
function sector() {
  const positions = [], colours = [], indices = [];
  function point(x,y,z,c,value=1) {
    colours.push(c.r*value,c.g*value,c.b*value);
    return positions.push(x,y,z)/3-1;
  }
  function quad(a,b,c,d) { indices.push(a,b,d,b,c,d); }
  function join(lower,upper) {
    for(let i=0;i<upper.length;i++) {
      const j=(i+1)%upper.length;
      quad(lower[i],upper[i],upper[j],lower[j]);
    }
  }
  function cap(ring,apex,top) {
    for(let i=0;i<ring.length;i++) {
      const j=(i+1)%ring.length;
      if(top)indices.push(ring[i],apex,ring[j]);
      else indices.push(ring[i],ring[j],apex);
    }
  }
  function bake() {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return {point,quad,join,cap,bake};
}

// The two sides of a feather meet along the raised golden-green vein.
// Sweep the outer edge towards the tip, cutting a notch between pinnae.
function palm({point,quad},x,h,z,distant) {
  const seed = x*1.415+z*.71;
  const count=distant?10:16, n=distant?6:10;
  const green=[0x5e963e,0x407b48,0x30634d,0x779942,0x598a3c,0x49723a];
  const straw=colour(0xc9b75a);
  for(let i=0;i<count;i++) {
    const angle=i*2.4+seed, tier=i%3;
    const dx=cos(angle), dz=-sin(angle);
    const reach=[2.32,3.07,2.68][tier]+.28*cos(i*11.4+seed);
    const arch=[1.02,.96,.62][tier]+.13*cos(i*3+seed);
    const rise=[1.18,-.1,-1.11][tier]+.21*sin(i*1.76+seed);
    const twist=.32*sin(i*2.3+seed);
    const base=colour(green[i%6]);
    const tip=base.clone().lerp(straw,tier===2?.25:.48);
    const seam=base.clone().lerp(straw,.54);
    function leaf(t,lateral,offset,c,value) {
      const r=t*reach, w=lateral+twist*t*t;
      const y=h+rise*t+4*arch*t*(1-t)+offset+lateral*twist;
      return point(x+dx*r-dz*w,y,z+dz*r+dx*w,c,value);
    }
    const spine=[], sides=[[],[]];
    for(let j=0;j<=n;j++) {
      const t=j/n;
      const half=.105*(1-t)+.012;
      spine.push(leaf(t,0,.045*(1-t),seam,.52+.57*t));
      for(let k=0;k<2;k++) {
        const sign=k?1:-1;
        const foot=leaf(t,sign*half,0,base,.41+.75*t);
        const row=sides[k];
        row.push(foot);
        if(!j)continue;
        const shade=.9+.14*sin(i*9+j*2.65+k*8);
        const width=(.111+.425*sin(PI*(t-.05))**.68)*shade;
        const s=t+.135*(1.12-t)+.013*sin(i*17+j*3+k);
        const drop=-.42*width;
        const cut=leaf(s-.51/n,sign*width*.84,drop+.035,base,shade);
        const fold=leaf(s+.093/n,sign*width,drop+.056,tip,shade);
        const end=leaf(s+.31/n,sign*width*.96,drop-.012,tip,shade*.87);
        const middle=leaf(t-.46/n,sign*(half-.023),.013,base,.58+.54*t);
        if(k) {
          quad(spine[j-1],row[j-1],foot,spine[j]);
          quad(row[j-1],cut,fold,middle);
          quad(middle,fold,end,foot);
        } else {
          quad(spine[j-1],spine[j],foot,row[j-1]);
          quad(row[j-1],middle,fold,cut);
          quad(middle,foot,end,fold);
        }
      }
    }
  }
}

// One profile swept in rings can form a tuft of petals or a hanging skirt
// of overlapping felt needles. Vary the hem, folds and tilt independently.
function tuft({point,join,cap},x,y,z,rx,ry,rz,phase,dark,light,needles) {
  const n=needles?20:12;
  const rings=needles?
    [[.14,.965,.31],[.29,.83,.68],[.67,.34,.86]]:
    [[.19,.74,.14],[.45,.99,.44],[.74,.87,.79],[.941,.47,.97]];
  let previous;
  for(const [level,scale,tone] of rings) {
    const row=[], c=dark.clone().lerp(light,tone);
    for(let i=0;i<n;i++) {
      const a=i*2*PI/n+phase;
      const lobe=sin(a*3+phase)+.49*sin(a*5-phase*3);
      const fold=needles? (i%2?-.15:.135) : .064*sin(a*4+phase);
      const radius=scale*(1+fold+.117*lobe);
      const droop=needles?scale*(fold*.61+.051*lobe):scale*.079*lobe;
      row.push(point(x+rx*(radius*cos(a)+.15*level*cos(phase)),
        y+ry*(level-droop),z+rz*radius*sin(a),c,1+fold+.093*lobe));
    }
    if(previous)join(previous,row);
    else cap(row,point(x,y,z,dark),false);
    previous=row;
  }
  cap(previous,point(x+rx*.15*cos(phase),y+ry,z,light),true);
}

// Paired teardrop leaves follow the surface of each flower cluster. Stagger
// their heights so the skyline picks up the folds even from across the arena.
function petals({point,quad},x,y,z,w,phase,shade,light) {
  for(let i=0;i<17;i++) {
    const a=i*2.4+phase, dx=cos(a), dz=sin(a);
    const t=i/17, r=.94+.13*sin(PI*t)-.26*t*t;
    const height=.39+.73*t;
    const half=.246+.061*cos(phase+i*5.43);
    const c=shade.clone().lerp(light,.39+.49*t);
    function p(d,s,level,gain) {
      return point(x+w*(dx*d-dz*s),y+w*level,z+w*(dz*d+dx*s),c,gain);
    }
    const base=p(r-.49,0,height+.04,.61);
    const l=p(r-.08,-half,height+.04,.78);
    const m=p(r+.019,0,height+.09,1.11);
    const le=p(r+.13,-half*.73,height-.115,.68);
    const re=p(r+.13,half*.79,height-.138,.65);
    const right=p(r-.079,half,height+.018,.75);
    const tip=p(r+.16,.019,height-.319,.51);
    quad(base,right,re,m);
    quad(base,m,le,l);
    quad(m,re,tip,le);
  }
}

function tree(batch,x,h,z,index) {
  const phase=index*2.4;
  const barkShade=colour(0x20203c);
  if(index%4===0) {
    // Broad little clusters with a lilac moon rim above the blue shadow.
    const violet=colour(index%8===0?0xbc99c5:0x8e9dc8);
    const dusk=colour(0x4e466d);
    tuft(batch,x,h*.38,z,h*.217,h*.466,h*.202,phase,barkShade,dusk,false);
    for(let i=0;i<18;i++) {
      const a=phase+i*2.4, t=i/17;
      const r=h*(.218-.218*t*t*t);
      const w=h*(.148+.022*sin(phase+i*7.43));
      const high=dusk.clone().lerp(violet,.18+.76*t);
      const cx=x+r*cos(a), cy=h*(.362+.449*t+.043*cos(a*2.31)), cz=z+r*sin(a);
      tuft(batch,cx,cy,cz,w,w*1.16,w*.95,a,barkShade,high,false);
      petals(batch,cx,cy,cz,w,a,dusk,high);
    }
  } else {
    const slim=index%3===1;
    const lean=.059*sin(index*3.71);
    const jade=colour(slim?0x488e91:0x509b9e);
    const shadow=colour(index%2?0x133447:0x202e4d);
    for(let k=0;k<6;k++) {
      const t=k/5;
      const w=h*(slim?.165:.311)*(1-t*.721);
      const light=shadow.clone().lerp(jade,.33+.65*t);
      tuft(batch,x+h*lean*t,h*(.216+.565*t),z,
        w,h*(.392-.164*t),w*.91,phase+k*.81,barkShade,light,true);
    }
  }
}

// A second line of tiny tapered pines behind the roofs catches the moon's
// backlight. At this distance three stepped hems supply the entire outline.
function ridge({point,join,cap},x,h,z,phase) {
  const dark=colour(0x19274b), light=colour(0x344663);
  let previous;
  for(const [y,w] of [[.32,.18],[.51,.117],[.48,.16],[.672,.081],[.643,.124],[.811,.039],[.792,.081]]) {
    const edge=[];
    for(let i=0;i<7;i++){
      const a=phase+i*2*PI/7;
      const r=h*w*(1+.17*sin(3*a));
      edge.push(point(x+r*cos(a)+.04*h*y*sin(phase*21),h*(y+.13*w*sin(3*a)),z+r*sin(a),y>.76?light:dark));
    }
    if(previous)join(previous,edge);
    previous=edge;
  }
  cap(previous,point(x+.04*h*sin(phase*21),h,z,light),true);
}

// Match only the original decorative primitives. Keep the authored trunks,
// fruit, cabins, sky and distant mountain shapes in their original batches.
const nightColours=new Set([0x2a4b60,0x48617b,0x6a7191,0x185162,0x163c50,
  0x253752,0x296779,0x1b5060,0x216573,0x327f85,0x388387,0x1c4856,0x276170]);
const palmColours=new Set([0x546f40,0x32644f,0x365b39,0x718c42,0x8e983f]);

export function installCanopy(root,parts,night) {
  const removed=new Set(), batches=new Map();
  function at(x,z) {
    const key=Math.round(Math.atan2(x,z)*3/PI+6)%6;
    if(!batches.has(key))batches.set(key,sector());
    return batches.get(key);
  }
  for(const [s,t] of parts) {
    const [x,y,z]=t,w=t[7],h=t[8];
    if(night) {
      // The outboard walk in Bell Street uses four stacked foliage lobes
      // around each trunk on the native client. Use the same positions here.
      if(s.mesh==='sphere'&&[0x14334b,0x164355,0x205866,0x386676].includes(s.color)
        &&s.id>=30005&&Math.abs(Math.max(Math.abs(x),Math.abs(z))-20.069)<.001){
        if(s.color===0x14334b){
          const slot=Math.round((Math.atan2(x,z)/PI+1)*12);
          tree(at(x,z),x,h/.432,z,slot);
        }
        removed.add(s.id);
        continue;
      }
      if(Math.hypot(x,z)<21)continue;
      if(s.mesh==='cube' && s.color===0x37283e && Math.abs(w/h-.065/.71)<.00001) {
        // Recover the 27 original tree positions independently of draw order.
        const index=Math.round(Math.atan2(z,x)*27/(2*PI)+27)%27;
        tree(at(x,z),x,h/.71,z,index);
      }
      if(s.mesh==='sphere' && nightColours.has(s.color) && (s.color!==0x185162 || s.glow===.21))removed.add(s.id);
    } else {
      if(s.mesh==='sphere' && s.color===0x66482b && w===.95)
        palm(at(x,z),x,y+.062,z,false);
      if(s.mesh==='cylinder' && s.color===0x8d6140 && w===.397)
        palm(at(x,z),x,h,z,true);
      if(s.mesh==='sphere' && palmColours.has(s.color) &&
        (w===2.432 || w===1.868 || w===3.166))removed.add(s.id);
    }
  }
  if(!batches.size)return new Set();
  if(night) {
    for(let i=0;i<112;i++) {
      const a=i*2*PI/112+.023*cos(i*6.72), r=39.5+2.3*cos(i*4.31);
      const x=cos(a)*r,z=sin(a)*r,h=9.71+2.4*cos(a*9)+1.92*sin(i*3.59);
      ridge(at(x,z),x,h,z,a);
    }
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,
    side:T.DoubleSide,shadowSide:T.DoubleSide});
  for(const batch of batches.values()) {
    const mesh=new T.Mesh(batch.bake(),material);
    mesh.castShadow=mesh.receiveShadow=!night;
    root.add(mesh);
  }
  return removed;
}
