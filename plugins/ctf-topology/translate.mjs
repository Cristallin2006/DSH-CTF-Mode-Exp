/**
 * Deterministic, offline CTF technical step-label translator (EN -> ZH).
 * Pure display-layer helper: never calls external models and never alters session logs.
 */

const HAS_CJK=/[\u4e00-\u9fff]/;

// Case-sensitive exact uppercase sheet/domain identifiers first, then case-insensitive acronyms
const CASE_SENSITIVE_KEEP=new Set(['BITS','WEIGHTS','VERIFY','SUM','LLM']);

const KEEP_EXACT=new Map([
  ['elf','ELF'],['pe','PE'],['pie','PIE'],['nx','NX'],['aslr','ASLR'],['relro','RELRO'],
  ['canary','Canary'],['plt','PLT'],['got','GOT'],['rop','ROP'],['ret2libc','ret2libc'],
  ['srop','SROP'],['fsop','FSOP'],['uaf','UAF'],['oob','OOB'],['heap','堆'],['stack','栈'],
  ['cfg','CFG'],['ast','AST'],['ssa','SSA'],['ir','IR'],['vm','VM'],['jit','JIT'],
  ['zip','ZIP'],['eocd','EOCD'],['ooxml','OOXML'],['xlsx','XLSX'],['docx','DOCX'],
  ['xml','XML'],['json','JSON'],['yaml','YAML'],['csv','CSV'],['pdf','PDF'],['png','PNG'],
  ['pcap','PCAP'],['pcapng','PCAPNG'],['tcp','TCP'],['udp','UDP'],['tls','TLS'],['dns','DNS'],
  ['http','HTTP'],['https','HTTPS'],['url','URL'],['uri','URI'],['api','API'],['rpc','RPC'],
  ['jwt','JWT'],['csrf','CSRF'],['ssrf','SSRF'],['ssti','SSTI'],['sqli','SQLi'],['xss','XSS'],
  ['xxe','XXE'],['rce','RCE'],['lfi','LFI'],['waf','WAF'],
  ['rsa','RSA'],['aes','AES'],['des','DES'],['rc4','RC4'],['ecc','ECC'],['lwe','LWE'],
  ['prng','PRNG'],['crc','CRC'],['xor','XOR'],['md5','MD5'],['sha1','SHA-1'],['sha256','SHA-256'],
  ['ascii','ASCII'],['utf-8','UTF-8'],['unicode','Unicode'],['base64','Base64'],['hex','十六进制'],
  ['python','Python'],['libreoffice','LibreOffice'],['calc','Calc'],['excel','Excel'],
  ['ghidra','Ghidra'],['gdb','GDB'],['frida','Frida'],['qemu','QEMU'],['sage','SageMath'],
  ['rodata','.rodata'],['xref','交叉引用'],['xrefs','交叉引用'],['init','初始化'],['initializers','初始化函数'],
  ['flag','flag']
]);

// Imperative leading verbs (lowercase)
const VERBS=new Map([
  ['inspect','检查'],['check','核查'],['verify','校验'],['validate','验证'],['cross-validate','交叉验证'],
  ['confirm','确认'],['clarify','明确'],['identify','识别'],['review','复查'],['locate','定位'],['look','查找'],
  ['find','查找'],['search','搜索'],['scan','扫描'],['enumerate','枚举'],['probe','探测'],['test','测试'],
  ['list','列出'],['show','查看'],['print','打印'],['read','读取'],['dump','导出'],['query','查询'],
  ['summarize','汇总'],['collect','收集'],['document','记录'],['save','保存'],['link','关联'],
  ['extract','提取'],['unpack','解包'],['decode','解码'],['decrypt','解密'],['recover','还原'],
  ['parse','解析'],['disassemble','反汇编'],['decompile','反编译'],['analyze','分析'],['diff','比对'],
  ['implement','实现'],['write','编写'],['create','创建'],['build','构建'],['generate','生成'],
  ['regenerate','重新生成'],['craft','构造'],['forge','伪造'],['compile','编译'],
  ['add','补充'],['fix','修复'],['correct','修正'],['patch','修补'],['escape','转义'],['update','更新'],['edit','修改'],
  ['run','运行'],['rerun','重新运行'],['execute','执行'],['evaluate','计算评估'],['attempt','尝试'],
  ['compute','计算'],['calculate','计算'],['solve','求解'],['invert','逆推'],['factor','分解'],
  ['brute','爆破'],['brute-force','爆破'],['compare','对比'],['round-trip','往返验证'],['stop','停止'],
  ['fetch','请求'],['send','发送'],['upload','上传'],['download','下载'],['connect','连接'],
  ['exploit','利用'],['bypass','绕过'],['inject','注入'],['leak','泄漏'],['trigger','触发'],
  ['fuzz','模糊测试'],['replay','重放'],['capture','捕获'],['debug','调试'],['emulate','模拟执行'],['trace','追踪']
]);

