import {sunCourt} from './sun-court.ts';
import {sunRelief} from './sun-relief.ts';
import type {Put} from './presentation.ts';

type Mesh=Parameters<Put>[0]['mesh'];
export type SunPart=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,
  yaw?:number,glow?:number,mesh?:Mesh,roll?:number)=>void;

const {PI,sin,cos}=Math;
const gold=0xf1b449,lapis=0x163452,ink=0x33293a,ochre=0xb56542,blue=0x197681;
const chalk=0xffdc9b,sand=0xce8951,bronze=0x813a27;
const sides=[-1,1];

// The north gate remains the tallest landmark. Reuse the already placed
// colonnade as the near silhouette, with a second arcade down in the oasis.
export function sunHorizon(put:Put){
  let id=33000;
  const add:SunPart=(color,x,y,z,w,h,d,yaw=0,glow=0,mesh='cube',roll=0)=>{
    const a=sin(yaw/2),b=cos(yaw/2),c=sin(roll/2),e=cos(roll/2);
    put({id:id++,color,glow,material:'tint',mesh},[x,y,z,a*c,a*e,b*c,b*e,w,h,d]);
  };
  sunRelief(add);
  sunCourt.draw((spec,pose)=>{
    if(spec.mesh==='cylinder'&&spec.color===0xbc7c4e){
      column(add,pose[0]!,pose[2]!,pose[8]!);
    }
  });
  temple(add);
  for(const s of sides)valley(add,s);
}

function column(add:SunPart,x:number,z:number,h:number){
  const ring=(color:number,y:number,w:number,t:number)=>add(color,x,y,z,w,t,w,0,0,'cylinder');
  const trim=x<0?blue:0x98352c;
  ring(bronze,h-.875,2.079,.21);
  ring(gold,h-.791,2.218,.101);
  ring(trim,h-.548,2.204,.344);
  ring(chalk,h-.301,2.49,.087);
  ring(ink,h-.064,2.515,.097);
  if(h>5)ring(gold,h+.631,1.593,.172);
  for(let k=0;k<14;k++){
    const a=k*2*PI/14;
    const u=sin(a),v=cos(a);
    add(k%2?0xdb955a:0xd38953,x+.896*u,(h-1.38)/2,z+.896*v,.367,h-.764,.37,a,0,'cylinder');
    add(k%2?gold:chalk,x+1.11*u,h-.535,z+1.11*v,.188,.188,.059,a,.04,'cube',PI/4);
  }
}

function temple(add:SunPart){
  // Polychrome stairs, a gilded solar disk with two feathered fans on the
  // observation deck, and narrow edge mouldings on the stepped terraces.
  for(let j=1;j<=9;j++){
    const w=50-4.61*j,y=2.22*j,z=-45.5+w/2;
    add(0x763922,0,y+1.537,z+.051,w+.138,.171,.166);
    add(j%3===0?gold:0xebaa69,0,y+1.93,z+.189,w+.347,.088,.071);
    const count=Math.floor((w-6.5)/3.8);
    for(const s of sides){
      for(let k=0;k<count;k++){
        const u=s*(3.37+(k+.5)*(w*.5-3.37)/count);
        add(0x9a542c,u,y+.724,z+.051,.082,1.431,.139);
        if(j%3===0){
          add(gold,u,y+1.804,z+.225,.206,.206,.076,0,.07,'cube',PI*.25);
        }
      }
      add(lapis,s*(w*.5-.466),y+.794,z+.06,.698,1.382,.154);
      add(gold,s*(w*.5-.466),y+.805,z+.174,.386,.386,.102,0,.12,'cube',PI*.25);
    }
    if(j>=3)for(let k=0;k<3;k++){
      const front=z+2.302-k*.769;
      add(lapis,0,y+.389+k*.74,front+.402,3.185,.718,.074);
      add(gold,0,y+.664+k*.74,front+.447,3.255,.122,.05);
      for(const s of sides)add(0xffc366,s*1.41,y+.389+k*.74,front+.455,.143,.708,.065);
    }
  }
  for(const side of sides)for(let i=0;i<5;i++){
    const y=22.683+.282*i;
    add(i%2?lapis:blue,side*(2.559+.231*i),y,-41.116,3.105-.185*i,.52,.266,0,0,'cube',side*.31);
    add(gold,side*(4.071+.127*i),y+.469,-41.059,.314,.448,.231,0,.12,'cube',side*.31);
  }
  for(const [color,z,r] of [[ink,-41.16,3.213],[gold,-40.93,2.972],[lapis,-40.747,2.524],[0xffb833,-40.632,2.243]] as const)
    add(color,0,23.398,z,r,.281,r,PI/2,color===0xffb833?.41:0,'cylinder',PI/2);
}

