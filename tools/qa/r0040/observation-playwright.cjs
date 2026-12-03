'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createRequire}=require('node:module');

const VERSION='1.60.0';
const BROWSERS={
  chromium:{name:'chromium-headless-shell',revision:'1223',version:'148.0.7778.96',file:'chromium_headless_shell-1223/chrome-headless-shell-win64/chrome-headless-shell.exe'},
  firefox:{name:'firefox',revision:'1522',version:'150.0.2',file:'firefox-1522/firefox/firefox.exe'},
  webkit:{name:'webkit',revision:'2287',version:'26.4',file:'webkit-2287/Playwright.exe'}
};
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const absolute=value=>typeof value==='string'&&path.isAbsolute(value);
function validateObservationConfig(config){
  const toolchain=config?.toolchain;
  if(config?.schema!=='r0040-native-observation-config-v1'||!absolute(config.reservationFile)||
    Object.keys(config).length!==3||!toolchain||Object.keys(toolchain).length!==4||
    !absolute(toolchain.packageRoot)||!absolute(toolchain.browsersRoot)||!hex(toolchain.packageSha256)||
    !toolchain.executableSha256||Object.keys(toolchain.executableSha256).length!==3||
    !Object.keys(BROWSERS).every(engine=>hex(toolchain.executableSha256[engine])))
    throw Error('point observation requires the programme reservation and exact Playwright toolchain pins');
}

async function digest(file){
  const h=crypto.createHash('sha256');
  for await(const bytes of fs.createReadStream(file))h.update(bytes);
  return h.digest('hex');
}

function executableIdentity(file){
  const stat=fs.lstatSync(file,{bigint:true});
  if(!stat.isFile())throw Error('pinned browser executable is not a regular file');
  return [stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].map(String).join(':');
}

async function packageDigest(root){
  const rows=[];
  async function walk(relative){
    const dir=path.join(root,relative);
    for(const name of fs.readdirSync(dir).sort()){
      const child=path.join(relative,name),file=path.join(root,child),info=fs.lstatSync(file);
      if(info.isDirectory())await walk(child);
      else if(info.isFile())rows.push([child.split(path.sep).join('/'),await digest(file)]);
      else throw Error('Playwright package tree must contain regular files and directories');
    }
  }
  await walk('');
  return crypto.createHash('sha256').update(rows.map(row=>JSON.stringify(row)+'\n').join('')).digest('hex');
}

async function bindPointPlaywright(config,engine){
  validateObservationConfig(config);
  const spec=BROWSERS[engine],pin=config.toolchain;
  if(!spec)throw Error('unknown pinned Playwright browser');
  const packageRoot=fs.realpathSync(pin.packageRoot),browsersRoot=fs.realpathSync(pin.browsersRoot);
  const packageSha256=await packageDigest(packageRoot);
  if(packageSha256!==pin.packageSha256)throw Error('pinned Playwright package digest mismatch');
  const entry=require.resolve(packageRoot),core=createRequire(entry).resolve('playwright-core/package.json');
  if(!entry.startsWith(packageRoot+path.sep)||!core.startsWith(packageRoot+path.sep))throw Error('Playwright modules escaped the pinned package tree');
  const manifest=file=>JSON.parse(fs.readFileSync(file,'utf8'));
  if(manifest(path.join(packageRoot,'package.json')).version!==VERSION||manifest(core).version!==VERSION)
    throw Error('Playwright and its nested core must match the pinned version');
  const registry=path.join(path.dirname(core),'browsers.json');
  const record=manifest(registry).browsers.find(b=>b.name===spec.name);
  if(record?.revision!==spec.revision||record.browserVersion!==spec.version)throw Error('Playwright browser registry differs from the pinned revision');
  const executable=path.resolve(browsersRoot,spec.file);
  if(fs.realpathSync(executable)!==executable)throw Error('pinned browser executable escaped its approved location');
  const initialIdentity=executableIdentity(executable);
  const verifyExecutable=()=>{
    if(executableIdentity(executable)!==initialIdentity)throw Error('pinned browser executable changed after binding');
  };
  const executableSha256=await digest(executable);
  if(executableSha256!==pin.executableSha256[engine])throw Error('pinned browser executable digest mismatch');
  verifyExecutable();
  process.env.PLAYWRIGHT_BROWSERS_PATH=browsersRoot; // Worker-only registry binding, before import.
  const playwright=require(entry);
  return {playwright,verifyExecutable,receipt:{packageRoot,packageSha256,packageVersion:VERSION,coreVersion:VERSION,
    browser:spec.name,revision:spec.revision,browserVersion:spec.version,executable,executableSha256,nodeVersion:process.version}};
}

module.exports={bindPointPlaywright,validateObservationConfig,packageDigest};
