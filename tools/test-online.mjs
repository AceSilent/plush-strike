// Run from the packaged Online directory. Use a private loopback server and
// the same JSON protocol as a browser, including reconnects on new sockets.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import WebSocket from 'ws';
import {decodeMessage,encodeFrame,practiceSkins} from '../online/frames.mjs';
import {looks,names,validSkin,skinOrDefault,wireSkin,useStudy,lookOf,bioLooks,bioNames,validBio,bioOrDefault} from '../online/roster.mjs';

const host='127.0.0.1';
async function freePort(){
  const probe=createServer();
  probe.listen(0,host);
  await once(probe,'listening');
  const {port}=probe.address();
  await new Promise((resolve,reject)=>probe.close(err=>err?reject(err):resolve()));
  return port;
}
const port=await freePort();
const origin='http://'+host+':'+port;
const clients=new Set();
const server=spawn(process.execPath,['rooms.cjs','--host',host,'--port',String(port)],
  {stdio:['ignore','pipe','pipe'],windowsHide:true});
const stopped=new Promise(resolve=>server.once('close',resolve));
let output='',errors='';
server.stderr.on('data',data=>{errors+=data;});
async function ready(){
  const started=new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.stdout.on('data',data=>{
      output+=data;
      if(output.includes('Echo rooms ready'))resolve();
    });
    stopped.then(()=>reject(new Error('Server stopped during initialization '+errors)));
  });
  let timer;
  try{
    await Promise.race([started,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Server startup timeout '+output+errors)),30000);
    })]);
  }finally{clearTimeout(timer);}
}
async function connect(){
  const socket=new WebSocket('ws://'+host+':'+port+'/play',{origin});
  clients.add(socket);
  const messages=[];
  const waiting=new Set();
  let closed;
  socket.on('message',data=>{
    const message=decodeMessage(data.toString());
    for(const waiter of waiting)if(waiter.matches(message)){
      waiter.finish(message);
      return;
    }
    messages.push(message);
  });
  socket.on('error',err=>{closed=err;});
  socket.on('close',code=>{
    clients.delete(socket);
    closed??=new Error('Socket closed '+code);
    for(const waiter of waiting)waiter.finish(null,closed);
  });
  const send=p=>socket.send(JSON.stringify(p));
  const next=(type,test=()=>true)=>{
    const matches=p=>p.type===type&&test(p);
    const i=messages.findIndex(matches);
    if(i>=0)return Promise.resolve(messages.splice(i,1)[0]);
    if(closed)return Promise.reject(closed);
    return new Promise((resolve,reject)=>{
      const waiter={matches,finish(message,err){
        clearTimeout(timer);
        waiting.delete(waiter);
        if(err)reject(err);else resolve(message);
      }};
      const timer=setTimeout(()=>waiter.finish(null,new Error('Timeout waiting for '+type+' '+errors)),6000);
      waiting.add(waiter);
    });
  };
  await next('welcome');
  return {
    socket,send,next,
    async enter(payload){
      send(payload);
      const s=await next('seat');
      assert.match(s.code,/^[A-Z2-9]{6}$/);
      assert.ok(s.id>=0&&s.id<12&&s.token.length>=32);
      return s;
    },
    async reject(payload){
      send(payload);
      const err=await next('error');
      assert.ok(err.message);
      return err.message;
    },
    async leave(){send({type:'leave'});await next('left');},
  };
}

// Optional wall-clock soak on an isolated copy of the actual room server.
// Seeds come from the room host. Only assert invariants shared by all seeds.
async function watchOutbreak(stage){
  const [a,b]=await Promise.all([connect(),connect()]);
  const host=await a.enter({type:'create',name:'甲',skin:6,stage});
  await b.enter({type:'join',code:host.code,name:'乙',skin:8});
  b.send({type:'ready',ready:true});
  await a.next('room',r=>r.players.length===2&&r.players.every(p=>p.ready));
  a.send({type:'start'});
  const growth=new Set(),drops=new Set(),evolved=new Set();
  for(let tick=3;tick<=2400;tick+=3){
    const [hostFrame,guestFrame]=await Promise.all([a.next('frame'),b.next('frame')]);
    const {frame}=hostFrame;
    assert.deepEqual(frame,guestFrame.frame);
    assert.equal(frame.stage,stage);
    assert.equal(frame.tick,tick);
    if(tick===1200)assert.equal(frame.members.filter(p=>p.mother).length,2);
    assert.equal(new Set(frame.stars.map(s=>s.owner)).size,frame.stars.length);
    for(const s of frame.stars){
      assert.equal(frame.members[s.owner].hp,0);
      assert.ok(s.life>0&&s.life<=720);
      drops.add(s.owner);
    }
    for(const p of frame.members){
      assert.ok(Number.isInteger(p.growth)&&p.growth>=0&&p.growth<=2);
      if(p.growth){
        assert.ok(p.infected&&!p.mother);
        growth.add(p.id);
        if(p.growth===2){evolved.add(p.id);assert.equal(p.maxHp,3000);}
      }
    }
  }
  console.log('Stage',stage,'800 identical frame pairs, distinct drops / growing / evolved',drops.size,growth.size,evolved.size);
  await b.leave();await a.leave();
  a.socket.close();b.socket.close();
}