function valley(add:SunPart,side:number){
  // A carved lintel at a broken end, and deep alternating arches. The
  // front faces the court. Gaps leave the ridgeline readable through it.
  const yaw=side<0?PI/2:-PI/2;
  const panel=(color:number,u:number,y:number,v:number,w:number,h:number,d:number,roll=0)=>
    add(color,side*(29.21-v),y,side*u,w,h,d,yaw,0,'cube',roll);
  const accent=side<0?0x21666c:0x813542;
  for(let j=-3;j<=4;j++){
    const u=j*5.91,y=7.35;
    const broken=(side>0?j===2:j===-1);
    const h=broken?3.291:y;
    panel(ochre,u,h*.5,0,1.341,h,2.166);
    panel(0xe3a365,u,h*.51,1.036,1.118,h*.935,.331);
    for(const s of sides)panel(0xf2ba7c,u+.518*s,h*.54,1.203,.122,h*.87,.095);
    panel(bronze,u,h-.718,0,1.581,.194,2.349);
    panel(accent,u,h-.424,0,1.497,.446,2.355);
    panel(chalk,u,h-.048,0,1.861,.299,2.599);
    panel(gold,u,h-.433,1.183,.26,.26,.122,PI/4);
    if(broken||j===4||j===(side>0?1:-2))continue;
    const mid=u+2.955;
    for(let k=-7;k<=7;k++){
      const a=k*PI/15;
      panel(k===0?bronze:k%2?0xe7a568:0xd58a53,mid+2.738*sin(a),4.746+2.738*cos(a),0,.66,1.081,2.1,-a);
      panel(k===0?gold:chalk,mid+2.351*sin(a),4.746+2.351*cos(a),1.067,.504,.244,.196,-a);
    }
    panel(sand,mid,7.78,0,5.916,.883,2.139);
    panel(accent,mid,8.195,0,5.918,.33,2.299);
    panel(chalk,mid,8.451,0,5.936,.204,2.498);
    for(let k=0;k<6;k++)panel(sand,u+.496+k*.985,8.651,0,.947,.2,2.363);
    if(j%2){
      panel(lapis,u,7.796,1.26,1.077,2.103,.141);
      panel(gold,u,7.788,1.367,.601,.601,.133,PI*.25);
      panel(0x33415c,u,7.796,1.444,.369,.369,.087,PI*.25);
    }
  }

  for(let i=0;i<9;i++){
    const x=side*(23.63+2.358*cos(4.847*i)),z=-18+i*4.45+sin(i*4.21)*1.482;
    const h=6.14+2.07*cos(i*2.23+side)+.74*sin(i*4.21);
    add(0x8d6140,x,h/2,z,.397,h,.397,0,0,'cylinder');
    for(let j=0;j<10;j++){
      const a=j*2.359+i;
      add([0x546f40,0x32644f,0x718c42][(i+j)%3]!,x+1.094*cos(a),h-.169,z-1.094*sin(a),
        3.166,.458,1.201,a,0,'sphere',j%3*.449-.409);
    }
    for(let j=0;j<4;j++)add(j%2?0x466241:0x607f55,x+1.163*cos(j*2.4),1.29,z+1.025*sin(j*2.4),
      2.97,2.713+.81*sin(j*5.72+i),2.391,j,0,'sphere');
  }
}
