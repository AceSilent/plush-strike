import * as T from 'three';
import {drawStars} from '../echo/stardust.ts';
import {drawCrown} from '../echo/star-crown.ts';

// A seat may either wear its crown or leave a drop. Both use at most 36
// tufts and the same lit sphere batch, including the promotion burst.
export function starCast() {
  const material=new T.MeshStandardMaterial({roughness:.85,metalness:.04});
  const mesh=new T.InstancedMesh(new T.SphereGeometry(.5,16,12),material,12*36);
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  const pose=new T.Object3D(),tone=new T.Color();
  mesh.setColorAt(0,tone);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  function put({color,glow},transform){
    pose.position.fromArray(transform);pose.quaternion.fromArray(transform,3);
    pose.scale.fromArray(transform,7);pose.updateMatrix();
    mesh.setMatrixAt(mesh.count,pose.matrix);
    mesh.setColorAt(mesh.count++,tone.setHex(color).multiplyScalar(1+glow*1.36));
  }
  function draw(frame,hidden){
    mesh.count=0;
    drawStars(put,frame.stars??[],frame.tick);
    for(const p of frame.members)if(p.id!==hidden)drawCrown(put,p,frame.tick,p.scale??1.08);
    if(mesh.count)mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,draw};
}
