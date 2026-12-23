import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Vite resolves the hashed paths at build time. Do not fetch the entire
// collection when somebody only wants to preview one character.
const files=import.meta.glob('../assets/portrait-cast/*.glb',{query:'?url',import:'default',eager:true});
const joints=['body','head','leftArm','rightArm','leftLeg','rightLeg'];
export function portraitLibrary(own) {
  const loader=new GLTFLoader(), cache=new Map(), bitmaps=new Set();
  let closed=false;
  async function load(key,url){
    try {
      const {scene}=await loader.loadAsync(url);
      let textured=false;
      scene.traverse(node=>{
        if(!node.isMesh)return;
        node.castShadow=node.receiveShadow=true;
        const tex=node.material.map;
        if(closed){
          tex?.image?.close?.();
          tex?.dispose();
          node.material.dispose();
          node.geometry.dispose();
        }else if(tex?.image){
          textured=true;
          tex.anisotropy=4;
          bitmaps.add(tex.image);
        }
      });
      if(closed)return;
      own(scene);
      if(!textured||joints.some(name=>!scene.getObjectByName(name)))throw Error('角色贴图或关节不完整');
      cache.set(key,scene);
    }catch(err){
      console.warn('角色载入失败',key,err);
      if(!closed)cache.set(key,false);
    }
  }
  return {
    request(key){
      if(!cache.has(key)){
        const url=files['../assets/portrait-cast/'+key+'.glb'];
        cache.set(key,url?null:false);
        if(url)void load(key,url);
      }
      return cache.get(key);
    },
    dispose(){
      closed=true;
      for(const bitmap of bitmaps)bitmap.close?.();
      bitmaps.clear();
      cache.clear();
    },
  };
}
