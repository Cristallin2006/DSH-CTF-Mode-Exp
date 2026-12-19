window.__ModuleLoader__.load({id:'@cristallin2006/dsh-ctf-mode',factory:require=>{
  const React=require('react'),h=React.createElement;
  const labels={auto:'自动判断',solo:'优先单兵',orchestrated:'优先编排',supervised:'实验监管'};
  const routes={solo:'单兵解题',orchestrated:'编排协作',supervised:'监管编排',selection_required:'待判断',not_live:'待恢复'};
  // A native dialog enters the browser top layer: header overflow and sibling
  // stacking contexts cannot clip it or intercept clicks on its controls.
  const style=`.ctf-controls{font-size:12px;flex:none}.ctf-panel{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(420px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:16px;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#242426);color:var(--dsw-alias-label-primary,#eee);font-size:14px;line-height:1.5;white-space:normal;overflow-wrap:anywhere;box-shadow:0 8px 24px #0004}.ctf-panel::backdrop{background:#0006}.ctf-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.ctf-panel-heading h2{margin:0;font-size:16px;font-weight:600}.ctf-panel p,.ctf-settings p{line-height:1.6;margin:8px 0;opacity:.8}.ctf-controls button,.ctf-settings button,.ctf-settings select{font:inherit;color:inherit;background:transparent;border:1px solid var(--dsw-alias-border-l3,#666);border-radius:6px;padding:7px 10px;cursor:pointer}.ctf-controls .ctf-trigger{white-space:nowrap;padding:5px 9px}.ctf-controls button:disabled,.ctf-settings button:disabled{opacity:.4;cursor:default}.ctf-controls :focus-visible,.ctf-settings :focus-visible{outline:2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color,#8aafff);outline-offset:3px}.ctf-choices{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.ctf-choices label{display:flex;gap:4px;align-items:center;min-height:32px}.ctf-panel fieldset{border:0;padding:0;margin:0;min-width:0}.ctf-panel hr{border:0;border-top:1px solid var(--dsw-alias-border-l3,#555);margin:12px 0}.ctf-error{color:var(--text-danger,#ffb1b1);overflow-wrap:anywhere}.ctf-settings{max-width:640px}.ctf-settings h2{font-size:18px;font-weight:600;margin-bottom:12px}.ctf-settings select{display:block;margin:12px 0;background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-settings option{background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-receipts{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}`;
  const topologyStyle=`.ctf-panel.ctf-topology-panel{width:min(1000px,calc(100vw - 24px));max-width:calc(100vw - 24px)}.ctf-topology-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.ctf-topology-tabs button[aria-pressed="true"],.ctf-topology-view button[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#8aafff);background:var(--dsw-alias-interactive-bg-active,#2a3550)}.ctf-topology-view{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;margin:8px 0}.ctf-topology-meta{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12px;opacity:.85;margin:8px 0}.ctf-topology-note{font-size:12px;opacity:.7}.ctf-topology-msg{font-size:13px;opacity:.8}.ctf-topology-graph{display:block;width:100%;height:auto;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:8px;background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-topology-node{cursor:pointer}.ctf-topology-node text{pointer-events:none}.ctf-topology-legend{display:flex;gap:8px 14px;flex-wrap:wrap;font-size:12px;margin:8px 0}.ctf-topology-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}.ctf-topology-timeline{display:flex;flex-direction:column;gap:2px;max-height:430px;overflow:auto;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:8px;padding:6px;background:var(--dsw-alias-bg-layer-1,#242426)}.ctf-topology-timeline-intent{font-size:12px;opacity:.8;padding:6px 8px}.ctf-topology-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font:inherit;font-size:12px;color:inherit;background:transparent;border:0;border-bottom:1px solid var(--dsw-alias-border-l3,#555);border-radius:4px;padding:6px 8px;cursor:pointer}.ctf-topology-row:hover,.ctf-topology-row-selected{background:var(--dsw-alias-interactive-bg-active,#2a3550)}.ctf-topology-row-index{flex:none;opacity:.65;font-variant-numeric:tabular-nums}.ctf-topology-row-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ctf-topology-row-meta{flex:none;font-size:11px;opacity:.65}.ctf-topology-detail{max-height:170px;overflow:auto;margin:8px 0 0;padding:8px;border:1px solid var(--dsw-alias-border-l3,#555);border-radius:6px;background:var(--dsw-alias-bg-layer-2,#2b2b2e);font-size:11px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}`;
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
  const topologyFill={'web.origin':'#73a9ff','web.endpoint':'#57c7c7','web.parameter':'#f0b24a','rev.binary':'#73a9ff','rev.function':'#57c7c7','artifact.file':'#e2a03f',intent:'#f4d35e',attempt:'#73a9ff',observation:'#9aa4b2'};
  const topologyNames={'web.origin':'目标入口','web.endpoint':'Web 端点','web.parameter':'参数','rev.binary':'二进制','rev.function':'函数','artifact.file':'文件',intent:'意图',attempt:'尝试',observation:'观察'};
  function topoRank(kind,mode){
    if(mode==='target'){
      if(kind==='web.origin'||kind==='rev.binary'||kind==='artifact.file')return 0;
      if(kind==='web.endpoint'||kind==='rev.function')return 1;
      if(kind==='web.parameter')return 2;
    }else{
      if(kind==='intent')return 0;
      if(kind==='attempt')return 1;
      if(kind==='observation')return 2;
    }
    return 1;
  }
  function nodeTime(node){return Number(node.first_seen??node.last_seen??0)||0;}
  function topoLayout(nodes,edges,mode){
    const width=1000,height=560,cx=width/2,cy=height/2,positions=new Map();
    const ring=(layer,rx,ry)=>{const n=layer.length;for(let i=0;i<n;i++){const angle=-Math.PI/2+(2*Math.PI*i)/Math.max(n,1);positions.set(layer[i].key,{x:cx+rx*Math.cos(angle),y:cy+ry*Math.sin(angle)});}};
    if(mode==='exploration'){
      const intents=nodes.filter(node=>node.kind==='intent').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      const attempts=nodes.filter(node=>node.kind==='attempt').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      if(intents.length===1)positions.set(intents[0].key,{x:cx,y:cy});else ring(intents,75,55);
      const angles=new Map();
      for(let i=0;i<attempts.length;i++){
        const angle=-Math.PI/2+(2*Math.PI*i)/Math.max(attempts.length,1);
        angles.set(attempts[i].key,angle);
        positions.set(attempts[i].key,{x:cx+285*Math.cos(angle),y:cy+155*Math.sin(angle)});
      }
      const children=new Map();
      for(const edge of edges){
        if(edge.kind!=='YIELDS'||!angles.has(edge.src))continue;
        if(!children.has(edge.src))children.set(edge.src,[]);
        children.get(edge.src).push(edge.dst);
      }
      const placed=new Set(positions.keys());
      for(const [attemptKey,angle] of angles){
        const kids=(children.get(attemptKey)??[]).filter(key=>!placed.has(key)).sort((a,b)=>a.localeCompare(b));
        for(let j=0;j<kids.length;j++){
          const offset=(j-(kids.length-1)/2)*0.16;
          positions.set(kids[j],{x:cx+385*Math.cos(angle+offset),y:cy+220*Math.sin(angle+offset)});
          placed.add(kids[j]);
        }
      }
      const rest=nodes.filter(node=>!placed.has(node.key)).sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
      ring(rest,385,220);
      for(const node of nodes)if(!positions.has(node.key))positions.set(node.key,{x:cx,y:cy});
      return {width,height,positions};
    }
    const layers=[[],[],[]];
    for(const node of nodes)layers[Math.max(0,Math.min(2,topoRank(node.kind,mode)))].push(node);
    for(const layer of layers)layer.sort((a,b)=>a.key.localeCompare(b.key));
    if(layers[0].length===1)positions.set(layers[0][0].key,{x:cx,y:cy});else ring(layers[0],75,55);
    ring(layers[1],285,155);ring(layers[2],385,220);
    return {width,height,positions};
  }
  function TopologyGraph({nodes,edges,mode,selectedKey,onSelect}){
    const layout=React.useMemo(()=>topoLayout(nodes,edges,mode),[nodes,edges,mode]);
    const showAll=mode==='exploration'?nodes.length<=80:nodes.length<=60;
    const lines=edges.filter(edge=>layout.positions.has(edge.src)&&layout.positions.has(edge.dst));
    const attempts=nodes.filter(node=>node.kind==='attempt').sort((a,b)=>nodeTime(a)-nodeTime(b)||a.key.localeCompare(b.key));
    const order=new Map(attempts.map((node,index)=>[node.key,index+1]));
    const parents=new Map(edges.filter(edge=>edge.kind==='YIELDS').map(edge=>[edge.dst,edge.src]));
    const labelFor=node=>{
      const base=String(node.label??node.key).replace(/\s+/g,' ').slice(0,32);
      if(mode==='exploration'&&node.kind==='attempt')return `${order.get(node.key)??'?'}. ${base}`;
      if(mode==='exploration'&&node.kind==='observation'&&order.has(parents.get(node.key)))return `${order.get(parents.get(node.key))}. ${base}`;
      return base;
    };
    return h('svg',{className:'ctf-topology-graph',viewBox:`0 0 ${layout.width} ${layout.height}`,role:'img','aria-label':'目标探索拓扑图'},
      h('defs',null,h('marker',{id:'ctf-topology-arrow',markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto',markerUnits:'strokeWidth'},h('path',{d:'M0 0 L8 4 L0 8 z',fill:'#8a93a3'}))),
      h('g',{fill:'none',stroke:'#8a93a3',strokeOpacity:.35},...lines.map(edge=>{
        const a=layout.positions.get(edge.src),b=layout.positions.get(edge.dst),dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
        return h('line',{key:edge.key,x1:a.x+dx/length*5,y1:a.y+dy/length*5,x2:b.x-dx/length*8,y2:b.y-dy/length*8,strokeWidth:1,markerEnd:'url(#ctf-topology-arrow)'});
      })),
      ...nodes.map(node=>{
        const point=layout.positions.get(node.key)??{x:layout.width/2,y:layout.height/2};
        const selected=node.key===selectedKey,rank=topoRank(node.kind,mode);
        const label=labelFor(node);
        return h('g',{key:node.key,className:'ctf-topology-node',transform:`translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`,onClick:()=>onSelect(node.key)},
          h('title',null,`${node.label??node.key} · ${node.kind}`),
          h('circle',{r:selected?8:4.5,fill:topologyFill[node.kind]??'#9aa4b2',stroke:selected?'#fff':'none',strokeWidth:selected?2:0}),
          selected||showAll||rank===0?h('text',{y:17,fontSize:10,textAnchor:'middle',fill:'currentColor',opacity:.85},label):null);
      }));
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
      ...intents.map(intent=>h('div',{key:intent.key,className:'ctf-topology-timeline-intent'},'Intent · '+(intent.label??intent.key))),
      ...attempts.map((attempt,index)=>{
        const observationKey=(observations.get(attempt.key)??[])[0];
        const observation=nodes.find(node=>node.key===observationKey);
        const error=observation?.attrs?.is_error??attempt.attrs?.is_error;
        const tool=attempt.attrs?.tool_name??'';
        return h('button',{key:attempt.key,type:'button',className:'ctf-topology-row'+(selectedKey===attempt.key?' ctf-topology-row-selected':''),title:tool,onClick:()=>onSelect(attempt.key)},
          h('span',{className:'ctf-topology-row-index'},String(index+1).padStart(2,'0')),
          h('span',{className:'ctf-topology-row-label'},attempt.label??attempt.key),
          h('span',{className:'ctf-topology-row-meta'},`${tool}${observation?(error?' · error':' · ok'):' · no result'}`));
      }));
  }
  function TopologyHeader({sessionId,useSessions,remote}){
    const preset=useSessions(s=>s.byId[sessionId]?.projectionValues?.agentPreset);
    const [open,setOpen]=React.useState(false),[mode,setMode]=React.useState('target'),[data,setData]=React.useState(null),[error,setError]=React.useState(''),[selected,setSelected]=React.useState(null);
    const [view,setView]=React.useState('auto');
    const dialog=React.useRef(null),trigger=React.useRef(null),generation=React.useRef(0);
    const panelId=React.useId();
    const load=React.useCallback(async clearError=>{
      const ticket=++generation.current;
      try{const value=await call(remote,'topology',{session_id:sessionId,mode,limit:mode==='exploration'?1000:200});if(ticket===generation.current){setData(value);if(clearError)setError('');}}
      catch(e){if(ticket===generation.current)setError(e.message);}
    },[sessionId,mode,remote]);
    React.useEffect(()=>{generation.current++;setOpen(false);setData(null);setError('');setSelected(null);setView('auto');},[sessionId,preset]);
    React.useEffect(()=>{if(!open||preset!=='ctf-exp')return;setError('');load(true);const timer=setInterval(()=>{if(document.visibilityState==='visible')load();},2000);return ()=>{clearInterval(timer);generation.current++;};},[open,preset,load]);
    React.useEffect(()=>{const d=dialog.current;if(!d)return;if(open){if(!d.open)d.showModal();}else if(d.open)d.close();return ()=>{if(d.open)d.close();};},[open]);
    function close(){setOpen(false);trigger.current?.focus();}
    function switchMode(next){setMode(next);setSelected(null);setData(null);setError('');setView('auto');}
    if(preset!=='ctf-exp')return null;
    const nodes=data?.nodes??[],edges=data?.edges??[];
    const selectedNode=nodes.find(node=>node.key===selected);
    const timeline= mode==='exploration'&&(view==='timeline'||(view==='auto'&&nodes.length>80));
    const selectedObservations=selected?edges.filter(edge=>edge.kind==='YIELDS'&&edge.src===selected).map(edge=>nodes.find(node=>node.key===edge.dst)).filter(Boolean):[];
    const selectedView=selectedNode?{node:{key:selectedNode.key,kind:selectedNode.kind,label:selectedNode.label,origin:selectedNode.origin,review_state:selectedNode.review_state,stale:selectedNode.stale,conflict:selectedNode.conflict,attrs:selectedNode.attrs,evidence_refs:selectedNode.evidence_refs},observations:selectedObservations.map(node=>({key:node.key,kind:node.kind,label:node.label,attrs:node.attrs,evidence_refs:node.evidence_refs}))}:null;
    const empty=data&&!nodes.length?(
      data.reason==='no-supervised-run'?'当前会话没有监管运行上下文。':
      data.reason==='no-topology-scope'?'尚未产生拓扑作用域；派发 Solver 并开始运行后宿主会自动记录。':
      data.reason==='topology-unavailable'?'拓扑库不可用。':
      mode==='target'?'尚无目标实体节点。目标图只包含已识别的 Web/Reverse/文件领域观察；旧会话的已记录事件不会自动重算，通用意图、尝试和结果只进入探索图。':
      '尚无探索节点。派发 Solver 后宿主会自动记录工具尝试与结果。'
    ):null;
    return h('div',{className:'ctf-controls'},
      h('button',{className:'ctf-trigger',type:'button',ref:trigger,'aria-haspopup':'dialog','aria-expanded':open,'aria-controls':panelId,title:'目标与探索拓扑（只读）',onClick:()=>setOpen(true)},'拓扑'),
      h('dialog',{id:panelId,className:'ctf-panel ctf-topology-panel',ref:dialog,'aria-labelledby':panelId+'-title',onCancel:e=>{e.preventDefault();close();},onClose:()=>{if(open)setOpen(false);}},
        h('div',{className:'ctf-panel-heading'},h('h2',{id:panelId+'-title'},'拓扑 · '+(mode==='target'?'目标图':'探索图')),h('div',null,
          h('button',{type:'button',onClick:()=>load(true)},'刷新'),
          h('button',{type:'button',onClick:close,'aria-label':'关闭拓扑'},'关闭'))),
        h('div',{className:'ctf-topology-tabs'},h('button',{type:'button','aria-pressed':mode==='target',onClick:()=>switchMode('target')},'目标图'),h('button',{type:'button','aria-pressed':mode==='exploration',onClick:()=>switchMode('exploration')},'探索图')),
        h('p',{className:'ctf-topology-msg'},mode==='target'
          ?'目标图：宿主从已识别的 Web/Reverse/文件领域工具观察中提取目标实体与关系。'
          :'探索图：意图（工作项）→ 尝试（Solver 工具调用）→ 观察（工具结果）；不记录内部推理或普通文本回复。'),
        mode==='exploration'&&nodes.length?h('div',{className:'ctf-topology-view'},h('button',{type:'button','aria-pressed':timeline,onClick:()=>setView('timeline')},'时间线'),h('button',{type:'button','aria-pressed':!timeline,onClick:()=>setView('graph')},'图形')):null,
        h('div',{className:'ctf-topology-meta'},
          h('span',null,data?(data.live?'运行中':'未运行/已暂停'):'读取中'),
          h('span',{title:'当前视图 / 当前 scope 总数'},`节点 ${data?.selected?.nodes??0}/${data?.totals?.nodes??0}`),
          h('span',{title:'当前视图 / 当前 scope 总数'},`边 ${data?.selected?.edges??0}/${data?.totals?.edges??0}`),
          h('span',null,`待复核 ${data?.reviewQueueCount??0}`)),
        error?h('p',{className:'ctf-error',role:'alert'},error):null,
        data?.truncated?h('p',{className:'ctf-topology-msg'},`仅显示 ${data.selected.nodes} / ${data.candidateCount} 个节点。`):null,
        !data&&!error?h('p',{className:'ctf-topology-msg'},'读取中…'):null,
        empty?h('p',{className:'ctf-topology-msg'},empty):null,
        nodes.length?h(React.Fragment,null,
          timeline?h(TopologyTimeline,{nodes,edges,selectedKey:selected,onSelect:setSelected}):h(TopologyGraph,{nodes,edges,mode,selectedKey:selected,onSelect:setSelected}),
          h(TopologyLegend,{nodes}),
          h('pre',{className:'ctf-topology-detail'},selectedView?JSON.stringify(selectedView,null,2):'点击节点查看详情')
        ):null,
        h('p',{className:'ctf-topology-note'},'只读；宿主自动从 primary Solver 工具结果投影。拓扑不是验证或目标完成证明；每 2 秒读取一次快照。')));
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
      scope.slots.inject('conversation.session.header.actions',()=>scope.slots.register({name:'conversation.session.header.actions',id:'ctf-topology',order:-4,inject:()=>({remote:scope.remote})},TopologyHeader));
      scope.slots.inject('settings.section',()=>scope.slots.register({name:'settings.section',id:'ctf-mode',order:21,label:()=> 'CTF 模式',inject:()=>({remote:scope.remote})},Settings));
    });
  }
  return {inject:['slots','remote'],apply};
}});
