const params=new URLSearchParams(location.search);
let sling=params.get('technique')==='transposition', steps=makeSteps(sling),index=0,mode='3d',opening=1,before=false;
let senior=false;
let anim=0,pendingSeek=null,stepSeekTarget=null,lastVideoTime=null,followingVideo=false,selectedMesh=null,labelKey='';
const hiddenMeshes=new Set();
let isolatedMesh=null;
const disabled=new Set(),disabledAll=new Set(),stepIndex=id=>steps.findIndex(s=>s.id===id),active=()=>steps[index];
const poseState={operative:true,rotation:15,extension:0,lateral:0};
const channel=$('#pterionalVideo'), tip=$('#popup'),scope=$('#scopeView'),lens=scope.querySelector('canvas');
const citation=id=>'<a target="_blank" rel="noopener" href="'+sources[id][1]+'">'+({technique:'Sindou et al.',atlas:'Neurosurgical Atlas',selection:'EAN guideline',outcome:'Barker et al.',video:'Comparison recording'})[id]+'</a>';
function titleCase(text){
    const minor=new Set(['a','an','and','as','at','by','for','from','in','of','on','or','the','to','with']);
    return String(text||'').split(/(\s+)/).map((part,i,all)=>{
        if(!part||/^\s+$/.test(part)||/[A-Z]{2,}/.test(part))return part;
        const lower=part.toLowerCase();
        if(i>0&&i<all.length-1&&minor.has(lower))return lower;
        return part.charAt(0).toUpperCase()+part.slice(1);
    }).join('');
}
function clearPick(){selectedMesh=null;labelKey='';tip.hidden=true;$('#labelLines').replaceChildren();}
function pick(event,inside){
    const pass=renderers[inside?1:0];if(!pass)return;
    const mesh=pass.read(event);
    if(!mesh){clearPick();render();return;}
    selectedMesh=mesh;labelKey='';
    render();
}
function buildAnatomyLabel(mesh){
    const close=document.createElement('button');
    close.className='close';
    close.textContent='×';
    close.setAttribute('aria-label','Hide anatomy label');
    close.onclick=()=>{clearPick();render();};
    const title=document.createElement('strong');
    title.textContent=titleCase(mesh.name.replace(/^(Right|Left) /,'').replace(/ — (original illustration|illustration|schematic)$/i,''));
    title.title=mesh.description||'';
    const status=document.createElement('div');
    status.className='label-status';
    status.id='labelStatus';
    const row=document.createElement('div');
    row.className='popup-actions';
    for(const [label,action] of [
        ['Hide',()=>{hiddenMeshes.add(mesh.id);clearPick();render();}],
        ['Isolate',()=>{isolatedMesh=mesh.id;render();}]
    ]){
        const button=document.createElement('button');
        button.textContent=label;
        button.style.width='auto';
        button.onclick=action;
        row.append(button);
    }
    tip.replaceChildren(close,title,status,row);
}
function positionAnatomyLabel(){
    const svg=$('#labelLines');
    svg.replaceChildren();
    if(!selectedMesh||mode!=='3d'){tip.hidden=true;return;}
    const key=selectedMesh.id+'|'+index;
    if(labelKey!==key){buildAnatomyLabel(selectedMesh);labelKey=key;}
    tip.hidden=matchMedia('(max-width:760px)').matches&&$('#layerControls').open;
    if(tip.hidden)return;
    const a=projectMeshAnchor(selectedMesh);
    const status=$('#labelStatus');
    if(status)status.textContent=a.visible?'':'Region hidden in this view';
    const host=$('#viewport'),w=tip.offsetWidth||190,h=tip.offsetHeight||75;
    const mobile=matchMedia('(max-width:760px)').matches;
    let x=Math.max(8,Math.min(14,host.clientWidth-w-8));
    let y=Math.max(8,Math.min(mobile?36:86,host.clientHeight-h-(mobile?64:100)));
    if(!scope.hidden){
        const toolsTop=$('#viewTools').getBoundingClientRect().top-host.getBoundingClientRect().top;
        const edge=toolsTop>0?Math.min(toolsTop,host.clientHeight-64):host.clientHeight-64;
        x=Math.max(8,host.clientWidth-w-12);
        y=Math.max(8,edge-h-8);
    }
    tip.style.left=x+'px';
    tip.style.top=y+'px';
    if(a.visible){
        const line=document.createElementNS(svg.namespaceURI,'line');
        for(const [k,val] of Object.entries({x1:a.x,y1:a.y,x2:Math.max(x,Math.min(x+w,a.x)),y2:Math.max(y,Math.min(y+h,a.y))})){
            line.setAttribute(k,val);
        }
        svg.append(line);
    }
}
function restoreAnatomy(){
    hiddenMeshes.clear();
    isolatedMesh=null;
    clearPick();
}
function figureImageSrc(name){return 'assets/right-mvd/figures/'+name;}
function makeExternalLink(url,label){
    const a=document.createElement('a');
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;
    return a;
}
function makeSourceFigure(src,altText,captionNodes){
    const fig=document.createElement('figure');
    fig.className='source-figure';
    const link=document.createElement('a');
    link.className='source-figure-image';
    link.href=src;link.target='_blank';link.rel='noopener noreferrer';
    const img=document.createElement('img');
    img.src=src;img.alt=altText;img.loading='lazy';
    img.addEventListener('error',()=>{
        const message=document.createElement('p');
        message.textContent='The bundled figure could not load. Open the published source below.';
        link.replaceWith(message);
    },{once:true});
    link.append(img);
    const cap=document.createElement('figcaption');
    cap.append(...captionNodes);
    fig.append(link,cap);
    return fig;
}
function figure(){
    const panel=$('#figurepanel');
    const s=active();
    const section=document.createElement('section');
    section.className='diagram source-figure-panel';
    const heading=document.createElement('h2');
    heading.textContent=s.title;
    section.append(heading);
    if(s.clip!==null){
        const stillSrc=figureImageSrc('still-'+s.clip+'.jpg');
        const [videoCredit,videoUrl]=sources.video;
        const pTitle=document.createElement('p');
        const strong=document.createElement('strong');
        strong.textContent=time(s.clip)+' · Comparison case frame ('+s.title+')';
        pTitle.append(strong);
        const pNote=document.createElement('p');
        pNote.textContent='Separate right-sided patient with combined arterial and venous compression.';
        const pCredit=document.createElement('p');
        pCredit.className='figure-credit';
        pCredit.append(makeExternalLink(videoUrl,videoCredit));
        section.append(makeSourceFigure(stillSrc,'Comparison case frame at '+time(s.clip)+' — '+s.title,[pTitle,pNote,pCredit]));
    }
    const figSrc=figureImageSrc('701_2026_6957_Fig'+s.figure+'_HTML.jpg');
    const [techCredit,techUrl]=sources.technique;
    const figTitle=document.createElement('strong');
    figTitle.textContent='Figure '+s.figure+' · '+s.panel;
    const figSummary=document.createElement('p');
    figSummary.textContent=s.summary;
    const figCredit=document.createElement('p');
    figCredit.className='figure-credit';
    figCredit.append(techCredit+' · ',makeExternalLink('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'));
    section.append(makeSourceFigure(figSrc,s.summary,[figTitle,figSummary,figCredit,makeExternalLink(techUrl,'Open published source')]));
    panel.replaceChildren(section);
}
function setMode(m){
    ++anim;mode=m;clearPick();
    $('#mode3d').setAttribute('aria-pressed',m==='3d');
    $('#mode2d').setAttribute('aria-pressed',m==='2d');
    for(const id of ['canvas','layerControls','viewTools','mobileModelDock','stepLabels','labelLines','orientGizmo','surgeonView','focusChange','compareChange']){
        const el=$('#'+id);if(el)el.hidden=m!=='3d';
    }
    $('#figurepanel').hidden=m==='3d';
    if(m!=='3d')scope.hidden=true;
    tip.hidden=true;
    if(m==='2d'){
        $('#labelLines').replaceChildren();
        $('#stepLabels').replaceChildren();
        figure();
    }else{
        render();
    }
}
function tab(name){
    for(const key of ['overview','steps','indications','papers']){
        $('#'+key+'-panel').hidden=key!==name;$('#tab-'+key).setAttribute('aria-selected',key===name);
        $('#tab-'+key).tabIndex=key===name?0:-1;
    }
}
function escapeHtml(text){return String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function residentStepKey(step){
    return ['identify','mobilize','implant'].includes(step.id)?step.id+'_'+(sling?'transposition':'interposition'):step.id;
}
function residentStepLesson(step){
    const key=residentStepKey(step),lessons=residentLessons[key],focus=residentStudy[key];
    if(!lessons||!focus)return '';
    return '<section data-resident="junior"><h4>Anatomy and rationale</h4><p>'+escapeHtml(lessons[0])+'</p><p><strong>Check your understanding.</strong> '+escapeHtml(focus[0])+'</p></section>'
        +'<section data-resident="senior"><h4>Operative judgment and complications</h4><p>'+escapeHtml(lessons[1])+'</p><p><strong>Case discussion.</strong> '+escapeHtml(focus[1])+'</p></section>';
}
function residentStepReview(step){
    const review=residentReview[residentStepKey(step)];
    if(!review)return '';
    return '<div data-resident="senior"><details><summary>Board review · '+escapeHtml(review[0])+'</summary><p>'+escapeHtml(review[1])+'</p></details></div>';
}
function studyNotes(step,idx){
    const refIds=Array.from(new Set(idx===0?[...step.refs,...overviewCitations]:step.refs));
    const links=refIds.map((id,i)=>{const [label,url]=sources[id];return '<a href="'+escapeHtml(url)+'" title="'+escapeHtml(label)+'" aria-label="'+escapeHtml(label)+'" target="_blank" rel="noopener noreferrer">['+(i+1)+']</a>';});
    const citeList=refIds.map(id=>{const [label,url]=sources[id];return '<li><a href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(label)+'</a></li>';}).join('');
    return '<details class="study-notes"><summary>Details</summary>'
        +residentStepLesson(step)
        +'<p>'+escapeHtml(step.detail)+(links.length?' <span class="study-reference-links">'+links.join(' ')+'</span>':'')+'</p>'
        +residentStepReview(step)
        +(citeList?'<h4>Sources for this step</h4><ul class="study-citations">'+citeList+'</ul>':'')
        +'</details>';
}
function cards(){
    $('#steps').innerHTML=steps.map((s,i)=>'<article tabindex="0" class="step" data-index="'+i+'"><div class="step-heading"><span class="step-number">'+String(i+1).padStart(2,'0')+'</span><div class="step-heading-text"><h2>'+escapeHtml(titleCase(s.title))+'</h2></div></div><p>'+escapeHtml(s.summary)+'</p>'+studyNotes(s,i)+'</article>').join('');
    $$('.step[data-index]').forEach((el,i)=>{el.onclick=e=>{if(!e.target.closest('details,a,button'))go(i);};el.onkeydown=e=>{if(e.target===el&&['Enter',' '].includes(e.key)){e.preventDefault();go(i);}};});
}
function time(s){return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');}
function seek(){if(channel.readyState&&pendingSeek!==null){stepSeekTarget=pendingSeek;channel.currentTime=pendingSeek;pendingSeek=null;}}
function updateProgress(p){
    opening=p;$('#opening').value=Math.round(100*p);$('#openingValue').textContent=Math.round(100*p)+'%';render();
}
function replay(){
    const token=++anim;before=false;$('#compareChange').setAttribute('aria-pressed','false');$('#compareChange').textContent='Before';
    if(matchMedia('(prefers-reduced-motion:reduce)').matches){updateProgress(1);return;}
    const start=performance.now();function tick(now){if(token!==anim)return;const t=Math.min(1,(now-start)/1500);updateProgress(t);if(t<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);
}
function go(n,play=true){
    index=Math.max(0,Math.min(steps.length-1,n));before=false;++anim;restoreAnatomy();updateProgress(play&&mode==='3d'?0:1);
    $('#compareChange').setAttribute('aria-pressed','false');$('#compareChange').textContent='Before';
    const card=$$('[data-index]')[index];$$('[data-index]').forEach((c,i)=>{c.classList.toggle('active',i===index);c.setAttribute('aria-current',i===index?'step':'false');});
    $('#stagecaption').textContent=active().title;$('#stagecount').textContent=(index+1)+' / '+steps.length;$('#previous').disabled=!index;$('#next').disabled=index===steps.length-1;
    const panel=$('#steps-panel');if(!panel.hidden)panel.scrollTop+=card.getBoundingClientRect().top-panel.getBoundingClientRect().top-7;
    if(!followingVideo){if(active().clip!==null){$('#pterionalVideoTime').textContent=' · '+time(active().clip);pendingSeek=active().clip;seek();}else{$('#pterionalVideoTime').textContent='';pendingSeek=null;stepSeekTarget=null;}}
    if(mode==='2d')figure();else if(play)replay();render();
}
$('#previous').onclick=()=>{tab('steps');go(index-1);};$('#next').onclick=()=>{tab('steps');go(index+1);};
$$('[name=technique]').forEach(radio=>{radio.checked=radio.value===(sling?'transposition':'interposition');radio.onchange=()=>{
    sling=radio.value==='transposition';steps=makeSteps(sling);const url=new URL(location.href);url.searchParams.set('technique',radio.value);
    try{history.replaceState(null,'',url);}catch{}cards();go(index,false);
};});
$('#replay').onclick=replay;$('#opening').oninput=e=>{++anim;before=false;$('#compareChange').textContent='Before';$('#compareChange').setAttribute('aria-pressed',false);updateProgress(e.target.value/100);};
$('#compareChange').onclick=()=>{++anim;before=!before;$('#compareChange').setAttribute('aria-pressed',before);$('#compareChange').textContent=before?'After':'Before';clearPick();render();};
for(const button of $$('[role=tab]')){button.onclick=()=>tab(button.id.slice(4));button.onkeydown=e=>{const arr=$$('[role=tab]'),i=arr.indexOf(button);if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const dest=arr[e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4];dest.click();dest.focus();};}
$('#mode3d').onclick=()=>setMode('3d');$('#mode2d').onclick=()=>setMode('2d');
$('#resetView').onclick=()=>cameraPreset('reset');$('#surgeonView').onclick=()=>cameraPreset('surgeon');
$('#surgeonViewPanel').onclick=()=>cameraPreset('surgeon');
$('#focusChange').onclick=()=>cameraPreset('focus');
$('#recommendedView').onclick=()=>{restoreAnatomy();cameraPreset('surgeon');};
$('#layerControls').addEventListener('toggle',positionAnatomyLabel);
$$('[data-view]').forEach(b=>b.onclick=()=>cameraPreset(b.dataset.view));
$('#creditsOpen').onclick=()=>$('#credits').showModal();$('#creditsClose').onclick=()=>$('#credits').close();
function syncPoseUI(){
    $('#poseAnatomical').setAttribute('aria-pressed',!poseState.operative);
    $('#poseOperative').setAttribute('aria-pressed',poseState.operative);
    for(const key of ['rotation','extension','lateral']){
        const inp=$(`[data-pose="${key}"]`);
        if(!inp)continue;
        inp.value=poseState[key];
        const out=inp.closest('.pose-slider')?.querySelector('output');
        if(out)out.textContent=poseState[key]+'°';
    }
}
$('#poseAnatomical').onclick=()=>{poseState.operative=false;syncPoseUI();clearPick();render();};
$('#poseOperative').onclick=()=>{poseState.operative=true;syncPoseUI();clearPick();render();};
$$('[data-pose]').forEach(inp=>{inp.oninput=()=>{poseState.operative=true;poseState[inp.dataset.pose]=Number(inp.value);syncPoseUI();clearPick();render();};});
$('#poseReset').onclick=()=>{poseState.operative=true;poseState.rotation=15;poseState.extension=0;poseState.lateral=0;syncPoseUI();clearPick();render();};
function syncSwatches(){
    const colors=palettes[$('#palette').value==='atlas'?'atlas':'surgical'];
    $$('[data-swatch]').forEach(el=>{const c=colors[el.dataset.swatch];if(c)el.style.background=c;});
}
$('#instruments').oninput=()=>{clearPick();render();};
$('#procedure').oninput=()=>{clearPick();render();};
$('#palette').onchange=()=>{syncSwatches();clearPick();render();};
$$('[data-layer]').forEach(box=>{box.onchange=()=>{if(box.checked)disabled.delete(box.dataset.layer);else disabled.add(box.dataset.layer);clearPick();render();};});
$$('[data-all-layer]').forEach(box=>{box.onchange=()=>{if(box.checked)disabledAll.delete(box.dataset.allLayer);else disabledAll.add(box.dataset.allLayer);clearPick();render();};});
syncPoseUI();syncSwatches();
$('#papers').innerHTML=Object.entries(sources).map(([id,[title,url]])=>'<article class="paper-card"><div class="meta">Primary reference</div><h2>'+title+'</h2><div class="paper-actions"><a target="_blank" rel="noopener" href="'+url+'">Open source</a></div></article>').join('');$('#paperCount').textContent=Object.keys(sources).length;
$('#indications').innerHTML='<article class="clinical-overview"><h2>When decompression is considered</h2><p>Classical trigeminal neuralgia with disabling unilateral paroxysms, inadequate medication response or intolerable adverse effects, and a concordant neurovascular conflict supports surgical evaluation. MRI also helps identify secondary causes of facial pain.</p><p>Vessel mobility and perforator anatomy influence the choice of transposition or interposition. The two examples represent specific vascular relationships.</p>'+citation('selection')+' · '+citation('technique')+'</article>';
$('#overview-panel').innerHTML=makeOverviewHtml();
$$('[name=residentLevel]').forEach(input=>input.onchange=()=>{senior=input.value==='senior';});
function timedClips(){
    return steps.map((s,i)=>({index:i,start:s.clip})).filter(c=>c.start!==null).sort((a,b)=>a.start-b.start);
}
function followOperativeVideo(manualSeek=false){
    if(channel.seeking||pendingSeek!==null||!channel.readyState)return;
    const current=channel.currentTime,previous=lastVideoTime;
    lastVideoTime=current;
    const clips=timedClips();
    if(!clips.length)return;
    let match=null;
    if(manualSeek||previous===null){
        for(const c of clips)if(current>=c.start)match=c;
    }else{
        for(const c of clips)if(c.start>previous&&c.start<=current)match=c;
    }
    if(!match||match.index===index)return;
    followingVideo=true;
    try{go(match.index,true);}finally{followingVideo=false;}
    $('#pterionalVideoTime').textContent=' · '+time(current);
}
channel.src='assets/right-mvd/comparison.mp4';channel.onloadedmetadata=()=>{$('#pterionalVideoStatus').textContent='';seek();if(mode==='2d')figure();};
channel.addEventListener('seeked',()=>{
    const fromGuide=stepSeekTarget!==null&&Math.abs(channel.currentTime-stepSeekTarget)<.25;
    stepSeekTarget=null;
    if(fromGuide)lastVideoTime=channel.currentTime;
    else followOperativeVideo(true);
});
channel.addEventListener('timeupdate',()=>{
    if(!channel.paused){
        $('#pterionalVideoTime').textContent=' · '+time(channel.currentTime);
        if(stepSeekTarget===null)followOperativeVideo(false);
    }
});
$('#pterionalVideoStatus').textContent='';
channel.onerror=()=>{$('#pterionalVideoStatus').textContent='Load the matching MP4 to enable step-linked playback.';$('#chooseVideo').hidden=false;};
const file=document.createElement('input');file.id='chooseVideo';file.type='file';file.accept='video/mp4';file.hidden=true;channel.after(file);file.onchange=()=>{if(file.files[0]){channel.src=URL.createObjectURL(file.files[0]);pendingSeek=active().clip;file.hidden=true;}};
function mobileLayout(){
    const narrow=matchMedia('(max-width:760px)').matches;
    (narrow?$('#mobileStepNav'):$('#stepStatus')).append($('#stepPager'));
    (narrow?$('#mobileModelDock'):$('#viewport')).append($('#layerControls'));
    (narrow?$('#mobileModelDock'):$('#viewTools')).append($('#resetView'));
    $('#mobileModelDock').style.setProperty('--mobile-panel-height',Math.max(80,$('#viewport').clientHeight-58)+'px');clearPick();render();
}
window.addEventListener('resize',mobileLayout);
async function start(){
    cards();cameraPreset('reset');go(Math.max(0,stepIndex(params.get('step'))),false);mobileLayout();
    const bytes=Uint8Array.from(atob(window.MVD_ATLAS),c=>c.charCodeAt(0));delete window.MVD_ATLAS;
    records=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    for(const m of records){
        m.vertices=new Float32Array(Uint8Array.from(atob(m.data),c=>c.charCodeAt(0)).buffer);delete m.data;
        if(m.vertices.length!==m.count*6)throw Error('Mesh size mismatch: '+m.id);
        let sx=0,sy=0,sz=0;
        for(let i=0;i<m.vertices.length;i+=6){sx+=m.vertices[i];sy+=m.vertices[i+1];sz+=m.vertices[i+2];}
        m.anchor=m.count?[sx/m.count,sy/m.count,sz/m.count]:[0,0,0];
    }
    renderers=[makePass($('#canvas'),false),makePass(lens,true)];
    bindCameraGestures($('#canvas'),new Map(),{ready:()=>mode==='3d',height:()=>$('#canvas').clientHeight,
        rotate:(x,y,s)=>{camera.q=trackballRotation(camera.q,x,y,s);},
        roll:a=>{camera.q=qNorm(qMul(qAxis([0,0,1],a),camera.q));},
        pan:(x,y)=>{moveCameraPan(camera.pan,x,y,camera.distance,camera.zoom,$('#canvas').clientHeight);},
        zoom:f=>{camera.zoom=Math.max(.25,Math.min(15,camera.zoom*f));},
        rollCenter:r=>[r.width/2,r.height/2],reset:()=>cameraPreset('reset'),pick:e=>pick(e,false),clear:clearPick});
    bindCameraGestures(lens,new Map(),{ready:()=>mode==='3d'&&!scope.hidden,height:()=>lens.clientHeight,
        rotate:(x,y,s)=>{const c=getScopeCamera();c.q=trackballRotation(c.q,x,y,s);},
        roll:a=>{const c=getScopeCamera();c.q=qNorm(qMul(qAxis([0,0,1],a),c.q));},
        pan:(x,y)=>{const c=getScopeCamera();moveCameraPan(c.pan,x,y,c.distance,c.zoom,lens.clientHeight);},
        zoom:f=>{const c=getScopeCamera();c.zoom=Math.max(.35,Math.min(8,c.zoom*f));},
        rollCenter:r=>[r.width/2,r.height/2],reset:()=>{scopeCamera=null;},pick:e=>pick(e,true),clear:clearPick});
    $('#loading').hidden=true;$('#anatomy-loading').remove();render();
}
start().catch(e=>{$('#anatomy-loading')?.remove();$('#loading').hidden=true;$('#noGL').hidden=false;$('#noGL').textContent=e.message;console.error(e);});
