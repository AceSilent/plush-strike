import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmdirSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';

const filename='plush-strike-online.zip';
const digest=data=>createHash('sha256').update(data).digest('hex');
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n').trim();

function notices(project){
  const engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
  const sections=['Plush Strike Online\nThird-party notices'];
  function dependency(root,name,file='LICENSE',extract=s=>s){
    const dir=join(root,'node_modules',name);
    const pkg=JSON.parse(read(join(dir,'package.json')));
    const text=extract(read(join(dir,file))).trim();
    if(pkg.name!==name||!pkg.version||text.length<300)throw new Error('Check license for '+name);
    sections.push(name+' '+pkg.version+'\n\n'+text);
    for(const extra of ['NOTICE','NOTICE.txt','NOTICE.md']){
      if(existsSync(join(dir,extra)))sections.push(name+' '+extra+'\n\n'+read(join(dir,extra)));
    }
  }
  dependency(project,'three');
  dependency(project,'ws');
  dependency(engine,'@dimforge/rapier3d-deterministic-compat');
  // Include the browser bootstrap and bundler helpers, without copying
  // Vite's unrelated development-server dependency list into the release.
  dependency(project,'vite','LICENSE.md',s=>s.split('# Licenses of bundled dependencies')[0]);
  dependency(project,'esbuild','LICENSE.md');
  const credit=read(join(project,'assets/quaternius/README.md'));
  if(!credit.includes('CC0 1.0'))throw new Error('Check Quaternius asset declaration');
  sections.push(credit);
  const cc0=['LICENSE','LICENSE.txt','CC0-1.0.txt'].find(file=>existsSync(join(project,'assets/quaternius',file)));
  if(cc0)sections.push(read(join(project,'assets/quaternius',cc0)));
  else console.warn('Quaternius supplies a CC0 declaration and link in the asset README, with no separate license file.');
  const license=['LICENSE','LICENSE.txt','LICENSE.md'].find(file=>existsSync(join(engine,file)));
  if(license)sections.push('Echo Engine\n\n'+read(join(engine,license)));
  else console.warn('Echo Engine has no root LICENSE file. No license text was inferred.');
  return Buffer.from(sections.join('\n\n------------------------------------------------------------\n\n')+'\n');
}

function directory(dir){
  const stat=lstatSync(dir);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error('Expected a regular release directory');
}
function manifest(project,output){
  const entries=[],seen=new Set();
  function add(name,source,generated){
    const key=name.toLowerCase();
    if(seen.has(key)||name.includes('\\')||name.includes(':')||name.split('/').some(p=>!p||p==='.'||p==='..'))
      throw new Error('Unsafe or duplicate release entry');
    seen.add(key);
    if(source&&!lstatSync(source).isFile())throw new Error('Expected a regular file for '+name);
    const data=generated??readFileSync(source);
    if(!data.length)throw new Error('Empty release file '+name);
    if(!/\.(?:webp|png|jpe?g|woff2|ico|glb|bin)$/i.test(name)){
      const text=data.toString('utf8');
      const ips=text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)??[];
      if(ips.some(ip=>ip!=='0.0.0.0'&&ip!=='127.0.0.1')||
        /(?:\b[A-Za-z]:[\\/]|file:\/\/|\/(?:Users|home)\/|-----BEGIN [A-Z ]*PRIVATE KEY-----|sourceMappingURL=)/i.test(text))
        throw new Error('Check local paths, addresses or private data in '+name);
    }
    entries.push({name,source,inline:generated?.toString('base64'),sha256:digest(data)});
  }
  function collect(base,accept,prefix=''){
    directory(base);
    for(const entry of readdirSync(base,{withFileTypes:true})){
      const name=prefix+entry.name;
      if(entry.isSymbolicLink())throw new Error('Links are not release files');
      if(entry.isDirectory()){
        if(!accept(name+'/'))throw new Error('Unexpected release directory '+name);
        collect(join(base,entry.name),accept,name+'/');
      }else{
        if(!accept(name))throw new Error('Unexpected release file '+name);
        add(name,join(base,entry.name));
      }
    }
  }
  directory(output);
  add('rooms.cjs',join(output,'rooms.cjs'));
  collect(join(output,'www'),name=>name==='www/index.html'||name==='www/assets/'||
    /^www\/assets\/[\w.-]+-[\w-]{8,}\.(?:js|css|webp|png|jpe?g|woff2|svg|ico|glb|bin)$/.test(name),'www/');
  if(!seen.has('www/index.html')||!entries.some(e=>e.name.endsWith('.js')))throw new Error('Incomplete web build');
  const gear=join(output,'Gear');
  directory(gear);
  for(let i=0;i<6;i++)add('Gear/'+i+'.json',join(gear,i+'.json'));
  const deployment=join(project,'deploy');
  directory(deployment);
  // An operator may already have a private .env or TLS keys alongside
  // these templates. Publish only the checked-in deployment files.
  for(const name of ['README.md','compose.yaml','Caddyfile','.env.example'])add(name,join(deployment,name));
  add('THIRD-PARTY-NOTICES.txt',null,notices(project));
  return entries.sort((a,b)=>a.name<b.name?-1:1);
}