async function checkWardrobe(){
  assert.deepEqual(looks,['yun','fox_gr','fox_bl','rose','zero','swat','omoh']);
  assert.deepEqual(names,['云悠悠','灵狐者·深蓝','灵狐者·金色','夜玫瑰','零','斯沃特','奥摩']);
  for(const [skin,key] of looks.entries()){
    assert.equal(validSkin(skin),true);
    assert.equal(lookOf({skin,id:1},[{id:1,online:false}]),key);
    assert.equal(lookOf({skin:0,id:skin+7}),key);
  }
  assert.deepEqual([0,1,2].map(id=>lookOf({id,infected:true})),['red','nurse','nurse_b']);
  assert.deepEqual([0,1].map(id=>lookOf({id,mother:true,infected:true})),['titan','titan_b']);
  assert.deepEqual(bioLooks,['titan','titan_b','red','nurse','nurse_b']);
  assert.equal(new Set(bioNames).size,bioLooks.length);
  for(const [bio,key] of bioLooks.entries()){
    const seats=[{id:4,bio,online:false}];
    assert.ok(validBio(bio));
    assert.equal(lookOf({id:4,skin:3},seats),'rose');
    assert.equal(lookOf({id:-7,infected:true,bio}),key);
    for(const mother of [false,true])assert.equal(lookOf({id:4,infected:true,mother},seats),key);
  }
  assert.equal(validSkin(0),true);
  const player={skin:0,id:9},reserved=[{id:player.id,online:false}];
  assert.equal(useStudy(player,reserved),true);
  assert.equal(useStudy({...player,infected:true},reserved),false);
  assert.equal(useStudy({...player,mother:true},reserved),false);
  for(const [id,skin] of practiceSkins.entries())assert.equal(useStudy({skin,id},[]),false);
  assert.equal(new Set(looks).size,names.length);
  assert.equal(new Set(names).size,looks.length);
  const [host,friend]=await Promise.all([connect(),connect()]);
  const a=await host.enter({type:'create',name:'海岸',skin:4,bio:3,stage:2});
  friend.send({type:'preview',code:a.code});
  assert.deepEqual((await friend.next('preview')).invitation,{stage:2,count:1,running:false});
  const b=await friend.enter({type:'join',code:a.code,name:'山谷',skin:8,bio:0});
  const lobby=await host.next('room',r=>r.players.length===2);
  assert.deepEqual(lobby.players.map(p=>p.skin),[4,8]);
  assert.deepEqual(lobby.players.map(p=>p.bio),[3,0]);
  assert.equal(lobby.stage,2);
  host.send({type:'select',stage:0});
  await friend.next('room',r=>r.stage===0);
  host.send({type:'select',stage:2});
  await host.next('room',r=>r.players.length===2&&r.stage===2);
  host.send({type:'select',stage:3});
  await friend.next('room',r=>r.stage===3);
  host.send({type:'select',stage:1});
  await friend.next('room',r=>r.stage===1);
  // Every previous room ID still round-trips, but a fresh selection is
  // restricted to the single available appearance.
  for(let skin=7;skin<=8;skin++){
    assert.equal(lookOf({skin,id:player.id},reserved),'yun');
    assert.equal(wireSkin(skin),skin);
    assert.equal(useStudy({...player,skin},reserved),false);
    assert.equal(validSkin(skin),false);
    assert.equal(skinOrDefault(skin),0);
    assert.equal(await friend.reject({type:'skin',skin}),'该外观已下架');
  }
  for(const skin of [-1,9,4.5,'5',null]){
    assert.equal(wireSkin(skin),0);
    assert.equal(validSkin(skin),false);
    assert.equal(skinOrDefault(skin),0);
    await friend.reject({type:'skin',skin});
  }
  for(const bio of [-1,5,1.5,'3',null]){
    assert.equal(validBio(bio),false);
    assert.equal(bioOrDefault(bio),0);
    await friend.reject({type:'bio',bio});
  }
  friend.send({type:'bio',bio:4});
  await host.next('room',r=>r.players.some(p=>p.id===b.id&&p.bio===4));
  const current=await connect();
  const c=await current.enter({type:'join',code:a.code,name:'试装',skin:5});
  await host.next('room',r=>r.players.some(p=>p.id===c.id&&p.skin===5));
  current.send({type:'skin',skin:0});
  for(const client of [host,friend,current]){
    await client.next('room',r=>r.players.some(p=>p.id===c.id&&p.skin===0));
  }
  await current.leave();
  host.send({type:'start'});
  const seen=await host.next('frame');
  assert.deepEqual(seen.frame.members.slice(0,2).map(p=>p.skin),[4,8]);
  await friend.reject({type:'skin',skin:0});
  await friend.reject({type:'bio',bio:2});
  friend.socket.close();
  await host.next('room',r=>r.players.some(p=>p.id===b.id&&!p.online&&p.skin===8));
  // A stale local preference must not replace the room's saved choice.
  const back=await connect();
  const resumed=await back.enter({type:'resume',code:a.code,token:b.token,skin:1,bio:1});
  assert.equal(resumed.id,b.id);
  const room=await back.next('room');
  assert.deepEqual(room.players.map(p=>p.skin),[4,8]);
  assert.deepEqual(room.players.map(p=>p.bio),[3,4]);
  assert.equal((await back.next('frame')).frame.members[b.id].skin,8);
  await back.leave();
  await host.leave();
}