const DISPLAY_VERBS=new Set(['列出','查看','打印','汇总','收集','保存','检查']);

const PHRASES=[
  ['dead-code xrefs','死代码交叉引用'],
  ['call graph','调用图'],
  ['security properties','安全保护属性'],
  ['input file metadata','输入文件元数据'],
  ['archive metadata','归档元数据'],
  ['zip container members','ZIP 容器成员'],
  ['zip trailing bytes','ZIP 尾部附加字节'],
  ['zip layout','ZIP 结构布局'],
  ['eocd entry count field','EOCD 条目计数字段'],
  ['eocd/trailing checks','EOCD 与尾部字节检查'],
  ['sample triage data','样本初筛信息'],
  ['sample binary','样本程序'],
  ['target ciphertext','目标密文'],
  ['reproducible recovery script','可复现还原脚本'],
  ['reproducible recovery','可复现还原'],
  ['static-extraction and solver script','静态提取与求解脚本'],
  ['complete solver script','完整求解脚本'],
  ['solver script','求解脚本'],
  ['inverse transforms','逆变换逻辑'],
  ['transform order','变换顺序'],
  ['forward model','正向模型'],
  ['test input','测试输入'],
  ['1-byte input','单字节输入'],
  ['isolated directory','隔离目录'],
  ['original archive','原始压缩包'],
  ['original hash','原始哈希'],
  ['deliverable files','交付产物文件'],
  ['file comparisons','文件比对结果'],
  ['final hashes','最终哈希'],
  ['prior artifacts','既有分析产物'],
  ['verification transcript','验证记录'],
  ['validation artifacts','验证产物'],
  ['evidence outputs','证据输出'],
  ['key elf functions','关键 ELF 函数'],
  ['elf symbols','ELF 符号表'],
  ['elf headers','ELF 文件头'],
  ['init arrays','初始化函数表 (init_array)'],
  ['rodata strings','只读数据段字符串'],
  ['file type','文件类型'],
  ['attachment hash','附件哈希'],
  ['hidden worksheets xml','隐藏工作表 XML'],
  ['hidden feature markers','隐藏特征标记'],
  ['no hidden members','无隐藏成员'],
  ['hidden members','隐藏成员'],
  ['textual elements','文本元素'],
  ['attribute strings','属性字符串'],
  ['cached values','缓存结果值'],
  ['boolean cell format','布尔单元格格式'],
  ['boolean cells','布尔单元格'],
  ['styles xml','样式表 XML'],
  ['sheet feature tags','工作表特征标签'],
  ['sheet formulas','工作表公式'],
  ['app metadata','文档应用元数据'],
  ['patched candidate workbook','修补后的候选工作簿'],
  ['patched workbook','修补后的工作簿'],
  ['formula-engine validation','公式引擎验证'],
  ['formula evaluation packages','公式计算依赖包'],
  ['formula evaluation','公式求值'],
  ['formula-evaluator results','公式求值结果'],
  ['formulas evaluator','formulas 求值器'],
  ['formulas evaluation','formulas 求值'],
  ['formulas library api','formulas 库接口'],
  ['formulas library','formulas 库'],
  ['formulas package','formulas 包'],
  ['spreadsheet engines','表格计算引擎'],
  ['spreadsheet tools','表格分析工具'],
  ['python library availability','Python 依赖库可用性'],
  ['portable libreoffice installations','便携版 LibreOffice 环境'],
  ['background find job','后台查找任务'],
  ['report generator','报告生成脚本'],
  ['validation wording','验证表述'],
  ['remaining report sections','其余报告章节'],
  ['generated report','生成的报告'],
  ['key outputs','关键输出'],
  ['group structure','分组结构'],
  ['check scores','校验得分'],
  ['each character','每个字符'],
  ['login endpoint','登录接口']
];

