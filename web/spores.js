import * as T from 'three';

// A transformation is short enough to derive the whole effect from the
// remaining simulation ticks. No emitter history to reset when spectating.
export function spores(){
  const perActor=30;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 uv0;
      varying vec3 tint;
      varying float kind;
      void main(){
        uv0=uv*2.-1.;
        tint=instanceColor;
        kind=instanceMatrix[2].z;
        vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        center.xy+=mat2(instanceMatrix)*position.xy;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying vec3 tint;
      varying float kind;
      void main(){
        vec2 uv=abs(uv0);
        float r=dot(uv,uv);
        float ink=exp(-r*5.)*(1.-smoothstep(.6,1.,r));
        if(kind>1.5){
          float star=min(uv.x+uv.y*uv.y,uv.y+uv.x*uv.x);
          ink=.5*ink+1.3*(1.-smoothstep(.015,.23,star));
        }
        gl_FragColor=vec4(tint,ink);
      }`,
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,12*perActor);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.renderOrder=3;
  const pose=new T.Object3D(),tint=new T.Color();
  const emit=(x,y,z,w,h,r,kind,color,alpha)=>{
    pose.position.set(x,y,z);
    pose.rotation.z=r;
    pose.scale.set(w,h,kind);
    pose.updateMatrix();
    mesh.setColorAt(mesh.count,tint.setHex(color).multiplyScalar(alpha));
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  };
  function draw(members,eye,hidden){
    mesh.count=0;
    for(const p of members){
      if(!p.hp||!p.infected||!p.change||p.id===hidden)continue;
      const dx=eye.x-p.x,dz=eye.z-p.z,d=Math.hypot(dx,dz);
      if(d<.94||d>20)continue;
      const u=1-Math.min(1,p.change/(p.mother?39:47));
      const flare=Math.sin(u*Math.PI)**2*T.MathUtils.smoothstep(d,.94,1.7);
      const mint=0x45ffdb,secondary=p.mother?0xa58aff:p.id%2?0xff7cad:0xb7ff63;
      // Backlit edge and a little scattered light near the neckline.
      emit(p.x,p.y+1.09,p.z,3.24,3.4,0,1,mint,.36*flare);
      emit(p.x+dx*.58/d,p.y+.93,p.z+dz*.58/d,1.86,1.04,0,1,mint,.15*flare);
      for(let i=0;i<perActor-2;i++){
        const k=(i*13%29)/29,v=(i*7%31)/31;
        const a=i*2.39996+p.id+u*(i%2?-1.67:1.67);
        const radius=.44+.49*u+.22*v;
        const y=.19+1.5*k+u*(.39+v*.49);
        const gleam=.48+.52*Math.cos(10*u+i);
        const size=(.06+.14*v)*(.65+.47*gleam);
        emit(p.x+radius*Math.cos(a),p.y+y,p.z+radius*Math.sin(a),
          size*(i%3?.4:1),size,.55*Math.sin(a),i%3?1:2,
          i%3?mint:secondary,flare*(.55+gleam));
      }
    }
    if(mesh.count){
      mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    }
  }
  // Enable instancing color on the material's very first compile.
  mesh.setColorAt(0,tint);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  return {mesh,draw};
}
