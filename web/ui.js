import {lastStand} from '../echo/last-stand.ts'
import {standings} from '../echo/standings.ts'
import {names as skins,skinOrDefault,bioNames,validBio} from '../online/roster.mjs'
export const locations = ['日轮古庭', '月岭庄园', '雾铃街', '寂静村', '风车港']
import {racks,swapTicks,weapons} from '../echo/equipment.ts'
const controls = [
  ['移动', 'W A S D'], ['跳跃 / 冲刺', '空格 / Shift'], ['攻击 / 观战切换', '鼠标左键'],
  ['切换瞄准', '鼠标右键 / E'], ['切换装备', '1 – 6 / 滚轮 / Q'], ['更换型号', 'G'], ['换弹', 'R'],
  ['切换视角', 'V'], ['切换声音', 'M'], ['查看记分板', '按住 Tab'], ['打开菜单 / 邀请好友', 'Esc']
]
const paths = {
  star:'M12 2 15.2 8.5 22.4 9.6 17.2 14.6 18.4 21.7 12 18.3 5.6 21.7 6.8 14.6 1.6 9.6 8.8 8.5Z',
  help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.3',
  screen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  team:'M10 12a4 4 0 1 0-.01 0M2 20q1-6 8-6t8 6M16 5q6 3 1 6m1 4q4 1 4 5',
  plus:'M12 5v14M5 12h14', arrow:'M3 12h18m-7-7 7 7-7 7',
  back:'M21 12H3m7 7-7-7 7-7', hash:'M9 3 5 21M18 3l-4 18M3 9h18M2 15h18',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  link:'M10 6l2-2a6 6 0 0 1 8 8l-3 3a6 6 0 0 1-8 0m5 3-2 2a6 6 0 0 1-8-8l3-3a6 6 0 0 1 8 0',
  keys:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
  map:'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zm7-2v15m6 3V6',
  shield:'M12 2l9 4q0 11-9 16Q3 17 3 6zM8 11l3 3 5-5',
  claw:'M5 21 4 9l3-5 1 7 3-9 2 10 5-9-1 10 5-2-5 10z',
  exit:'M11 4H4v16h7m-2-8h12m-5-5 5 5-5 5', close:'M5 5l14 14m0-14L5 19'
}

const day = '<rect width="176" height="94" fill="#ffba71"/><circle cx="111" cy="31" r="22" fill="#fff0b0"/>'+
  '<path fill="#d87a50" d="M0 61 55 21 97 50 121 36 176 56V94H0Z"/><path fill="#f2a456" d="M0 61 55 21 40 60 121 36 107 69Z"/>'+
  '<path fill="#aa5040" d="M0 55H176V94H0Z"/><path fill="#ef9f54" d="M26 80V33H79V80H70V56A17 17 0 1 0 36 56V80Z"/>'+
  '<path fill="#ffda87" d="M21 31H84V36H21ZM34 24H71V29H34ZM0 52H27V55H0ZM78 52H176V55H78Z"/>'+
  '<path fill="#88413c" d="M19 33H85V41H19ZM0 61H176V64H0Z"/><path fill="#73363b" d="M125 94 134 33Q109 52 115 47L126 33 108 33Q114 26 130 29Q117 14 117 14Q133 17 135 26Q143 10 153 15L142 27Q159 20 165 28L146 31Q162 35 159 46L139 35 137 94ZM91 76 95 34 100 27 105 34 110 76Z"/>'
const night = '<rect width="176" height="94" fill="#525385"/><circle cx="46" cy="32" r="22" fill="#ffecba"/>'+
  '<path fill="#8f78a4" d="M0 53 40 37 77 47 128 23 176 51V94H0Z"/>'+
  '<path fill="#45395e" d="M48 79V50L63 40H116L143 53V80Z"/><path fill="#29304c" d="M34 55 60 32H125L145 55Z"/>'+
  '<path fill="#362945" d="M61 77V33L74 8 87 33V80H102V43L111 22 122 43V79Z"/>'+
  '<path fill="#ffbf6b" d="M67 38h5v9h-5zm9 0h5v9h-5zm32 6h6v9h-6zM52 58h6v9h-6zm15 0h6v9h-6zm11 0h6v9h-6zm14 0h6v9h-6zm15 0h6v9h-6zm24 0h6v9h-6z"/>'+
  '<path fill="#1a213d" d="M0 62 21 9 35 56H30L41 74 151 61 161 12 176 58H173L178 69V94H0ZM130 74l12-45 15 45Z"/>'+
  '<path stroke="#ffdf99" fill="none" stroke-dasharray="2 6" stroke-linecap="round" stroke-width="2" d="M20 43Q46 71 80 50Q121 65 152 44"/>'

