import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {drawDelivery,flight,descent} from '../echo/delivery.ts';

// Cache the shared parcel geometry. A stitched canopy is used at close
// distances on the web, with radial gores and lines attached to the lid.
export function supply(){
  const root=new T.Group(),badge=new T.Group(),chute=new T.Group();
  const texture=new T.MeshStandardMaterial({roughness:.69});
  const trim=new T.MeshStandardMaterial({roughness:.43,metalness:.34});
  const glow=new T.MeshBasicMaterial({color:0x66ffbc});
  const box=new RoundedBoxGeometry(1,1,1,2,.074);
  drawDelivery(({color,glow:lit},t)=>{
    const fabric=color===0xf8bc66?trim:texture;
    const obj=new T.Mesh(box,lit?glow:fabric.clone());
    if(!lit)obj.material.color.setHex(color);
    obj.position.fromArray(t);
    obj.quaternion.fromArray(t,3);
    obj.scale.fromArray(t,7);
    if(lit)obj.position.y-=1.12;
    obj.castShadow=obj.receiveShadow=!lit;
    (lit?badge:root).add(obj);
  },{x:0,y:0,z:0},0,0);
  texture.dispose();trim.dispose();
  const points=[],colors=[],triangles=[];
  const count=12,rows=9,cols=10;
  const thread=new T.Color(0xfcebb8),jade=new T.Color(0x22b99f),honey=new T.Color(0xe59c42);
  for(let g=0;g<count;g++){
    const base=points.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,angle=(g+u)*Math.PI*2/count;
      const puff=Math.sin(Math.PI*u);
      const r=.038+Math.sin(1.48*v)*(.945+.077*puff);
      points.push(Math.cos(angle)*r,1.46+.62*Math.cos(1.58*v)-.065*puff*v*v,Math.sin(angle)*r);
      const dye=j===rows?honey:g%2?thread:jade;
      const k=1-.13*(1-puff)**3;
      colors.push(dye.r*k,dye.g*k,dye.b*k);
      const a=base+j*(cols+1)+i,b=a+cols+1;
      if(i<cols&&j<rows)triangles.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const top=new T.BufferGeometry();
  top.setAttribute('position',new T.Float32BufferAttribute(points,3));
  top.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  top.setIndex(triangles);top.computeVertexNormals();
  const dome=new T.Mesh(top,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}));
  dome.castShadow=true;
  chute.add(dome);
  const rope=new T.MeshStandardMaterial({color:0xffe2ab,roughness:.95});
  const up=new T.Vector3(0,1,0);
  const line=new T.CylinderGeometry(.007,.007,1,6);
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count;
    const edge=new T.Vector3(.981*Math.cos(a),1.45,.981*Math.sin(a));
    const foot=new T.Vector3(Math.sign(edge.x)*.32,0,Math.sign(edge.z)*.326);
    const thread=new T.Mesh(line,rope);
    thread.position.lerpVectors(edge,foot,.5);
    const d=edge.sub(foot);
    thread.scale.y=d.length();
    thread.quaternion.setFromUnitVectors(up,d.normalize());
    chute.add(thread);
  }
  chute.position.y=.689;
  const ring=new T.Mesh(new T.TorusGeometry(.83,.016,5,64),new T.MeshBasicMaterial({
    color:0x62f3b2,transparent:true,depthWrite:false,opacity:.5}));
  ring.rotation.x=Math.PI/2;
  root.add(chute,badge,ring);
  return {root,draw(frame,data,t){
    const air=frame.incoming,site=data.drops[air?.index??frame.drop];
    if(!site||frame.phase!=='fight')return;
    const eta=air?.eta??0;
    const loc=flight(eta,frame.stage,air?.index??frame.drop);
    root.visible=true;
    root.position.set(site.x+loc.x,site.y+loc.y,site.z+loc.z);
    root.rotation.z=loc.roll;
    badge.visible=!air;
    badge.position.y=1.12+.069*Math.sin(t*3.8);
    badge.rotation.y=t*1.27;
    chute.visible=loc.fold>.005;
    chute.scale.setScalar(loc.fold);
    chute.rotation.y=eta/descent*1.27;
    ring.visible=!air;
    ring.scale.setScalar(1+.064*Math.sin(t*4));
    ring.material.opacity=.45+.23*Math.sin(t*4);
    ring.position.y=.048;
  }};
}
