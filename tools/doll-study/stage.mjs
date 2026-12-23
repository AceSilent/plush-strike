import {packGlb} from '../native-glb.mjs';
import {groups} from '../../echo/portrait-groups.ts';

// Seamless studio cove with diffuse contact falloff beneath each pair of feet.
// Only part of the offline review scene, never included in the game.
export function backdrop(n){
 const vertices=[],indices=[];
 const marks=groups[n].map(([seat,skin,x,a])=>{
   const width=skin===4?.225:skin===5?.185:seat>=5?.153:.104;
   return [x,width,Math.cos(a),Math.sin(a)];
 });
 const xCoords=[-10,-7,-5,-4,-3,...Array.from({length:331},(_,i)=>(i-165)*.016),3,4,5,7,10];
 const stride=xCoords.length;
 function row(y,z,ny=1,nz=0){
   for(const [i,x] of xCoords.entries()){
     const k=vertices.length/11;
     const shade=.27+.68*Math.exp(-(.106*(x+.65)**2+.3*(y-.47)**2));
     const tint=.32+.68*Math.exp(-(.18*(x+1.47)**2+.57*(y-.57)**2));
     let ao=1;
     if(y<.01) for(const [cx,w,c,s] of marks){
       const u=(x-cx)*c-z*s,v=(x-cx)*s+z*c;
       const radial=(dx,dz)=>Math.exp(-(dx*dx+dz*dz));
       const a=radial((u-.06)/(3.2*w+.075),(v+.06)/.225);
       const feet=radial((Math.abs(u)-w)/(w*.77+.044),(v-.044)/(.11+w*.36));
       ao*=(1-.55*a)*(1-.90*feet);
     }
     const q=ao*shade*(1+.16*ny);
     vertices.push(x,y,z,0,ny,nz,0,0,q*(.28+.26*tint),q*(.16+.095*tint),q*(.193+.01*tint));
     if(i&&k>=stride)indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
   }
 }
 for(const z of [6,3,1.4,.9,...Array.from({length:91},(_,i)=>(45-i)*.016),-.9,-1.2,-1.45])row(-.002,z);
 for(let i=1;i<=32;i++){
   const a=Math.PI*i/64;
   row(-.002+1.4*(1-Math.cos(a)),-1.45-1.4*Math.sin(a),Math.cos(a),Math.sin(a));
 }
 for(let i=1;i<=32;i++)row(1.398+i*.18,-2.85,0,1);
 const finish={metallic:0,roughness:.98,emissive:[0,0,0],sheen:[0,0,0],sheenRoughness:.9,fuzz:0,doubleSided:false};
 return packGlb({name:'cove',textures:[],parts:[{joint:'cove',pivot:[0,0,0],batches:[{vertices,indices,finish}]}]}).bytes;
}
