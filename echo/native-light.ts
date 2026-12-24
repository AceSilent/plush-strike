import { math, type Scene, type SceneGraph } from '../.echo/sdk.ts';
import { moonLights } from './moon-garden.ts';
import { stages } from './classic.ts';
import { coastSun, ramp, seaSky } from './sea-sky.ts';

const skyMaps: (Uint8Array | undefined)[] = [];

// Echo samples this panorama both for the background and for diffuse/specular
// lighting. Keep a warm lower hemisphere for light reflected off the floor.
export function skyMap(night: boolean,village=false,coast=false) {
  const index = coast ? 3 : village ? 2 : Number(night);
  const cached = skyMaps[index];
  if (cached) return cached;
  const w = coast ? 1024 : 384, h = w/2;
  const header = '#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n';
  const data = new Uint8Array(header.length + w*h*4);
  let o = 0;
  for (const c of header) data[o++] = c.charCodeAt(0);
  for (let i=0;i<h;i++) {
    const pitch = (i+.5)*Math.PI/h, y = Math.cos(pitch), span = Math.sin(pitch);
    const h1 = ramp(-.05,.32,y), h2 = ramp(.17,.89,y), earth = 1-ramp(-.29,.0,y);
    for (let j=0;j<w;j++) {
      const angle = ((j+.5)/w-.5)*2*Math.PI;
      const x = Math.cos(angle)*span, z = Math.sin(angle)*span;
      const u = x/(.26+Math.max(0,y)), v = z/(.26+Math.max(0,y));
      const billow = Math.sin(u*5-v*2+Math.cos(v*6)) + .6*Math.sin(v*8+u*9+Math.cos(u*10))
        + .36*Math.cos(u*17-v*21) + .24*Math.cos(u*41+v*12);
      const mist = ramp(.18,1.65,billow)*ramp(.04,.24,y)*(1-.85*h2);
      let r: number, g: number, b: number;
      if(coast)[r,g,b]=seaSky(x,y,z);
      else if(village){
        const moon=Math.max(0,.379*x+.235*y-.895*z);
        const glow=.058*moon**13+.21*moon**83;
        r=.014-.011*h1+.026*mist+.59*glow;
        g=.033-.024*h1+.034*mist+.82*glow;
        b=.084-.052*h1+.062*mist+glow;
        // Broad neutral bounce keeps the unlit side of a dark outfit readable.
        r+=(.181-r)*earth;g+=(.196-g)*earth;b+=(.224-b)*earth;
      }else if (night) {
        const d = Math.max(0, .378*x+.235*y-.895*z);
        const glow = .18*d**15 + .46*d**86;
        r = .188-.166*h1-.015*h2+.036*mist+.69*glow;
        g = .124-.096*h1-.018*h2+.024*mist+.78*glow;
        b = .26-.16*h1-.06*h2+.046*mist+glow;
        r += (.282-r)*earth; g += (.229-g)*earth; b += (.319-b)*earth;
      } else {
        const d = Math.max(0, -.646*x+.579*y-.498*z);
        const glow = .57*d**8 + 3.5*d**98;
        r = 1.6-1.36*h1-.18*h2+.87*mist+glow;
        g = 1.14-.47*h1-.38*h2+.48*mist+.78*glow;
        b = .84+.43*h1-.43*h2+.14*mist+.57*glow;
        r += (.49-r)*earth; g += (.34-g)*earth; b += (.274-b)*earth;
      }
      const e = Math.floor(Math.log2(Math.max(r,g,b)))+1, k = 2**(8-e);
      data[o++] = r*k; data[o++] = g*k; data[o++] = b*k; data[o++] = 128+e;
    }
  }
  skyMaps[index] = data;
  return data;
}

export function lightArena(scene: Scene, graph: SceneGraph, stage: number, arena=stages[stage]!) {
  const coast=stage===4,night = stage !== 0 && !coast, manor=stage===1,village=stage===3;
  const key = graph.create();
  const light = coast ? coastSun : manor ? {x:.42,y:.69,z:-.81} : night ? {x:.48,y:.82,z:-.50} : {x:-.77,y:1.04,z:-.48};
  const len = Math.hypot(light.x,light.y,light.z);
  // A directional light points along its local -Z axis. Setting sunDirection
  // as well would override the entire light, including its colour and power.
  graph.setTransform(key, {x:0,y:0,z:0}, math.qnormalize({x:-light.y,y:light.x,z:0,w:len+light.z}));
  graph.Light.set(key, {kind:'directional', color:coast?0xfff0d6:village?0x95bdff:manor ? 0xb3d6ff : night ? 0xb6d2ff : 0xffebca, intensity:coast?3.7:village?1.78:night ? 2.04 : 3.35});
  if(coast)scene.setEnvironment(0xb4daf2,64,300);
  else scene.setEnvironment(village?0x172742:manor ? 0x55517c : night ? 0x463b64 : 0xffcf98, night ? 15 : 16, manor ? 88 : night ? 106 : 98);
  scene.setHdr(skyMap(night,village,coast));
  scene.setSky({mode:'hdr', iblIntensity:coast?.92:village?1.52:night ? 1.05 : .77, shadows:true, shadowMaxDistance:coast?64:48, shadowNormalBias:1.1});
  scene.setPostProcess({exposure:coast?.98:village?1.13:night ? 1.17 : 1.01, tonemap:'agx', bloom:true, bloomThreshold:1.15,
    bloomIntensity:night ? .063 : .027, ssao:true, ssaoRadius:.58, ssaoIntensity:1.38, ssaoBias:.02, antiAliasing:'fxaa'});
  const base = arena.sconces ?? [];
  const lamps = manor ? [...base,...moonLights] : base;
  for (let i=0; i<lamps.length; i+=7) {
    const point = graph.create();
    graph.setTransform(point,{x:lamps[i]!,y:lamps[i+1]!,z:lamps[i+2]!});
    graph.Light.set(point,{kind:'point',color:lamps[i+3]!,intensity:lamps[i+4]!*(night ? .69 : .35),range:lamps[i+5]!});
  }
}
