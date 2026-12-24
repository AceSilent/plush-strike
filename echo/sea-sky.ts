// The harbour's sky, shared by the native panorama and the browser.
export const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x-a)/(b-a)));
  return t*t*(3-2*t);
};

// Bright maritime noon: heaped clouds with lit tops over a pale horizon. The
// lower half is the light thrown back by paving, grass and water.
export const coastSun={x:.52,y:.92,z:.46};
const lattice=(i:number,j:number)=>{
  let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;
  h=Math.imul(h^h>>>13,1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
};
function field(x:number,y:number){
  let sum=0,gain=.5;
  for(let k=0;k<5;k++){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v);
    const a=lattice(i,j),b=lattice(i+1,j),c=lattice(i,j+1),d=lattice(i+1,j+1);
    sum+=gain*(a+(b-a)*s+(c-a)*t+(a-b-c+d)*s*t);
    gain*=.5;x=x*2.03+17.3;y=y*2.03+9.1;
  }
  return sum;
}
export function seaSky(x:number,y:number,z:number):[number,number,number]{
  const n=Math.hypot(coastSun.x,coastSun.y,coastSun.z);
  const sun=Math.max(0,(x*coastSun.x+y*coastSun.y+z*coastSun.z)/n);
  const rise=ramp(-.02,.6,y),haze=1-ramp(-.02,.24,y);
  let r=.33-.24*rise+.27*haze,g=.6-.3*rise+.27*haze,b=1.1-.2*rise+.16*haze;
  const halo=.16*sun**10+.5*sun**90+9*sun**1800;
  r+=halo;g+=halo*.92;b+=halo*.76;
  if(y>.01){
    const k=1/(y+.16),u=x*k*1.25+3.1,v=z*k*1.25-1.7;
    const body=field(u,v),cover=ramp(.5,.63,body)*ramp(.015,.12,y);
    if(cover>0){
      // Compare with the density towards the sun for a lit side and a base.
      const toward=field(u+coastSun.x*.16,v+coastSun.z*.16);
      const lit=Math.min(1,Math.max(0,.62+(body-toward)*3.4-(body-.6)*.9));
      const cr=.62+.86*lit,cg=.68+.79*lit,cb=.8+.66*lit;
      r+=(cr-r)*cover*.94;g+=(cg-g)*cover*.94;b+=(cb-b)*cover*.94;
    }
  }
  const earth=1-ramp(-.16,.0,y);
  return [r+(.5-r)*earth,g+(.5-g)*earth,b+(.46-b)*earth];
}
