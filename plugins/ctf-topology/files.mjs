/** Read-only, scope-bounded file identity & container header inspector. Never executes files. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const MAX_HASH_BYTES=64*1024*1024;
const MAX_CACHE=512;
const BLOCKED_PREFIXES=['/proc/','/sys/','/dev/','/etc/shadow','/etc/gshadow','/root/.ssh/'];
const BLOCKED_BASENAMES=new Set(['.credentials.yaml','id_rsa','id_ed25519','authorized_keys','known_hosts']);
const OOXML_EXT=new Set(['.xlsx','.xlsm','.docx','.docm','.pptx','.pptm']);

function norm(p){return String(p??'').replace(/\\/g,'/').replace(/\/+/g,'/');}

function elfMeta(header){
  if(header.length<20||header[0]!==0x7f||header[1]!==0x45||header[2]!==0x4c||header[3]!==0x46)return null;
  const bits=header[4]===2?64:header[4]===1?32:null;
  const le=header[5]!==2;
  const u16=off=>le?header.readUInt16LE(off):header.readUInt16BE(off);
  const etype=u16(16),emachine=u16(18);
  const elfType=etype===3?'PIE/DYN':etype===2?'EXEC':etype===1?'REL':'ELF';
  const archMap={3:'x86',62:'x86-64',40:'ARM',183:'AArch64',243:'RISC-V',8:'MIPS'};
  return {format:'elf',bits,endian:le?'le':'be',elf_type:elfType,arch:archMap[emachine]??`machine-${emachine}`};
}

function peMeta(header){
  if(header.length<64||header[0]!==0x4d||header[1]!==0x5a)return null;
  const peOff=header.readUInt32LE(60);
  if(peOff<0||peOff+6>header.length)return {format:'pe'};
  if(header[peOff]===0x50&&header[peOff+1]===0x45&&header[peOff+2]===0&&header[peOff+3]===0){
    const machine=header.readUInt16LE(peOff+4);
    return {format:'pe',arch:machine===0x8664?'x86-64':machine===0x14c?'x86':machine===0xaa64?'AArch64':`pe-0x${machine.toString(16)}`};
  }
  return null;
}

/**
 * Parse ZIP Central Directory member names and byte sizes without decompressing anything.
 */
export function readZipMembersFromFd(fd,fileSize,{maxMembers=400}={}){
  if(fileSize<22)return [];
  const tailLen=Math.min(fileSize,65557);
  const tail=Buffer.alloc(tailLen);
  fs.readSync(fd,tail,0,tailLen,fileSize-tailLen);
  let eocd=-1;
  for(let i=tailLen-22;i>=0;i--){
    if(tail.readUInt32LE(i)===0x06054b50){eocd=i;break;}
  }
  if(eocd<0)return [];
  const totalEntries=tail.readUInt16LE(eocd+10);
  const cdSize=tail.readUInt32LE(eocd+12);
  const cdOffset=tail.readUInt32LE(eocd+16);
  if(cdSize===0||cdOffset+cdSize>fileSize||cdSize>4*1024*1024)return [];
  const cd=Buffer.alloc(cdSize);
  fs.readSync(fd,cd,0,cdSize,cdOffset);
  const members=[];
  let pos=0;
  while(pos+46<=cdSize&&members.length<maxMembers){
    if(cd.readUInt32LE(pos)!==0x02014b50)break;
    const uncompSize=cd.readUInt32LE(pos+24);
    const nameLen=cd.readUInt16LE(pos+28);
    const extraLen=cd.readUInt16LE(pos+30);
    const commentLen=cd.readUInt16LE(pos+32);
    if(pos+46+nameLen>cdSize)break;
    const rawName=cd.slice(pos+46,pos+46+nameLen).toString('utf8').replace(/\\/g,'/');
    if(rawName&&!rawName.endsWith('/')&&rawName.length<=500&&!/[\x00-\x1f]/.test(rawName)){
      members.push({name:rawName,bytes:uncompSize});
    }
    pos+=46+nameLen+extraLen+commentLen;
  }
  return {totalEntries,members};
}

