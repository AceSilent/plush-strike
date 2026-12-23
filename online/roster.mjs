// The original numbers remain valid for saved rooms and historical frames.
export const looks = Object.freeze(['yun','fox_gr','fox_bl','rose','zero','swat','omoh']);
export const names = Object.freeze(['云悠悠','灵狐者·深蓝','灵狐者·金色','夜玫瑰','零','斯沃特','奥摩']);
export const validSkin = n => Number.isSafeInteger(n) && n >= 0 && n < looks.length;
export const skinOrDefault = n => validSkin(n) ? n : 0;
export const wireSkin = n => Number.isSafeInteger(n) && n >= 0 && n <= 8 ? n : 0;
export const bioLooks = Object.freeze(['titan','titan_b','red','nurse','nurse_b']);
export const bioNames = Object.freeze(['绿巨人','绿巨人·笑脸','红色生化幽灵','疯狂宝贝','疯狂宝贝·卷发']);
export const validBio = n => Number.isSafeInteger(n) && n>=0 && n<bioLooks.length;
export const bioOrDefault = n => validBio(n) ? n : 0;
const infectedLooks = bioLooks.slice(2);
export function lookOf(p,players=[]) {
  if(p.infected||p.mother){
    // Keep the model choice separate from the gameplay role. Unoccupied
    // seats and recorded lobbies without a preference use their old cast.
    const choice=p.id<0?p.bio:players.find(seat=>seat.id===p.id)?.bio;
    if(validBio(choice))return bioLooks[choice];
  }
  if (p.mother) return p.id % 2 ? 'titan_b' : 'titan';
  if (p.infected) return infectedLooks[p.id % infectedLooks.length];
  const player = p.id < 0 || players.some(seat=>seat.id===p.id);
  return looks[player ? skinOrDefault(p.skin) : p.id % looks.length];
}
// Legacy practice frames also used slot 0. Only an occupied seat should
// display the study, including a seat reserved while its owner reconnects.
export const useStudy = (p,players) => !p.infected && !p.mother && p.skin === 0 &&
  players.some(seat => seat.id === p.id);
