import * as T from 'three';

// A small, world-space irradiance volume for the static architecture.
// The same lamp can light an arch, the steps below it and the courtyard
// across the street without being switched on when the camera approaches.
export function lightVolume({blocks,sconces=[],halfExtent=18},night,village=false){
  // Preserve 25 cm sampling and four metres of overscan on all sides.
  const edge=halfExtent+4,n=edge*8,h=32,stride=n*n*4;
  const warm=new Float32Array(n*n*h), occlusion=new Float32Array(warm.length);
  // The village uses two more channels to distinguish amber lamps from
  // reflected blue light and neon. Green remains the occlusion channel.
  const green=village?new Float32Array(warm.length):null;
  const blue=village?new Float32Array(warm.length):null;
  function region(x,z,rx,rz,y0,y1,fn){
    const x0=Math.max(0,Math.floor((x-rx+edge)*4)),x1=Math.min(n-1,Math.ceil((x+rx+edge)*4));
    const z0=Math.max(0,Math.floor((z-rz+edge)*4)),z1=Math.min(n-1,Math.ceil((z+rz+edge)*4));
    for(let j=Math.max(0,Math.floor(y0*3));j<=Math.min(h-1,Math.ceil(y1*3));j++){
      const y=(j+.5)/3;
      for(let r=z0;r<=z1;r++)for(let k=x0;k<=x1;k++)
        fn(k+(r+j*n)*n,(k+.5)/4-edge-x,(r+.5)/4-edge-z,y);
    }
  }
  for(const b of blocks){
    const rx=b.w/2,rz=b.d/2,low=b.bottom??0;
    region(b.x,b.z,rx+1.35,rz+1.35,low-1,b.h,(i,x,z,y)=>{
      const across=Math.max(Math.abs(x)-rx,Math.abs(z)-rz,0);
      const over=Math.max(low-y,0),reach=Math.min(1,(b.h+.05-y)*1.6);
      if(reach<=0)return;
      const shadow=.59*Math.exp(-3*across-2*over)*reach;
      occlusion[i]=Math.max(shadow,occlusion[i]);
    });
  }
  for(let k=0;k<sconces.length;k+=7){
    const [px,py,pz,tint,power,radius]=sconces.slice(k,k+6);
    if(!village&&tint<0xee0000)continue;
    const rgb=village?new T.Color(tint):null;
    const distance=radius*1.36;
    region(px,pz,distance,distance,py-distance,py+distance,(i,x,z,y)=>{
      const d=x*x+z*z+(py-y)**2;
      if(d>=distance*distance)return;
      const energy=(night?.15:.052)*power*(1-d/(distance*distance))**2/(1.38+d);
      if(rgb){
        warm[i]+=rgb.r*energy;
        green[i]+=rgb.g*energy;
        blue[i]+=rgb.b*energy;
      }else warm[i]+=energy;
    });
  }
  const bytes=new Uint8Array(stride*h);
  for(let i=0;i<warm.length;i++){
    bytes[4*i]=Math.min(255,warm[i]*82);
    bytes[4*i+1]=Math.min(255,occlusion[i]*255);
    if(village){
      bytes[4*i+2]=Math.min(255,green[i]*82);
      bytes[4*i+3]=Math.min(255,blue[i]*82);
    }else bytes[4*i+3]=255;
  }
  const tex=new T.Data3DTexture(bytes,n,n,h);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// Tileable, deterministic grains in three scales, generated once for both
// the limestone and the blue slate. Mipmaps keep the stone stable in motion.
let shared;
export function grit(){
  if(shared)return shared;
  const n=512,bytes=new Uint8Array(n*n*4);
  let seed=7431;
  const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const fields=[4,8,16,32,64,128,256].map(s=>{
    const noise=Float32Array.from({length:s*s},r);
    const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f);
    const at=(x,y)=>noise[x%s+(y%s)*s];
    return (x,y)=>{
      const u=x*s/n,v=y*s/n,i=u|0,j=v|0;
      return mix(mix(at(i,j),at(i+1,j),u-i),mix(at(i,j+1),at(i+1,j+1),u-i),v-j);
    };
  });
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const id=(j*n+i)*4;
    bytes[id]=255*(.42*fields[0](i,j)+.29*fields[1](i,j)+.18*fields[2](i,j)+.11*fields[3](i,j));
    bytes[id+1]=255*(.33*fields[3](i,j)+.31*fields[4](i,j)+.22*fields[5](i,j)+.14*fields[6](i,j));
    bytes[id+2]=255*r();
    bytes[id+3]=255;
  }
  const tex=shared=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Sample the same volume as the architecture, after skinning, morphs
