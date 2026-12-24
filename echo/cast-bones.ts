// The one skeleton shared by the twelve portrait dolls. `tools/soft-cast.mjs`
// binds the meshes to it and `echo/cast-rig.ts` poses it every frame.
// L/R follow the viewer looking at the doll's face, as in the art.
export const bones:readonly (readonly [string,number])[]=[
  ['hips',-1],['chest',0],['head',1],['hair',2],['tail',2],['hem',0],
  ['upperL',1],['foreL',6],['handL',7],['upperR',1],['foreR',9],['handR',10],
  ['thighL',0],['shinL',12],['footL',13],['thighR',0],['shinR',15],['footR',16],
];
export const boneIndex:Readonly<Record<string,number>>=Object.fromEntries(bones.map(([name],i)=>[name,i]));
