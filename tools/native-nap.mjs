import sharp from 'sharp';

const infected=new Set(['web_mother','web_ghoul','web_phantom']);

// The two layers use the same seeded coverage map. A dark root always
// supports a lighter tuft, and coverage falls off with the texture mips.
async function textile(source,portrait){
  const width=portrait?512:384,height=portrait?256:224;
  const data=await sharp(Buffer.from(source.png,'base64')).resize(width,height,{fit:'fill'}).ensureAlpha().raw().toBuffer();
  let seed=6394;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<data.length;i+=4){
    const noise=rand(),grain=rand();
    data[i+3]=noise<.64?0:noise>.855?255:158;
    const dye=.79+.34*grain;
    for(let k=i;k<i+3;k++)data[k]=Math.min(255,Math.round(data[k]*dye));
  }
  const png=await sharp(data,{raw:{width,height,channels:4}}).png().toBuffer();
  return {...source,png};
}

export async function nativeNap(model){
  if(!model.name.startsWith('web_'))return;
  const creature=infected.has(model.name);
  const maps=new Map();
  for(const part of model.parts){
    if(part.joint==='eyes'||part.joint==='smile')continue;
    const layers=[];
    for(const {vertices:v,indices,finish:f} of part.batches){
      const guardian=f.face&&model.name==='web_ghoul';
      if((!guardian&&(!f.fuzz||f.face))||f.metallic>.15||f.texture===undefined||f.emissive.some(x=>x>0))continue;
      const h=guardian?.017:Math.max(.003,(f.fuzz-.15)/18);
      if(indices.length<420||h<.005)continue;
      if(!maps.has(f.texture)){
        const atlas=await textile(model.textures[f.texture],guardian);
        maps.set(f.texture,model.textures.push(atlas)-1);
      }
      for(const high of (creature?[false,true]:[false])){
        if(high&&indices.length<800)continue;
        const finish={texture:maps.get(f.texture),metallic:0,roughness:.93,sheen:[.09,.09,.09],
          sheenRoughness:.72,fuzz:.55,emissive:[0,0,0],doubleSided:false,face:false,cutoff:high?.665:.37};
        const vertices=v.slice();
        for(let i=0;i<v.length;i+=11){
          const x=v[i],y=v[i+1],z=v[i+2];
          const front=part.joint==='head'&&z>.21;
          const mask=front&&Math.abs(x)<.34&&Math.abs(y)<.29;
          const mouth=mask&&Math.abs(x)<.186&&y<-.085&&y>-.277;
          const l=h*(high?1.13:.59)*(mask?(guardian?.14:mouth?.06:.38):1);
          vertices[i]+=v[i+3]*l;
          vertices[i+1]=Math.max(-part.pivot[1],y+(v[i+4]-.21)*l);
          vertices[i+2]+=v[i+5]*l;
          for(let k=i+8;k<=i+10;k++)vertices[k]=Math.min(1,v[k]*(high?1.34:1.08));
        }
        // The guardian's features are painted onto the head itself. The moth
        // has a separate muzzle just above the face. Keep the core of each
        // applique clear at both grazing and straight-on camera angles.
        let triangles=indices;
        if(part.joint==='head'&&creature){
          triangles=[];
          for(let k=0;k<indices.length;k+=3){
            const i=indices[k],j=indices[k+1],m=indices[k+2];
            const mid=n=>(v[i*11+n]+v[j*11+n]+v[m*11+n])/3;
            const x=mid(0),y=mid(1);
            if(mid(2)>.25 && (guardian?
              (x/.308)**2+((y+.035)/.235)**2<1:
              (x/.176)**2+((y+.157)/.095)**2<1))continue;
            triangles.push(i,j,m);
          }
        }
        if(triangles.length)layers.push({finish,vertices,indices:triangles});
      }
    }
    part.batches.push(...layers);
  }
}
