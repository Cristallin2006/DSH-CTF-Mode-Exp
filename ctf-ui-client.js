window.__ModuleLoader__.load({id:'@cristallin2006/dsh-ctf-mode',factory:require=>{
  const React=require('react'),h=React.createElement;
  const labels={auto:'自动判断',solo:'优先单兵',orchestrated:'优先编排',supervised:'实验监管'};
  const routes={solo:'单兵解题',orchestrated:'编排协作',supervised:'监管编排',selection_required:'待判断',not_live:'待恢复'};
  // A native dialog enters the browser top layer: header overflow and sibling
  // stacking contexts cannot clip it or intercept clicks on its controls.
  const style=`.ctf-controls{font-size:12px;flex:none}.ctf-panel{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(420px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:16px;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#242426);color:var(--dsw-alias-label-primary,#eee);font-size:14px;line-height:1.5;white-space:normal;overflow-wrap:anywhere;box-shadow:0 8px 24px #0004}.ctf-panel::backdrop{background:#0006}.ctf-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.ctf-panel-heading h2{margin:0;font-size:16px;font-weight:600}.ctf-panel p,.ctf-settings p{line-height:1.6;margin:8px 0;opacity:.8}.ctf-controls button,.ctf-settings button,.ctf-settings select,.ctf-topo-page button{font:inherit;color:inherit;background:transparent;border:1px solid var(--dsw-alias-border-l3,#666);border-radius:6px;padding:6px 11px;cursor:pointer;transition:background .15s,border-color .15s}.ctf-controls .ctf-trigger{white-space:nowrap;padding:5px 9px}.ctf-controls button:disabled,.ctf-settings button:disabled,.ctf-topo-page button:disabled{opacity:.4;cursor:default}.ctf-controls :focus-visible,.ctf-settings :focus-visible,.ctf-topo-page :focus-visible{outline:2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color,#8aafff);outline-offset:3px}.ctf-choices{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.ctf-choices label{display:flex;gap:4px;align-items:center;min-height:32px}.ctf-panel fieldset{border:0;padding:0;margin:0;min-width:0}.ctf-panel hr{border:0;border-top:1px solid var(--dsw-alias-border-l3,#555);margin:12px 0}.ctf-error{color:var(--text-danger,#ffb1b1);overflow-wrap:anywhere}.ctf-settings{max-width:640px}.ctf-settings h2{font-size:18px;font-weight:600;margin-bottom:12px}.ctf-settings select{display:block;margin:12px 0;background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-settings option{background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-receipts{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}`;
  const topologyStyle=`
    @keyframes ctfTopoDash{to{stroke-dashoffset:-20}}
    .ctf-topo-page{isolation:isolate;box-sizing:border-box;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:auto;padding:16px 24px calc(var(--dsh-composer-height,152px) + 28px);color:var(--dsw-alias-label-primary,#eee);background:var(--dsw-alias-bg-layer-1,#1b1c20);font-size:13px;line-height:1.5}
    .ctf-topo-inner{width:min(1420px,100%);margin:0 auto;display:flex;flex-direction:column;gap:10px}
    .ctf-topo-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l3,#3c3e47)}
    .ctf-topology-tabs,.ctf-topology-view{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}
    .ctf-topology-tabs button[aria-pressed="true"],.ctf-topology-view button[aria-pressed="true"],.ctf-topo-hud button[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#8aafff);background:var(--dsw-alias-interactive-bg-active,#293552)}
    .ctf-topology-meta{display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;font-size:12px;opacity:.85}
    .ctf-topology-note{font-size:12px;opacity:.7}
    .ctf-topology-msg{font-size:13px;opacity:.82;margin:2px 0}
    .ctf-topo-split{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(320px,1fr);gap:14px;align-items:start}
    @media (max-width:980px){.ctf-topo-split{grid-template-columns:minmax(0,1fr)}}
    .ctf-topo-main{min-width:0;display:flex;flex-direction:column;gap:8px}
    .ctf-topo-side{min-width:0;position:sticky;top:8px}
    .ctf-topology-canvas{position:relative;min-height:420px;max-height:600px;overflow:auto;border:1px solid var(--dsw-alias-border-l3,#424550);border-radius:12px;background:radial-gradient(circle at 50% 0%,rgba(115,169,255,.05),transparent 70%),var(--dsw-alias-bg-layer-2,#202227);box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
    .ctf-topo-hud{position:sticky;top:8px;left:8px;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px 0;pointer-events:none}
    .ctf-topo-hud-group{display:flex;gap:5px;align-items:center;pointer-events:auto;background:rgba(26,27,32,.84);backdrop-filter:blur(6px);padding:4px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.1)}
    .ctf-topo-hud button{font-size:11px;padding:3px 8px;border-radius:5px;border-color:rgba(255,255,255,.14)}
    .ctf-topo-hud span{font-size:11px;opacity:.75;padding:0 4px;font-variant-numeric:tabular-nums}
    .ctf-topology-graph{display:block;width:100%;height:auto;user-select:none}
    .ctf-topology-node{cursor:pointer;transition:opacity .18s ease}
    .ctf-topology-node:hover .ctf-node-box{stroke:#9dbbff;stroke-width:1.6}
    .ctf-topology-edge{transition:opacity .18s ease,stroke .18s ease,stroke-width .18s ease}
    .ctf-topology-edge-flow{stroke-dasharray:6 4;animation:ctfTopoDash 1.1s linear infinite}
    .ctf-topology-dim{opacity:.24}
    .ctf-topology-legend{display:flex;gap:8px 14px;flex-wrap:wrap;font-size:12px;margin:2px 0}
    .ctf-topology-legend i{display:inline-block;width:8px;height:8px;border-radius:3px;margin-right:5px}
    .ctf-topology-timeline,.ctf-topology-ledger{display:flex;flex-direction:column;gap:4px;max-height:540px;overflow:auto;border:1px solid var(--dsw-alias-border-l3,#484b56);border-radius:12px;padding:10px;background:var(--dsw-alias-bg-layer-2,#222328)}
    .ctf-topology-timeline-intent,.ctf-topology-sec{font-size:12px;font-weight:600;opacity:.92;padding:6px 8px}
    .ctf-topology-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font:inherit;font-size:12px;color:inherit;background:transparent;border:0;border-bottom:1px solid var(--dsw-alias-border-l3,#3b3d46);border-radius:4px;padding:7px 8px;cursor:pointer}
    .ctf-topology-row:hover,.ctf-topology-row-selected{background:var(--dsw-alias-interactive-bg-active,#2a3550)}
    .ctf-topology-row-index{flex:none;opacity:.78;font-variant-numeric:tabular-nums}
    .ctf-topology-row-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ctf-topology-row-meta{flex:none;font-size:11px;opacity:.68}
    .ctf-topology-chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}
    .ctf-topology-chip{font-size:11px;padding:3px 9px;border-radius:12px;border:1px solid var(--dsw-alias-border-l3,#666);background:var(--dsw-alias-bg-layer-1,#1e1f24);cursor:pointer}
    .ctf-topology-card{padding:14px 16px;border:1px solid var(--dsw-alias-border-l3,#4a4d58);border-radius:12px;background:var(--dsw-alias-bg-layer-2,#24252b);font-size:13px;line-height:1.55;box-shadow:0 4px 16px rgba(0,0,0,.18)}
    .ctf-topology-card-empty{opacity:.75;font-size:12.5px}
    .ctf-topology-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}
    .ctf-topology-card-title{font-size:14px;font-weight:600}
    .ctf-topology-badges{display:flex;gap:6px;flex-wrap:wrap}
    .ctf-topology-badge{font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l3,#666);opacity:.92}
    .ctf-topology-badge-ok{border-color:#4c956c;color:#a7f3d0}
    .ctf-topology-badge-warn{border-color:#d97706;color:#fde68a}
    .ctf-topology-badge-err{border-color:#e11d48;color:#fecdd3}
    .ctf-topology-grid{display:grid;grid-template-columns:1fr;gap:6px;margin:8px 0}
    .ctf-topology-kv{font-size:12px}
    .ctf-topology-kv span{opacity:.65;margin-right:6px}
    .ctf-topology-list{margin:6px 0;padding-left:18px;font-size:12px}
    .ctf-topology-list li{margin:3px 0}
    .ctf-topology-bar{height:6px;border-radius:4px;background:var(--dsw-alias-bg-layer-1,#1a1b1f);overflow:hidden;margin-top:4px}
    .ctf-topology-bar>i{display:block;height:100%;background:#57c7c7}
    .ctf-topology-raw{margin-top:10px;font-size:11px;opacity:.75}
    .ctf-topology-raw summary{cursor:pointer;user-select:none}
    .ctf-topology-raw pre{max-height:160px;overflow:auto;margin:6px 0 0;padding:8px;border-radius:6px;background:var(--dsw-alias-bg-layer-1,#1a1b1f);white-space:pre-wrap;overflow-wrap:anywhere}
    .ctf-topo-inactive{max-width:520px;margin:48px auto;padding:20px 24px;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:10px;background:var(--dsw-alias-bg-layer-2,#26262a);text-align:center}
  `;
  async function call(remote,method,request){const r=await remote.ctfUi[method](request);if(!r.ok)throw Error(r.error?.message??'操作失败');return r.value;}
  function Header({sessionId,useSessions,remote}){
    const preset=useSessions(s=>s.byId[sessionId]?.projectionValues?.agentPreset);
    const [state,setState]=React.useState(null),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false),[open,setOpen]=React.useState(false);
    const generation=React.useRef(0),mutating=React.useRef(false),panel=React.useRef(null),trigger=React.useRef(null);
    const panelId=React.useId();
    const load=React.useCallback(async(clearError=false)=>{
      if(mutating.current)return;
      const n=++generation.current;
      try{const value=await call(remote,'status',{session_id:sessionId});if(n===generation.current){setState(value);if(clearError)setError('');}}
      catch(e){if(n===generation.current)setError(e.message);}
    },[sessionId,remote]);
    React.useEffect(()=>{
      mutating.current=false;setBusy(false);setState(null);setError('');setOpen(false);if(preset!=='ctf-exp')return;
      load();const timer=setInterval(()=>{if(document.visibilityState==='visible')load();},10000);
      return ()=>{clearInterval(timer);generation.current++;};
    },[preset,load]);
    React.useEffect(()=>{
      const dialog=panel.current;if(!dialog)return;
      if(open){dialog.showModal();load();}
      else if(dialog.open)dialog.close();
      return ()=>{if(dialog.open)dialog.close();};
    },[open,load]);
    function close(){setOpen(false);trigger.current?.focus();}
    async function change(action,value){
      if(mutating.current||!state?.live||!state.idle)return;
      setBusy(true);setError('');mutating.current=true;const ticket=++generation.current;
      let failed=false;
      try{const result=await call(remote,'change',{session_id:sessionId,action,value,expected_revision:state.revision});if(ticket===generation.current)setState(result);}
      catch(e){if(ticket===generation.current){setError(e.message);failed=true;}}
      finally{if(ticket===generation.current){mutating.current=false;setBusy(false);if(failed)load();}}
    }
    if(preset!=='ctf-exp')return null;
    const disabled=busy||!state?.live||!state.idle;
    const locked=!!state?.locked_mode;
    return h('div',{className:'ctf-controls'},
      h('button',{className:'ctf-trigger',type:'button',ref:trigger,'aria-haspopup':'dialog','aria-expanded':open,'aria-controls':panelId,title:'CTF 执行偏好、实际模式与就绪状态',onClick:()=>setOpen(true)},'CTF · '+(routes[state?.mode]??'读取中')),
      h('dialog',{id:panelId,className:'ctf-panel',ref:panel,'aria-labelledby':panelId+'-title',onCancel:e=>{e.preventDefault();close();}},
        h('div',{className:'ctf-panel-heading'},h('h2',{id:panelId+'-title'},'CTF 会话'),h('button',{type:'button',onClick:close,'aria-label':'关闭 CTF 控制'},'关闭')),
        h('p',null,'实际模式：'+(routes[state?.mode]??'读取中')),
        h('div',{className:'ctf-choices'},
          h('button',{type:'button',disabled:disabled||locked||state?.mode==='solo',onClick:()=>change('route','solo')},'切换单兵'),
          h('button',{type:'button',disabled:disabled||locked||state?.mode==='orchestrated',onClick:()=>change('route','orchestrated')},'切换编排'),
          h('button',{type:'button',disabled:disabled||locked||state?.mode==='supervised',onClick:()=>change('route','supervised')},'切换监管')),
        h('p',null,'切换不会自动派发或终止任务。已有编排须先收尾并停用，才能切回单兵。'),
        h('hr'),
        h('fieldset',{disabled,style:{border:0,padding:0,margin:0}},h('legend',null,'本会话偏好'),
          h('div',{className:'ctf-choices'},...Object.entries(labels).map(([value,label])=>h('label',{key:value},h('input',{type:'radio',name:'ctf-pref-'+sessionId,value,checked:state?.preference===value,disabled:!!state?.locked_mode&&state.locked_mode!==value,onChange:()=>change('preference',value)}),label)))),
        h('p',null,'偏好交给 Agent 判断，不会立即改变实际模式。'),
        h('div',{className:'ctf-receipts','aria-live':'polite'},h('span',null,'Hook：'+(state?.hook_ready?'已就绪':'待回执')),h('span',null,'知识材料：'+(state?.verified?'已送达':'待送达'))),
        state?.locked_mode&&h('p',null,'当前配置锁定了执行模式。'),
        state?.live&&!state.idle&&h('p',null,'会话正在运行，结束当前轮后可调整。'),
        state&&!state.live&&h('p',null,'恢复会话后可调整。查看此面板不会启动 Agent。'),
        busy&&h('p',{'aria-live':'polite'},'正在保存…'),
        (error||state?.error)&&h('p',{role:'alert',className:'ctf-error'},error||state.error),
        h('button',{type:'button',disabled:busy,onClick:()=>load(true)},'刷新状态')));
  }
  const topologyFill={
    'web.origin':'#60a5fa','web.endpoint':'#2dd4bf','web.parameter':'#fbbf24',
    'net.service':'#60a5fa','rev.binary':'#60a5fa','rev.function':'#2dd4bf',
    'artifact.file':'#f59e0b','artifact.member':'#a78bfa',
    intent:'#facc15',episode:'#38bdf8',tried_miss:'#fb7185',finding:'#34d399',
    attempt:'#60a5fa',observation:'#94a3b8'
  };
  const topologyGlyphs={
    'web.origin':'🌐','web.endpoint':'⇄','web.parameter':'⌗',
    'net.service':'🔌','rev.binary':'⚙','rev.function':'ƒ',
    'artifact.file':'📦','artifact.member':'📄',
    intent:'🎯',episode:'⚡',tried_miss:'✕',finding:'★',
    attempt:'▸',observation:'◉'
  };
  const topologyNames={
    'web.origin':'目标入口','web.endpoint':'Web 端点','web.parameter':'请求参数',
    'net.service':'网络服务','rev.binary':'二进制程序','rev.function':'函数',
    'artifact.file':'文件/归档','artifact.member':'内部成员',
    intent:'解题任务','episode':'探索阶段','tried_miss':'受阻/排除分支',finding:'证据与结论',
    attempt:'单步操作',observation:'观察结果'
  };
  const edgeKindLabels={
    CONTAINS:'包含',HAS_FUNCTION:'函数',CALLS:'调用',HAS_ENDPOINT:'端点',
    HAS_PARAMETER:'参数',TARGETS:'作用于',SPAWNS:'启动',NEXT:'推进',
    TRIED_MISS:'受阻分叉',YIELDS:'产出',SUPPORTS:'支撑'
  };
  const reviewLabels={
    unreviewed:'自动记录',reviewed:'监管已复核',needs_evidence:'需补充证据',
    rejected:'已驳回',duplicate:'重复项',stale:'已过期'
  };
  const coverageStatusLabels={
    complete:'已完整覆盖',partial:'部分覆盖',no_input:'无子项',failed:'检查失败',not_recorded:'尚未直接交互'
  };
  const frontierCategoryLabels={
    uninspected_archive_members:'未查看的内部文件',
    untouched_target:'尚未交互的目标',
    unanalyzed_function:'尚未展开的函数',
    unreferenced_function:'疑似死代码/间接调用',
    partial_coverage:'覆盖不完整的模块',
    needs_review:'待监管确认项'
  };
  const formatLabels={
    elf:'ELF 可执行程序',pe:'Windows PE 程序',zip:'ZIP 压缩包',ooxml:'Office 文档容器 (OOXML)',
    apk:'Android APK',jar:'Java JAR',ark_abc:'ArkCompiler 字节码 (.abc)',
    python:'Python 脚本',javascript:'JS 脚本',xml:'XML 结构文件',pdf:'PDF 文档',pcap:'流量包 (PCAP)'
  };
  const targetLaneTitles=['输入与服务入口','程序 / 成员 / 接口','核心函数 / 参数','下游调用 / 验证产物','深层调用 / 结论'];

  function humanBytes(bytes){
    if(!Number.isFinite(bytes)||bytes<0)return null;
    if(bytes<1024)return `${bytes} B`;
    if(bytes<1024*1024)return `${(bytes/1024).toFixed(1)} KB`;
    return `${(bytes/(1024*1024)).toFixed(2)} MB`;
  }
  function shortHash(sha){
    if(typeof sha!=='string'||sha.length<16)return sha||null;
    return `${sha.slice(0,8)}…${sha.slice(-6)}`;
  }
  function clip(text,max=22){
    const s=String(text??'').replace(/\s+/g,' ').trim();
    return s.length>max?s.slice(0,max-1)+'…':s;
  }
  function topoRank(node,mode){
    const kind=typeof node==='string'?node:node.kind;
    const role=typeof node==='object'?node.attrs?.role:null;
    if(mode==='target'){
      if(role==='script'||role==='deliverable')return 3;
      if(kind==='web.origin'||kind==='net.service'||kind==='artifact.file')return 0;
      if(kind==='rev.binary'||kind==='artifact.member'||kind==='web.endpoint')return 1;
      if(kind==='rev.function'||kind==='web.parameter')return 2;
      return 2;
    }
    if(kind==='intent')return 0;
    if(kind==='episode')return 1;
    if(kind==='tried_miss')return 2;
    if(kind==='finding')return 3;
    if(kind==='attempt')return 1;
    if(kind==='observation')return 2;
    return 1;
  }
  function nodeTime(node){return Number(node.first_seen??node.last_seen??0)||0;}

  // Format rich two-line card copy + badge for every node kind
  function cardLines(node,mode,order,parents){
    const attrs=node.attrs??{};
    const raw=String(node.label_zh??node.label??node.key).replace(/\s+/g,' ').trim();
    let title=raw,sub=topologyNames[node.kind]??node.kind,badge=null;

    if(mode==='target'){
      if(node.touch?.count)badge=`×${node.touch.count}`;
      if(node.kind==='rev.function'){
        const m=/^(.+?)\s*\((0x[0-9a-fA-F]+)\)$/.exec(raw);
        title=m?m[1]:(attrs.name||raw);
        const addr=m?m[2]:(attrs.address||'');
        sub=`${addr}${attrs.boilerplate?' · 运行时辅助':attrs.analyzed?' · 已反汇编':' · 符号发现'}`;
      }else if(node.kind==='rev.binary'){
        title=raw;
        const parts=[attrs.arch,attrs.elf_type||(attrs.pie===true?'PIE':null),attrs.stripped===false?'保留符号':attrs.stripped===true?'已去符号':null].filter(Boolean);
        sub=parts.length?parts.join(' · '):'可执行二进制';
      }else if(node.kind==='artifact.file'){
        title=raw;
        const parts=[];
        if(attrs.role==='script')parts.push('解题脚本');
        else if(attrs.role==='deliverable')parts.push('输出产物');
        else if(attrs.format)parts.push(String(attrs.format).toUpperCase());
        if(Number.isFinite(attrs.bytes))parts.push(humanBytes(attrs.bytes));
        if(Number.isInteger(attrs.member_count)&&attrs.member_count>0){
          parts.push(`${attrs.inspected_count??0}/${attrs.member_count} 已看`);
        }
        sub=parts.length?parts.join(' · '):'目标文件';
      }else if(node.kind==='artifact.member'){
        const slash=raw.lastIndexOf('/');
        title=slash>=0?raw.slice(slash+1):raw;
        const dir=slash>=0?raw.slice(0,slash):'根目录';
        sub=Number.isFinite(attrs.bytes)?`${dir} · ${humanBytes(attrs.bytes)}`:dir;
      }else if(node.kind==='web.endpoint'){
        title=raw.replace(/^(GET|POST|PUT|DELETE|PATCH|HEAD)\s+https?:\/\/[^/]+/,'$1 ');
        sub=attrs.last_status?`HTTP ${attrs.last_status} · Web 接口`:'Web 接口';
      }else if(node.kind==='web.parameter'){
        title=attrs.name||raw;
        sub=attrs.location==='body'?'请求体参数 (Body)':'查询串参数 (Query)';
      }else if(node.kind==='net.service'){
        title=attrs.endpoint||raw;
        sub=`${(attrs.proto??'tcp').toUpperCase()} 目标服务`;
      }else if(node.kind==='web.origin'){
        title=raw.replace(/^https?:\/\//,'');
        sub=`${(attrs.scheme??'http').toUpperCase()} 站点入口`;
      }
    }else{
      if(node.kind==='episode'||node.kind==='tried_miss'){
        title=raw.replace(/\s*\(×\d+\)\s*$/,'');
        sub=`${attrs.step_range?`步骤 ${attrs.step_range}`:'探索簇'}${attrs.is_error?' · 受阻':' · 正常'}`;
        if(attrs.attempt_count>1)badge=`${attrs.attempt_count} 步`;
      }else if(node.kind==='intent'){
        title=raw.replace(/^解题任务：\s*/,'');
        sub='主 Solver 解题任务';
      }else if(node.kind==='finding'){
        title=raw.replace(/^(?:结论候选|证据记录)：\s*/,'');
        sub=attrs.record_kind==='claim'?'待确认结论候选':'已保存证据记录';
      }else if(node.kind==='attempt'){
        const idx=order.get(node.key);
        title=idx?`${idx}. ${raw}`:raw;
        sub=`${attrs.tool_name||'tool'} · ${attrs.is_error?'失败':'成功'}`;
      }else if(node.kind==='observation'){
        const pIdx=order.get(parents.get(node.key));
        title=pIdx?`${pIdx}. ${raw}`:raw;
        sub=attrs.is_error?'工具返回错误':'工具执行结果';
      }
    }
    return {title:clip(title,21),sub:clip(sub,26),badge};
  }

  const CARD_W=204,CARD_H=54;

  function topoLayout(nodes,edges,mode){
    const positions=new Map(),lanes=[];
    if(!nodes.length)return {width:960,height:380,positions,lanes,isSerpentine:false};

    const isEpisodeGraph=mode==='exploration'&&nodes.some(n=>n.kind==='episode'||n.kind==='tried_miss');
    if(isEpisodeGraph){
      const intents=nodes.filter(n=>n.kind==='intent').sort((a,b)=>nodeTime(a)-nodeTime(b));
      const episodes=nodes.filter(n=>n.kind==='episode').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      const misses=nodes.filter(n=>n.kind==='tried_miss').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      const findings=nodes.filter(n=>n.kind==='finding').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));

      const perRow=3;
      const colGap=256,rowGap=126,topY=76;
      const startX=intents.length?292:136;
      const usedCols=Math.min(perRow,Math.max(1,episodes.length));
      const width=Math.max(920,startX+(usedCols-1)*colGap+160);

      intents.forEach((n,idx)=>positions.set(n.key,{x:126,y:topY+idx*76,row:0,dir:1}));
      episodes.forEach((ep,idx)=>{
        const r=Math.floor(idx/perRow);
        const cInRow=idx%perRow;
        // Serpentine flow: even rows go left->right, odd rows go right->left for smooth S-turns!
        const c=r%2===0?cInRow:(perRow-1-cInRow);
        positions.set(ep.key,{x:startX+c*colGap,y:topY+r*rowGap,row:r,dir:r%2===0?1:-1});
      });

      const parentOfMiss=new Map();
      for(const e of edges)if(e.kind==='TRIED_MISS'||e.kind==='SPAWNS')parentOfMiss.set(e.dst,e.src);
      misses.forEach((m,idx)=>{
        const p=positions.get(parentOfMiss.get(m.key));
        positions.set(m.key,p?{x:p.x,y:p.y+72,isBranch:true}:{x:startX+idx*colGap,y:topY+76,isBranch:true});
      });

      const maxRow=Math.max(0,Math.floor(Math.max(0,episodes.length-1)/perRow));
      const findingY=topY+maxRow*rowGap+(misses.length?112:92);
      findings.forEach((f,idx)=>{
        const totalW=(findings.length-1)*256;
        const x0=width/2-totalW/2;
        positions.set(f.key,{x:x0+idx*256,y:findingY,isFinding:true});
      });
      const maxY=Math.max(...[...positions.values()].map(p=>p.y),220);
      return {width,height:Math.max(300,maxY+72),positions,lanes:[{x:126,title:'任务起点'},{x:startX,title:'探索阶段流水线（自动聚合连续动作）'}],isSerpentine:true};
    }

    // Hierarchical Left-to-Right Layered DAG with automatic sub-column wrapping for dense fan-outs
    const colOf=new Map();
    for(const n of nodes)colOf.set(n.key,topoRank(n,mode));
    const forwardKinds=new Set(['CONTAINS','HAS_FUNCTION','HAS_ENDPOINT','HAS_PARAMETER','SPAWNS','YIELDS','SUPPORTS']);
    for(let pass=0;pass<3;pass++){
      for(const e of edges){
        if(!colOf.has(e.src)||!colOf.has(e.dst)||e.src===e.dst)continue;
        if(forwardKinds.has(e.kind)||e.kind==='CALLS'){
          const cSrc=colOf.get(e.src),cDst=colOf.get(e.dst);
          if(cDst<=cSrc)colOf.set(e.dst,Math.min(4,cSrc+1));
        }else if(e.kind==='TARGETS'){
          const cDst=colOf.get(e.dst);
          colOf.set(e.src,Math.max(colOf.get(e.src),Math.min(4,cDst+2)));
        }
      }
    }

    const distinctCols=[...new Set(colOf.values())].sort((a,b)=>a-b);
    const rawBuckets=distinctCols.map(c=>({logicalCol:c,nodes:nodes.filter(n=>colOf.get(n.key)===c)}));

    const parents=new Map(),outDegree=new Map();
    for(const e of edges){
      if(!parents.has(e.dst))parents.set(e.dst,[]);
      parents.get(e.dst).push(e.src);
      outDegree.set(e.src,(outDegree.get(e.src)??0)+1);
    }

    // Split any column with >8 purely leaf nodes into 2 balanced visual sub-columns
    const visualCols=[];
    for(const b of rawBuckets){
      const allLeaves=b.nodes.length>8&&b.nodes.every(n=>(outDegree.get(n.key)??0)===0);
      if(allLeaves){
        const mid=Math.ceil(b.nodes.length/2);
        visualCols.push({logicalCol:b.logicalCol,sub:0,nodes:b.nodes.slice(0,mid)});
        visualCols.push({logicalCol:b.logicalCol,sub:1,nodes:b.nodes.slice(mid)});
      }else{
        visualCols.push({logicalCol:b.logicalCol,sub:0,nodes:b.nodes});
      }
    }

    const colStep=266,xPad=138;
    const width=Math.max(920,xPad*2+Math.max(0,visualCols.length-1)*colStep);
    const maxInCol=Math.max(...visualCols.map(c=>c.nodes.length),1);
    const rowStep=68,topHeaderSpace=56;
    const height=Math.max(360,topHeaderSpace+maxInCol*rowStep+44);

    visualCols.forEach((vc,vIdx)=>{
      const x=visualCols.length===1?width/2:(xPad+vIdx*colStep);
      const laneTitle=mode==='target'
        ?(targetLaneTitles[Math.min(vc.logicalCol,targetLaneTitles.length-1)]+(vc.sub===1?' (续)':''))
        :(vc.logicalCol===0?'任务意图':vc.logicalCol===1?'执行尝试':'观察与结论');
      lanes.push({x,title:laneTitle});

      if(vIdx===0){
        vc.nodes.sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      }else{
        vc.nodes.sort((a,b)=>{
          const pa=(parents.get(a.key)??[]).map(k=>positions.get(k)?.y).filter(v=>v!==undefined);
          const pb=(parents.get(b.key)??[]).map(k=>positions.get(k)?.y).filter(v=>v!==undefined);
          const ya=pa.length?pa.reduce((s,v)=>s+v,0)/pa.length:Infinity;
          const yb=pb.length?pb.reduce((s,v)=>s+v,0)/pb.length:Infinity;
          if(ya!==yb)return ya-yb;
          return nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key);
        });
      }
      const totalSpan=(vc.nodes.length-1)*rowStep;
      const availH=height-topHeaderSpace;
      const startY=topHeaderSpace+(availH-totalSpan)/2;
      vc.nodes.forEach((node,rIdx)=>{
        positions.set(node.key,{x,y:startY+rIdx*rowStep,dir:1});
      });
    });

    return {width,height,positions,lanes,isSerpentine:false};
  }

  // Smooth port-to-port Cubic Bezier path generator
  function edgePath(a,b,edge,isSerpentine){
    const hw=CARD_W/2,hh=CARD_H/2;
    if(edge.kind==='TRIED_MISS'||b.isBranch){
      const x1=a.x,y1=a.y+hh,x2=b.x,y2=b.y-hh;
      const dy=Math.max(24,Math.abs(y2-y1)*0.5);
      return {d:`M ${x1} ${y1} C ${x1} ${y1+dy}, ${x2} ${y2-dy}, ${x2} ${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
    }
    if(isSerpentine&&a.row!==undefined&&b.row!==undefined&&a.row!==b.row){
      // Row transition curve
      const x1=a.x,y1=a.y+hh,x2=b.x,y2=b.y-hh;
      const dy=Math.max(36,Math.abs(y2-y1)*0.55);
      return {d:`M ${x1} ${y1} C ${x1} ${y1+dy}, ${x2} ${y2-dy}, ${x2} ${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
    }
    if(isSerpentine&&a.dir===-1&&b.dir===-1&&b.x<a.x){
      // Right-to-left flow on odd serpentine row
      const x1=a.x-hw,y1=a.y,x2=b.x+hw,y2=b.y;
      const dx=Math.max(48,Math.abs(x1-x2)*0.45);
      return {d:`M ${x1} ${y1} C ${x1-dx} ${y1}, ${x2+dx} ${y2}, ${x2} ${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
    }
    if(Math.abs(b.x-a.x)<20){
      // Same-column vertical call arc around right edge
      const x1=a.x+hw,y1=a.y,x2=b.x+hw,y2=b.y;
      const bulge=54+Math.min(60,Math.abs(y2-y1)*0.22);
      return {d:`M ${x1} ${y1} C ${x1+bulge} ${y1}, ${x2+bulge} ${y2}, ${x2} ${y2}`,mx:x1+bulge*0.72,my:(y1+y2)/2};
    }
    if(b.x>a.x){
      const x1=a.x+hw,y1=a.y,x2=b.x-hw,y2=b.y;
      const dx=Math.max(52,(x2-x1)*0.48);
      return {d:`M ${x1} ${y1} C ${x1+dx} ${y1}, ${x2-dx} ${y2}, ${x2} ${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
    }
    const x1=a.x-hw,y1=a.y,x2=b.x+hw,y2=b.y;
    const dx=Math.max(52,(x1-x2)*0.48);
    return {d:`M ${x1} ${y1} C ${x1-dx} ${y1}, ${x2+dx} ${y2}, ${x2} ${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
  }

  // Trace connected upstream + downstream lineage for hover/selection highlighting
  function traceLineage(focusKey,edges){
    if(!focusKey)return null;
    const activeNodes=new Set([focusKey]),activeEdges=new Set();
    const outMap=new Map(),inMap=new Map();
    for(const e of edges){
      if(!outMap.has(e.src))outMap.set(e.src,[]);
      outMap.get(e.src).push(e);
      if(!inMap.has(e.dst))inMap.set(e.dst,[]);
      inMap.get(e.dst).push(e);
    }
    // Walk upstream ancestors
    const upQ=[focusKey];
    while(upQ.length){
      const cur=upQ.shift();
      for(const e of inMap.get(cur)??[]){
        activeEdges.add(e.key);
        if(!activeNodes.has(e.src)){activeNodes.add(e.src);upQ.push(e.src);}
      }
    }
    // Walk downstream descendants
    const downQ=[focusKey];
    while(downQ.length){
      const cur=downQ.shift();
      for(const e of outMap.get(cur)??[]){
        activeEdges.add(e.key);
        if(!activeNodes.has(e.dst)){activeNodes.add(e.dst);downQ.push(e.dst);}
      }
    }
    return {activeNodes,activeEdges};
  }

  function TopologyGraph({nodes,edges,mode,live,selectedKey,onSelect}){
    const [rawZoom,setZoom]=React.useState(null);
    const [rawHover,setHover]=React.useState(null);
    const [rawHideCrt,setHideCrt]=React.useState(null);
    const zoom=rawZoom??1;
    const hoveredKey=rawHover??null;
    const hideCrt=rawHideCrt??true;

    const crtCount=mode==='target'?nodes.filter(n=>n.kind==='rev.function'&&n.attrs?.boilerplate).length:0;
    const visibleNodes=React.useMemo(()=>
      (mode==='target'&&hideCrt&&crtCount>0&&crtCount<nodes.length)
        ?nodes.filter(n=>!(n.kind==='rev.function'&&n.attrs?.boilerplate))
        :nodes,
    [nodes,mode,hideCrt,crtCount]);

    const visibleKeys=React.useMemo(()=>new Set(visibleNodes.map(n=>n.key)),[visibleNodes]);
    const visibleEdges=React.useMemo(()=>edges.filter(e=>visibleKeys.has(e.src)&&visibleKeys.has(e.dst)),[edges,visibleKeys]);
    const layout=React.useMemo(()=>topoLayout(visibleNodes,visibleEdges,mode),[visibleNodes,visibleEdges,mode]);

    const focusKey=hoveredKey||selectedKey;
    const lineage=React.useMemo(()=>focusKey&&visibleKeys.has(focusKey)?traceLineage(focusKey,visibleEdges):null,[focusKey,visibleKeys,visibleEdges]);

    const attempts=visibleNodes.filter(node=>node.kind==='attempt').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
    const order=new Map(attempts.map((node,index)=>[node.key,index+1]));
    const parents=new Map(visibleEdges.filter(edge=>edge.kind==='YIELDS').map(edge=>[edge.dst,edge.src]));
    const inDeg=new Map(),outDeg=new Map();
    for(const e of visibleEdges){
      outDeg.set(e.src,(outDeg.get(e.src)??0)+1);
      inDeg.set(e.dst,(inDeg.get(e.dst)??0)+1);
    }

    const scaledW=Math.round(layout.width*zoom);
    return h('div',{className:'ctf-topology-canvas'},
      h('div',{className:'ctf-topo-hud'},
        h('div',{className:'ctf-topo-hud-group'},
          h('button',{type:'button',title:'缩小画布',onClick:()=>setZoom(Math.max(0.65,Math.round((zoom-0.15)*100)/100))},'−'),
          h('span',null,`${Math.round(zoom*100)}%`),
          h('button',{type:'button',title:'放大画布',onClick:()=>setZoom(Math.min(1.75,Math.round((zoom+0.15)*100)/100))},'+'),
          zoom!==1?h('button',{type:'button',onClick:()=>setZoom(1)},'复位'):null),
        crtCount>0?h('div',{className:'ctf-topo-hud-group'},
          h('button',{type:'button','aria-pressed':!hideCrt,onClick:()=>setHideCrt(!hideCrt)},
            hideCrt?`已折叠 ${crtCount} 个编译器辅助函数`:`隐藏 ${crtCount} 个编译器辅助函数`)):h('span',null)),
      h('svg',{
        className:'ctf-topology-graph',
        viewBox:`0 0 ${layout.width} ${layout.height}`,
        style:{width:zoom===1?'100%':`${scaledW}px`,minWidth:zoom>1?`${scaledW}px`:'680px'},
        role:'img',
        'aria-label':'目标探索拓扑图'
      },
        h('defs',null,
          h('pattern',{id:'ctf-topo-dots',width:22,height:22,patternUnits:'userSpaceOnUse'},
            h('circle',{cx:2,cy:2,r:1,fill:'rgba(255,255,255,0.07)'})),
          h('marker',{id:'ctf-topology-arrow',markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto',markerUnits:'strokeWidth'},
            h('path',{d:'M0 0.5 L6.5 3.5 L0 6.5 z',fill:'#7c889e'})),
          h('marker',{id:'ctf-topology-arrow-hi',markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto',markerUnits:'strokeWidth'},
            h('path',{d:'M0 0.5 L6.5 3.5 L0 6.5 z',fill:'#8ab4ff'})),
          h('marker',{id:'ctf-topology-arrow-err',markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto',markerUnits:'strokeWidth'},
            h('path',{d:'M0 0.5 L6.5 3.5 L0 6.5 z',fill:'#fb7185'}))),
        h('rect',{x:0,y:0,width:layout.width,height:layout.height,fill:'url(#ctf-topo-dots)'}),
        // Swimlane headers
        ...layout.lanes.map((lane,idx)=>h('g',{key:`lane-${idx}`,transform:`translate(${lane.x.toFixed(1)} 20)`},
          h('rect',{x:-82,y:-11,width:164,height:22,rx:11,fill:'rgba(255,255,255,0.045)',stroke:'rgba(255,255,255,0.08)'}),
          h('text',{y:3.5,fontSize:10.5,fontWeight:600,textAnchor:'middle',fill:'currentColor',opacity:.68},lane.title))),
        // Smooth Cubic Bezier Edges
        h('g',{fill:'none'},...visibleEdges.map(edge=>{
          const a=layout.positions.get(edge.src),b=layout.positions.get(edge.dst);
          if(!a||!b)return null;
          const {d,mx,my}=edgePath(a,b,edge,layout.isSerpentine);
          const isHi=lineage?lineage.activeEdges.has(edge.key):false;
          const isDim=lineage&&!isHi;
          const isMiss=edge.kind==='TRIED_MISS';
          const isCall=edge.kind==='CALLS';
          const stroke=isMiss?'#fb7185':isHi?'#8ab4ff':isCall?'#60a5fa':'#6f7a8e';
          const marker=isMiss?'url(#ctf-topology-arrow-err)':isHi?'url(#ctf-topology-arrow-hi)':'url(#ctf-topology-arrow)';
          const relLabel=isHi?(edgeKindLabels[edge.kind]??edge.kind):null;
          const animate=(isHi&&(edge.kind==='NEXT'||edge.kind==='CALLS'||edge.kind==='SPAWNS'))||(live&&edge.kind==='NEXT');
          return h('g',{key:edge.key,className:isDim?'ctf-topology-dim':undefined},
            h('path',{
              className:'ctf-topology-edge'+(animate?' ctf-topology-edge-flow':''),
              d,
              stroke,
              strokeOpacity:isHi?.95:.52,
              strokeWidth:isHi?2:(edge.kind==='NEXT'||edge.kind==='CONTAINS'?1.5:1.25),
              strokeDasharray:!animate&&(isMiss||edge.kind==='TARGETS')?'5 4':undefined,
              markerEnd:marker
            }),
            relLabel?h('g',{transform:`translate(${mx.toFixed(1)} ${my.toFixed(1)})`},
              h('rect',{x:-22,y:-9,width:44,height:17,rx:8,fill:'#1c2230',stroke:'#5b7ec8',strokeWidth:1}),
              h('text',{y:3,fontSize:9.5,textAnchor:'middle',fill:'#c7dcff'},relLabel)):null);
        })),
        // Rich Rounded Card Nodes
        ...visibleNodes.map(node=>{
          const point=layout.positions.get(node.key)??{x:layout.width/2,y:layout.height/2};
          const selected=node.key===selectedKey;
          const isHi=lineage?lineage.activeNodes.has(node.key):false;
          const isDim=lineage&&!isHi;
          const highRisk=node.risk>=1&&node.review_state==='unreviewed';
          const inferred=node.origin==='inferred'||node.kind==='tried_miss';
          const accent=topologyFill[node.kind]??'#94a3b8';
          const glyph=topologyGlyphs[node.kind]??'•';
          const copy=cardLines(node,mode,order,parents);
          const hw=CARD_W/2,hh=CARD_H/2;
          const borderColor=selected?'#93c5fd':isHi?'#6ea0f8':highRisk?'#f59e0b':node.kind==='tried_miss'?'#fb7185':'rgba(255,255,255,0.14)';
          const bgColor=selected?'#2b3347':node.kind==='tried_miss'?'#312228':'#262830';
          return h('g',{
            key:node.key,
            className:'ctf-topology-node'+(isDim?' ctf-topology-dim':''),
            transform:`translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`,
            onClick:()=>onSelect(node.key),
            onMouseEnter:()=>setHover(node.key),
            onMouseLeave:()=>setHover(null)
          },
            h('title',null,`${node.label_zh??node.label??node.key}${node.label_zh&&node.label_zh!==node.label?` (${node.label})`:''} · ${topologyNames[node.kind]??node.kind}`),
            selected?h('rect',{x:-hw-3,y:-hh-3,width:CARD_W+6,height:CARD_H+6,rx:13,fill:'none',stroke:'rgba(147,197,253,0.28)',strokeWidth:3}):null,
            h('rect',{
              className:'ctf-node-box',
              x:-hw,y:-hh,width:CARD_W,height:CARD_H,rx:10,
              fill:bgColor,
              stroke:borderColor,
              strokeWidth:selected?1.9:(isHi||highRisk?1.5:1.1),
              strokeDasharray:inferred?'5 3':undefined
            }),
            // Left color accent bar inside card
            h('line',{x1:-hw+4,y1:-hh+10,x2:-hw+4,y2:hh-10,stroke:accent,strokeWidth:3.5,strokeLinecap:'round'}),
            // Icon badge
            h('rect',{x:-hw+12,y:-13,width:26,height:26,rx:7,fill:'rgba(255,255,255,0.06)'}),
            h('text',{x:-hw+25,y:4.5,fontSize:13,textAnchor:'middle',fill:accent},glyph),
            // Primary title + secondary subtitle
            h('text',{x:-hw+45,y:-4,fontSize:11.8,fontWeight:600,fill:'#f1f5f9'},copy.title),
            h('text',{x:-hw+45,y:12.5,fontSize:10,fill:'#94a3b8'},copy.sub),
            // Optional top-right count / heat pill
            copy.badge?h('g',{transform:`translate(${hw-24} ${-hh+13})`},
              h('rect',{x:-18,y:-8,width:36,height:16,rx:8,fill:'rgba(96,165,250,0.16)',stroke:'rgba(147,197,253,0.32)',strokeWidth:.8}),
              h('text',{y:3.5,fontSize:9.5,fontWeight:600,textAnchor:'middle',fill:'#bfdbfe'},copy.badge)):null,
            // Input / Output anchor ports
            (inDeg.get(node.key)??0)>0?h('circle',{cx:-hw,cy:0,r:3,fill:'#1e2028',stroke:accent,strokeWidth:1.4}):null,
            (outDeg.get(node.key)??0)>0?h('circle',{cx:hw,cy:0,r:3,fill:accent}):null);
        })));
  }
  function TopologyLegend({nodes}){
    const kinds=[...new Set(nodes.map(node=>node.kind))].sort();
    if(!kinds.length)return null;
    return h('div',{className:'ctf-topology-legend'},...kinds.map(kind=>h('span',{key:kind},h('i',{style:{background:topologyFill[kind]??'#9aa4b2'}}),topologyNames[kind]??kind)));
  }
  function TopologyTimeline({nodes,edges,selectedKey,onSelect}){
    const attempts=nodes.filter(node=>node.kind==='attempt').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
    const intents=nodes.filter(node=>node.kind==='intent').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
    const observations=new Map();
    for(const edge of edges){
      if(edge.kind!=='YIELDS')continue;
      if(!observations.has(edge.src))observations.set(edge.src,[]);
      observations.get(edge.src).push(edge.dst);
    }
    if(!attempts.length)return h('p',{className:'ctf-topology-msg'},'尚无工具调用。');
    return h('div',{className:'ctf-topology-timeline'},
      ...intents.map(intent=>h('div',{key:intent.key,className:'ctf-topology-timeline-intent'},(intent.label_zh??('解题任务 · '+(intent.label??intent.key))))),
      ...attempts.map((attempt,index)=>{
        const observationKey=(observations.get(attempt.key)??[])[0];
        const observation=nodes.find(node=>node.key===observationKey);
        const error=observation?.attrs?.is_error??attempt.attrs?.is_error;
        const tool=attempt.attrs?.tool_name??'';
        const titleText=attempt.label_zh&&attempt.label_zh!==attempt.label?`${attempt.label} (${tool})`:tool;
        return h('button',{key:attempt.key,type:'button',className:'ctf-topology-row'+(selectedKey===attempt.key?' ctf-topology-row-selected':''),title:titleText,onClick:()=>onSelect(attempt.key)},
          h('span',{className:'ctf-topology-row-index'},String(index+1).padStart(2,'0')),
          h('span',{className:'ctf-topology-row-label'},attempt.label_zh??attempt.label??attempt.key),
          h('span',{className:'ctf-topology-row-meta'},`${tool}${observation?(error?' · 失败':' · 成功'):' · 无回执'}`));
      }));
  }
  function TopologyLedger({coverage,frontier,reviewQueue,onJumpTarget}){
    const cov=coverage??[],front=frontier??[],rev=reviewQueue??[];
    return h('div',{className:'ctf-topology-ledger'},
      h('div',{className:'ctf-topology-sec'},`覆盖进度 (${cov.length})`),
      ...(cov.length?cov.map(item=>h('button',{key:item.surface+':'+item.module,type:'button',className:'ctf-topology-row',onClick:()=>onJumpTarget(item.surface)},
        h('span',{className:'ctf-topology-row-index'},coverageStatusLabels[item.status]??item.status),
        h('span',{className:'ctf-topology-row-label'},item.reason??item.surface),
        h('span',{className:'ctf-topology-row-meta'},`${item.outputs??0}/${item.inputs??0}`))):[h('p',{key:'no-cov',className:'ctf-topology-msg'},'当前尚无领域覆盖记录。')]),
      h('div',{className:'ctf-topology-sec'},`下一步待探索 / 关注点 (${front.length})`),
      ...(front.length?front.map((item,i)=>h('button',{key:item.key+':'+i,type:'button',className:'ctf-topology-row',onClick:()=>onJumpTarget(item.key)},
        h('span',{className:'ctf-topology-row-index'},frontierCategoryLabels[item.category]??item.category),
        h('span',{className:'ctf-topology-row-label'},`${item.label} — ${item.detail}`))):[h('p',{key:'no-front',className:'ctf-topology-msg'},'当前所有已发现对象均已覆盖。')]),
      rev.length?h('div',{className:'ctf-topology-sec'},`待监管确认项 (${rev.length})`):null,
      ...rev.map(item=>h('button',{key:item.key,type:'button',className:'ctf-topology-row',onClick:()=>onJumpTarget(item.key)},
        h('span',{className:'ctf-topology-row-index'},item.risk>=2?'高风险':'需确认'),
        h('span',{className:'ctf-topology-row-label'},item.label??item.key),
        h('span',{className:'ctf-topology-row-meta'},topologyNames[item.kind]??item.kind))));
  }
  function TopologyInspector({node,allNodes,allEdges,observations,onSelectNode,onJumpTarget}){
    if(!node){
      return h('div',{className:'ctf-topology-card ctf-topology-card-empty'},'鼠标悬停左侧卡片可高亮整条上下游调用/包涵链路；点击任意卡片可在此固定查看中文摘要与步骤明细。');
    }
    const attrs=node.attrs??{};
    const kindName=topologyNames[node.kind]??node.kind;
    const isHighRisk=(node.risk??0)>=1&&node.review_state==='unreviewed';
    const reviewText=isHighRisk?'待监管确认':(reviewLabels[node.review_state]??'自动记录');
    const originText=node.origin==='inferred'?'分析推断':'工具实测';
    const kvs=[];
    const kv=(k,v)=>{if(v!==null&&v!==undefined&&v!=='')kvs.push([k,String(v)]);};

    if(node.kind==='episode'||node.kind==='tried_miss'){
      kv('所属阶段',attrs.phase_title||'探索阶段');
      kv('步骤范围',attrs.step_range?`${attrs.step_range}（共 ${attrs.attempt_count??1} 步操作）`:`${attrs.attempt_count??1} 步操作`);
      kv('执行结果',attrs.is_error?'遇到报错或受阻':'执行正常');
    }else if(node.kind==='artifact.file'||node.kind==='artifact.member'){
      if(attrs.format)kv('文件类型',formatLabels[attrs.format]??attrs.format);
      if(attrs.role==='script')kv('角色','解题 / 验证脚本');
      else if(attrs.role==='deliverable')kv('角色','分析输出产物');
      if(Number.isFinite(attrs.bytes))kv('文件大小',humanBytes(attrs.bytes));
      if(attrs.sha256)kv('文件指纹',shortHash(attrs.sha256));
      if(Array.isArray(attrs.paths)&&attrs.paths.length)kv('所在路径',attrs.paths[0]);
      if(attrs.member)kv('归档内路径',attrs.member);
    }else if(node.kind==='rev.binary'){
      if(attrs.arch)kv('处理器架构',attrs.arch+(attrs.bits?` (${attrs.bits} 位)`:''));
      if(attrs.elf_type)kv('程序类型',attrs.elf_type);
      else if(typeof attrs.pie==='boolean')kv('地址随机化 (PIE)',attrs.pie?'开启':'未开启');
      if(typeof attrs.stripped==='boolean')kv('符号表',attrs.stripped?'已去除 (Stripped)':'保留完整符号');
      if(attrs.sha256)kv('文件指纹',shortHash(attrs.sha256));
      if(Array.isArray(attrs.paths)&&attrs.paths.length)kv('样本路径',attrs.paths[0]);
    }else if(node.kind==='rev.function'){
      kv('函数地址',attrs.address);
      kv('分析深度',attrs.boilerplate?'编译器运行时辅助函数':attrs.analyzed?'已单独反汇编 / 反编译':'仅在符号表中发现，尚未展开');
    }else if(node.kind==='web.origin'||node.kind==='web.endpoint'||node.kind==='web.parameter'){
      if(attrs.method)kv('请求方式',attrs.method);
      if(attrs.path)kv('接口路径',attrs.path);
      if(attrs.origin)kv('所属站点',attrs.origin);
      if(attrs.last_status)kv('最近状态码',`HTTP ${attrs.last_status}`);
      if(attrs.name)kv('参数名',`${attrs.name}（位于 ${attrs.location==='body'?'请求体':'URL 查询串'}）`);
    }else if(node.kind==='net.service'){
      kv('服务地址',`${(attrs.proto??'tcp').toUpperCase()} ${attrs.endpoint??''}`);
      if(attrs.fingerprint)kv('服务特征',attrs.fingerprint);
    }else if(node.kind==='attempt'||node.kind==='observation'){
      if(attrs.tool_name)kv('使用工具',attrs.tool_name);
      kv('执行结果',attrs.is_error?'命令返回错误':'执行成功');
      if(attrs.derived_count)kv('新识别对象',`${attrs.derived_count} 个领域实体`);
    }else if(node.kind==='finding'){
      kv('记录类型',attrs.record_kind==='claim'?'待确认结论候选':'已保存证据记录');
      if(attrs.accept_scope)kv('适用范围',attrs.accept_scope);
    }else if(node.kind==='intent'){
      if(attrs.work_key)kv('任务代号',attrs.work_key);
      if(attrs.state)kv('工作状态',attrs.state==='running'?'正在执行':'已结束');
    }

    if(node.touch?.count){
      kv('被探索触达',`共 ${node.touch.count} 次操作${node.touch.errorCount?`（含 ${node.touch.errorCount} 次报错）`:''}`);
    }

    const memberTotal=Number.isInteger(attrs.member_count)&&attrs.member_count>0?attrs.member_count:0;
    const memberDone=Number.isInteger(attrs.inspected_count)?attrs.inspected_count:0;
    const uninspected=Array.isArray(attrs.uninspected_members)?attrs.uninspected_members:[];

    const nodeByKey=new Map((allNodes??[]).map(n=>[n.key,n]));
    const callers=[],callees=[],children=[];
    for(const e of allEdges??[]){
      if(e.kind==='CALLS'){
        if(e.dst===node.key&&nodeByKey.has(e.src))callers.push(nodeByKey.get(e.src));
        if(e.src===node.key&&nodeByKey.has(e.dst))callees.push(nodeByKey.get(e.dst));
      }else if((e.kind==='CONTAINS'||e.kind==='HAS_ENDPOINT'||e.kind==='HAS_PARAMETER')&&e.src===node.key&&nodeByKey.has(e.dst)){
        children.push(nodeByKey.get(e.dst));
      }
    }

    const sampleActions=Array.isArray(attrs.sample_actions_zh)&&attrs.sample_actions_zh.length?attrs.sample_actions_zh:(Array.isArray(attrs.sample_actions)?attrs.sample_actions:[]);
    const touchSamples=Array.isArray(node.touch?.sampleAttempts)?node.touch.sampleAttempts:[];
    const touchedTargets=Array.isArray(attrs.target_touches)?attrs.target_touches:[];
    const evCount=Array.isArray(node.evidence_refs)?node.evidence_refs.length:0;
    const displayTitle=node.label_zh??node.label??node.key;
    const showOrigLabel=node.label_zh&&node.label&&node.label_zh!==node.label;

    return h('div',{className:'ctf-topology-card'},
      h('div',{className:'ctf-topology-card-head'},
        h('span',{className:'ctf-topology-card-title'},displayTitle),
        h('div',{className:'ctf-topology-badges'},
          h('span',{className:'ctf-topology-badge'},kindName),
          h('span',{className:'ctf-topology-badge'},originText),
          h('span',{className:'ctf-topology-badge '+(node.review_state==='reviewed'?'ctf-topology-badge-ok':isHighRisk?'ctf-topology-badge-warn':'')},reviewText),
          node.stale?h('span',{className:'ctf-topology-badge ctf-topology-badge-warn'},'旧实例记录（已过期）'):null,
          node.conflict?h('span',{className:'ctf-topology-badge ctf-topology-badge-err'},'存在属性冲突'):null,
          attrs.is_error?h('span',{className:'ctf-topology-badge ctf-topology-badge-err'},'执行受阻'):null)),
      showOrigLabel?h('div',{className:'ctf-topology-note',style:{marginBottom:'6px'}},`原始描述：${node.label}`):null,
      kvs.length?h('div',{className:'ctf-topology-grid'},
        ...kvs.map(([k,v])=>h('div',{key:k,className:'ctf-topology-kv'},h('span',null,k+'：'),h('strong',null,v)))):null,
      memberTotal>0?h('div',{style:{margin:'8px 0'}},
        h('div',{className:'ctf-topology-kv'},h('span',null,'内部文件检查进度：'),h('strong',null,`${memberDone} / ${memberTotal} 已查看`)),
        h('div',{className:'ctf-topology-bar'},h('i',{style:{width:`${Math.min(100,Math.round((memberDone/memberTotal)*100))}%`}})),
        uninspected.length?h('div',{className:'ctf-topology-note',style:{marginTop:'4px'}},`尚未直接查看：${uninspected.slice(0,6).join('、')}${uninspected.length>6?' 等':''}`):null):null,
      sampleActions.length?h('div',{style:{marginTop:'6px'}},
        h('div',{className:'ctf-topology-kv'},h('span',null,'本阶段包含的具体步骤：')),
        h('ul',{className:'ctf-topology-list'},...sampleActions.map(act=>h('li',{key:act},act)))):null,
      touchSamples.length?h('div',{style:{marginTop:'6px'}},
        h('div',{className:'ctf-topology-kv'},h('span',null,'最近关联的探索动作：')),
        h('ul',{className:'ctf-topology-list'},...touchSamples.map(att=>h('li',{key:att.key},`${att.label_zh??att.label}${att.is_error?'（报错）':''}`)))):null,
      callers.length?h('div',{className:'ctf-topology-chips'},
        h('span',{className:'ctf-topology-note'},'谁调用了它：'),
        ...callers.map(fn=>h('button',{key:fn.key,type:'button',className:'ctf-topology-chip',onClick:()=>onSelectNode(fn.key)},fn.label))):null,
      callees.length?h('div',{className:'ctf-topology-chips'},
        h('span',{className:'ctf-topology-note'},'它调用了谁：'),
        ...callees.map(fn=>h('button',{key:fn.key,type:'button',className:'ctf-topology-chip',onClick:()=>onSelectNode(fn.key)},fn.label))):null,
      children.length&&children.length<=12?h('div',{className:'ctf-topology-chips'},
        h('span',{className:'ctf-topology-note'},'包含子项：'),
        ...children.map(ch=>h('button',{key:ch.key,type:'button',className:'ctf-topology-chip',onClick:()=>onSelectNode(ch.key)},ch.label))):null,
      touchedTargets.length?h('div',{className:'ctf-topology-chips'},
        h('span',{className:'ctf-topology-note'},'本阶段触达的目标对象（点击跳转目标图）：'),
        ...touchedTargets.map(t=>h('button',{key:t.key,type:'button',className:'ctf-topology-chip',onClick:()=>onJumpTarget(t.key)},t.label??t.key))):null,
      h('details',{className:'ctf-topology-raw'},
        h('summary',null,`技术凭据与原始字段（关联 ${evCount} 条底层工具证据，点击展开）`),
        h('pre',null,JSON.stringify({key:node.key,kind:node.kind,evidence_refs:node.evidence_refs,attrs:node.attrs,...(observations?.length?{observations}:{})},null,2))));
  }
  function TopologyView({sessionId,useSessions,remote}){
    const preset=useSessions(s=>s.byId[sessionId]?.projectionValues?.agentPreset);
    const [mode,setMode]=React.useState('target'),[data,setData]=React.useState(null),[error,setError]=React.useState(''),[selected,setSelected]=React.useState(null);
    const [view,setView]=React.useState('auto');
    const generation=React.useRef(0);
    const load=React.useCallback(async clearError=>{
      const ticket=++generation.current;
      try{const value=await call(remote,'topology',{session_id:sessionId,mode,limit:mode==='exploration'?1000:200});if(ticket===generation.current){setData(value);if(clearError)setError('');}}
      catch(e){if(ticket===generation.current)setError(e.message);}
    },[sessionId,mode,remote]);
    React.useEffect(()=>{generation.current++;setData(null);setError('');setSelected(null);setView('auto');},[sessionId,preset]);
    React.useEffect(()=>{
      if(preset!=='ctf-exp')return;
      setError('');load(true);
      const timer=setInterval(()=>{if(document.visibilityState==='visible')load();},2000);
      return ()=>{clearInterval(timer);generation.current++;};
    },[preset,load]);
    function switchMode(next,focusKey=null){setMode(next);setSelected(focusKey);if(next!==mode)setData(null);setError('');setView('auto');}
    if(preset!=='ctf-exp'){
      return h('div',{className:'ctf-topo-page'},
        h('div',{className:'ctf-topo-inactive'},
          h('strong',null,'当前会话未启用 CTF 实验监管模式'),
          h('p',{className:'ctf-topology-msg'},'仅「CTF 实验模式（监管）」预设的会话会自动采集目标拓扑与探索阶段图。普通会话不会产生轮询或后台数据。')));
    }
    const rawNodes=data?.nodes??[],rawEdges=data?.edges??[];
    const hasEpisodes=mode==='exploration'&&Array.isArray(data?.episodes?.nodes)&&data.episodes.nodes.length>0;
    const ledgerView=view==='ledger';
    const useEpisodes=mode==='exploration'&&(view==='episodes'||(view==='auto'&&hasEpisodes));
    const timeline=!ledgerView&&mode==='exploration'&&(view==='timeline'||(view==='auto'&&!hasEpisodes&&rawNodes.length>80));
    const activeNodes=useEpisodes?data.episodes.nodes:rawNodes;
    const activeEdges=useEpisodes?data.episodes.edges:rawEdges;
    const selectedNode=activeNodes.find(node=>node.key===selected)??rawNodes.find(node=>node.key===selected);
    const selectedObservations=selected?rawEdges.filter(edge=>edge.kind==='YIELDS'&&edge.src===selected).map(edge=>rawNodes.find(node=>node.key===edge.dst)).filter(Boolean):[];
    const covCount=data?.coverage?.length??0,frontCount=data?.frontier?.length??0;
    const empty=data&&!rawNodes.length&&!ledgerView?(
      data.reason==='no-supervised-run'?'当前会话尚未启动监管编排；向监管发送题目并派发主 Solver 后将自动生成拓扑。':
      data.reason==='no-topology-scope'?'尚未产生拓扑记录；主 Solver 开始执行工具后宿主会自动采集。':
      data.reason==='topology-unavailable'?'拓扑状态库暂不可用。':
      mode==='target'?'当前尚无目标实体节点。目标图包含已识别的 Web/网络服务/Reverse/归档与文件领域实体；通用尝试与阶段簇请切到「探索图」查看。':
      '尚无探索节点。派发主 Solver 后宿主会自动记录工具尝试与结果。'
    ):null;
    return h('div',{className:'ctf-topo-page'},
      h('div',{className:'ctf-topo-inner'},
        h('div',{className:'ctf-topo-toolbar'},
          h('div',{className:'ctf-topology-tabs'},
            h('button',{type:'button','aria-pressed':mode==='target'&&!ledgerView,onClick:()=>switchMode('target')},'目标图'),
            h('button',{type:'button','aria-pressed':mode==='exploration'&&!ledgerView,onClick:()=>switchMode('exploration')},'探索图'),
            h('button',{type:'button','aria-pressed':ledgerView,onClick:()=>setView(ledgerView?'auto':'ledger')},`覆盖与前沿 (${covCount}/${frontCount})`)),
          !ledgerView&&mode==='exploration'&&rawNodes.length?h('div',{className:'ctf-topology-view'},
            hasEpisodes?h('button',{type:'button','aria-pressed':useEpisodes,onClick:()=>setView('episodes')},`阶段图 (${data.episodes.nodes.length})`):null,
            h('button',{type:'button','aria-pressed':timeline,onClick:()=>setView('timeline')},'步骤时间线'),
            h('button',{type:'button','aria-pressed':!useEpisodes&&!timeline,onClick:()=>setView('graph')},'底层原子图')):null,
          h('div',{className:'ctf-topology-meta'},
            h('span',null,data?(data.live?'运行中':'已完成/已暂停'):'读取中'),
            h('span',{title:'当前视图 / 当前 scope 总数'},`节点 ${data?.selected?.nodes??0}/${data?.totals?.nodes??0}`),
            h('span',{title:'当前视图 / 当前 scope 总数'},`边 ${data?.selected?.edges??0}/${data?.totals?.edges??0}`),
            h('span',null,`覆盖 ${covCount}`),
            h('span',null,`待探索 ${frontCount}`),
            h('span',null,`待确认 ${data?.reviewQueueCount??0}`),
            h('button',{type:'button',onClick:()=>load(true)},'刷新'))),
        h('p',{className:'ctf-topology-msg'},ledgerView
          ?'覆盖进度与待探索清单：直观查看哪些文件/函数/接口已经看完，哪些还没碰过。点击任意行可定位到目标图。'
          :mode==='target'
          ?'目标图：采用泳道卡片 + 贝塞尔流线布局；悬停任意卡片可高亮整条调用/解包血缘，右上角 ×N 为触达热度。'
          :'探索图：意图（工作项）→ 阶段卡片（Solver 工具调用聚合）→ 观察（工具结果）与结论候选；不记录内部推理文本。'),
        error?h('p',{className:'ctf-error',role:'alert'},error):null,
        data?.truncated&&!ledgerView?h('p',{className:'ctf-topology-msg'},`仅显示 ${data.selected.nodes} / ${data.candidateCount} 个节点。`):null,
        !data&&!error?h('p',{className:'ctf-topology-msg'},'读取中…'):null,
        empty?h('p',{className:'ctf-topology-msg'},empty):null,
        ledgerView&&data?h('div',{className:'ctf-topo-split'},
          h('div',{className:'ctf-topo-main'},h(TopologyLedger,{coverage:data.coverage,frontier:data.frontier,reviewQueue:data.reviewQueue,onJumpTarget:key=>switchMode('target',key)})),
          h('div',{className:'ctf-topo-side'},h(TopologyInspector,{node:selectedNode,allNodes:activeNodes,allEdges:activeEdges,observations:selectedObservations,onSelectNode:setSelected,onJumpTarget:key=>switchMode('target',key)}))):null,
        !ledgerView&&activeNodes.length?h('div',{className:'ctf-topo-split'},
          h('div',{className:'ctf-topo-main'},
            timeline?h(TopologyTimeline,{nodes:rawNodes,edges:rawEdges,selectedKey:selected,onSelect:setSelected}):h(TopologyGraph,{nodes:activeNodes,edges:activeEdges,mode,live:!!data?.live,selectedKey:selected,onSelect:setSelected}),
            h(TopologyLegend,{nodes:activeNodes})),
          h('div',{className:'ctf-topo-side'},
            h(TopologyInspector,{
              node:selectedNode,
              allNodes:activeNodes,
              allEdges:activeEdges,
              observations:selectedObservations,
              onSelectNode:setSelected,
              onJumpTarget:key=>switchMode('target',key)
            }))):null,
        h('p',{className:'ctf-topology-note'},'只读工作台；系统自动根据解题工具结果每 2 秒同步，底部悬浮输入框可直接向监管发送指令。')));
  }
  function Settings({remote}){
    const [saved,setSaved]=React.useState(null),[value,setValue]=React.useState('auto'),[busy,setBusy]=React.useState(false),[message,setMessage]=React.useState('');
    React.useEffect(()=>{let mounted=true;call(remote,'defaults',{}).then(v=>{if(mounted){setSaved(v.defaultPreference);setValue(v.defaultPreference);}}).catch(e=>{if(mounted)setMessage(e.message);});return ()=>{mounted=false;};},[remote]);
    async function save(){setBusy(true);setMessage('');try{const v=await call(remote,'saveDefaults',{defaultPreference:value,expected_preference:saved});setSaved(v.defaultPreference);setMessage('已保存，将用于之后启动的 CTF 会话。');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
    return h('section',{className:'ctf-settings'},h('h2',null,'CTF 模式'),
      h('p',null,'在「Agent 预设 → 自定义」选择 CTF 模式，或在新会话的预设菜单选择。已有会话保留原预设。'),
      h('label',null,'新 CTF 会话的默认偏好',h('select',{value,disabled:saved===null||busy,onChange:e=>setValue(e.target.value)},...Object.entries(labels).map(([key,label])=>h('option',{key,value:key},label)))),
      h('p',null,'自动判断由 Agent 按任务选择单兵或编排。优先选项表达偏好，Agent 可根据任务说明调整；显式锁定的启动配置仍生效。'),
      h('button',{type:'button',disabled:busy||saved===null||value===saved,onClick:save},busy?'保存中…':'保存默认偏好'),
      h('p',{'aria-live':'polite'},message),
      h('p',null,'会话标题旁的 CTF 入口显示实际模式、Hook 与知识材料状态。只有空闲时才能切换；修改默认偏好不改变已有会话。'));
  }
  const fields={status:['session_id'],change:['session_id','action','value','expected_revision'],defaults:[],saveDefaults:['defaultPreference','expected_preference'],topology:['session_id','mode','limit']};
  const codec=(method,result=false)=>({mode:'strict',typeSymbol:'ctfUi/'+method+(result?'/result':'/request'),create:()=>({parse(value){
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid CTF response or request');
    if(result){
      if(['status','change'].includes(method)){if(typeof value.live!=='boolean')throw Error('Invalid CTF response');}
      else if(method==='topology'){if(typeof value.live!=='boolean'||!Array.isArray(value.nodes)||!Array.isArray(value.edges)||typeof value.selected?.nodes!=='number')throw Error('Invalid topology response');}
      else if(!Object.hasOwn(labels,value.defaultPreference))throw Error('Invalid CTF response');
    }
    else{
      if(Object.keys(value).some(k=>!fields[method].includes(k))||fields[method].some(k=>!Object.hasOwn(value,k)))throw Error('Invalid CTF request fields');
      if(['status','change','topology'].includes(method)&&(typeof value.session_id!=='string'||!value.session_id||value.session_id.length>200||/[\s/\\\x00-\x1f]/.test(value.session_id)))throw Error('Invalid CTF session');
      if(method==='change'&&(!['preference','route'].includes(value.action)||!Object.hasOwn(labels,value.value)||value.action==='route'&&value.value==='auto'||!Number.isSafeInteger(value.expected_revision)||value.expected_revision<0))throw Error('Invalid CTF change');
      if(method==='saveDefaults'&&(!Object.hasOwn(labels,value.defaultPreference)||!Object.hasOwn(labels,value.expected_preference)))throw Error('Invalid CTF defaults');
      if(method==='topology'&&(!['target','exploration'].includes(value.mode)||!Number.isInteger(value.limit)||value.limit<1||value.limit>1000))throw Error('Invalid topology request');
    }
    return value;
  }})});
  const contribution={package:'dsh-ctf-ui',descriptors:Object.keys(fields).map(method=>({id:'dsh-ctf-ui#ctfUi/'+method,service:'ctfUi',namespace:'ctfUi',method,invocation:{kind:'direct'},parameters:[{name:'request',wire:'request',source:'json',codec:codec(method)}],result:codec(method,true)}))};
  async function apply(ctx){
    const dispose=await ctx.remote.$mount(contribution);ctx.effect(()=>dispose,'ctf-ui: native Remote descriptors');
    ctx.effect(()=>{const el=document.createElement('style');el.textContent=style;document.head.append(el);return ()=>el.remove();},'ctf-ui: scoped styles');
    ctx.effect(()=>{const el=document.createElement('style');el.textContent=topologyStyle;document.head.append(el);return ()=>el.remove();},'ctf-topology-ui: scoped styles');
    ctx.inject(['remote.ctfUi'],scope=>{
      scope.slots.inject('conversation.session.header.actions',()=>scope.slots.register({name:'conversation.session.header.actions',id:'ctf-mode',order:-5,inject:()=>({remote:scope.remote})},Header));
      scope.slots.inject('conversation.view',()=>scope.slots.register({name:'conversation.view',id:'ctf-topology',order:20,label:()=> '拓扑',inject:()=>({remote:scope.remote})},TopologyView));
      scope.slots.inject('settings.section',()=>scope.slots.register({name:'settings.section',id:'ctf-mode',order:21,label:()=> 'CTF 模式',inject:()=>({remote:scope.remote})},Settings));
    });
  }
  return {inject:['slots','remote'],apply};
}});
