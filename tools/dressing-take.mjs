// An input-only replay of the display transitions in a normal room.
// Commands here are game actions. The host test never sends OS input.
export function dressingTake(){
  const stops=new Map([[12,'start'],[27,'pulse'],[42,'sweep'],[54,'open'],[66,'mid'],
    [78,'settle'],[98,'ready'],[112,'down'],[116,'hidden'],[122,'rise'],[142,'second'],
    [180,'third'],[212,'fourth'],[230,'focus'],[274,'fifth'],[320,'sixth'],
    [350,'back'],[374,'dash'],[402,'rest']]);
  const inputs=Array.from({length:402},(_,index)=>{
    const t=index+1;
    const a={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
    if(t>=9&&t<27)a.moveZ=-1;
    if(t>=19&&t<28)a.fire=true;
    if(t===33)a.reload=true;
    if(t>=56&&t<87)a.lookX=-2;
    if(t>=93&&t<124)a.lookX=2;
    if(t===107)a.slot2=true;
    if(t===149)a.slot3=true;
    if(t===187)a.slot4=true;
    if(t===220||t===238)a.focus=true;
    if(t===246)a.slot5=true;
    if(t===290)a.slot6=true;
    if(t===330)a.last=true;
    if(t===366)a.dash=true;
    return a;
  });
  return {stops,inputs};
}