function detectFormat(header,filePath){
  const ext=path.extname(filePath).toLowerCase();
  const elf=elfMeta(header);if(elf)return elf;
  const pe=peMeta(header);if(pe)return pe;
  if(header.length>=6&&header.slice(0,6).toString('ascii')==='PANDA\0')return {format:'ark_abc'};
  if(header.length>=4&&header[0]===0x50&&header[1]===0x4b&&(header[2]===0x03||header[2]===0x05)){
    return {format:OOXML_EXT.has(ext)?'ooxml':ext==='.apk'?'apk':ext==='.jar'?'jar':'zip',isArchive:true};
  }
  if(header.length>=6&&header[0]===0x37&&header[1]===0x7a&&header[2]===0xbc&&header[3]===0xaf)return {format:'7z',isArchive:true};
  if(header.length>=2&&header[0]===0x1f&&header[1]===0x8b)return {format:'gzip',isArchive:true};
  if(header.length>=5&&header.slice(0,5).toString('ascii')==='%PDF-')return {format:'pdf'};
  if(header.length>=16&&header.slice(0,15).toString('ascii')==='SQLite format 3')return {format:'sqlite'};
  if(header.length>=4){
    const magic=header.readUInt32LE(0);
    if(magic===0xa1b2c3d4||magic===0xd4c3b2a1||magic===0x0a0d0d0a)return {format:'pcap'};
  }
  if(ext==='.py')return {format:'python'};
  if(ext==='.js'||ext==='.mjs')return {format:'javascript'};
  if(ext==='.abc')return {format:'ark_abc'};
  if(ext==='.xml'||ext==='.rels')return {format:'xml'};
  if(ext==='.json')return {format:'json'};
  return {format:'file'};
}

function sha256Fd(fd,size){
  const hash=createHash('sha256');
  const buf=Buffer.alloc(Math.min(65536,Math.max(size,1)));
  let pos=0;
  while(pos<size){
    const n=fs.readSync(fd,buf,0,Math.min(buf.length,size-pos),pos);
    if(n<=0)break;
    hash.update(n===buf.length?buf:buf.subarray(0,n));
    pos+=n;
  }
  return hash.digest('hex');
}

export class FileInspector{
  constructor({allowDisk=true}={}){
    this.allowDisk=allowDisk;
    this.cache=new Map();
    this.allowedRoots=new Set(['/tmp','/root/.dsh/attachments']);
    this.allowedFiles=new Set();
  }
  allowHints(hints){
    if(!hints)return;
    for(const ws of hints.workspaces??[]){
      if(typeof ws==='string'&&path.isAbsolute(ws))this.allowedRoots.add(norm(path.resolve(ws)));
    }
    for(const f of hints.files??[]){
      if(typeof f?.path==='string'&&path.isAbsolute(f.path)){
        const resolved=norm(path.resolve(f.path));
        this.allowedFiles.add(resolved);
        this.allowedRoots.add(norm(path.dirname(resolved)));
      }
    }
  }
  allowDirectory(dir){
    if(typeof dir!=='string'||!path.isAbsolute(dir))return;
    const clean=norm(path.resolve(dir));
    if(clean==='/'||clean==='/root'||clean==='/etc'||clean==='/mnt'||clean==='/mnt/c'||clean==='/home')return;
    if(BLOCKED_PREFIXES.some(p=>clean.startsWith(p)))return;
    this.allowedRoots.add(clean);
  }
  isAllowed(candidate){
    if(!this.allowDisk||typeof candidate!=='string'||!path.isAbsolute(candidate))return false;
    const clean=norm(path.resolve(candidate));
    if(BLOCKED_PREFIXES.some(p=>clean.startsWith(p)))return false;
    if(BLOCKED_BASENAMES.has(path.basename(clean)))return false;
    if(clean.includes('/.dsh/')&&!clean.includes('/.dsh/attachments/'))return false;
    if(this.allowedFiles.has(clean))return true;
    for(const root of this.allowedRoots){
      if(clean===root||clean.startsWith(root+'/'))return true;
    }
    return false;
  }
  inspect(candidate,{hints=null}={}){
    if(hints)this.allowHints(hints);
    if(typeof candidate!=='string'||!path.isAbsolute(candidate))return null;
    if(!this.isAllowed(candidate))return null;
    let real;
    try{
      if(!fs.existsSync(candidate))return null;
      real=fs.realpathSync(candidate);
    }catch{return null;}
    if(!this.isAllowed(real)&&!this.isAllowed(candidate))return null;
    let st;
    try{st=fs.statSync(real);}catch{return null;}
    if(!st.isFile()||st.size>MAX_HASH_BYTES)return null;
    const sig=`${st.size}:${Math.trunc(st.mtimeMs)}`;
    const cached=this.cache.get(real);
    if(cached&&cached.sig===sig)return cached.info;
    let fd=null;
    try{
      fd=fs.openSync(real,'r');
      const headerLen=Math.min(st.size,512);
      const header=Buffer.alloc(headerLen);
      if(headerLen>0)fs.readSync(fd,header,0,headerLen,0);
      const meta=detectFormat(header,real);
      const sha256=sha256Fd(fd,st.size);
      let zipInfo=null;
      if(meta.format==='zip'||meta.format==='ooxml'||meta.format==='apk'||meta.format==='jar'){
        try{zipInfo=readZipMembersFromFd(fd,st.size);}catch{zipInfo=null;}
      }
      const info={
        path:norm(candidate),
        realpath:norm(real),
        basename:path.basename(candidate),
        bytes:st.size,
        sha256,
        ...meta,
        ...(zipInfo&&Array.isArray(zipInfo.members)?{members:zipInfo.members,memberTotal:zipInfo.totalEntries}:{})
      };
      if(this.cache.size>=MAX_CACHE)this.cache.clear();
      this.cache.set(real,{sig,info});
      return info;
    }catch{
      return null;
    }finally{
      if(fd!==null){try{fs.closeSync(fd);}catch{}}
    }
  }
}

