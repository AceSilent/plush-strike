import * as T from 'three';
import {fibreLimit,lint} from '../echo/fabric.ts';

// A tuft is a soft translucent core with a few hundred bent, tapered fibres.
// Generate the small coverage map once. Both batches share world depth.
function cotton(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d');
  const wash=g.createRadialGradient(62,60,0,64,64,52);
  wash.addColorStop(0,'#fffdfbea');
  wash.addColorStop(.56,'#faf8f3b0');
  wash.addColorStop(1,'#ede7d900');
  g.fillStyle=wash;g.fillRect(0,0,128,128);
  let seed=1438;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  g.lineCap='round';
  for(let i=0;i<620;i++){
    const angle=rnd()*2*Math.PI,rad=rnd()*42;
    const x=64+rad*Math.cos(angle),y=64+rad*Math.sin(angle);
    g.strokeStyle=i%5?'#ffffff66':'#d5cfd55a';
    g.lineWidth=.42+1.04*rnd();
    g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+32*rnd()-16,y+28*rnd()-14,x+Math.cos(angle)*16,y+Math.sin(angle)*16);
    g.stroke();
  }
  return new T.CanvasTexture(c);
}
export function fabricBatches(){
  const balls=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:cotton(),transparent:true,depthWrite:false,opacity:.75}),fibreLimit);
  const threads=new T.InstancedMesh(new T.SphereGeometry(.5,6,4),
    new T.MeshBasicMaterial(),fibreLimit);
  const pose=new T.Object3D(),axis=new T.Vector3(0,0,1),dir=new T.Vector3(),col=new T.Color();
  const meshes=[balls,threads];
  for(const m of meshes){m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);}
  function clear(){balls.count=threads.count=0;}
  function draw(frame,tick,camera,hidden,color){
    lint(frame.fx,tick,camera.position,hidden,color,(x,y,z,dx,dy,dz,r,tint)=>{
      const len=dir.set(dx,dy,dz).length(),m=len?threads:balls;
      pose.position.set(x,y,z);
      if(len){
        pose.scale.set(2*r,2*r,len+2*r);
        pose.quaternion.setFromUnitVectors(axis,dir.normalize());
      }else{
        pose.scale.setScalar(r*3.45);
        pose.quaternion.copy(camera.quaternion);
        pose.rotateZ(m.count*2.39996);
      }
      pose.updateMatrix();
      m.setMatrixAt(m.count,pose.matrix);
      m.setColorAt(m.count++,col.setHex(tint));
    });
    for(const m of meshes)if(m.count){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;}
  }
  return {meshes,clear,draw};
}