const NOUNS=new Map([
  ['a',''],['an',''],['the',''],['no','无'],['all','全部'],['each','每个'],['other','其他'],['existing','已有'],
  ['available','可用'],['complete','完整'],['individual','逐项'],['remaining','剩余'],['literal','字面'],
  ['key','关键'],['raw','原始'],['original','原始'],['final','最终'],['prior','先前'],['start','开头部分'],
  ['hidden','隐藏'],['extracted','已解压'],['patched','修补后'],['generated','生成'],
  ['isolated','隔离'],['portable','便携'],['reproducible','可复现'],['target','目标'],['network','网络'],
  ['analysis','分析'],['spreadsheet','表格'],['triage','初筛'],['payload','载荷'],['request','请求'],['response','响应'],
  ['endpoint','接口'],['endpoints','接口'],['parameter','参数'],['parameters','参数'],['cookie','Cookie'],['token','令牌'],
  ['candidate','候选结果'],['sample','样本'],['samples','样本'],['binary','二进制程序'],
  ['archive','压缩包'],['container','容器'],['package','归档包'],['packages','依赖包'],
  ['attachment','附件'],['file','文件'],['files','文件'],['directory','目录'],['workspace','工作区'],
  ['path','路径'],['paths','路径'],['member','成员'],['members','成员'],['entry','条目'],['contents','内容'],
  ['hash','哈希'],['hashes','哈希'],['size','大小'],['sizes','大小'],['bytes','字节'],['offset','偏移'],['offsets','偏移'],
  ['metadata','元数据'],['header','头部'],['headers','头部'],['section','节区'],['sections','章节'],
  ['symbol','符号'],['symbols','符号'],['import','导入函数'],['imports','导入表'],
  ['string','字符串'],['strings','字符串'],['function','函数'],['functions','函数'],
  ['algorithm','算法'],['model','模型'],['script','脚本'],['scripts','脚本'],['solver','求解器'],
  ['input','输入'],['output','输出'],['outputs','输出'],['result','结果'],['results','结果'],
  ['value','值'],['values','值'],['keys','键'],['score','得分'],['scores','得分'],['margin','余量'],['margins','余量'],
  ['weight','权重'],['weights','权重'],['character','字符'],['formula','公式'],['formulas','公式'],
  ['cell','单元格'],['cells','单元格'],['sheet','工作表'],['worksheets','工作表'],['workbook','工作簿'],
  ['dimensions','维度范围'],['styles','样式'],['format','格式'],
  ['keyword','关键字'],['keywords','关键字'],['feature','特征'],['scan','扫描'],
  ['validator','校验器'],['evaluators','求值器'],['evaluator','求值器'],['engine','引擎'],['engines','引擎'],
  ['library','库'],['toolchain','工具链'],['tools','工具'],['mode','模式'],['behavior','行为'],
  ['braces','花括号'],['report','报告'],['observations','观察结论'],['artifacts','产物'],
  ['verification','验证'],['validation','验证'],['unchanged','未被修改'],['availability','可用性']
]);

function padCjkAscii(str){
  return String(str)
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9_.[])/g,'$1 $2')
    .replace(/([A-Za-z0-9_\]])([\u4e00-\u9fff])/g,'$1 $2')
    .replace(/\s+/g,' ')
    .trim();
}