const street = '<rect width="176" height="94" fill="#325074"/><circle cx="103" cy="24" r="15" fill="#b5ecd9"/>'+
  '<path fill="#508994" d="M0 75V40H58V23H74V34H93V42H119V20H140V36H176V94H0Z"/>'+
  '<path fill="#22415a" d="M0 20H24V8H47V27H56V94H0ZM118 94V34H139V19H151V9H176V94Z"/>'+
  '<path fill="#152e44" d="M0 94V49H34V39H63V51H79V68H103V48H116V41H155V36H176V94Z"/>'+
  '<path fill="#5ac3b9" d="M0 18H21V6H50V10H25V22H0ZM25 36H67V40H25ZM100 46H124V49H100ZM124 32H145V36H124ZM144 17H176V21H144Z"/>'+
  '<path fill="#ffbc69" d="M9 28H15V37H9ZM31 16H37V26H31ZM42 16H46V26H42ZM50 45H56V52H50ZM110 55H115V63H110ZM133 40H138V49H133ZM155 25H162V32H155Z"/>'+
  '<path fill="#39747d" d="M63 94L92 65H102L129 94Z"/><path fill="none" stroke="#95d8c6" stroke-width="2" d="M63 51H81V56H86V60H91V65H104"/>'+
  '<path fill="none" stroke="#24314a" stroke-width="2" d="M30 6Q76 45 145 18"/><path fill="none" stroke="#ffb376" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14" d="M51 23Q90 40 137 25"/>'
// Flat roofs, the stair descending from the central block and the pink sign.
const village = '<rect width="176" height="94" fill="#0e1936"/>'+
  '<path fill="#24385c" d="M0 35 37 21 85 24 106 10 154 26 169 21 176 22V94H0Z"/>'+
  '<path fill="#385680" d="M0 94V28L66 61 149 31 176 42V94Z"/>'+
  '<path fill="#253958" d="M0 44V11L22 4 66 22 65 45 42 54Z"/>'+
  '<path fill="#618ba6" d="M42 32L66 22V44L42 56ZM102 45L135 29V50L102 68Z"/>'+
  '<path fill="#365077" d="M66 31L102 45V68L66 52Z"/>'+
  '<path fill="#192848" d="M0 12L23 3 66 21 42 32ZM64 31L97 16 136 29 102 46ZM138 42L162 30 176 36V45L152 51Z"/>'+
  '<path stroke="#8fa4cf" stroke-width="2" fill="none" d="M62 32L102 47 136 30M94 67 76 53 59 47"/>'+
  '<path fill="#181d3a" d="M145 79V32L152 28V31L147 34V79ZM23 22L38 28V34L23 27Z"/>'+
  '<path stroke="#ff87ac" stroke-width="4" d="M8 19L35 30"/><path stroke="#ffe1c3" stroke-width="2" d="M9 19L34 29"/>'+
  '<path fill="#ffae88" d="M79 43V49L85 52V45ZM119 41L127 37V43L119 47ZM151 30H158V33H151Z"/>'+
  '<path fill="#ffb188" fill-opacity=".45" d="M151 33L134 64L155 77L176 61L158 33Z"/>'
