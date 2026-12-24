// CC0 field recordings and foley, assembled in the presenter. The bank is
// embedded so V8 and the browser need no filesystem, codec or fetch access.
import {recordings} from './sound-recordings.ts';
import {swapTicks,weapons as arsenal} from './equipment.ts';

export const rate=48000;
export type Voice='shot'|'impact'|'confirm'|'equip'|'reload-start'|'reload-click'|'reload-end'|'empty'
  |'footstep'|'mutant-step'|'dash'|'wave'|'countdown'|'outbreak'|'bite'|'alert'|'defeat'|'won'|'lost'|'supply';
export type Take={voice:Voice;slot:number;variant:number};
type Source=keyof typeof recordings;
const samples=(ms:number)=>Math.round(ms*rate/1000);
const cache=new Map<Source,Float32Array>();
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const digits=new Uint8Array(128);
for(let i=0;i<64;i++)digits[alphabet.charCodeAt(i)]=i;

function pcm(id:Source){
  const existing=cache.get(id);
  if(existing)return existing;
  const source:string=recordings[id];
  const padded=source.endsWith('==')?2:source.endsWith('=')?1:0;
  const bytes=new Uint8Array(source.length*3/4-padded);
  let bits=0,value=0,offset=0;
  for(let i=0;i<source.length-padded;i++){
    value=(value<<6)|digits[source.charCodeAt(i)]!;
    bits+=6;
    if(bits>=8){bits-=8;bytes[offset++]=value>>>bits;}
  }
  const data=new DataView(bytes.buffer),out=new Float32Array(bytes.length/2);
  for(let i=0;i<out.length;i++)out[i]=data.getInt16(i*2,true)/32768;
  cache.set(id,out);
  return out;
}

// Direct report, speed, wall return, low-frequency blast and action sound.
// Shorter returns leave headroom for automatic fire in crowded streets.
// The last number is the length of the report in ms.
type Report=readonly [Source,number,number,number,Source,number];
const weapons:readonly Report[]=[
  ['rifle',.97,.17,.47,'seat',880],
  ['sub',1.19,.09,.18,'lock',560],
  ['buck',.92,.22,.68,'pump',1230],
  ['scope',.95,.28,.84,'bolt',1480],
  ['burst',1.05,.12,.26,'catch',670],
  ['pistol',1.03,.18,.24,'cylinder',740],
  ['rifle',.87,.20,.60,'lock',930],
  ['rifle',.79,.25,.76,'catch',1010],
  ['sub',1.36,.07,.12,'catch',470],
  ['sub',.99,.12,.31,'seat',650],
  ['buck',1.07,.17,.50,'catch',870],
  ['buck',.79,.29,.88,'lock',1380],
  ['scope',.73,.37,1.12,'bolt',1880],
  ['scope',1.17,.21,.56,'catch',1040],
  ['rifle',1.06,.12,.44,'buckle',720],
  ['burst',1.31,.07,.15,'lock',360],
  ['pistol',.79,.25,.55,'cylinder',980],
  ['pistol',.86,.27,.64,'cylinder',1060],
];
const lengths:Record<Voice,number>={
  shot:1200,impact:440,confirm:235,equip:395,'reload-start':895,'reload-click':345,
  'reload-end':275,empty:130,footstep:254,'mutant-step':324,dash:432,wave:1050,
  countdown:310,outbreak:1620,bite:570,alert:550,defeat:650,won:1100,lost:1350,supply:655,
};