try{
  await ready();
  if(process.argv.includes('--outbreak'))await Promise.all([0,1,2,3].map(watchOutbreak));
  const village=await connect();
  await village.enter({type:'create',name:'街巷',stage:3});
  assert.equal((await village.next('room')).stage,3);
  village.send({type:'select',stage:5});
  village.send({type:'start'});
  const opening=await village.next('frame');
  assert.equal(opening.frame.stage,3);
  assert.equal(opening.frame.members.length,12);
  await village.leave();
  village.socket.close();
  await checkWardrobe();
  const [owner,guest,other,probe]=await Promise.all(Array.from({length:4},()=>connect()));
  const a=await owner.enter({type:'create',stage:0,name:'Owner',skin:1});
  guest.send({type:'preview',code:a.code});
  assert.deepEqual((await guest.next('preview')).invitation,{stage:0,count:1,running:false});
  const b=await guest.enter({type:'join',code:a.code.toLowerCase(),name:'Guest',skin:2});
  const separate=await other.enter({type:'create',stage:0,name:'Independent'});
  assert.notEqual(a.code,separate.code);
  assert.deepEqual([a.id,b.id,separate.id],[0,1,0]);
  const lobby=await owner.next('room',r=>r.players.length===2);
  assert.equal(lobby.host,a.id);
  assert.ok(lobby.players.every(p=>!('token' in p)));
  await guest.reject({type:'select',stage:1});
  await guest.reject({type:'start'});
  guest.send({type:'ready',ready:true});
  const waiting=await owner.next('room',r=>r.players.length===2&&r.players.every(p=>p.ready));
  assert.equal(waiting.stage,0);
  assert.equal(waiting.running,false);
  owner.send({type:'select',stage:1});
  await guest.next('room',r=>r.stage===1);
  owner.send({type:'start'});
  other.send({type:'start'});
  const {serial}=await owner.next('room',r=>r.running);
  const first=await owner.next('frame');
  assert.equal(first.frame.stage,1);
  assert.equal(first.frame.members.length,12);
    assert.deepEqual(first.frame.members.map(p=>p.skin),[1,2,...practiceSkins.slice(2)]);
    for(const posts of [4,5])for(let post=0;post<posts;post++){
      const squad=practiceSkins.filter((_,i)=>i%posts===post);
      assert.equal(new Set(squad).size,squad.length);
    }
  assert.ok(owner.socket.extensions.includes('permessage-deflate'));
  const encoded=JSON.stringify({...first,frame:encodeFrame(first.frame)});
  assert.deepEqual(decodeMessage(encoded),first);
  assert.ok(Buffer.byteLength(encoded)<.55*Buffer.byteLength(JSON.stringify(first)));
  console.log('Room snapshot bytes before WebSocket compression',Buffer.byteLength(JSON.stringify(first)),'->',Buffer.byteLength(encoded));
  assert.equal(first.serial,serial);
  const isolated=await other.next('frame');
  assert.equal(isolated.frame.stage,0);
  assert.equal(isolated.frame.members[0].name,'Independent');
  assert.ok(!isolated.frame.members.some(p=>p.name==='Guest'));
  await owner.reject({type:'select',stage:0});
  await owner.reject({type:'start'});

  // Compare exactly the same authoritative tick across two clients.
  owner.send({type:'input',serial,seq:1,x:1,keys:{slot2:true}});
  guest.send({type:'input',serial,seq:1,z:-1,keys:{focus:true}});
  const moved=await guest.next('frame',p=>p.ack===1);
  const shared=await owner.next('frame',p=>p.ack===1&&p.frame.tick>moved.frame.tick);
  const peer=await guest.next('frame',p=>p.frame.tick===shared.frame.tick);
  assert.deepEqual(peer.frame,shared.frame);
  assert.equal(shared.frame.tick%3,0);
  assert.equal(shared.personal.watch,a.id);
  assert.equal(peer.personal.watch,b.id);
  assert.equal(shared.personal.slot,1);
  assert.equal(peer.personal.slot,0);
  assert.equal(peer.personal.focus,true);
  assert.equal(shared.personal.focus,false);
  const [p,q]=shared.frame.members;
  assert.ok(p.x>first.frame.members[0].x&&q.z<first.frame.members[1].z);
  assert.equal(p.z,first.frame.members[0].z);
  assert.equal(q.x,first.frame.members[1].x);
  assert.deepEqual([p.skin,q.skin],[1,2]);

  // Invalid axes become neutral. Stale acknowledgements and other game
  // serials cannot override the latest accepted input.
  owner.send({type:'input',serial,seq:2,x:'oops',z:{},dx:null,dy:[],keys:{camera:'yes'}});
  owner.send({type:'input',serial,seq:1,x:-1,keys:{camera:true}});
  owner.send({type:'input',serial,seq:2.5,z:1});
  owner.send({type:'input',serial:serial+1,seq:3,keys:{camera:true}});
  owner.send(null);
  owner.send([]);
  const neutral=await owner.next('frame',m=>m.frame.tick>shared.frame.tick&&m.ack>=2);
  const after=await owner.next('frame',m=>m.frame.tick>=neutral.frame.tick+6);
  assert.equal(after.ack,2);
  assert.ok(after.personal.first);
  assert.equal(after.frame.members[0].speed,0);
  assert.equal(after.frame.members[0].x,neutral.frame.members[0].x);
  assert.equal(after.frame.stage,1);
  const bad=await connect();
  const closing=once(bad.socket,'close');
  bad.socket.send('{');
  assert.equal((await closing)[0],1007);

  const late=await connect();
  const c=await late.enter({type:'join',code:a.code,name:'Late'});
  const live=await late.next('frame');
  assert.equal(live.serial,serial);
  assert.equal(live.personal.watch,c.id);
  assert.ok(live.frame.tick>after.frame.tick);
  assert.equal(live.frame.members[c.id].name,'Late');
  guest.socket.close();
  await owner.next('room',r=>r.players.some(p=>p.id===b.id&&!p.online));
  await probe.reject({type:'resume',code:a.code,token:separate.token});
  const resumed=await connect();
  const same=await resumed.enter({type:'resume',code:a.code,token:b.token});
  assert.equal(same.id,b.id);
  const resumedFrame=await resumed.next('frame');
  assert.equal(resumedFrame.serial,serial);
  assert.equal(resumedFrame.ack,0);
  assert.equal(resumedFrame.personal.watch,b.id);
  assert.equal(resumedFrame.frame.members[b.id].name,'Guest');
  assert.ok(resumedFrame.frame.tick>live.frame.tick);

  const extra=await Promise.all(Array.from({length:9},async(_,i)=>{
    const conn=await connect();
    const seat=await conn.enter({type:'join',code:a.code,name:'Extra'+i,skin:i});
    const state=await conn.next('frame');
    assert.equal(state.personal.watch,seat.id);
    assert.equal(state.frame.members[seat.id].skin,i);
    return conn;
  }));
  const full=await owner.next('room',r=>r.players.length===12);
  assert.equal(new Set(full.players.map(p=>p.id)).size,12);
  assert.ok(full.players.every(p=>p.online));
  await probe.reject({type:'join',code:a.code});
  await owner.leave();
  const migrated=await resumed.next('room',r=>r.host===b.id&&r.players.length===11);
  assert.ok(migrated.running);
  await Promise.all([resumed,late,...extra].map(c=>c.leave()));
  await probe.reject({type:'join',code:a.code});
  await probe.reject({type:'resume',code:a.code,token:b.token});
  const unaffected=await other.next('frame',p=>p.frame.tick>isolated.frame.tick);
  assert.equal(unaffected.frame.stage,0);
  await other.leave();
  await probe.reject({type:'join',code:separate.code});
  assert.equal(errors,'');
  console.log('Online rooms passed: 12 seats, shared ticks, movement, isolation, permissions, reconnect and teardown.');
}finally{
  for(const socket of clients)socket.terminate();
  if(server.exitCode===null&&server.signalCode===null)server.kill();
  const force=setTimeout(()=>server.kill('SIGKILL'),3000);
  try{await stopped;}finally{clearTimeout(force);}
}
