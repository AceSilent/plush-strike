import type {Flight} from './stair-view.ts';
import type {Put} from './presentation.ts';

export type Spot={x:number;y:number;z:number};
export type Block={x:number;z:number;w:number;d:number;h:number;bottom?:number};
export type Arena={
  name:string; blocks:Block[]; flights?:Flight[]; spawns:Spot[]; holds:Spot[]; drops:Spot[];
  /** Large maps list their holds district by district, this many in each. The
   *  computer players man one district per round and fall back within it. */
  district?:number;
  draw:(put:Put)=>void; daylight:number[]; sconces?:number[]; halfExtent?:number;
};
export type Walker=Spot & {vy:number; grounded:boolean};
export const radius=.32, height=1.68, stepHeight=.321;
const pitch=.5, defaultHalfExtent=18;
const overlap=(b:Block,x:number,z:number,r=radius)=>
  Math.abs(x-b.x)<b.w*.5+r-1e-7 && Math.abs(z-b.z)<b.d*.5+r-1e-7;
export const dist2=(a:Spot,b:Spot)=>(a.x-b.x)**2+(a.z-b.z)**2;
type Node=Spot & {id:number; edges:number[]; leaps?:number[]};

// Block tops, not a second hand-authored walk mesh, define the graph. Each
// cell can hold more than one storey. Static acceleration data has no clock.
export class Field {
  readonly nodes:Node[]=[];
  readonly halfExtent:number;
  private readonly cells:number;
  private readonly limit:number;
  private cell(x:number){return Math.floor((x+this.halfExtent)/pitch);}
  private bins:Block[][]=[];
  private layers:number[][]=[];
  private walkable=new Set<number>();
  private first:Int32Array;
  private links:Int32Array;
  private parents:Int32Array;
  private queue:Int32Array;
  constructor(readonly arena:Arena){
    const half=this.halfExtent=arena.halfExtent??defaultHalfExtent;
    if(!Number.isInteger(half/pitch)||half<2||half>128)throw new RangeError('Arena extent must align to the half-metre grid');
    const cells=this.cells=2*half/pitch,limit=this.limit=half-radius;
    // Visit each block's own cells. Every bin keeps the authored block order.
    const reach=radius+.251,near=(v:number)=>Math.min(cells-1,Math.max(0,Math.floor((v+half)/pitch)));
    this.bins=Array.from({length:cells*cells},()=>[]);
    for(const b of arena.blocks){
      const x1=near(b.x+b.w*.5+reach),z1=near(b.z+b.d*.5+reach);
      for(let z=near(b.z-b.d*.5-reach);z<=z1;z++)for(let x=near(b.x-b.w*.5-reach);x<=x1;x++)
        if(overlap(b,(x+.5)*pitch-half,(z+.5)*pitch-half,reach))this.bins[x+z*cells]!.push(b);
    }
    for(let z=0;z<cells;z++) for(let x=0;x<cells;x++){
      const px=(x+.5)*pitch-half,pz=(z+.5)*pitch-half;
      const around=this.bins[x+z*cells]!;
      const ids:number[]=[];
      this.layers.push(ids);
      if(Math.abs(px)>limit || Math.abs(pz)>limit)continue;
      const column=around.filter(b=>overlap(b,px,pz));
      for(const y of new Set([0,...column.map(b=>b.h)])){
        if(column.some(b=>b.h>y+.001 && (b.bottom??0)<y+height))continue;
        const id=this.nodes.length;
        this.nodes.push({x:px,y,z:pz,id,edges:[]});ids.push(id);
      }
    }
    for(const n of this.nodes){
      const index=this.cell(n.x)+cells*this.cell(n.z);
      for(const k of [1,-1,cells,-cells]){
        for(const id of this.layers[index+k]!){
          const m=this.nodes[id]!;
          // Two adjacent high cells can straddle a slot wide enough to fall
          // through. An edge can drop off a ledge but never through its deck.
          if(m.y-n.y>stepHeight || n.y-m.y>4.8)continue;
          const hi=Math.max(m.y,n.y);
          const mid=this.floor((m.x+n.x)/2,(m.z+n.z)/2,hi+.001);
          if(mid<Math.min(m.y,n.y)-.00001 || this.floor(m.x,m.z,hi+.001)!==m.y)continue;
          n.edges.push(id);
        }
      }
    }
    // The search walks these flat copies of the edges in the same order.
    this.first=new Int32Array(this.nodes.length+1);
    for(const n of this.nodes)this.first[n.id+1]=this.first[n.id]!+n.edges.length;
    this.links=new Int32Array(this.first[this.nodes.length]!);
    for(const n of this.nodes)this.links.set(n.edges,this.first[n.id]!);
    this.parents=new Int32Array(this.nodes.length);
    this.queue=new Int32Array(this.nodes.length);
    // Optional links only enter isolated stepping stones. This keeps the
    // normal routes on the stairs and gives a pursuer a way onto a perch.
    const start=arena.spawns[0]?this.node(arena.spawns[0]):-1;
    if(start<0)return;
    this.walkable.add(start);
    for(const id of this.walkable)for(const adj of this.nodes[id]!.edges)this.walkable.add(adj);
    for(const n of this.nodes){
      if(this.walkable.has(n.id))continue;
      const index=this.cell(n.x)+cells*this.cell(n.z);
      for(const delta of [1,-1,cells,-cells]){
        for(let step=1;step<=4;step++){
          const layers=this.layers[index+delta*step];
          if(!layers?.length)break;
          const takeoff=this.nodes[layers[layers.length-1]!]!;
          if(takeoff.y<n.y-1.5)continue;
          if(takeoff.y<=n.y+1.5 && !takeoff.edges.includes(n.id)){
            (takeoff.leaps??=[]).push(n.id);
          }
          break;
        }
      }
    }
  }
  private column(x:number,z:number){return this.bins[this.cell(x)+this.cells*this.cell(z)]!;}
  floor(x:number,z:number,y:number){
    if(Math.abs(x)>this.limit+.00001||Math.abs(z)>this.limit+.00001)return -1;
    let ground=0;
    for(const b of this.column(x,z)){
      if((b.bottom??0)>=y+height || !overlap(b,x,z))continue;
      if(b.h>y+.00001)return -1;
      if(b.h>ground)ground=b.h;
    }
    return ground;
  }
  // A clear eye line can still cross a gap or run under the target deck.
  // Check each axis in the same order as move() before cutting a corner.
  canWalk(a:Spot,b:Spot){
    const dx=b.x-a.x,dz=b.z-a.z;
    const count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*12));
    let y=a.y,z=a.z;
    for(let i=1;i<=count;i++){
      const x=a.x+dx*i/count;
      const mid=this.floor(x,z,y+stepHeight);
      if(mid<0||mid<y-stepHeight)return false;
      z=a.z+dz*i/count;
      y=this.floor(x,z,mid+stepHeight);
      if(y<0||y<mid-stepHeight)return false;
    }
    return Math.abs(y-b.y)<.001;
  }
  move(p:Walker,dx:number,dz:number,jump=false,inverted=false){
    if(jump && p.grounded){p.vy=inverted?9.2:8.12;p.grounded=false;}
    const axis=(x:number,z:number)=>{
      const top=this.floor(x,z,p.y+(p.grounded?stepHeight:.005));
      if(top<0)return;
      p.x=x;p.z=z;
      if(top>p.y || (p.grounded && top>=p.y-stepHeight))p.y=top;
    };
    axis(Math.min(this.limit,Math.max(-this.limit,p.x+dx)),p.z);
    axis(p.x,Math.min(this.limit,Math.max(-this.limit,p.z+dz)));
    const next=p.y+p.vy/60-13/3600;
    let y=Math.max(0,next);
    p.vy-=26/60;
    for(const b of this.column(p.x,p.z)){
      if(!overlap(b,p.x,p.z))continue;
      if(b.h<=p.y+.00001 && b.h>y)y=b.h;
      const ceiling=(b.bottom??0)-height;
      if(ceiling>=p.y-.00001 && ceiling<y){y=ceiling;p.vy=0;}
    }
    p.grounded=y>next || (y===0 && p.vy<0);
    if(p.grounded)p.vy=0;
    p.y=y;
  }
  // Parametric segment against the very solids used by movement. Never
  // test cosmetic trim, character meshes or the lab's hidden furniture.
  clip(a:Spot,d:Spot,max=1,pad=0){
    return clipBlocks(this.arena.blocks,a,d,max,pad,this.halfExtent);
  }
  node(a:Spot){
    let best=-1,dist=Infinity;
    const i=this.cell(a.x),j=this.cell(a.z),cells=this.cells;
    for(let z=Math.max(0,j-2);z<=Math.min(cells-1,j+2);z++)
      for(let x=Math.max(0,i-2);x<=Math.min(cells-1,i+2);x++){
        for(const id of this.layers[x+z*cells]!){
          const n=this.nodes[id]!,cost=dist2(n,a)+(a.y-n.y)**2*1.3;
          if(cost<dist){dist=cost;best=id;}
        }
      }
    return best;
  }
  leap(a:Spot,id:number){
    return !this.walkable.has(id)&&!!this.nodes[this.node(a)]?.leaps?.includes(id);
  }
  // Shortest route with deterministic neighbour ordering. Stop at the
  // nearest reachable edge when there is no path to the requested layer.
  path(a:Spot,b:Spot,canLeap=false){
    const start=this.node(a),goal=this.node(b);
    if(start<0||goal<0)return [];
    const jumps=canLeap&&!this.walkable.has(goal);
    const {first,links,parents,queue}=this;
    parents.fill(-1);
    parents[start]=start;queue[0]=start;
    let count=1,near=-1;
    for(let i=0;i<count;i++){
      const id=queue[i]!;
      if(id===goal){near=id;break;}
      for(let k=first[id]!,end=first[id+1]!;k<end;k++){
        const adj=links[k]!;
        if(parents[adj]===-1){parents[adj]=id;queue[count++]=adj;}
      }
      const leaps=jumps?this.nodes[id]!.leaps:undefined;
      if(leaps)for(const adj of leaps)if(parents[adj]===-1){
        parents[adj]=id;queue[count++]=adj;
      }
    }
    if(near<0){
      let best=Infinity;
      for(let i=0;i<count;i++){
        const n=this.nodes[queue[i]!]!,cost=dist2(n,b)+(b.y-n.y)**2;
        if(cost<best){best=cost;near=n.id;}
      }
    }
    const route:number[]=[];
    for(let i=near;i!==start;i=parents[i]!)route.push(i);
    return route.reverse();
  }
}
const fields=new WeakMap<Arena,Field>();
// The visual actors also use these board, wall and floor intersections.
export function clipBlocks(blocks:readonly Block[],a:Spot,d:Spot,max=1,pad=0,halfExtent=defaultHalfExtent){
  let t=max;
  if(d.y<0)t=Math.min(t,(pad-a.y)/d.y);
  if(d.x)t=Math.min(t,((d.x>0?1:-1)*(halfExtent-pad)-a.x)/d.x);
  if(d.z)t=Math.min(t,((d.z>0?1:-1)*(halfExtent-pad)-a.z)/d.z);
  for(const b of blocks){
    const ax=b.x-a.x,az=b.z-a.z,hx=b.w*.5+pad,hz=b.d*.5+pad;
    if(Math.abs(ax)>hx+Math.abs(d.x)*t||Math.abs(az)>hz+Math.abs(d.z)*t)continue;
    const ay=(b.bottom??0)-pad-a.y,by=b.h+pad-a.y;
    if((ay>0 && d.y*t<ay)||(by<0 && d.y*t>by))continue;
    const p=d.x||1e-12,q=d.z||1e-12,r=d.y||1e-12;
    const x1=(ax-hx)/p,x2=(ax+hx)/p,z1=(az-hz)/q,z2=(az+hz)/q,y1=ay/r,y2=by/r;
    const lo=Math.max(0,Math.min(x1,x2),Math.min(z1,z2),Math.min(y1,y2));
    if(lo<=Math.min(t,Math.max(x1,x2),Math.max(z1,z2),Math.max(y1,y2)))t=lo;
  }
  return Math.max(0,t);
}

export function fieldFor(arena:Arena){
  let f=fields.get(arena);
  if(!f){f=new Field(arena);fields.set(arena,f);}
  return f;
}
