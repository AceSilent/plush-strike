// Only the display snapshot crosses this boundary. Full precision and
// all game rules stay on the server. Every message is independently usable.
const columns=['id','x','y','z','fx','fz','hp','maxHp','frags','tags','score','speed','step',
  'flash','swing','change','dash','dead','mother','infected','slot','kick','skin','name','last','swap','reload',
  'grounded','vy','growth','bloom','rack','model','ammo'];

// Historical wire IDs only. The renderer now shows all unoccupied seats as
// uncostumed stand-ins, even when the legacy formation reused ID zero.
export const practiceSkins=[0,1,2,3,4,5,6,7,8,0,1,2];

export function encodeFrame(frame){
  return {...frame,members:frame.members.map(p=>columns.map(key=>{
    const value=p[key];
    return typeof value==='number'&&!Number.isInteger(value)?Math.round(value*10000)/10000:value;
  }))};
}

export function decodeMessage(text){
  const packet=JSON.parse(text);
  if(packet.type==='frame'){
    packet.frame.members=packet.frame.members.map(row=>{
      const p={};
      // Optional fields arrive as null. Leave them out, as the room does.
      for(let i=0;i<columns.length;i++)if(row[i]!==null&&row[i]!==undefined)p[columns[i]]=row[i];
      return p;
    });
  }
  return packet;
}
