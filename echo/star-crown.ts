import type { Put } from './presentation.ts';

type Evolved = {id:number;x:number;y:number;z:number;hp:number;growth?:number;bloom?:number};

// Gold piping and mint glass echo the drop. Keep the ring slightly above
// the ears so the player can recognise a promoted teammate from behind.
export function drawCrown(put:Put,p:Evolved,tick:number,scale:number){
  if(!p.hp||p.growth!==2)return;
  const {sin,cos,PI}=Math, t=tick/60;
  const phase=t*.95+p.id,burst=(p.bloom??0)/45;
  const y=p.y+scale*(1.829+.027*sin(phase*3)+.15*burst);
  let id=38500+p.id*40;
  function bead(x:number,z:number,h:number,d:number,b:number,color:number,glow:number){
    put({id:id++,mesh:'sphere',material:'tint',color,glow},
      [p.x+x*scale,y+h*scale,p.z+z*scale,0,0,0,1,d*scale,b*scale,d*scale]);
  }
  for(let j=0;j<16;j++){
    const a=phase+j*PI/8,r=.191+.06*burst,x=r*sin(a),z=r*cos(a);
    bead(x,z,.015*sin(2*a),.095,.078,0xffac22,.62);
    if(j%4===0){
      bead(x,z,.062,.068,.129,0xffde65,1.46);
      bead(x,z,.132,.071,.075,0x30ffd5,.93);
    }
  }
  if(burst>0){
    for(let j=0;j<12;j++){
      const a=j*2.4+phase-1.7*burst,r=.68+.17*sin(j*13);
      const size=.074*Math.sin(PI*burst)+.001;
      bead(r*sin(a),r*cos(a),-.22-1.14*burst+.16*cos(j),size,size*1.64,j%3?0xffd454:0x65ffe3,1.8);
    }
  }
}
