// Seed 30. Walk from the manor gate to the selected courtyard landing.
// Uses only the same relative look and movement commands a room accepts.
export function parcelTake(){
  const stops=new Map([[1570,'before'],[1590,'incoming'],[1644,'sky'],[1702,'silk'],
    [1750,'float'],[1788,'fold'],[1800,'landed'],[1826,'parcel'],[1849,'taken'],[1888,'after']]);
  const inputs=Array.from({length:1888},(_,i)=>{
    const t=i+1;
    const a={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
    if(t===29)a.fire=true;
    if(t>=1494&&t<1556)a.lookX=3;
    if(t>=1530&&t<1590)a.lookY=-5;
    if(t>=1590&&t<1680)a.lookY=1;
    if(t>=1680&&t<1750)a.lookY=2;
    if(t>=1750&&t<1800)a.lookY=2;
    if(t>=1807&&t<1856)a.moveZ=-1;
    if(t>=1807&&t<1840)a.lookY=1;
    if(t>=1850&&t<1882)a.lookY=-3;
    return a;
  });
  return {inputs,stops};
}

// Inspect the two covered sites from ground level, using the steps and
// walkable gap beside the tower instead of a freely positioned camera.
export function bridgeTake(stage){
  const stops=new Map([[1690,'high'],[1728,'edge'],[1750,'clear'],[1770,'below'],[1800,'floor']]);
  const inputs=Array.from({length:1800},(_,i)=>{
    const t=i+1;
    const a={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
    if(stage){
      if(t<=51)a.moveX=-1;
      else if(t<=207)a.moveZ=-1;
      if(t===1550){a.lookX=85;a.lookY=-137;}
      if(t>=1700&&t<1780)a.lookY=2;
    }else{
      if(t<=113)a.moveX=1;
      else if(t<=201)a.moveZ=-1;
      else if(t<=217)a.moveX=-1;
      else if(t<=386)a.moveZ=-1;
      if(t===1550){a.lookX=62;a.lookY=-242;}
      if(t>=1690&&t<1780)a.lookY=4;
      if(t>=1748&&t<1796)a.lookX=5;
    }
    return a;
  });
  return {inputs,stops};
}
