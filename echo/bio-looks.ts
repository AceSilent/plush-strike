// A preference selects a model only. Team, health, and the mother flag
// remain properties of the current round.
export const bioModels=['titan','titan_b','red','nurse','nurse_b'] as const;
export const bioNames=['绿巨人','绿巨人·笑脸','红色生化幽灵','疯狂宝贝','疯狂宝贝·卷发'] as const;
export function bioModel(id:number,mother:boolean,preference?:number){
  const fallback=mother?id%2:2+id%3;
  return bioModels[id===0&&preference!==undefined?preference:fallback]!;
}