/**
 * Deterministically parse archive member names from zipinfo, unzip -l, 7z l, or Python ZipInfo output.
 */
export function parseArchiveListingText(text){
  if(typeof text!=='string'||!text)return [];
  const members=new Map();
  const add=(rawName,bytes=null)=>{
    const name=String(rawName??'').trim().replace(/\\/g,'/').replace(/^\/+/,'');
    if(!name||name.endsWith('/')||name.length>300)return;
    if(/^(Name|Length|Date|Time|----|\d+ files?$)/i.test(name))return;
    if(/[\x00-\x1f"'`<>|]/.test(name))return;
    if(!members.has(name))members.set(name,{name,bytes:Number.isSafeInteger(bytes)&&bytes>=0?bytes:null});
  };
  // 1. Python ZipInfo repr: <ZipInfo filename='xl/workbook.xml' ... file_size=1234>
  for(const m of text.matchAll(/<ZipInfo\s+filename=['"]([^'"]+)['"][^>]*?(?:file_size=(\d+))?[^>]*>/g)){
    add(m[1],m[2]?Number(m[2]):null);
  }
  // 2. 7z l -slt blocks: Path = flag.txt \n Size = 296 (skip first archive header block with Type = zip)
  if(/^Path\s*=\s*/m.test(text)){
    const blocks=text.split(/\r?\n\r?\n+/);
    for(const block of blocks){
      if(/^\s*Type\s*=\s*(?:zip|7z|tar|gzip)\s*$/mi.test(block))continue;
      if(/^\s*Folder\s*=\s*\+\s*$/mi.test(block))continue;
      const pm=/^\s*Path\s*=\s*(.+?)\s*$/m.exec(block);
      const sm=/^\s*Size\s*=\s*(\d+)\s*$/m.exec(block);
      if(pm&&!pm[1].startsWith('/'))add(pm[1],sm?Number(sm[1]):null);
    }
  }
  // 3. zipinfo -v entry header: Central directory entry #N:\n---\n\n  [optional diagnostic note]\n\n  filename
  for(const m of text.matchAll(/Central directory entry #\d+:\s*-+\s+([\s\S]{1,240}?)\r?\n\s*offset of local header/g)){
    const lines=m[1].split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!/^There (?:are|is) /i.test(s)&&!s.endsWith('.'));
    if(lines.length)add(lines.at(-1),null);
  }
  // 4. unzip -l tabular lines:  16856  2026-12-19 15:11   palatinepack
  for(const line of text.split(/\r?\n/)){
    const m=/^\s*(\d+)\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?\s+(.+?)\s*$/.exec(line);
    if(m)add(m[2],Number(m[1]));
  }
  return [...members.values()].slice(0,400);
}