// Pass the manifest as UTF-8 data, never as interpolated shell commands.
// Fixed entry order, modes and dates keep identical builds reproducible.
const zipScript=String.raw`
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$reader=[IO.StreamReader]::new([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)
$plan=ConvertFrom-Json -InputObject ($reader.ReadToEnd())
$reader.Dispose()
$zip=[IO.Compression.ZipFile]::Open($plan.target,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($item in $plan.entries) {
    $entry=$zip.CreateEntry($item.name,[IO.Compression.CompressionLevel]::Optimal)
    $entry.LastWriteTime=[DateTimeOffset]::new(2024,1,1,0,0,0,[TimeSpan]::Zero)
    $entry.ExternalAttributes=0x81A40000
    $stream=$entry.Open()
    try {
      if ($item.inline) {
        $bytes=[Convert]::FromBase64String($item.inline)
        $stream.Write($bytes,0,$bytes.Length)
      } else {
        $source=[IO.File]::OpenRead($item.source)
        try {$source.CopyTo($stream)} finally {$source.Dispose()}
      }
    } finally {$stream.Dispose()}
  }
} finally {$zip.Dispose()}
$zip=[IO.Compression.ZipFile]::OpenRead($plan.target)
$sha=[Security.Cryptography.SHA256]::Create()
try {
  if ($zip.Entries.Count -ne $plan.entries.Count) {throw 'Incomplete ZIP'}
  for ($i=0; $i -lt $plan.entries.Count; $i++) {
    $entry=$zip.Entries[$i]
    $item=$plan.entries[$i]
    if ($entry.FullName -cne $item.name) {throw 'Unexpected ZIP path'}
    $stream=$entry.Open()
    try {$hash=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')} finally {$stream.Dispose()}
    if ($hash -ne $item.sha256) {throw 'ZIP content mismatch'}
  }
} finally {$sha.Dispose();$zip.Dispose()}
`;

export async function releaseOnline(project,output){
  const entries=manifest(project,output);
  const releases=join(project,'releases');
  mkdirSync(releases,{recursive:true});
  directory(releases);
  const work=mkdtempSync(join(releases,'.online-'));
  const target=join(work,filename),dest=join(releases,filename);
  try{
    const run=spawnSync(process.platform==='win32'?'powershell.exe':'pwsh',
      ['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(zipScript,'utf16le').toString('base64')],
      {input:JSON.stringify({target,entries}),windowsHide:true,encoding:'utf8'});
    if(run.error)throw run.error;
    if(run.status!==0)throw new Error('Release ZIP failed. '+run.stderr);
    renameSync(target,dest);
    console.log('Verified releases/'+filename+' ('+entries.length+' files)');
    return dest;
  }finally{
    if(existsSync(target))unlinkSync(target);
    rmdirSync(work);
  }
}
