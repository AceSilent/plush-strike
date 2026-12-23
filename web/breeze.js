import * as T from 'three';

// Decorations use the map's own transforms. Only the loose pennants and
// the lights beyond the railings move, so cover and sight lines stay fixed.
export function courtyardDetails(root,night){
  const cloth=[],flares=[],windows=[];
  const frame=new T.Matrix4(),base=new T.Matrix4(),pose=new T.Object3D();
  const axis=new T.Vector3(1,0,0),hinge=new T.Vector3();
  const tone=new T.Color();
  function inspect(spec,t){
    const [x,y,z,,,,,w,h,d]=t;
    if(!night){
      if(y<3.9||y>5.5||z<4.9||z>8.2||Math.abs(x)<6.6||Math.abs(x)>13.2)return false;
      const panel=w===.5&&h===.59&&d===.058;
      if(!panel&&!(w===.5&&h===.075&&d===.079)&&!(w===.29&&h===.085&&d===.036))return false;
      const q=new T.Quaternion().fromArray(t,3);
      if(panel){
        const cord=new T.Vector3(x,y,z).addScaledVector(new T.Vector3(0,1,0).applyQuaternion(q),.305);
        cloth.push({cord,q,seed:x*.87+z,parts:[]});
      }
      const flag=cloth.at(-1);
      if(!flag)return false;
      const panelPart=(color,px,py,pz,width,height,depth,roll=0)=>{
        pose.position.set(px,py,pz);pose.scale.set(width,height,depth);
        pose.rotation.set(0,0,roll);pose.updateMatrix();
        flag.parts.push({color,local:pose.matrix.clone()});
      };
      if(panel){
        panelPart(spec.color,0,-.305,0,.5,.59,.048);
        const thread=spec.color>0xe00000?0xa66836:0xffda85;
        for(const side of [-1,1]){
          panelPart(thread,0,-.264,side*.027,.16,.16,.013,Math.PI*.25);
          panelPart(spec.color,0,-.264,side*.035,.081,.081,.01,Math.PI*.25);
          panelPart(thread,side*.194,-.29,0,.014,.53,.055);
        }
      }else panelPart(spec.color,0,h===.075?-.526:-.619,0,w,h,d);
      return true;
    }
    if(spec.mesh==='cube'&&Math.max(Math.abs(x),Math.abs(z))>25&&
      (spec.color===0xffba6b||spec.color===0xff9d5d)){
      windows.push({x,y,z,w,h,q:new T.Quaternion().fromArray(t,3)});
    }
    // Thin mist catches the little bulbs and the garden lanterns.
    const insect=spec.mesh==='sphere'&&spec.glow===3.6&&w===.059;
    if(insect||((spec.color===0xff9c37||spec.color===0xffac57)&&spec.glow===2.06)||spec.glow===6.4||spec.color===0xffb657&&spec.glow===4.5){
      flares.push({x,y,z,insect,size:insect?.59:w>.2?1.58:.83,seed:x*1.7+z*.61});
    }
    return insect;
  }
  function finish(){
    const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.83});
    const batch=(g,m,size)=>{
      const o=new T.InstancedMesh(g,m,size);
      o.frustumCulled=false;
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(o);return o;
    };
    if(!night){
      const flags=batch(cube,mat,cloth.reduce((sum,f)=>sum+f.parts.length,0));
      flags.castShadow=flags.receiveShadow=true;
      const unit=new T.Vector3(1,1,1);
      const q=new T.Quaternion();
      return time=>{
        let i=0;
        for(const f of cloth){
          const gust=Math.sin(2*time+f.seed)*.13+Math.sin(4.17*time+.78*f.seed)*.074;
          q.setFromAxisAngle(axis, -.13+gust).premultiply(f.q);
          frame.compose(f.cord,q,unit);
          for(const part of f.parts){
            if(!flags.instanceColor||flags.instanceColor.version===0)flags.setColorAt(i,tone.setHex(part.color));
            flags.setMatrixAt(i++,base.multiplyMatrices(frame,part.local));
          }
        }
        flags.instanceMatrix.needsUpdate=true;
        if(flags.instanceColor&&flags.instanceColor.version===0)flags.instanceColor.needsUpdate=true;
      };
    }
    const trim=batch(cube,mat,windows.length*7);
    let j=0;
    for(const f of windows){
      function rail(x,y,width,height,color=0x302341){
        hinge.set(x,y,.078).applyQuaternion(f.q);
        pose.position.set(f.x,f.y,f.z).add(hinge);
        pose.quaternion.copy(f.q);
        pose.scale.set(width,height,.065);
        pose.updateMatrix();
        trim.setColorAt(j,tone.setHex(color));trim.setMatrixAt(j++,pose.matrix);
      }
      rail(0,0,.045,f.h);rail(0,.08*f.h,f.w,.044);
      for(const s of [-1,1]){
        rail(.53*s*f.w,0,.06,f.h+.1);rail(0,s*.53*f.h,f.w+.08,.055);
      }
      rail(0,-.5*f.h-.097,f.w+.23,.094,0x685478);
    }
    if(!flares.length)return ()=>{};
    const haze=batch(new T.PlaneGeometry(),new T.ShaderMaterial({
      blending:T.AdditiveBlending,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 v;
        varying vec3 rgb;
        void main(){
          v=uv*2.-1.;
          vec4 pos=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          rgb=instanceColor*smoothstep(.46,2.,-pos.z);
          pos.xy+=instanceMatrix[0].x*position.xy;
          gl_Position=projectionMatrix*pos;
        }`,
      fragmentShader:`
        varying vec2 v;
        varying vec3 rgb;
        void main(){
          float d=length(v);
          float radial=exp(-4.65*d*d)+4.*exp(-90.*d*d)+14.*(1.-smoothstep(.014,.104,d));
          gl_FragColor=vec4(rgb*radial,1.);
        }`,
    }),flares.length);
    // This attribute must exist before the shader is compiled, even for
    // a map that has not yet received its first animation sample.
    haze.setColorAt(0,tone.setHex(0));
    return time=>{
      let i=0;
      for(const {x,y,z,insect,size,seed} of flares){
        const u=time*1.74+seed;
        const throb=Math.sin(u);
        pose.position.set(x,y,z);
        if(insect){
          pose.position.x+=.33*Math.sin(u*.69);
          pose.position.y+=.165*Math.sin(u*.89)+.090*Math.sin(u*1.7);
          pose.position.z+=.31*Math.cos(u*.71);
        }
        pose.scale.setScalar(size);
        pose.quaternion.identity();
        pose.updateMatrix();
        haze.setMatrixAt(i,pose.matrix);
        haze.setColorAt(i++,tone.setHex(insect?0xffef93:0xffb664)
          .multiplyScalar(insect?.076+.065*throb:.12+.008*throb));
      }
      haze.instanceMatrix.needsUpdate=true;
      if(haze.instanceColor)haze.instanceColor.needsUpdate=true;
    };
  }
  return {inspect,finish};
}