// and shell displacement. Keep the uniforms bound across camera changes.
export function clothBounce(field){
  const volume={value:field},active={value:false},village={value:false};
  function bind(material){
    const before=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-manor-cloth';
    material.onBeforeCompile=(shader,renderer)=>{
      before.call(material,shader,renderer);
      shader.uniforms.manorField=volume;
      shader.uniforms.inManor=active;
      shader.uniforms.inVillage=village;
      shader.fragmentShader='uniform highp sampler3D manorField; uniform bool inManor, inVillage;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
          if(inManor){
            vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
            float halfField=float(textureSize(manorField,0).x)*.125;
            vec3 uvw=(pos.xzy+vec3(halfField,halfField,.15))/vec3(2.*halfField,2.*halfField,10.6667);
            vec4 bounce=texture(manorField,uvw);
            // Soften the change at the boundary of a light pool. Avoid
            // washing out the dark embroidery or warming the whole head.
            float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
            vec3 nap=mix(diffuseColor.rgb,sqrt(max(diffuseColor.rgb,vec3(0.))),.28);
            vec3 castLight=inVillage?min(vec3(.5),bounce.rba*1.15):vec3(1.,.49,.218)*min(.55,bounce.x*1.35);
            outgoingLight=outgoingLight*(1.-.37*bounce.y)+nap*castLight*(.62+.68*edge);
            if(inVillage){
              // A broad warm fill on the pile and a thin silver rim separate
              // the dark costumes from the lanes without lifting the sky.
              float fill=max(0.,dot(normal,vec3(.35,.45,.82)));
              outgoingLight+=nap*(vec3(.26,.225,.18)*(.46+.54*fill)+vec3(.32,.42,.57)*edge);
            }
          }
          #include <opaque_fragment>
        `);
    };
  }
  return {bind,active,volume,village};
}

export function masonry(data,night,field=lightVolume(data,night),village=false){
  const stone=new T.MeshStandardMaterial({roughness:.89,metalness:.014});
  stone.customProgramCacheKey=()=>village?'village':night?'slate':'alabaster';
  stone.addEventListener('dispose',()=>field.dispose());
  stone.onBeforeCompile=s=>{
    s.uniforms.resort={value:field};
    s.uniforms.stipple={value:grit()};
    const header='varying vec3 courtyard; varying vec3 upright; varying vec2 edge; varying vec2 area;\n';
    s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      courtyard=(instanceMatrix*vec4(position,1.)).xyz;
      upright=normalize(mat3(instanceMatrix)*normal);
      vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      area=abs(normal.y)>.7 ? sz.xz : abs(normal.x)>.7 ? sz.zy : sz.xy;
      edge=uv;
    `);
    s.fragmentShader='uniform highp sampler3D resort; uniform sampler2D stipple;\n'+header+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 axis=abs(upright);
        vec2 st=axis.y>.7 ? courtyard.xz : (axis.x>.7 ? courtyard.zy : courtyard.xy);
        vec3 micro=texture2D(stipple,st*.41).rgb;
        vec3 drift=texture2D(stipple,st*.093+vec2(.13,.22)).rgb;
        vec2 rim=min(1.-edge,edge)*area;
        float nearest=min(rim.x,rim.y)+.02*(micro.g-.5);
        float sizeGate=smoothstep(.15,.62,min(area.x,area.y));
        float wear=(1.-smoothstep(.0,.036,nearest))*sizeGate;
        float joint=(1.-smoothstep(.0,.013,nearest))*sizeGate;
        float patina=pow(max(.0,1.08-drift.r-.5*micro.r),2.);
        float pit=smoothstep(.64,.8,micro.g+micro.b*.15);
        float value=.94+.48*(drift.x-.5)+.36*(micro.r-.5)+.44*(micro.g-.5)+.17*(micro.b-.5);
        float halfField=float(textureSize(resort,0).x)*.125;
        vec4 indirect=texture(resort,(courtyard.xzy+vec3(halfField,halfField,.15))/vec3(2.*halfField,2.*halfField,10.6667));
        float edgeShade=1.-.62*indirect.g;
        diffuseColor.rgb *= max(.26,value-.17*pit-.18*patina+.32*wear-.60*joint);
        diffuseColor.rgb += wear*vec3(.054,.04,.023);
        diffuseColor.rgb *= 1.-.22*exp(-max(0.,courtyard.y)*5.)*(1.-axis.y);
        ${village?`
          // Broad areas of damp asphalt catch the lights on the low street.
          float damp=(1.-smoothstep(.02,.21,abs(courtyard.y)))*max(0.,upright.y)
            *smoothstep(.32,.69,drift.g*.46+drift.r*.39+micro.r*.15);
          diffuseColor.rgb*=1.-.24*damp;
          // Irregular vertical runoff on broad concrete faces. Exclude
          // timber, dark glass, stair edges and the smaller metal trim.
          float plaster=(1.-axis.y)*smoothstep(.9,2.7,min(area.x,area.y))
            *smoothstep(.06,.19,diffuseColor.b);
          vec3 rain=texture2D(stipple,st*vec2(.32,.029)+.038*drift.g).rgb;
          float runs=smoothstep(.56,.77,rain.r*.65+rain.g*.2+drift.r*.15);
          float dust=1.-smoothstep(.15,2.35,courtyard.y-.56*(micro.r-.5));
          diffuseColor.rgb*=1.-plaster*(.31*runs+.32*dust);
        `:''}
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(${night?'.67':'.82'}+.34*(micro.r-.5)+.11*pit-.16*wear,.43,.99);
        ${village?'roughnessFactor=mix(roughnessFactor,.27+.15*micro.g,damp);':''}
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dX=dFdx(-vViewPosition),dY=dFdy(-vViewPosition);
        vec3 tX=cross(dY,normal),tY=cross(normal,dX);
        float det=dot(dX,tX);
        float ridge=(.0032*micro.g+.0014*micro.b-.009*wear-.008*joint)*sizeGate;
        vec3 slope=sign(det)*(dFdx(ridge)*tX+dFdy(ridge)*tY);
        normal=normalize(normal-slope/max(abs(det),.000001));
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight+=${village?'indirect.rba':'vec3(1.,.398,.145)*indirect.r'}*(3.7*diffuseColor.rgb+.1);
        outgoingLight*=edgeShade;
        #include <opaque_fragment>
      `);
  };
  return stone;
}

export function footShadows(){
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`varying vec2 v;varying float opacity;
    attribute vec3 soleL,soleR;
    varying vec3 L,R;
    void main(){v=uv*2.-1.;L=soleL;R=soleR;opacity=instanceMatrix[1].y;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;varying float opacity;varying vec3 L,R;
    float shadow(vec3 p){
      vec2 k=(v-p.xy)*vec2(7.5,4.7);
      return exp(-dot(k,k))*p.z;
    }
    void main(){
      float spread=dot(v,v);
      float contact=(.54*(shadow(L)+shadow(R))+.35*pow(max(1.-spread,0.),3.))*(1.-smoothstep(.79,1.,spread));
      gl_FragColor=vec4(.022,.012,.037,contact*opacity);
    }`,
  }),12);
  mesh.count=0;mesh.renderOrder=1;mesh.frustumCulled=false;
  const pose=new T.Object3D();
  const prints=['soleL','soleR'].map(name=>{
    const attr=new T.InstancedBufferAttribute(new Float32Array(36),3).setUsage(T.DynamicDrawUsage);
    mesh.geometry.setAttribute(name,attr);
    return attr;
  });
  return {mesh,stamp(p,blocks,boots){
    if(mesh.count>=12||!p.hp)return;
    // The highest supporting deck below the feet wins, never a roof overhead.
    let floor=0;
    for(const b of blocks)if(b.h>floor&&b.h<=p.y+.035&&Math.abs(p.x-b.x)<=b.w*.5+.055
      &&Math.abs(p.z-b.z)<=b.d*.5+.055)floor=b.h;
    const rise=Math.max(0,p.y-floor);
    if(rise>1.65)return;
    pose.position.set(p.x,floor+.044,p.z);
    const s=(boots?.scale??p.scale??1.08)*(1+.24*rise);
    pose.rotation.y=boots?.heading??Math.atan2(p.fx,p.fz);
    for(let i=0;i<2;i++){
      const boot=i?boots?.right:boots?.left;
      if(boot)prints[i].setXYZ(mesh.count,boot.x*2/1.33,-boot.z*2/1.01,Math.exp(-15*Math.max(0,boot.lift)));
      else prints[i].setXYZ(mesh.count,i?.206:-.206,0,1);
      prints[i].needsUpdate=true;
    }
    pose.scale.set(1.33*s,Math.exp(-2.1*rise),1.01*s);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++,pose.matrix);
    mesh.instanceMatrix.needsUpdate=true;
  }};
}
