import {build} from 'esbuild';
import {writeFile,readFile} from 'node:fs/promises';
import {zipSync} from 'three/examples/jsm/libs/fflate.module.js';
const labels={fox_gr:'灵狐者 · 保卫者',fox_bl:'灵狐者 · 潜伏者',yun:'云悠悠',rose:'夜玫瑰',zero:'零',swat:'斯沃特',omoh:'奥摩',titan:'绿巨人',red:'红色生化幽灵',nurse:'疯狂宝贝',titan_b:'绿巨人 · 笑脸',nurse_b:'疯狂宝贝 · 卷发'};
const models={};
const files={'manifest.json':await readFile('assets/portrait-cast/manifest.json')};
for(const [id,label] of Object.entries(labels)){
 const file='assets/portrait-cast/'+id+'.glb';
 const bytes=await readFile(file);
 files[id+'.glb']=bytes;
 const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 models[id]={label,base64:bytes.toString('base64'),joints:doc.nodes.length,tris:doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0)};
}
await writeFile('docs/doll-study/portrait-cast.zip',zipSync(files,{level:2}));
const bundle=(await build({entryPoints:['tools/doll-study/turntable.mjs'],bundle:true,minify:true,format:'iife',legalComments:'inline',write:false})).outputFiles[0].text;
await writeFile('docs/doll-study/turntable.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>毛绒反击 · 3D 试装间</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#fff7ef;color:#3d2924;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;display:grid;grid-template-columns:280px 1fr;height:100dvh}
aside{display:flex;flex-direction:column;overflow:auto;padding:32px 20px;gap:18px;background:#302326;color:#fff1de}b{font-size:23px}
small{font-size:12px;letter-spacing:2px;color:#cb9f88}
#list{display:grid;gap:4px;overflow:auto;min-height:0;scrollbar-width:thin;scrollbar-color:#835c52 transparent}aside>*{flex-shrink:0}aside #list{flex-shrink:1}button,a{border:none;font:inherit;cursor:pointer;border-radius:8px;padding:9px 16px;color:inherit;text-decoration:none;background:#ffffff91}
aside button{text-align:left;background:transparent}aside button[aria-pressed=false]:hover{background:#604740}button[aria-pressed=true]{background:#ffe3b5;color:#472e27}
main{position:relative;min-width:0;min-height:0;background:radial-gradient(ellipse at 44% 46%,#faeadf 0%,#ddc0ae 61%,#ac8478 120%)}
#stage{position:absolute;inset:56px 0 60px}canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer{position:absolute;left:21px;right:21px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}header{top:16px;justify-content:space-between}footer{bottom:16px;justify-content:center}#stats{font-size:13px}a{color:#382632;text-align:center;background:#f9d4aa}p{margin-top:auto;color:#d8bfb5;font-size:13px}
@media(min-width:841px) and (max-height:870px){aside{padding:15px 18px;gap:8px}aside button{padding:6px 12px}aside p{margin:3px 0}#list{gap:2px;flex:1;align-content:start}}
@media(min-width:841px) and (max-height:680px){aside small,aside p{display:none}}
@media(max-width:840px){body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr}#list{display:flex;overflow:auto;white-space:nowrap}aside{padding:12px;gap:4px}aside b,aside p,aside small{display:none}aside a{position:absolute;z-index:2;right:12px;top:65px;padding:3px 9px;font-size:12px}#stats{display:none}header{top:7px;left:13px}header b{font-size:17px}button{padding:7px 12px}footer{left:0;right:0;gap:4px}}
</style>
<aside><small>PLUSH STRIKE　/　03</small><b>毛绒反击　试装间</b><div id="list"></div><p>拖动旋转，滚轮缩放。正面纹理取自六张参考图，侧面和背面为补建。此处使用独立展示灯光。</p><a id="download" download>保存当前模型 ↓</a></aside>
<main><header><b id="name"></b><span id="stats"></span></header><div id="stage"></div>
<footer><button data-angle="0">正面</button><button data-angle="65">斜侧</button><button data-angle="90">正侧</button><button data-angle="180">背面</button><button id="spin">旋转</button><button id="walk">走动</button></footer></main>
<script>window.dolls=${JSON.stringify(models)};<\/script>
<script>${bundle.replaceAll('</script','<\\/script')}<\/script></html>`);
console.log(Object.keys(models));