// The canal, the mill on its hill and the gabled quay.
const port = '<rect width="176" height="94" fill="#8fd0f0"/><path fill="#fff" fill-opacity=".85" d="M8 25q6-11 17-6 9-9 19 1 11 0 10 9H9q-7-1-1-4ZM118 16q8-9 17-2 11-3 13 6H116Z"/>'+
  '<path fill="#6fae62" d="M0 62Q30 34 66 62V94H0Z"/><path fill="#f1e2c4" d="M26 50 30 24H42L46 50Z"/><path fill="#9c3f34" d="M29 24q7-11 14 0Z"/>'+
  '<path stroke="#7b5236" stroke-width="2.4" d="M36 24 17 9M36 24 53 6M36 24 54 40M36 24 19 41"/><path fill="#fff3da" d="M19 6 32 17 28 21 15 10ZM55 9 43 21 39 17 51 5ZM52 43 41 31 45 27 57 38ZM16 38 29 27 33 31 20 43Z"/>'+
  '<path fill="#c65b41" d="M66 70V36L76 25 86 36V70Z"/><path fill="#efc97d" d="M86 70V40H90V34H94V29H100V34H104V40H108V70Z"/><path fill="#6f97b8" d="M108 70V38L118 27 128 38V70Z"/><path fill="#d98c86" d="M128 70V42L139 30 150 42V70Z"/>'+
  '<path fill="#a9523c" d="M150 70V22L156 11 162 22V70Z"/><path fill="#7d9a78" d="M162 70V44L171 34 176 39V70Z"/>'+
  '<path fill="#fff8e6" d="M71 41h4v6h-4zm7 0h4v6h-4zM91 45h4v6h-4zm8 0h4v6h-4zM112 43h4v6h-4zm8 0h4v6h-4zM133 47h4v6h-4zm8 0h4v6h-4zM154 27h4v7h-4z"/>'+
  '<path fill="#d9cdb4" d="M0 68H176V77H0Z"/><path fill="#3f9fc4" d="M0 77H176V94H0Z"/><path stroke="#b5e6f2" stroke-width="1.6" stroke-dasharray="13 9" d="M4 83H172M20 89H170"/>'+
  '<path fill="#e9ddc6" d="M84 80Q101 58 118 80H112Q101 67 90 80Z"/>'
const postcards=[day,night,street,village,port]