export function renderTake({voice,slot,variant}:Take):Float32Array{
  // `slot` is a weapon ID for reports and handling sounds. The class it
  // belongs to selects the layers.
  const model=slot,[report,speed,send,blast,action,span]=weapons[model]??weapons[0]!;
  const duration=voice==='shot'?span:lengths[voice];
  const handled=voice==='shot'||voice==='equip'||voice==='empty'||voice.startsWith('reload-');
  if(handled)slot=arsenal[model]?.slot??0;
  const manual=model===2||model===3||model===12;
  const out=new Float32Array(samples(duration));
  const pitch=[.992,1.034,.962,1.008][variant]??1;
  const level=[1,.96,1.02,.985][variant]??1;
  const speedFactor=slot===3?.84:slot===2?.91:slot===5?1.19:slot===1?1.13:1;
  // All positions in ms. The attack is locked to an event. Pitch variation
  // changes only the material tail, not the timing of the next action.
  function layer(id:Source,at:number,gain:number,speed=1,ms=duration,cut=11000){
    const source=pcm(id),begin=samples(at),stride=.5*speed*pitch;
    const count=Math.min(Math.floor((source.length-1)/stride),samples(ms),out.length-begin);
    const filter=1-Math.exp(-2*Math.PI*cut/rate),fade=Math.min(960,Math.floor(count*.20));
    let low=0;
    for(let i=0;i<count;i++){
      const pos=i*stride,j=pos|0;
      const x=source[j]!+(source[j+1]!-source[j]!)*(pos-j);
      low+=filter*(x-low);
      const edge=Math.min(1,i/8,(count-1-i)/fade);
      out[i+begin]=out[i+begin]!+gain*low*edge;
    }
  }
  switch(voice){
    case 'shot':
      layer(report,0,slot===1?1.16:slot===4||slot===5?1.45:1.08,speed);
      layer('tail',2,blast,slot===3?.73:.9,duration,840);
      layer('far',47+4*variant,send,.91,duration,3300);
      if(slot===1)layer('burst',0,.73,1.26,80);
      if(slot===2)layer('sub',0,.49,.71,350,4000);
      if(slot===3)layer('metal',0,.81,.79,436,7900);
      if(slot===4)layer('sub',3,.84,.91,205,4300);
      if(slot===5)layer('catch',5,.41,1.33);
      if(manual&&slot===2)layer('pump',246,.51,1.20);
      else if(manual){layer('breech',268,.45,1.05);layer('bolt',467,.57,1.21);}
      else layer(action,slot===5?83:34,.17,speedFactor*1.14,116);
      break;
    case 'impact': {
      const heavy=slot===1;
      layer('soft',0,1.33,heavy?.72:1.02,340,3100);
      layer('felt',8,.86,heavy?.84:1.25,226);
      layer('cloth',20,.61,1.58,294,6000);
      if(heavy)layer('thud',0,.76,.82,400,980);
      break;
    }
    case 'confirm':
      // Tight rip of felt, audible after the muzzle transient.
      layer('tap',31,1.14,1.43,163);
      layer('fibre',52,1.35,1.16);
      layer('zip',58,1.45,2.04,135,8300);
      break;
    case 'equip': {
      const span=swapTicks*1000/60;
      layer(variant%2?'suit':'cloth',0,.77,1.52,span*.91);
      layer('belt',11,.57,1.46,span*.81);
      layer(action,span*.33,.73,1.31*speedFactor,span*.68);
      layer('lock',span*.72,.84,1.31*speedFactor,141);
      layer('felt',span*.76,.37,1.31,141,2300);
      break;
    }
    case 'reload-start': {
      const reload=arsenal[model]!.reload;
      const span=(reload-Math.round(.32*reload))*1000/60;
      layer('release',0,.86,speedFactor,span*.77);
      layer('belt',26,.91,1.17,span*.92);
      layer(slot===2?'brass':'buckle',span*.29,.82,speedFactor,span*.66);
      layer('suit',span*.48,.76,1.29,span*.49);
      break;
    }
    case 'reload-click': {
      const span=Math.round(arsenal[model]!.reload*.32)*1000/60;
      layer(slot===2?'round':'seat',0,1.08,speedFactor,span);
      layer('felt',7,.52,1.21,span,3000);
      layer('zip',33,.64,1.7,span*.67);
      break;
    }
    case 'reload-end':
      layer(slot===2?'lock':action,0,.93,1.22*speedFactor,230);
      layer('catch',9,.54,speedFactor);
      layer('fibre',23,.48);
      break;
    case 'empty':layer('cylinder',0,1,speedFactor);break;
    case 'footstep':
    case 'mutant-step': {
      const heavy=voice==='mutant-step';
      // Offset heel, toe and scrape independently. The stance changes
      // the weight and duration of contact as well as the recording.
      const sole=(['sole','sole2','sole3','sole4'] as const)[variant]!;
      layer(variant%2?'step':'step2',0,heavy?.61:.31,heavy?.71:.96,110,4600);
      layer(sole,variant%2?16:27,variant%2?.57:.78,heavy?.76:1.16,165,7100);
      layer(variant<2?'scuff':'scuff2',21+variant*11,.54,1.56,154,6200);
      layer(variant%2?'suit':'cloth',46,.33,1.86,174);
      if(heavy)layer('soft',0,.42,.78,253,740);
      break;
    }
    case 'dash':layer('suit',0,.84,1.5);layer('belt',53,.7,1.81);break;
    case 'wave':
      // Spawn: shoulder cloth, strap, slide and latch, with a quiet
      // low courtyard return. No oscillator, countdown or menu chime.
      layer('suit',0,.96,1.02);
      layer('belt',19,.8,.99);
      layer('felt',109,.53,.88,387,3000);
      layer('buckle',134,.68,1.34);
      layer('rack',357,.92,.89,476,8050);
      layer('lock',617,.74,1.05);
      layer('soft',625,.54,.83,405,1150);
      layer('cloth',683,.5,1.39);
      break;
    case 'countdown':
      layer('soft',0,.78,.76,177,560);
      layer('tap',138,.37,.75,157,720);
      break;
    case 'outbreak':
      layer('far',0,.56,.63,1430,780);
      layer('thud',0,.77,.74,450,980);
      layer('tail',96,.36,.55,1490,1100);
      layer('suit',102,.8,.65,710);
      break;
    case 'bite':
      layer('felt',0,1,.71,380);layer('zip',13,.8,1.01);
      layer('soft',16,.71,.78,516,1200);
      break;
    case 'alert':
    case 'supply':
      layer('belt',0,.69,1.11);layer('lock',73,.96,1.29);
      layer('cloth',109,.68,1.1);
      break;
    case 'defeat':
      layer('soft',0,.88,1.08);
      layer('zip',44,.9,1.37);layer('cloth',118,1.1,.94,510);
      break;
    case 'won':
      layer('belt',0,.88,1.14);layer('seat',155,.89,1.01);
      layer('rack',472,.82,1.13);layer('soft',634,.56);
      break;
    case 'lost':
      layer('suit',0,.93,.79);layer('soft',179,1.09,.67);
      layer('far',175,.28,.7,1150,650);break;
  }
  for(let i=0;i<out.length;i++){
    const x=out[i]!*level*1.32;
    out[i]=x/Math.sqrt(1+x*x)*Math.min(1,i/6,(out.length-1-i)/samples(12));
  }
  return out;
}

export function wave(left:Float32Array,right?:Float32Array){
  const channels=right?2:1,size=left.length*2*channels;
  const bytes=new Uint8Array(size+44),d=new DataView(bytes.buffer);
  const tag=(i:number,s:string)=>{for(let j=0;j<s.length;j++)bytes[i+j]=s.charCodeAt(j);};
  tag(0,'RIFF');d.setUint32(4,size+36,true);tag(8,'WAVEfmt ');d.setUint32(16,16,true);
  d.setUint16(20,1,true);d.setUint16(22,channels,true);d.setUint32(24,rate,true);
  d.setUint32(28,rate*channels*2,true);d.setUint16(32,channels*2,true);d.setUint16(34,16,true);
  tag(36,'data');d.setUint32(40,size,true);
  for(let i=0,pos=44;i<left.length;i++){
    d.setInt16(pos,Math.round(Math.max(-1,Math.min(1,left[i]!))*32767),true);pos+=2;
    if(right){d.setInt16(pos,Math.round(Math.max(-1,Math.min(1,right[i]!))*32767),true);pos+=2;}
  }
  return bytes;
}
