// Shared by the two renderers. Distances are in local metres before the
// figure scale. Mirror pivot.x for the left side. Centres are joint-relative.
export const standIn = {
  blue: 0x4191d5,
  green: 0x42b985,
  motherWidth: 1.22,
  body: {pivot:[0,0,0], center:[0,.60,0], radius:[.305,.355,.235]},
  head: {pivot:[0,1.17,0], center:[0,0,0], radius:[.290,.297,.265]},
  arm: {pivot:[.32,.785,0], center:[0,-.197,.047], radius:[.108,.301,.118]},
  leg: {pivot:[.146,.352,0], center:[0,-.125,.024], radius:[.124,.227,.148]},
} as const;
