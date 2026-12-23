import type {Site} from './silent-village.ts';
import type {Put} from './presentation.ts';
import {villageGrid,type VillageWidth} from './village-grid.ts';

export function villageScene(sites:Site[],width:VillageWidth=36){
 const {X,Z,margin,outer,tower,arcade}=villageGrid(width);
 const out:Parameters<Put>[]=[];
 const pi=Math.PI,half=pi/2;
 const trim=0x414959,iron=0x272e3e,stone=0x9a9eaa,glass=0x263449,black=0x161e31;
 const walls=[0x888d99,0x868c9a,0x747f91,0x737b88,0x686f7e,0x697487];
 const choose=(i:number)=>walls[Math.abs(i)%walls.length]!;
 function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,
              yaw=0,glow=0,roll=0,mesh:Parameters<Put>[0]['mesh']='cube'){
   const a=Math.sin(yaw*.5),b=Math.cos(yaw*.5),c=Math.sin(roll*.5),e=Math.cos(roll*.5);
   out.push([{id:30000+out.length,mesh,color,glow,material:'tint'},[x,y,z,a*c,a*e,b*c,b*e,w,h,d]]);
 }
 const pole=(col:number,x:number,y:number,z:number,d:number,h:number,glow=0)=>
   box(col,x,y,z,d,h,d,0,glow,0,'cylinder');
 const face=(x:number,z:number,yaw=0)=>{
   const c=Math.cos(yaw),s=Math.sin(yaw);
   return (color:number,u:number,y:number,t:number,w:number,h:number,d:number,glow=0,roll=0)=>
     box(color,x+c*u+s*t,y,z-s*u+c*t,w,h,d,yaw,glow,roll);
 };
 box(0x05091a,0,75,0,276,1,160,0,26);
 for(const s of [-1,1]){
   box(0x05091a,0,20,s*74,270,120,1,0,26);
   box(0x05091a,s*134,20,0,1,120,150,0,26);
 }
 box(0x626977,0,-.105,0,width+3,.204,width);
 for(const [index,b] of sites.entries()){
   const {x,z,w,d,h,bottom,kind:k}=b;
   const col=k==='shop'?stone:k==='house'?0x8d929c:k==='box'?0x80604a:k==='rail'?iron:
       k==='step'||k==='slab'?0x737b88:k==='deck'?0x81828a:k==='shed'?0x747f91:choose(index);
   if(k==='rail'){
     const base=bottom+.18;
     box(iron,x,bottom+.09,z,w,.18,d);
     const f=face(x,z,w>d?0:half);
     railing(f,Math.max(w,d),base,h-base,bottom>=4);
     f(iron,0,(bottom+h)*.5,0,.055,h-bottom,.065);
   }else if(k==='step'){
     // The cap owns the tread surface. Two faces at exactly h flicker in motion.
     box(col,x,(bottom+h-.09)/2,z,w,h-bottom-.09,d);
     box(0x9ca1aa,x,h-.045,z,w+.012,.09,d+.012);
   }else box(col,x,(bottom+h)/2,z,w,h-bottom,d);
   if(k==='house'||k==='shop'||k==='roof'||k==='shed'||k==='wall'||k==='slab'){
     box(k==='slab'?0x565d6d:k==='house'?0x46516b:0x424b61,x,h-.036,z,w+.062,.08,d+.062);
   }
 }
 // Shadowed windows and sills. Project decorative work at most 20 cm
 // beyond the collidable walls, inside the sweep of a player capsule.
 type Plane=ReturnType<typeof face>;
 function windowBay(f:Plane,u:number,y:number,width:number,ht:number,n:number,industrial=false){
   const lit=n%17===0,panes=industrial?4:2;
   f(0x595f6e,u,y,.019,width+.18,ht+.2,.05);
   f(black,u,y,.05,width+.065,ht+.075,.036);
   f(lit?0xf4b285:[glass,0x253046,0x364557,0x1c273b,0x334761][n%5]!,u,y,.073,width-.09,ht-.08,.024,lit?.69:0);
   const bar=industrial?0x626877:0x565b66;
   for(let i=1;i<panes;i++)f(bar,u-width/2+i*width/panes,y,.089,.052,ht,.039);
   f(bar,u,y+ht*.16,.091,width,.046,.046);
   f(0x848893,u,y-ht/2-.055,.087,width+.23,.1,.203);
   if(n%3===0)f(0x686d7c,u,y+ht/2+.073,.077,width+.26,.104,.164);
   if(n%7===2){
     for(const side of [-1,1])f(0x514642,u,y+side*.161,.128,width+.15,.125,.055,0,side*.207);
   }
 }
 function door(f:Plane,u:number,w:number,roll=false){
   const h=roll?2.44:2.05;
   f(0x424655,u,h/2,.023,w+.23,h+.18,.052);
   f(0x202937,u,h/2,.062,w+.08,h+.04,.04);
   f(0x505663,u,h/2,.094,w,h,.03);
   f(0x8d9093,u,h+.098,.115,w+.39,.13,.24);
   if(roll){
     for(let j=0;j<13;j++)f(0x333d4d,u,.1+.175*j,.119,w,.029,.027);
     f(0x232c3b,u,.091,.135,w,.14,.066);
   }else{
     f(0x222a38,u,h*.72,.119,w*.7,.6,.05);
     for(const dx of [-.25,0,.25])f(0x606976,u+dx*w,h*.72,.15,.038,.6,.026);
     f(0xbb996c,u+.37*w,.89,.163,.116,.059,.068);
     f(0x394652,u,.48,.123,w*.7,.51,.025);
   }
 }
 function facade(f:Plane,len:number,h:number,index:number,plant:boolean){
   const bays=Math.max(1,Math.round(len/(plant?3.05:2.57)));
   const size=len/bays;
   f(0x414857,0,.24,.024,len,.48,.054);
   f(0x707582,0,.51,.044,len,.067,.104);
   f(0x474e5c,0,h-.185,.049,len+.11,.164,.12);
   f(0x878c95,0,h-.066,.08,len+.16,.114,.188);
   const top=h>5,levels=top?2:1;
   if(top)f(0x696d7a,0,3.22,.058,len,.18,.138);
   for(let i=0;i<bays;i++){
     const u=(i+.5)*size-len/2,n=i+index*13;
     for(let j=0;j<levels;j++){
       if(plant && j && n%5===1){
         const h0=h-1.63;
         f(0x383f4e,u,h0,.045,size-.28,1.46,.072);
         for(let l=0;l<6;l++)f(l===2?0x514b47:0x615851,u,h0+(l-2.5)*.224,.107,size-.38,.209,.068);
         for(const s of [-1,1])f(0x373e49,u+s*size*.26,h0,.154,.079,1.46,.055);
       }else if(!j&&(n%4===0||n%7===0))door(f,u,Math.min(size-.41,n%4===0?1.19:2.56),n%4!==0);
       else windowBay(f,u,j?h-1.62:top?1.96:1.8,Math.min(size-.48,plant?2.33:1.56),plant?1.19:1.12,n+j*22,plant);
     }
     if(plant&&n%3===2){
       f(0x343849,u,3.72,.061,1.26,.65,.125);
       f(0x797d7b,u,3.74,.144,1.19,.57,.086);
       for(let d=0;d<8;d++)f(0x394455,u+.025+d*.065,3.74,.203,.036,.452,.056);
       for(const r of [-1,1])f(0x434850,u+r*.389,3.39,.093,.075,.14,.222);
       for(let l=0;l<4;l++)f(0x3b434c,u-.28,3.74,.21,.417,.064,.057,0,pi*l*.25);
       f(0x424955,u-.612,3.94,.114,.037,.72,.048);
     }
     if(i&&plant)f(0x595e6b,u-size/2,h*.5,.054,.142,h-.37,.114);
   }
   if(len>3){
     const u=len*.5-.26;
     f(0x343e50,u,h*.49,.09,.086,h*.98,.11);
     for(let y=.85;y<h-.42;y+=1.28)f(0x79818b,u,y,.092,.168,.081,.162);
   }
 }
 // The street-facing sides of the enclosing warehouse blocks.
 for(const [i,b] of sites.entries()){
   const {x,z,w,d,h,kind}=b;
   if(kind==='wall'){
     if(z<0&&w>1.5)facade(face(x,z+d/2),w,h,i,true);
     if(z>10&&w>1.5&&h>5)facade(face(x,z-d/2,pi),w,h,i,true);
     if(x<-8&&d>1.5)facade(face(x+w/2,z,half),d,h,i+7,true);
     if(x>8&&d>1.5&&h>5)facade(face(x-w/2,z,-half),d,h,i+8,true);
   }
   if(kind==='shop'||kind==='house'){
     for(let j=0;j<4;j++){
       const a=j*half,len=j%2?d:w;
       const f=face(x+Math.sin(a)*w/2,z+Math.cos(a)*d/2,a);
       facade(f,len,h,i+j,false);
       f(trim,0,h-1.18,.038,len,.088,.101);
       for(let k=0;k<3;k++){
         const u=(k-1)*len*.31;
         f(0x394052,u,h-.67,.055,.65,.257,.06);
         for(let r=-1;r<=1;r++)f(0x69717c,u,h-.67+r*.082,.093,.61,.031,.04);
       }
     }
   }
 }

 // Dressed cast concrete shelves, raised cargo platforms and old timber crates.
 for(const {x,z,w,d,h,bottom,kind:k} of sites){
   if(k==='wall'&&h<5){
     const plane=w<d?face(x-w/2,z,-half):face(x,z-d/2,pi),len=Math.max(w,d);
     plane(trim,0,h-.182,.044,len,.126,.118);
     plane(0x8a909a,0,h-.046,.065,len,.096,.153);
     for(let i=0;i<Math.floor(len/2.8);i++){
       const u=i*2.8-len*.5+1;
       plane(i%3===0?0x545b67:0x727989,u,1.979,.023,2.774,3.879,.052);
       plane(0x414c58,u,2.31,.069,2.79,.15,.062);
       for(const s of [-1,1])plane(0x343f50,u+s,3.54,.069,.079,.079,.074);
     }
   }
   if(k==='deck'||k==='slab'||k==='roof'){
     for(const sign of [-1,1]){
       box(trim,x,h-.135,z+sign*d/2,w,.078,.054);
       box(trim,x+sign*w/2,h-.135,z,.055,.078,d);
       if(k==='slab'){
         box(iron,x,h-.31,z+sign*d/2,w,.044,.05);
         for(let i=-1;i<=1;i++)box(trim,x+i*w*.36,h*.46,z+sign*d/2,.11,h*.87,.13);
         box(trim,x,h*.2,z+sign*d/2,w,.09,.074);
       }
     }
   }
   if(k==='box'){
     const ht=h-bottom,mid=h-ht/2;
     for(let j=0;j<4;j++){
       const a=j*half,u=j%2?d:w,f=face(x+Math.sin(a)*w/2,z+Math.cos(a)*d/2,a);
       f(0x56483e,0,mid,.014,u,ht,.037);
       for(const v of [-1,1]){
         f(0x8b6c51,v*(u/2-.065),mid,.05,.13,ht,.07);
         f(0x9c7e5e,0,mid+v*(ht/2-.056),.056,u-.21,.11,.064);
       }
       for(let i=1;i<5;i++)f(0x392f2e,u*(i/5-.5),mid,.039,.018,ht-.18,.02);
       f(0x876c54,0,mid,.069,Math.hypot(u-.26,ht-.23),.106,.055,0,Math.atan2(ht-.23,u-.26));
     }
     for(const s of [-1,1])box(0x937453,x+s*w*.34,h,z,.106,.025,d);
   }
   if(k==='vent'){
     for(let i=0;i<6;i++)box(iron,x,bottom+.085+i*.095,z+d*.5,w*.85,.048,.074);
     box(trim,x,h,z,w+.092,.075,d+.06);
   }
 }
 // Long factory fence, with breaks where the avatar can vault.
 function railing(f:Plane,span:number,base:number,height:number,screen=false){
   const count=Math.ceil(span/1.73);
   for(let j=0;j<=count;j++)f(iron,(j/count-.5)*span,base+height*.5,.01,.065,height+.08,.071);
   f(trim,0,base+height,.012,span,.061,.068);
   f(iron,0,base+height*.21,.012,span,.053,.064);
   if(screen){
     const num=Math.ceil(span/.335);
     for(let j=0;j<num;j++)f(0x252e3a,(j+.5)*span/num-span/2,base+height*.6,0,.021,height*.79,.025);
     for(let j=1;j<4;j++)f(0x2d3442,0,base+height*(.21+j*.195),0,span,.018,.027);
   }
 }
 // Steel bridge piers, stair striping and guard wall on the upper landing.
 const piers:[number,number][]=[[-9,13.68],[-4.5,13.68],[.5,13.68],[5.5,13.68],[X(11),13.68],[X(15),13.68],
    [-4.25,-11.79],[1.5,-11.79],[5.5,-11.79],[X(16.37),-8.5],[X(16.37),-4.5],[X(16.37),.7],[X(16.37),4.72]];
 if(margin)piers.push([10.75,13.68],[10,-11.79]);
 for(const [x,baseZ] of piers){
    const z=baseZ===13.68?baseZ+margin:baseZ===-11.79?baseZ-outer:baseZ;
    box(trim,x,1.08,z,.16,2.16,.16);
    box(0x696f78,x,.25,z,.26,.50,.26);
    box(iron,x,2,z,.28,.27,.32);
 }
 for(let j=0;j<10;j++)box(0x393f4b,-.5+j*.808,2.46,Z(11.8),.025,.088,2.4);
 for(let j=0;j<19;j++)box(0x363f53,15.5+arcade,2.49,1.21-j*.5,1.99,.031,.025);
 // Recessed lamp housings, hot pink neon casing of the west shop.
 function light(f:Plane,y:number,w:number,c:number,t=.15){
    f(iron,0,y+.066,t*.5,w+.19,.185,t);
    f(0x696070,0,y+.035,t,w+.08,.093,.16);
    f(c,0,y-.018,t+.034,w,.064,.14,4.15);
 }
 for(const [x,y,z,a] of [[10,4.85,13.98,pi],[1,4.85,13.98,pi],[16.99,4.98,-8.8,-half],
   [-11,3.25,-7.1,half],[-16.99,4.12,4.2,half],[-2.5,1.9,-13.48,0],
   [3.1,3.42,0,0],[4,3.5,-5,half],[-5.7,3.68,-12.49,0]] as const)
     light(face(X(x),z===13.98?z+margin:Z(z),a),y,.39,x===3.1||x===4?0xaadfff:0xffc793,.35);
 const neon=face(-11.75-outer/2,3.5);
 neon(0x292534,0,3.62,.147,5.5,.9,.25);
 neon(0x952c61,0,3.64,.293,5.24,.74,.037,.73);
 for(const y of [3.32,3.94])neon(0xff6baa,0,y,.342,5.1,.039,.045,3.45);
 for(const s of [-1,1])neon(0xf956a8,s*2.53,3.63,.341,.043,.61,.046,3.16);
 const type=['10001 01110 11111 11111 10000','11011 10001 00100 10000 10000','10101 10001 00100 11110 10000','10001 10001 00100 10000 10000','10001 01110 00100 11111 11111'];
 // Small tube lettering is deliberately broken in places.
 for(const [r,row] of type.entries())for(let j=0;j<row.length;j++)if(row[j]==='1')
   neon(0xffc2de,(j-14)*.119,3.851-r*.115,.348,.115,.104,.038,2.1);
 for(const dx of [-2.24,2.24])neon(0xff8bbe,dx,3.63,.35,.34,.068,.042,2.5);
 const shed=face(-13-outer/2,-.5);
 shed(iron,0,5.206,.047,2.69,1.26,.126);
 for(let i=-2;i<=2;i++)shed(0x5c6475,i*.54,5.21,.121,.506,1.14,.025);
 for(const x of [-13.55,-12.86]){
   pole(iron,X(x),6.55,-1.64,.28,.88);pole(trim,X(x),6.93,-1.64,.39,.089);
 }
 // Square tower on the right raised landing, with a four-sided shallow slate cap.
 for(let j=0;j<4;j++){
   const a=j*half,span=j%2?2.5:3,f=face(10+tower+Math.sin(a)*1.5,-9.25+Math.cos(a)*1.25,a);
   f(trim,0,4.9,.033,span,.13,.108);
   f(0x414752,0,5.08,.079,span+.13,.091,.164);
   f(0x222c3e,0,7.35,.06,span+.13,.24,.19);
   windowBay(f,0,3.65,.72,1.12,3);
   if(j%2){
     for(const u of [-.46,.46])windowBay(f,u,6.14,.59,1.29,8);
   }else{
     for(let i=0;i<16;i++)f(0x222537,0,6.17,.085,1.78,.33,.13,0,pi*i/16);
     for(let i=0;i<16;i++)f(0xf2d49e,0,6.17,.166,1.56,.303,.077,.53,pi*i/16);
     for(let i=0;i<12;i++){
       const a=i*pi/6;
       f(0x312d35,.675*Math.sin(a),6.17+.675*Math.cos(a),.222,.048,.119,.04,0,-a);
     }
     f(iron,.178,6.33,.237,.52,.053,.06,0,.731);
     f(iron,-.065,6.431,.243,.555,.049,.063,0,1.805);
   }
 }
 light(face(X(10),-8),4.72,.55,0xffc48c,.34);
 box(iron,X(10),7.736,-9.25,3.56,.195,3.18);
 for(let i=0;i<18;i++)box(i%3?0x252c40:0x303749,X(10),7.87+i*.098,-9.25,3.49-i*.187,.115,3.06-i*.165);
 pole(iron,X(10),9.84,-9.25,.084,.95);

 // Road gutters, drains and recessed loading-bay guides. Surface variation is
 // baked at metre scale instead of dividing the street into giant tile blocks.
 for(const [x,z,a,len] of [[-11.75-outer/2,3.88,0,6.65+outer],[-15.5-outer,4.07,0,2.46],[X(-16.54),.5,half,13.25],
   [4.45,-4.03,half,8.62],[.9,-8.56,0,7.18],[-.2,6.36,0,9.16],[4.4,4.43,half,3.87],
   [X(13.68),-3.57,half,11.24],[4.58+arcade/2,Z(10.82),0,20.7+arcade],[-10.6,Z(8.57),0,5.2],[-10,4.47,0,5.47]] as const){
   const f=face(x,z,a);
   f(0x414a58,0,.002,0,len,.009,.17);
   f(0x7b8087,0,.008,-.13,len,.018,.094);
   const segments=Math.ceil(len/1.23);
   for(let j=0;j<segments;j++)f(j%3?0x575f6a:0x626a77,((j+.5)/segments-.5)*len,.01,.16,len/segments-.022,.022,.182);
   f(0x232a33,0,.017,0,.74,.025,.29);
   for(let j=-4;j<=4;j++)f(0x59616b,j*.08,.031,0,.041,.022,.282);
 }
 for(const [x,z] of [[X(7.77),-4.45],[-4.95,1.2],[X(6.75),Z(8.3)],[X(-12.75),5.76]] as const){
   pole(0x383d47,x,.003,z,.76,.019);
   pole(0x575b62,x,.017,z,.62,.014);
   for(let i=-2;i<=2;i++)box(0x343c48,x,.026,z+i*.086,.43,.012,.03);
 }
 for(const x of [X(6.82),X(8.10)]){
   box(0xb0a995,x,.003,-4.86,.067,.018,2.27);
   box(0x73757a,x,.004,-4.82,.092,.019,.31);
 }
 box(0xb7ad98,X(7.46),.003,-3.732,1.34,.021,.08);
 for(let i=0;i<13;i++)box(i%3===0?0x88826c:0xc3ae81,-4.04+i*.613,1.134,5.847,.355,.014,.081,-.36);
 // Subtle infill on otherwise exposed stair flanks, with a continuous verge.
 for(const [x,z,w,d,rise,a] of [[-6.463,2,8,4,2,half],[1.5,1.524,4,2,1,0],
     [-1.986,-4.75,3.5,1.75,3.125,half],[-4.469,Z(9.25),4.5,2.25,1.125,half]] as const){
   const f=face(x,z,a);
   f(0x565f6c,0,rise,.015,Math.hypot(w,d),.235,.121,0,(x===1.5||x===-4.469?-1:1)*Math.atan(.5));
 }
 // Roofline tanks and ductwork beyond the courtyards.
 for(const [i,b] of sites.filter(b=>b.kind==='wall').entries()){
   if(b.w<3||b.d<3||b.h<5)continue;
   const x=b.x,z=b.z,y=b.h;
   box(0x515867,x,y+.37,z,2.45,.75,1.7);
   box(0x343e51,x,y+.78,z,2.51,.1,1.8);
   pole(trim,x+.62,y+.98,z,.39,.55);
   pole(iron,x+.62,y+1.25,z,.56,.11);
   if(i%2===0){
     pole(iron,x-.84,y+1.59,z,.066,3.24);
     for(let t=0;t<3;t++)box(trim,x-.84,y+2.47+t*.31,z,1.41-.2*t,.046,.042);
   }
 }
 for(const [x,z,y] of [[1,13.925,4.85],[10,13.925,4.85],[16.92,-8.8,4.98]] as const)
   pole(iron,X(x),4.52,z>0?z+margin:z,.086,(y-4.16)*1.5);
 // Anchor the cantilevered landings with steel braces and shadowed undersides.
 for(const [x,z] of [[-3.86,1.36],[-3.86,-2.81],[-.65,1.36],[-6.29,-10.23]] as const){
   box(iron,x,1.13,z,.087,1.86,.088);
   box(trim,x,.09,z,.114,.18,.114);
 }
 // Keep the supplied skyline open over the clock. Lower roofs show a
 // second block of old workshops, with a few occupied rooms behind them.
 for(let side=0;side<4;side++){
   const a=side*half;
   for(let i=-4;i<=4;i++){
     const n=(i+5)*31+side*7;
     const u=i*8.8+(n%5-2)*.5,depth=35+(n%7)*1.54;
     const street=face(-Math.sin(a)*depth,-Math.cos(a)*depth,a);
     const w=8.17+n%6*.27;
     const h=side===0&&i>=1&&i<=3?8.2+n%3:7.5+(n*13%11)*.69;
     const tint=[0x495a74,0x54657a,0x465674,0x5b667a][n%4]!;
     street(tint,u,h/2,-3,w,h,6);
     street(0x39475c,u,h-.12,.07,w+.18,.26,.22);
     street(0x39475c,u,h-3.16,.03,w,.1,.14);
     if(n%3===1){
       const pitch=.37;
       for(const s of [-1,1]){
         street(0x344157,u+s*w*.25,h+w*.25*Math.tan(pitch),-2.97,w*.55,.24,6.73,0,-s*pitch);
       }
       const rise=w*.5*Math.tan(pitch)/10;
       for(let row=0;row<10;row++)
         street(0x384458,u,h+rise*(row+.5),-3,w*(.95-.1*row),rise+.003,5.84);
       street(0x485264,u+.26*w,h+1.23,-1.57,.61,2.7,.72);
     }else{
       street(0x354358,u+1,h+.49,-1.48,2.66,1,1.97);
       street(0x273345,u+1,h+1.04,-1.48,2.83,.13,2.1);
     }
     for(const s of [-1,1])street(0x3a485d,u+s*(w/2-.23),h-3.11,.06,.21,6.2,.19);
     if(n%3===0){
       street(iron,u-1.8,h+1.38,-.9,.07,2.8,.071);
       for(let k=0;k<3;k++)street(iron,u-1.8,h+2.15+k*.28,-.9,1.61-k*.19,.046,.055);
     }
     for(let j=0;j<6;j++){
       const p=u+(j%3-1)*w*.3,y=h-1.69-Math.floor(j/3)*2.79;
       const light=(n*3+j*7)%13;
       const width=n%3===1?1.21:1.84;
       street(light<2?(light?0x916e57:0x826961):0x334158,p,y,.03,width,1.37,.085,light<2?1.02:0);
       street(0x444d60,p+.08,y,.109,.084,1.41,.07);
       street(0x394459,p,y+.34,.111,width,.116,.065);
       street(0x687280,p,y-.73,.095,width+.28,.106,.188);
     }
   }
 }
 // Curved power lines run along the backs of the warehouses. The lowest
 // wire stays above the highest jump. All ties sit on visible stanchions.
 function wires(x:number,z:number,a:number,anchors:readonly (readonly [number,number,number])[]){
   const view=face(x,z,a);
   for(const [u,y,base] of anchors){
     view(iron,u,(base+y)/2,0,.104,y-base+.14,.106);
     for(const k of [0,.34])view(trim,u,y-k,0,.24,.085,.13);
     view(0x9b6248,u,y+.124,0,.086,.094,.096,1.16);
   }
   for(let i=1;i<anchors.length;i++){
     const [lo,ly]=anchors[i-1]!,[hi,hy]=anchors[i]!;
     const seg=12,s=(hi-lo)/seg;
     for(let k=0;k<2;k++){
       const height=(t:number)=>ly+(hy-ly)*t-4*t*(1-t)*(hi-lo)*(.069+.014*k)-k*.34;
       for(let j=0;j<seg;j++){
         const p=height(j/seg),q=height((j+1)/seg);
         view(0x161c2a,lo+s*(j+.5),(p+q)*.5,0,Math.hypot(s,q-p)+.012,
           k?.022:.036,.031,0,Math.atan2(q-p,s));
       }
     }
   }
 }
 wires(X(-17.34),0,half,[[-12-margin,9.25,8.5],[-1.5,10.2,8.5],[9,9.7,8.5],[16+margin,10.43,8.5]]);
 wires(0,Z(-14.2),0,[[X(-15),10.16,6.5],[-3,10.34,8],[5,9.22,8],[X(16.5),10.21,7.5]]);
 wires(0,Z(14.73),pi,[[-16-margin,8.62,4.25],[-4.6,9.5,4.25],[6.4,8.42,4.25],[16+margin,9.35,4.25]]);
 // Recessed nonslip strips on the three main approaches. Break the worn
 // brass paint into short pieces instead of outlining every step.
 for(const b of sites){
   if(b.kind!=='step')continue;
   const along=b.w>b.d;
   if(!((b.x===-7.5&&b.z>-2)||(b.z===.75)||(b.x===-3&&b.z<-3)||(b.z===4.5&&b.x>4)))continue;
   const f=face(b.x,b.z,along?0:half),l=along?b.w:b.d;
   f(0x4b5361,0,b.h+.003,.171,l-.105,.009,.058);
   if(Math.round(b.h*4)%3===1)for(const sign of [-1,1])
     f(0xb69864,sign*(l/2-.169),b.h+.006,.175,.157,.011,.057,.17);
 }
 if(out.length>6800)throw Error('Village scenery exceeds map ID range');

 return out;
}