const $ = id => document.getElementById(id)
function text(id, value) {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
function show(id, visible) {
  const el = $(id)
  if (el.hidden === Boolean(visible)) el.hidden = !visible
}
function child(parent, tag, value, css='') {
  const el = document.createElement(tag)
  el.className = css
  el.textContent = value
  parent.append(el)
  return el
}
function seatNumber(parent,id) {
  const badge=child(parent,'span',String(id+1).padStart(2,'0'),'avatar')
  badge.setAttribute('aria-label','座位 '+(id+1))
}

function roster(state) {
  const list = $('players')
  list.replaceChildren()
  for (const p of state.players) {
    const row = child(list, 'li', '', p.id === state.id ? 'me' : '')
    if(validBio(p.bio))row.title=skins[skinOrDefault(p.skin)]+'　/　'+bioNames[p.bio]
    seatNumber(row,p.id)
    child(row, 'b', p.name).title = p.name
    const host = p.id === state.host
    child(row, 'small', !p.online ? '离线' : host ? '房主' : p.ready ? '已准备' : '等待中',
      !p.online ? '' : host ? 'host' : p.ready ? 'ready' : '')
  }
  const ai = 12 - state.players.length
  if (ai > 0) child(list, 'li', '剩余 ' + ai + ' 个位置将由 AI 补齐', 'bot')
  text('occupancy', state.players.length + ' / 12')
}
function ranking(state) {
  const ranks=$('ranks'), personal=$('myResult')
  const rows=standings(state.frame.members,state.frame.phase)
  const winners=rows.filter(p=>p.mvp)
  const me=rows.find(p=>p.id===state.id)
  const seats=new Map(state.players.map(p=>[p.id,p]))
  personal.replaceChildren()
  if(me){
    const tied=rows.some(p=>p.id!==state.id&&p.rank===me.rank)
    const portrait=child(personal,'div','','resultFace')
    seatNumber(portrait,me.id)
    child(portrait,'strong',(tied?'并列':'')+'第 '+me.rank+' 名')
    child(personal,'b',(me.mvp?'★ MVP　':'')+me.score+' 分','myPoints')
    const stats=child(personal,'div','','myStats')
    for(const [title,value] of [['击退',me.frags],['同化',me.tags],['胜局奖励',me.bonus]]){
      const stat=child(stats,'span',title)
      child(stat,'b',value)
    }
  }
  ranks.replaceChildren()
  const head=child(ranks,'div','','rankHead')
  for(const label of ['#','全场排名','击退','同化','奖励','总分'])child(head,'span',label)
  for(const m of rows){
    const row=child(ranks,'div','','rankRow'+(m.id===state.id?' me':'')+(m.mvp?' leader':''))
    child(row,'span',m.rank,'rankNumber')
    const user=child(row,'div','','rankPlayer')
    const seat=seats.get(m.id)
    const name=seat?.name??m.name
    child(user,'span',name,'rankName').title=name
    if(m.mvp)child(user,'b',winners.length>1?'并列 MVP':'MVP','rankBadge')
    for(const value of [m.frags,m.tags,m.bonus])child(row,'span',value)
    child(row,'b',m.score,'totalPoints')
  }
  ranks.scrollTop=0
}

function evolved(p) {
  return p.infected && !p.mother && p.growth>=2
}
function faction(p) {
  return p.mother ? '母体' : evolved(p) ? '进化体' : p.infected ? '感染者' : '人类'
}
function scoreData({frame,players,id}) {
  const seats=new Map(players.map(p=>[p.id,p]))
  return standings(frame.members,frame.phase).map(p=>{
    const user=seats.get(p.id)
    const type=p.id===id ? 'me' : !user ? 'bot' : user.online ? 'live' : 'away'
    return {name:user?.name ?? p.name,rank:p.rank,type,side:faction(p),evolved:evolved(p),
      infected:p.infected,out:!p.hp,frags:p.frags,tags:p.tags,score:p.score}
  })
}
function drawScores(frame,rows) {
  const list=$('scoreRows')
  const labels={me:'我',live:'真人',bot:'AI',away:'离线'}
  text('scoreMeta', locations[frame.stage]+'　·　第 '+frame.round+' / 9 回合')
  text('scoreBlue',frame.blue)
  text('scoreRed',frame.red)
  list.replaceChildren()
  rows.forEach(p=>{
    const row=child(list,'tr','',p.type)
    child(row,'td',p.rank)
    child(row,'th',p.name).setAttribute('scope','row')
    child(child(row,'td',''),'span',labels[p.type],'identity')
    const side=child(row,'td',p.side,p.evolved ? 'evolved' : p.infected ? 'red' : 'blue')
    if (p.out) child(side,'small',' 出局')
    child(row,'td',p.frags)
    child(row,'td',p.tags)
    child(row,'td',p.score)
  })
}

let radarStar
function radar(ctx, {frame, personal, map}, me) {
  if (!ctx) return
  const {x,z} = personal.dir, facing = Math.hypot(x,z) || 1
  const dot = (a,b,r,fill) => {
    ctx.fillStyle=fill
    ctx.beginPath(); ctx.arc(a,b,r,0,Math.PI*2); ctx.fill()
  }
  ctx.clearRect(0,0,320,320)
  ctx.save()
  ctx.translate(160,160)
  dot(0,0,160,'#10182ed1')
  ctx.clip()
  // Scale the radar with the playable area and clamp distant markers.
  const half=map?.halfExtent??18, range=Math.min(38,24*half/18), radius=145
  ctx.save()
  ctx.rotate(Math.atan2(-x,-z))
  ctx.scale(radius/range,radius/range)
  ctx.translate(-me.x,-me.z)
  ctx.fillStyle='#b5d9ff10'
  ctx.fillRect(-half,-half,2*half,2*half)
  ctx.strokeStyle='#bfdafa85'
  ctx.lineWidth=.38
  ctx.strokeRect(-half,-half,2*half,2*half)
  for(const block of map?.blocks || []) {
    ctx.fillStyle=block.h>2.2 ? '#87acd345' : '#a2b9d32b'
    if(frame.stage===3) {
      // The elevated walkways can be crossed both on top and underneath.
      // Fade only their fill when viewed from the lower street.
      if(block.kind==='deck')ctx.fillStyle=me.y<block.bottom?'#76e5ef45':'#76e5ef92'
      else if(block.kind==='step')ctx.fillStyle='#b6dbe783'
      else if(block.kind==='wall')ctx.fillStyle='#0b152bca'
      else if(block.kind==='shop'||block.kind==='house')ctx.fillStyle='#7ca1d98c'
    }
    if(frame.stage===4) {
      // Quays, then the roofs, then what crosses the water.
      if(['deck','plank','step'].includes(block.kind))ctx.fillStyle='#e0b98a9c'
      else if(block.h<=1)ctx.fillStyle='#cfd8d03d'
      else ctx.fillStyle=block.h>4?'#d98f7390':'#c9d2dc55'
    }
    ctx.fillRect(block.x-block.w/2,block.z-block.d/2,block.w,block.d)
  }
  ctx.restore()
  ctx.strokeStyle='#f6ead637'
  ctx.lineWidth=2
  for (const radius of [55,108,158]) {
    ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.stroke()
  }
  ctx.fillStyle='#9fd1ff20'; ctx.beginPath()
  ctx.moveTo(0,0); ctx.lineTo(-126,-160); ctx.lineTo(126,-160); ctx.fill()
  const mark = (point, kind) => {
    const dx=point.x-me.x, dz=point.z-me.z
    const scale=radius / (facing*Math.max(range, Math.hypot(dx,dz)))
    const a=(x*dz-z*dx)*scale, b=-(x*dx+z*dz)*scale
    if (kind==='hold') {
      ctx.strokeStyle='#ffdf80'; ctx.lineWidth=4
      ctx.strokeRect(a-7,b-7,14,14)
    } else if (kind==='drop') {
      ctx.fillStyle='#8dffb9'; ctx.fillRect(a-4,b-14,8,28); ctx.fillRect(a-14,b-4,28,8)
    } else if (kind==='star') {
      // The star points up like the HUD icon, even when the map turns.
      radarStar ??= new Path2D(paths.star)
      ctx.save()
      ctx.translate(a,b)
      ctx.scale(1.36,1.36)
      ctx.translate(-12,-12)
      ctx.lineJoin='round'
      ctx.strokeStyle='#382035'; ctx.lineWidth=4; ctx.stroke(radarStar)
      ctx.fillStyle=point.life<=120 ? '#ffad61' : '#ffdd57'; ctx.fill(radarStar)
      ctx.strokeStyle='#fff3bb'; ctx.lineWidth=1.5; ctx.stroke(radarStar)
      ctx.restore()
    } else {
      // Motherhood is a round role independent of the selected costume.
      if(point.mother){
        dot(a,b,13,'#eadfff')
        dot(a,b,10,'#382750')
      }
      dot(a,b,7,point.mother?'#bc9cff':me.infected?'#ff8887':'#87deff')
    }
  }
  for (const hold of map?.holds || []) mark(hold,'hold')
  for (const ally of frame.members) {
    if (ally.id!==me.id && ally.hp && ally.infected===me.infected) mark(ally,'ally')
  }
  const supply=map?.drops?.[frame.incoming?.index??frame.drop]
  if (supply && !me.infected) mark(supply,'drop')
  if (me.infected && frame.phase==='fight') {
    for (const star of frame.stars || []) if (star.life>0) mark(star,'star')
  }
  ctx.fillStyle='#fff'
  ctx.beginPath(); ctx.moveTo(0,-19); ctx.lineTo(-13,11); ctx.lineTo(0,7); ctx.lineTo(13,11); ctx.fill()
  ctx.restore()
}
function drawGrowth(frame,watch) {
  const active=frame.phase==='fight' && watch.hp>0 && watch.infected && !watch.mother
    && (watch.growth!=null || Array.isArray(frame.stars))
  const full=evolved(watch)
  show('growth',active)
  $('hud').classList.toggle('evolved',full)
  $('hud').classList.toggle('bloom',active && full && watch.bloom>0)
  if (!active) return false
  const n=watch.growth ?? 0
  $('growth').classList.toggle('started',n>=1)
  text('growthCount',full ? '已进化' : '进化 '+n+'/2')
  text('growthHint',!full ? '感染或拾星 +1' : watch.bloom>0 ? '回复 1000 生命' : '生命上限 +1000')
  return !full && frame.stars?.some(s=>s.life>0)
}
function drawGame(state, ctx) {
  const {frame:f,personal:p,id} = state
  const self = f.members.find(a => a.id===id)
  if (!self) return
  const watch = self.hp ? self : f.members.find(a=>a.id===p.watch) || self
  const seconds = Math.max(0,Math.ceil(f.left/60))
  const preparing = f.phase==='prepare'
  const result = f.phase==='result'
  const count = f.members.filter(a=>!a.infected).length
  text('humans', count)
  text('infected', f.members.filter(a=>a.infected && a.hp).length)
  text('time', String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'))
  $('time').classList.toggle('urgent',seconds<=10)
  text('round','第 '+f.round+' / 9 回合')
  text('location',locations[f.stage])
  const canCollect=drawGrowth(f,watch)
  text('mapHint',canCollect ? '★ 星星　● 队友' : f.incoming&&!watch.infected?'＋ 补给　'+Math.ceil(f.incoming.eta/60)+' 秒后落地':
    f.drop>=0 && !watch.infected ? '＋ 补给　● 队友' : '□ 据点　● 队友')
  text('tally','人类 '+f.blue+' : '+f.red+' 感染者')
  text('ping',state.latency ? state.latency+' ms' : '')
  text('order',result ? '' : preparing ? '寻找据点　·　'+seconds+' 秒后出现母体'
    : self.hp ? lastStand(f,id) : '观战　'+watch.name+'　·　左键切换')
  $('order').classList.toggle('alone',self.hp>0&&!preparing&&!result&&!!$('order').textContent)
  text('notice',result ? '' : p.notice || '')
  $('hud').classList.toggle('mutant', watch.infected)
  text('side',faction(watch))
  text('hp', watch.hp)
  text('maxHp', '/ '+watch.maxHp)
  $('health').style.transform='scaleX('+watch.hp/Math.max(1,watch.maxHp)+')'
  const energy = Math.max(0,1-p.sprint/(self.infected ? 390 : 216))
  $('energy').style.transform='scaleX('+(self.hp ? energy : 0)+')'
  text('dashLabel', !self.hp ? '观战中' : self.dash ? '冲刺中' : p.sprint ? '冷却 '+(p.sprint/60).toFixed(1)+' s' : 'Shift　冲刺')
  $('flash').style.opacity=String(self.flash/6)
  show('crosshair', self.hp && !result && state.online && !state.reconnecting && (state.locked || state.dragging))
  $('crosshair').classList.toggle('hit',p.hit>0)
  $('crosshair').style.setProperty('--spread',(p.focus ? 5 : 9)+Math.min(14,p.kick)+'px')
  show('kit',self.hp && !result)
  const model=p.model??p.slot, item=weapons[model], rack=racks[p.slot]
  text('gear',self.infected ? faction(self) : (p.slot+1)+'　'+item.name+(rack.length>1?'　G '+(rack.indexOf(model)+1)+'/'+rack.length:''))
  show('kitProgress',!self.infected&&(p.swap||p.reload))
  const rate=p.swap?1-p.swap/swapTicks:1-p.reload/item.reload
  $('kitProgress').firstElementChild.style.transform='scaleX('+Math.max(0,rate)+')'
  text('ammo',self.infected ? '同化' : p.ammo)
  text('stock',self.infected ? '' : '/ '+p.reserve)
  text('action',self.infected ? '鼠标左键' : p.swap ? '切换中' : p.reload ? '换弹中' : !p.ammo && p.reserve ? 'R　换弹' : p.focus ? '瞄准中' : 'Q　切换')
  show('roundResult',result)
  show('scoreKey',!result)
  if (result) {
    text('why', f.reason)
    text('won',count ? '人类胜利' : '感染者胜利')
    text('resultCount',seconds+' 秒后进入下一回合')
  }
  radar(ctx,state,watch)
}

export function createUI(actions) {
  let state, page, skin, timeout, wasEnd=false, lastRoster=''
  const ctx = $('radar').getContext('2d')
  const popup = $('popup')
  const stages = [...document.querySelectorAll('[data-stage]')]
  $('humanTab').onclick=()=>actions.wardrobe(false)
  $('bioTab').onclick=()=>actions.wardrobe(true)
  const mutations=bioNames.map((name,index)=>{
    const button=child($('bioChoices'),'button',name)
    button.dataset.bio=index
    button.onclick=()=>actions.bio(index)
    return button
  })
  const costumes = skins.map((name,index)=>{
    const button=child($('humanChoices'),'button',name)
    button.dataset.skin=index
    button.onclick=()=>actions.skin(index)
    return button
  })
  function message(value) {
    clearTimeout(timeout)
    text('toast', value); show('toast',true)
    timeout=setTimeout(()=>show('toast',false),3200)
  }
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[el.dataset.icon]+'"/></svg>'
  }
  for (const [action,key] of controls) {
    child($('keys'),'dt',action); child($('keys'),'dd',key)
  }
  for (const el of stages) {
    const i=Number(el.dataset.stage)
    el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 176 94" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+postcards[i]+'</svg>')
    el.onclick=()=>{
      if (state.page==='home') actions.preview(i)
      else if (state.page==='room' && state.host===state.id) actions.select(i)
    }
  }
  for (const button of document.querySelectorAll('[data-act]')) {
    button.onclick=()=>{
      const act=button.dataset.act
      if(act==='close') popup.close()
      else if(act==='help') {
        show('helpPanel',true)
        popup.setAttribute('aria-labelledby','helpTitle')
        popup.showModal()
      } else if(act==='screen') {
        const work=document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
        if(work) work.catch(()=>message('浏览器暂时无法切换全屏'))
        else message('请使用浏览器的全屏功能')
      } else actions[act]()
    }
  }
  popup.onclick=event=>{
    if (event.target===popup) {
      const r=popup.getBoundingClientRect()
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) popup.close()
    }
  }
  let invited=false
  function lobbyPreview() {
    const home=state.page==='home', room=state.page==='room'
    const host=state.host===state.id
    const fromLink=home && !!state.code
    if (fromLink!==invited) {
      invited=fromLink
      $('home').classList.toggle('invited',invited)
      $('join').classList.toggle('primary',invited)
      $('create').classList.toggle('primary',!invited)
      // Keep keyboard order aligned with the primary action.
      if (invited) $('joinForm').after($('create'))
      else $('joinForm').before($('create'))
      text('modeLabel',invited ? '经典生化' : '多人联机')
      text('titleLead',invited ? '房间' : '经典')
      text('titleAccent',invited ? '邀请' : '生化')
    }
    // The server preview belongs to the link, never to a newly typed code.
    const preview=invited && $('code').value===state.code && state.invitation
    show('modeInfo',!preview)
    show('inviteInfo',preview)
    if (preview) {
      text('inviteMap',locations[preview.stage])
      text('inviteCount',preview.count+' / 12 人')
      text('inviteStatus',preview.running ? '游戏中' : '等待中')
    }
    show('maps',!invited || preview)
    text('mapLabel',preview ? '房间地图' : room && !host ? '房主选择的地图' : '选择地图')
    for (const button of stages) {
      button.disabled=invited || (room && (!host || !state.online || state.reconnecting))
      button.setAttribute('aria-pressed',String(Number(button.dataset.stage)===(preview?.stage ?? state.stage)))
    }
  }
  const profile=()=>({name:$('name').value.trim(), skin})
  $('name').onkeydown=e=>{
    if (e.key==='Enter' && !e.isComposing) (invited || $('code').value ? $('join') : $('create')).click()
  }
  $('code').oninput=event=>{
    const field=event.target
    const pos=field.selectionStart
    field.value=field.value.toUpperCase().replace(/[^A-Z0-9]/g,'')
    field.setSelectionRange(pos,pos)
    lobbyPreview()
  }
  $('create').onclick=()=>actions.create({...profile(),stage:state.stage})
  $('joinForm').onsubmit=e=>{
    e.preventDefault()
    const code=$('code').value.toUpperCase().trim()
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      $('code').focus()
      return message('请输入 6 位房间码')
    }
    if (state.online) actions.join({...profile(),code})
  }
  const myself=()=>state.players.find(p=>p.id===state.id)
  $('ready').onclick=()=>actions.ready(!myself()?.ready)

  let nextScoresTick=0, lastScores=''
  function scores(held) {
    const frame=state?.frame
    const active=held && state?.page==='game' && (state.locked || state.dragMode) && state.online && !state.reconnecting
      && (frame?.phase==='prepare' || frame?.phase==='fight')
    if (!active) {
      show('scoreboard',false)
      nextScoresTick=0
      return false
    }
    if (frame.tick>=nextScoresTick || $('scoreboard').hidden) {
      nextScoresTick=frame.tick+12
      const rows=scoreData(state)
      const signature=JSON.stringify([frame.stage,frame.round,frame.blue,frame.red,rows])
      if (signature!==lastScores) {
        drawScores(frame,rows)
        lastScores=signature
      }
    }
    show('scoreboard',true)
    return true
  }

  function render(next) {
    state=next
    if (!$('scoreboard').hidden) scores(true)
    const home=state.page==='home', room=state.page==='room', game=state.page==='game'
    const host=state.id===state.host
    const online=state.online&&!state.reconnecting
    const end=game && state.frame?.phase==='end'
    const pause=game && (!online || !(state.locked || state.dragMode) || end)
    $('scene').classList.toggle('captured',game && !pause && (state.locked || state.dragging))
    if (!game || pause || !state.frame) show('crosshair',false)
    if (page!==state.page) {
      if (popup.open) popup.close()
      page=state.page
      show('home',home); show('room',room); show('lobby',!game)
      if(home) {
        $('name').value=state.name || ''
        $('code').value=state.code || ''
      }
    }
    show('connection',state.reconnecting || (!home&&!online))
    show('hud',game && state.frame && state.personal && !end)
    show('overlay',pause)
    if (game) {
      if (pause) {
        if (end && !wasEnd) {
          if(popup.open) popup.close()
          ranking(state)
        }
        text('pauseCode',locations[state.stage]+'　·　房间 '+state.code)
        $('pause').classList.toggle('final',!!end)
        show('myResult',end)
        text('panelTitle',end ? (state.frame.blue>state.frame.red?'人类赢得比赛':'感染者赢得比赛') : '返回战场')
        text('panelText',end ? '人类 '+state.frame.blue+' : '+state.frame.red+' 感染者'+(host ? '' : '　·　等待房主再开一局')
          : state.lockFailed ? '浏览器没有锁定鼠标。可以重试，或选择中键拖动模式。'
          : '对局仍在进行，点击继续游戏后可用鼠标控制视角。')
        show('dragMode',state.lockFailed && online && !end)
        show('resume',!end); show('again',end && host); show('ranks',end)
        $('resume').disabled=$('again').disabled=!online
      }
      if(state.frame && state.personal && !end) drawGame(state,ctx)
    } else {
      $('network').classList.toggle('online',online)
      text('network',online ? '已连接' : state.reconnecting ? '正在重连' : '连接中')
      $('create').disabled=$('join').disabled=!online
      skin=skinOrDefault(state.skin)
      const bio=!!state.previewBio
      text('skinName',bio?bioNames[state.bio]:skins[skin])
      show('humanChoices',!bio);show('bioChoices',bio);show('bioHint',bio)
      $('humanTab').setAttribute('aria-pressed',String(!bio))
      $('bioTab').setAttribute('aria-pressed',String(bio))
      mutations.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(index===state.bio))
        button.disabled=room&&!online
      })
      costumes.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(index===skin))
        button.disabled=room&&!online
      })
      lobbyPreview()
      if(room) {
        const signature=JSON.stringify([state.id,state.host,state.players])
        if(signature!==lastRoster) {roster(state);lastRoster=signature}
        text('roomCode',state.code)
        show('start',host); show('ready',!host)
        $('ready').disabled=$('start').disabled=!online
        const ready=!!myself()?.ready
        $('ready').setAttribute('aria-pressed',String(ready))
        text('ready',ready ? '取消准备' : '准备')
        const guests=state.players.filter(p=>p.online && p.id!==state.host)
        text('readyHint',host ? (guests.length ? '已准备 '+guests.filter(p=>p.ready).length+' / '+guests.length+' 人　·　可随时开始'
          : '邀请好友一起加入，或直接开始游戏。') : ready ? '已准备，等待房主开始。' : '准备好后，点击下方按钮通知房主。')
      }
    }
    wasEnd=end
  }
  return {render,message,scores}
}