function isCodeOrIdentifier(tok){
  if(!tok)return false;
  if(CASE_SENSITIVE_KEEP.has(tok))return true;
  if(/^[./~*-]/.test(tok)||/[/*\\[\]{}=<>]/.test(tok))return true;
  if(/^0x[0-9a-fA-F]+$/i.test(tok)||/\d/.test(tok))return true;
  if(/\.[A-Za-z0-9]{1,8}$/.test(tok))return true;
  if(/_/.test(tok))return true;
  if(/[a-z][A-Z]/.test(tok))return true;
  if(/^[A-Z0-9]{1,6}$/.test(tok)&&!KEEP_EXACT.has(tok.toLowerCase())&&!VERBS.has(tok.toLowerCase())&&!NOUNS.has(tok.toLowerCase()))return true;
  return false;
}

function translateNounPhrase(rawText){
  let text=String(rawText??'').trim();
  if(!text)return '';
  if(HAS_CJK.test(text))return text;

  const whetherHas=/^whether\s+(.+?)\s+has\s+(.+)$/i.exec(text);
  if(whetherHas){
    return `${translateNounPhrase(whetherHas[1])}是否支持${translateNounPhrase(whetherHas[2])}`;
  }
  const whichProd=/^which\s+(.+?)\s+produced\s+(.+)$/i.exec(text);
  if(whichProd){
    return `哪个${translateNounPhrase(whichProd[1])}产出了${translateNounPhrase(whichProd[2])}`;
  }
  // "X of Y" -> "Y 的 X"
  const ofMatch=/^([A-Za-z0-9 _-]+?)\s+of\s+(.+)$/i.exec(text);
  if(ofMatch&&!/\band\b/i.test(ofMatch[1])){
    return `${translateNounPhrase(ofMatch[2])}的${translateNounPhrase(ofMatch[1])}`;
  }

  const protectedTokens=[];
  const protect=s=>{
    const id=`__ID${protectedTokens.length}__`;
    protectedTokens.push(s);
    return id;
  };

  let work=text.replace(/(['"`][^'"`]+['"`])/g,m=>protect(m));
  for(const tok of CASE_SENSITIVE_KEEP){
    work=work.replace(new RegExp(`\\b${tok}\\b`,'g'),()=>protect(tok));
  }
  for(const [en,zh] of PHRASES){
    const re=new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'gi');
    work=work.replace(re,()=>protect(zh));
  }

  const parts=work.split(/(\s*,\s*and\s+|\s*,\s*|\s+and\s+|\s+vs\.?\s+)/i);
  const out=[];
  for(const part of parts){
    if(!part.trim())continue;
    if(/^\s*,\s*and\s+$/i.test(part)||/^\s+and\s+$/i.test(part)){out.push('与');continue;}
    if(/^\s*,\s*$/.test(part)){out.push('、');continue;}
    if(/^\s+vs\.?\s+$/i.test(part)){out.push(' 对比 ');continue;}

    const words=part.trim().split(/\s+/);
    const rendered=[];
    for(const w of words){
      const ph=/^__ID(\d+)__$/.exec(w);
      if(ph){rendered.push(protectedTokens[Number(ph[1])]);continue;}
      const clean=w.replace(/^[,;:()]+|[,;:()]+$/g,'');
      if(CASE_SENSITIVE_KEEP.has(clean)){rendered.push(clean);continue;}
      const lower=clean.toLowerCase();
      if(KEEP_EXACT.has(lower)){rendered.push(KEEP_EXACT.get(lower));continue;}
      if(isCodeOrIdentifier(clean)){rendered.push(clean);continue;}
      if(NOUNS.has(lower)){
        const zh=NOUNS.get(lower);
        if(zh)rendered.push(zh);
        continue;
      }
      if(VERBS.has(lower)){rendered.push(VERBS.get(lower));continue;}
      rendered.push(clean);
    }
    let joined='';
    for(const piece of rendered){
      if(!piece)continue;
      if(joined&&/[A-Za-z0-9_)]$/.test(joined)&&/^[A-Za-z0-9_.(]/.test(piece))joined+=' '+piece;
      else joined+=piece;
    }
    out.push(joined);
  }
  let res=out.join('');
  res=res.replace(/__ID(\d+)__/g,(_,i)=>protectedTokens[Number(i)]??'');
  return padCjkAscii(res.replace(/、+/g,'、').replace(/^、|、$/g,''));
}

function translateSingleClause(clause){
  const trimmed=clause.trim();
  if(!trimmed||HAS_CJK.test(trimmed))return trimmed;

  const lookFor=/^(?:look|check)\s+for\s+(.+)$/i.exec(trimmed);
  if(lookFor)return padCjkAscii(`查找${translateNounPhrase(lookFor[1])}`);

  const searchFor=/^search\s+(.+?)\s+for\s+(.+)$/i.exec(trimmed);
  if(searchFor)return padCjkAscii(`在${translateNounPhrase(searchFor[1])}中搜索${translateNounPhrase(searchFor[2])}`);

  const doubleVerb=/^([A-Za-z-]+)\s+and\s+([A-Za-z-]+)\s+(.+)$/.exec(trimmed);
  if(doubleVerb){
    const v1=VERBS.get(doubleVerb[1].toLowerCase()),v2=VERBS.get(doubleVerb[2].toLowerCase());
    if(v1&&v2)return padCjkAscii(renderVerbPredicate(`${v1}并${v2}`,doubleVerb[3]));
  }

  const firstSpace=trimmed.indexOf(' ');
  if(firstSpace<0){
    const v=VERBS.get(trimmed.toLowerCase());
    return v??trimmed;
  }
  const head=trimmed.slice(0,firstSpace).toLowerCase();
  const verbZh=VERBS.get(head);
  if(!verbZh)return translateNounPhrase(trimmed);
  const rest=trimmed.slice(firstSpace+1).trim();
  return padCjkAscii(renderVerbPredicate(verbZh,rest));
}

function renderVerbPredicate(verbZh,rest){
  let core=rest,purpose='',suffix='';
  const toVerb=/^(.+?)\s+to\s+([A-Za-z-]+(?:\s+.+)?)$/.exec(core);
  if(toVerb&&VERBS.has(toVerb[2].split(/\s+/)[0].toLowerCase())){
    core=toVerb[1];
    purpose=`以${translateSingleClause(toVerb[2])}`;
  }else{
    const forNoun=/^(.+?)\s+for\s+(.+)$/i.exec(core);
    if(forNoun){
      core=forNoun[1];
      purpose=`（用于${translateNounPhrase(forNoun[2])}）`;
    }
  }

  // Handle trailing location "in/under <loc>" first if preceded by another preposition like "on"
  let prefix='';
  const locTail=/^(.+?)\s+(in|from|under|via|using|through)\s+([^,]+)$/i.exec(core);
  if(locTail){
    core=locTail[1];
    const prep=locTail[2].toLowerCase();
    const pObj=translateNounPhrase(locTail[3]);
    if(prep==='via'||prep==='using'||prep==='through')prefix=`通过${pObj}`;
    else if(prep==='from')prefix=`从${pObj}中`;
    else if(prep==='under')prefix=`在${pObj}下`;
    else prefix=`在${pObj}中`;
  }

  const secondPrep=/^(.+?)\s+(on|with)\s+(.+)$/i.exec(core);
  if(secondPrep){
    core=secondPrep[1];
    const prep=secondPrep[2].toLowerCase();
    const pObj=translateNounPhrase(secondPrep[3]);
    if(prep==='on'){
      prefix=`${prefix}针对${pObj}`;
    }else if(DISPLAY_VERBS.has(verbZh)){
      suffix=`（附${pObj}）`;
    }else{
      prefix=`${prefix}使用${pObj}`;
    }
  }

  const obj=translateNounPhrase(core);
  return `${prefix}${verbZh}${obj}${suffix}${purpose}`;
}

export function translateStepLabel(rawLabel,{isObservation=false}={}){
  if(typeof rawLabel!=='string')return '';
  const text=rawLabel.trim();
  if(!text)return '';

  const stepPrefix=/^(#\d+\s+)(.+)$/.exec(text);
  if(stepPrefix)return stepPrefix[1]+translateStepLabel(stepPrefix[2]);

  if(isObservation&&/\s+result$/i.test(text)&&text.toLowerCase()!=='bash result'){
    const base=text.slice(0,-7).trim();
    return `${translateStepLabel(base)} · 结果`;
  }

  if(/^Intent\s+/i.test(text)){
    return `解题任务：${text.slice(7).trim()}`;
  }

  if(HAS_CJK.test(text))return text;

  if(text==='bash')return '执行终端命令';
  if(text==='bash result')return '终端命令结果';
  const toolMatch=/^(read_image|read|write|edit|glob|grep|web_fetch)\s+(.+)$/.exec(text);
  if(toolMatch){
    const map={
      read:'读取文件',write:'写入文件',edit:'修改文件',read_image:'查看图像',
      glob:'匹配路径',grep:'搜索文本',web_fetch:'请求网页'
    };
    return `${map[toolMatch[1]]??toolMatch[1]} ${toolMatch[2]}`;
  }

  const tokens=text.split(/\s+/);
  const clauses=[];
  let cur=[];
  for(let i=0;i<tokens.length;i++){
    if(tokens[i].toLowerCase()==='and'&&cur.length>=2&&i+1<tokens.length){
      const nextWord=tokens[i+1].toLowerCase();
      if(VERBS.has(nextWord)){
        clauses.push(cur.join(' '));
        cur=[];
        continue;
      }
    }
    cur.push(tokens[i]);
  }
  if(cur.length)clauses.push(cur.join(' '));

  return clauses.map(translateSingleClause).join('，并');
}
