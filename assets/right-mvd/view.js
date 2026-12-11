const scale=2.05, pivot=[0,-.35,-.41], G=window.MVD_GEOMETRY;
const eyeDirection=G.normal, zero=[0,0,0];
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
let camera, redraw=false, renderers=[], records=[], selected=null;
const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function cameraPreset(kind){
    const orientations={anterior:[0,0],posterior:[Math.PI,0],right:[Math.PI/2,0],left:[-Math.PI/2,0],superior:[0,Math.PI/2]};
    const dir=orientations[kind];
    const surgeonQ=qFromAngles(2.12,.07);
    const q=dir?qFromAngles(...dir):surgeonQ;
    const pan=kind==='surgeon'?[.46,.04]:!dir?[.32,.02]:[0,0];
    const zoom=kind==='surgeon'?1.38:!dir?1.15:1;
    camera={q,anatomical:!!dir,zoom,distance:17,pan,target:pivot};
    if(kind==='focus'){
        const focus=deepField()?conflict().root:G.center;
        const v=mApply(viewMatrix(camera),vSub(focus,pivot));
        camera.pan=[-v[0],-v[1]];camera.zoom=deepField()?4.5:3.2;
    }
    selected=null;render();
}
function poseQuat(){
    if(!poseState.operative)return [0,0,0,1];
    const w=progress('position');
    if(!w)return [0,0,0,1];
    const rot=w*poseState.rotation*Math.PI/180;
    const ext=w*poseState.extension*Math.PI/180;
    const lat=w*poseState.lateral*Math.PI/180;
    return qNorm(qMul(qAxis([0,0,1],lat),qMul(qAxis([1,0,0],-ext),qAxis([0,1,0],rot))));
}
function viewMatrix(cam){
    // Head pose moves the patient independently of the surgeon's viewing frame.
    return cam===camera&&!cam.anatomical?mMul(qMat(cam.q),qMat(poseQuat())):qMat(cam.q);
}
function isContextMesh(m){
    const id=m.id;
    return id.endsWith('-l')||id.includes('-context')||id.startsWith('EXT-')||id.startsWith('CTX-')||id.startsWith('ZA-')||id==='frontal'||id==='par';
}
function deepField(){return index>=stepIndex('corridor') && (index<=stepIndex('check') || (active().id==='dural-repair' && (before||opening<.98)));}
function conflict(){return G.targets[sling?'sca':'aica'];}
function progress(start,end){
    const a=stepIndex(start),b=end?stepIndex(end):Infinity;
    if(index<a||index>b)return 0;
    if(index===a)return before?0:opening;
    if(index===b)return before?1:1-opening;
    return 1;
}
function sceneState(m,scope){
    const id=m.id,g=m.group,deep=deepField(),skin=progress('skin','skin-close'),muscle=progress('muscle','fascia-close');
    const bone=.32*progress('burr')+.68*progress('window'),dura=progress('dura','dural-repair');
    const artery=sling?'sca':'aica';
    if(!scope&&(hiddenMeshes.has(id)||(isolatedMesh&&isolatedMesh!==id)))return null;
    if(g==='instrument'&&!$('#instruments').checked)return null;
    if(['ink','instrument','implant'].includes(g)||id==='repair'){
        if($('#procedure')&&!$('#procedure').checked)return null;
    } else {
        const ctx=isContextMesh(m);
        if(ctx?disabledAll.has(g):disabled.has(g))return null;
    }
    const state={cut:[0,0],offset:zero,warp:zero,curl:0,hinge:0,ink:-1,alpha:1};
    if(id==='ink'){
        const ink=progress('mark');if(!ink||scope)return null;
        state.ink=ink;state.curl=skin;return state;
    }
    if(id==='repair'){if(!progress('bone-repair')||scope)return null;state.offset=vScale(G.normal,.45*(1-progress('bone-repair')));return state;}
    if(id.startsWith('leaf')){if(!bone||deep&&active().id!=='dural-repair')return null;state.hinge=dura*(id==='leaf0'?-1:1);return state;}
    if(id==='drill'){
        if(!['burr','window'].includes(active().id)||before||scope)return null;
        state.offset=vScale(G.normal,.35*(1-opening));return state;
    }
    if(id.startsWith('forceps')){
        if(!id.includes(artery)||!['mobilize','implant'].includes(active().id)||before)return null;
        const t=conflict();state.offset=vAdd(vScale(vNorm(vSub(G.center,t.root)),.28*(1-opening)),vSub(blend(t.contact,t.clear,progress('mobilize')),t.clear));return state;
    }
    if(id.startsWith('membrane-')){
        if(id!=='membrane-'+artery||!deep||progress('arachnoid')>=1)return null;
        state.offset=vScale(G.normal,.32*progress('arachnoid'));state.alpha=.36;return state;
    }
    if(g==='implant'){
        if(!(sling?['sling','buttress'].includes(id):id==='pad')||!progress('implant')||scope&&!deep)return null;
        state.offset=vScale(vNorm(vSub(G.center,conflict().root)),.32*(1-progress('implant')));return state;
    }
    if(id==='skin-patch'||id==='fascia-patch'){
        if(scope||deep)return null;
        state.curl=id==='skin-patch'?skin:muscle;return state;
    }
    if(scope&&['skin','bone','pericranium','galea','muscle','fascia'].includes(g))return null;
    if(['skin','galea','pericranium'].includes(g)){
        // Replace the local retromastoid surface by its atlas-fitted mobile patch.
        state.cut=g==='skin'?[.98,1.08]:[.88*skin,1.0*skin];return state;
    }
    if(g==='bone'){state.cut=[.53*bone,.40*bone];return state;}
    if(g==='muscle'){state.cut=[.89*muscle,.99*muscle];return state;}
    if(['sig','trans'].includes(id))return bone&&!scope?state:null;
    if(!dura && !deep)return null;
    if(id==='tent'||id.startsWith('cb')){
        if(id.startsWith('cb'))state.settle=progress('csf','dural-repair');
        if(deep){
            // Keep cerebellar tissue outside the working cone intact.
            state.corridor=1;
            if(scope&&id==='tent')return null;
        }
        return state;
    }
    if(!deep&&index<stepIndex('dural-repair'))return null;
    if(id===artery){
        const t=conflict();state.warp=vSub(blend(t.contact,t.clear,progress('mobilize')),t.artery);
    }
    return state;
}
function makePass(canvas,scope){
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
    if(!gl)throw Error('WebGL is unavailable. The 2D figures and reading panel are available.');
    const program=gl.createProgram();
    const frag=MVD_FRAGMENT.replace('uniform float uExclude,uInk;', 'uniform float uExclude,uInk,uCorridor;uniform vec3 uTargetRoot;')
        .replace('vec3 local=vOriginal-uWindow;',`vec3 ray=uWindow-uTargetRoot;
        float along=clamp(dot(vOriginal-uTargetRoot,ray)/dot(ray,ray),0.,1.);
        if(uCorridor>.5 && distance(vOriginal,uTargetRoot+along*ray)<mix(.53,.43,along))discard;
        vec3 local=vOriginal-uWindow;`);
    for(const [type,source] of [[gl.VERTEX_SHADER,MVD_VERTEX.replace('uniform vec3 uLoopCenter','uniform float uSettle;uniform vec3 uRelaxCenter;uniform vec3 uLoopCenter').replace('q+=uOffset +','q.y-=uSettle*.095*exp(-dot(q-uRelaxCenter,q-uRelaxCenter)*.7);q+=uOffset +')],[gl.FRAGMENT_SHADER,frag]]){
        const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(program,s);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u={};for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){const name=gl.getActiveUniform(program,i).name;u[name.replace(/\[0\]$/,'')]=gl.getUniformLocation(program,name);}
    const f=(name,x)=>gl.uniform1f(u[name]??null,x),v=(name,x)=>gl.uniform3fv(u[name]??null,x);
    const buff=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buff);
    let total=0;for(const m of records){m.first=total;total+=m.count;}
    gl.bufferData(gl.ARRAY_BUFFER,total*24,gl.STATIC_DRAW);
    for(const m of records)gl.bufferSubData(gl.ARRAY_BUFFER,m.first*24,m.vertices);
    for(const [name,off] of [['aPosition',0],['aNormal',12]]){
        const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,off);
    }
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.DITHER);
    function draw(pick=false){
        const box=canvas.getBoundingClientRect(), ratio=Math.min(devicePixelRatio,1.5);
        const w=Math.max(1,Math.round(box.width*ratio)),h=Math.max(1,Math.round(box.height*ratio));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const t=conflict(),deep=deepField();
        const cam=scope?getScopeCamera():camera;
        const M=viewMatrix(cam);
        gl.viewport(0,0,w,h);gl.clearColor(...(pick?[0,0,0]:scope?[.12,.074,.066]:[.063,.106,.125]),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix3fv(u.uView,false,mT(M));gl.uniform2fv(u.uPan,cam.pan);
        v('uTarget',cam.target);v('uWindow',G.center);v('uHorizontal',G.horizontal);v('uOut',G.normal);v('uTargetRoot',t.root);
        f('uDistance',cam.distance);f('uAspect',w/h);f('uScale',scale*cam.zoom);f('uSide',1);f('uPick',pick?1:0);f('uQuality',1);f('uSurgical',$('#palette').value==='atlas'?0:1);
        gl.uniform2f(u.uViewport,w,h);v('uInner',[.90,.78,.49]);v('uRelaxCenter',vAdd(G.center,vScale(G.normal,-.5)));v('uLoopCenter',t.artery);f('uLoopWidth',sling?3.2:1.65);
        const colors=palettes[$('#palette').value==='atlas'?'atlas':'surgical'];
        records.forEach((m,i)=>{
            const s=sceneState(m,scope);if(!s)return;
            const key=m.id;f('uSettle',s.settle||0);
            const hex=colors[m.group]||({instrument:'#b5c4cb',implant:'#f5f2e9',ink:'#171310'})[m.group]||'#ced0c7';
            const rgb=pick?[(i+1)/255,0,0]:hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
            gl.uniform4f(u.uColor,...rgb,s.alpha);f('uSelected',!pick&&selectedMesh&&selectedMesh.id===m.id?1:0);f('uMaterial',m.id.startsWith('EXT')?13:(materialIds[m.group]??-1));
            f('uIsMarker',m.group==='ink'?1:0);f('uExclude',s.cut[0]>0?1:0);gl.uniform2fv(u.uWindowSize,s.cut);
            f('uCorridor',s.corridor||0);f('uInk',s.ink);v('uLoopOffset',s.warp);v('uOffset',s.offset);
            f('uCurlOn',s.curl>0?1:0);
            if(s.curl>0){
                const extent=key==='fascia-patch'?.9:.98;
                v('uCurlPivot',vAdd(G.center,vScale(G.horizontal,extent)));v('uCurlAxis',[0,1,0]);v('uCurlAway',vScale(G.horizontal,-1));v('uCurlLift',G.normal);
                const p=s.curl*s.curl*(3-2*s.curl);
                gl.uniform4f(u.uCurlP,.24,2.55*p,2*extent*(1-p),-1);
                f('uCurlIA',7.5);gl.uniform1fv(u.uCurlRow,new Float32Array(16).fill(key==='fascia-patch'?.12:.31));
            }
            f('uFlapAngle',s.hinge*1.65);
            if(s.hinge){v('uFlapAxis',key==='leaf0'?G.horizontal:[0,1,0]);v('uFlapPivot',vAdd(G.center,key==='leaf0'?[0,.34,0]:vScale(G.horizontal,.43)));}
            if(s.alpha<1&&!pick){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
            gl.drawArrays(gl.TRIANGLES,m.first,m.count);gl.disable(gl.BLEND);
        });
    }
    function read(event){
        draw(true);const b=canvas.getBoundingClientRect(),p=new Uint8Array(4);
        gl.readPixels(Math.min(canvas.width-1,Math.max(0,Math.floor((event.clientX-b.left)*canvas.width/b.width))),Math.min(canvas.height-1,Math.max(0,Math.floor((b.bottom-event.clientY)*canvas.height/b.height))),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
        draw();return records[p[0]-1];
    }
    function anchors(){
        draw(true);const w=canvas.width,h=canvas.height,pix=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);draw();
        const seen={};for(let y=10;y<h-10;y+=3)for(let x=10;x<w-10;x+=3){
            if(Math.hypot(x/w-.5,y/h-.5)>.43)continue;
            const id=records[pix[(y*w+x)*4]-1]?.id;
            if(!id)continue;(seen[id]??=[]).push([x/w,1-y/h]);
        }
        return Object.fromEntries(Object.entries(seen).map(([id,pts])=>[id,pts[Math.floor(pts.length/2)]]));
    }
    return {draw,read,anchors};
}
let scopeCamera=null;
function getScopeCamera(){
    const t=conflict(),deep=deepField();
    if(!scopeCamera||scopeCamera.deep!==deep||scopeCamera.sling!==sling){
        scopeCamera={q:qLook(deep?vNorm(vSub(G.center,t.root)):eyeDirection,[0,1,0]),target:deep?t.root:G.center,zoom:1,distance:deep?1.63:2.8,pan:[0,0],deep,sling};
    }
    return scopeCamera;
}
function projectMeshAnchor(m){
    const host=$('#viewport'),w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||!m?.anchor)return {x:w/2,y:h/2,visible:false};
    const M=viewMatrix(camera);
    const p=mApply(M,vSub(m.anchor,camera.target));
    const z=camera.distance-p[2];
    if(z<=.2)return {x:0,y:0,visible:false};
    const aspect=w/h,s=scale*camera.zoom;
    const ndcX=((p[0]+camera.pan[0])*s/aspect)/z;
    const ndcY=((p[1]+camera.pan[1])*s)/z;
    const x=(ndcX*.5+.5)*w,y=(.5-ndcY*.5)*h;
    return {x,y,visible:x>=0&&x<=w&&y>=0&&y<=h&&!!sceneState(m,false)};
}
function render(){
    if(redraw)return;redraw=true;
    requestAnimationFrame(()=>{redraw=false;if(!renderers.length||mode!=='3d')return;
        renderers[0].draw();drawOrientation();const scope=$('#scopeView');
        scope.hidden=index<stepIndex('dura')||index>stepIndex('check');
        if(!scope.hidden){renderers[1].draw();}
        positionAnatomyLabel();
    });
}

function drawOrientation(){
    const matrix=viewMatrix(camera);
    const svgEl=$('#orientGizmo svg');
    if(svgEl){
        svgEl.innerHTML=[[1,0,0,'L','#e5a28a'],[0,1,0,'S','#bdcfa3'],[0,0,1,'A','#8db9c7']].map(([x,y,z,l,c])=>{
            const p=mApply(matrix,[x,y,z]);return '<line x1="0" y1="0" x2="'+28*p[0]+'" y2="'+(-28*p[1])+'" stroke="'+c+'" stroke-width="2"/><text x="'+36*p[0]+'" y="'+(-36*p[1])+'" fill="'+c+'" text-anchor="middle" font-size="10">'+l+'</text>';
        }).join('');
    }
    const cap=$('#orientCaption');
    if(cap){
        cap.textContent=camera.anatomical||!poseState.operative?'Anatomical axes':`${poseState.rotation}° rot · ${poseState.extension}° ext`;
    }
}
