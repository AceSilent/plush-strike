import {Box3,Ray,Vector3} from 'three';
import './markers.css';

// Only show connected teammates. Test the actual map solids, including
// the space below bridge decks, before projecting a badge above the doll.
export function teammateMarkers(hud){
  const tags=new Map(),solids=new WeakMap();
  const ray=new Ray(),point=new Vector3(),hit=new Vector3();
  const layer=document.createElement('div');
  const parcel=document.createElement('strong');
  parcel.hidden=true;
  layer.append(parcel);
  layer.className='teammates';
  layer.setAttribute('aria-hidden','true');
  hud.prepend(layer);
  function blocked(eye,p,arena){
    let boxes=solids.get(arena);
    if(!boxes){
      boxes=arena.blocks.map(b=>new Box3(
        new Vector3(b.x-b.w/2,b.bottom??0,b.z-b.d/2),
        new Vector3(b.x+b.w/2,b.h,b.z+b.d/2)));
      solids.set(arena,boxes);
    }
    const distance=point.set(p.x,p.y+1.35,p.z).distanceToSquared(eye);
    ray.origin.copy(eye);
    ray.direction.copy(point).sub(eye).normalize();
    return boxes.some(b=>ray.intersectBox(b,hit)&&eye.distanceToSquared(hit)<distance-.01);
  }
  return {
    update(camera,arena,members,watch,players,frame){
      const me=members[watch];
      const site=arena.drops[frame.incoming?.index??frame.drop];
      parcel.hidden=true;
      if(site&&me?.hp&&!me.infected&&frame.phase==='fight'){
        point.set(site.x,site.y+1.71,site.z).project(camera);
        const d=Math.hypot(me.x-site.x,me.y-site.y,me.z-site.z);
        if(d>=1.35&&Math.abs(point.z)<1&&Math.abs(point.x)<.87&&Math.abs(point.y)<.68){
          const label=frame.incoming?'补给降落　'+Math.ceil(frame.incoming.eta/60)+' s':'补给　'+Math.round(d)+' m';
          if(parcel.textContent!==label)parcel.textContent=label;
          parcel.hidden=false;
          const y=Math.max(.19,Math.min(.71,(1-point.y)*.5));
          parcel.style.transform='translate('+Math.round((1+point.x)*.5*innerWidth)+'px,'+
            Math.round(y*innerHeight-(Math.abs(point.x)<.16&&Math.abs(point.y)<.2?65:0))+'px) translate(-50%,-100%)';
        }
      }
      const seen=new Set();
      for(const peer of players){
        if(!peer.online||peer.id===watch)continue;
        const p=members[peer.id];
        if(!p?.hp||p.infected!==me?.infected)continue;
        point.set(p.x,p.y+(p.mother?2.38:1.99),p.z).project(camera);
        if(Math.abs(point.x)>.94||Math.abs(point.y)>.89||Math.abs(point.z)>1)continue;
        const x=(point.x+1)*.5*innerWidth, y=(1-point.y)*.5*innerHeight;
        if(blocked(camera.position,p,arena))continue;
        seen.add(peer.id);
        let tag=tags.get(peer.id);
        if(!tag){
          tag=document.createElement('span');
          layer.append(tag);
          tags.set(peer.id,tag);
        }
        if(tag.textContent!==peer.name)tag.textContent=peer.name;
        tag.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)';
      }
      for(const [id,tag] of tags)if(!seen.has(id)){tag.remove();tags.delete(id);}
    },
    dispose(){layer.remove();tags.clear();},
  };
}
