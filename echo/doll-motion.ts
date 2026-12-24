// Visual state only. One instance per rendered doll, independent of the
// server's fixed-step actor. Both clients feed this with the same pose fields.
type Sample = {x:number;y:number;z:number;fx:number;fz:number;speed?:number;step?:number;grounded?:boolean;vy?:number};
const {sin,cos,exp,PI}=Math;
const clamp=(a:number,limit=1)=>Math.max(-limit,Math.min(limit,a));
const approach=(from:number,to:number,k:number,h:number)=>from+(to-from)*(-Math.expm1(-k*h));
const wrap=(a:number)=>Math.atan2(sin(a),cos(a));

// Closed form of the underdamped spring, stable at different render rates.
function strand(loss:number,frequency:number) {
  let x=0,v=0;
  return (target:number,dt:number,reset=false)=>{
    if(reset){x=target;v=0;return x;}
    const y=x-target,angle=frequency*dt;
    const fall=exp(-loss*dt),a=fall*cos(angle),b=fall*sin(angle)/frequency;
    x=target+a*y+b*(v+loss*y);
    v=a*v-b*(loss*v+(loss*loss+frequency*frequency)*y);
    return x;
  };
}

// Extrema of the flattened shoe, in bind space. Rotating the real toe,
// heel and outside edges is important on sideways steps.
const sole=[[.12,.014,-.03],[.22,.012,-.041],[.173,.002,.033],[.11,.013,.103],
  [.23,.012,.11],[.184,.017,.153]] as const;
function foot(side:number,phase:number,weight:number,along:number,across:number,jump:number,up:number,land:number,lead:number){
  const travel=side*sin(phase)*weight, swing=Math.max(0,side*cos(phase))*weight;
  const front=side===lead;
  const knee=.86*swing+jump*(front?1.03-.15*up:.7-.19*up)+land*.37;
  const flex=-.565*travel*along-.46*(.86*swing+land*.37)+jump*(front?-.82-.1*up:.126);
  const spread=.393*travel*across+side*(jump*.065+land*.036);
  const ca=cos(flex),sa=sin(flex),cb=cos(knee),sb=sin(knee),cc=cos(spread),sc=sin(spread);
  let bottom=Infinity;
  for(const [x,y,z] of sole){
    const drop=cb*(y-.18)-sb*z-.21;
    const depth=sb*(y-.18)+cb*z;
    bottom=Math.min(bottom,.39+ca*(cc*drop+sc*side*(x-.118))-sa*depth);
  }
  const lift=.097*swing*swing+.073*jump*(1+.29*side);
  const offset=clamp(lift-bottom,.085);
  // Mid-sole projection for contact shading. The two prints separate as
  // each ankle moves through its full arc.
  const drop=-cb*.176-sb*.033-.21;
  const x=cc*side*.055-sc*drop+side*.118;
  const z=sa*(cc*drop+sc*side*.055)+ca*(-sb*.176+cb*.033);
  return {flex,spread,knee,offset,x,z,lift:bottom+offset};
}

export function dollMotion(){
  const near=strand(13,15),tip=strand(8.5,11),outer=strand(10,13),bob=strand(10.4,15);
  let then=-1,x=0,y=0,z=0,aim=0,body=0,pace=0,along=1,across=0;
  let lead=1,jump=0,up=0,velocity=0,impact=0,age=1,airborne=false;
  return (p:Sample,t:number,id=0,lobby=false)=>{
    const target=Math.atan2(p.fx,p.fz), speed=Math.min(1,(p.speed??0)/4.85);
    const dt=t-then,dx=p.x-x,dz=p.z-z;
    const reset=then<0||dt<0||dt>.185||Math.hypot(dx,p.y-y,dz)>1.8;
    const flying=p.grounded===false;
    const vy=p.vy??0;
    if(reset||(!airborne&&flying))lead=sin((p.step??0)*1.5*PI)<0?-1:1;
    if(reset){
      body=aim=target;along=1;across=0;pace=speed;age=1;impact=0;
      jump=Number(flying);up=clamp(vy/7);
    }else if(dt>0){
      const yawDelta=wrap(target-aim);
      // Track a continuously turning target without taking the long way at ±π.
      const mix=exp(-dt*11.3);
      body=target-clamp(wrap(aim-body)*mix+yawDelta*(1-mix)/(11.3*dt),.57);
      const dist=Math.hypot(dx,dz);
      if(dist>.0001){
        const s=sin(body),c=cos(body);
        along=approach(along,(s*dx+c*dz)/dist,26,dt);
        across=approach(across,(c*dx-s*dz)/dist,26,dt);
      }
      pace=approach(pace,speed,21,dt);
      if(airborne&&!flying){
        age=0;impact=clamp(Math.max(0,-velocity)/6.4);
      }else age+=dt;
      up=approach(up,clamp(vy/7),16,dt);
      jump=approach(jump,Number(flying),flying?19:30,dt);
    }
    const h=reset?0:dt;
    then=t;x=p.x;y=p.y;z=p.z;aim=target;velocity=vy;airborne=flying;
    const land=age<.32?impact*sin(PI*age/.32)*exp(-age*8)*2.36:0;
    const turn=wrap(target-body);
    const phase=(p.step??0)*1.5*PI;
    const walk=pace*(1-.96*jump),stride=sin(phase)*walk,lift=Math.abs(stride),sway=pace*across;
    const wave=sin(1.51*t+id*1.5),air=sin(2.4*t+id),glance=sin(.95*t+.7*id);
    const nod=clamp(.02*air-.051*up+.093*land,.16);
    const head=lobby?.16*glance+.038*air:.79*turn+.033*wave+.058*glance*(1-pace);
    const torque=clamp(turn+.22*sway,.6);
    const rootSwing=near(torque,h,reset);
    const trail=tip(rootSwing,h,reset);
    const short=outer(torque,h,reset);
    const heave=bob(up-.46*land,h,reset);
    const curl=-.46*rootSwing+.053*stride+.017*wave;
    const hem=-.16*stride-.22*trail;
    const bend=.079*pace*along+.097*land;
    const hip=.006*air+.017*walk*cos(phase*2)-.061*land+.014*jump;
    const left=foot(-1,phase,walk,along,across,jump,up,land,lead);
    const right=foot(1,phase,walk,along,across,jump,up,land,lead);
    const curls=[
      [.034*air+.066*heave,.45*curl,-curl],
      [.022*wave+.05*lift+.13*heave,-.41*trail,-.49*trail-.5*curl],
      [-.032*air+.048*heave,.34*curl-.11*short,.41*curl-.12*short-.019*wave],
      [-.055*lift-.135*heave,.39*curl-.22*trail,.18*curl-.06*trail],
      [.046*lift-.058*jump-.042*heave,hem,.034*stride-.055*trail]
    ] as const;
    return {heading:body,pace,stride,lift,sway,air,glance,wave,nod,head,turn,heave,jump,land,hip,bend,
      left,right,curls,rootSwing,trail,phase,along,across,up,lead};
  };
}

