    function qMul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
    function qNorm(q) { const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return q.map(x => x / n); }
    function qConj(q) { return [-q[0], -q[1], -q[2], q[3]]; }
    function qAxis(axis, angle) { const n = Math.hypot(axis[0], axis[1], axis[2]) || 1, s = Math.sin(angle / 2) / n; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; }
    function qFromAngles(yaw, pitch, roll = 0) { return qMul(qAxis([0, 0, 1], roll), qMul(qAxis([1, 0, 0], pitch), qAxis([0, 1, 0], yaw))); }
    function qMat(q) { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; }
    function matQ(m) { const [a, b, c, d, e, f, g, h, i] = m, t = a + e + i; let s; if (t > 0) {
        s = Math.sqrt(t + 1) * 2;
        return qNorm([(h - f) / s, (c - g) / s, (d - b) / s, s / 4]);
    } if (a > e && a > i) {
        s = Math.sqrt(1 + a - e - i) * 2;
        return qNorm([s / 4, (b + d) / s, (c + g) / s, (h - f) / s]);
    } if (e > i) {
        s = Math.sqrt(1 + e - a - i) * 2;
        return qNorm([(b + d) / s, s / 4, (f + h) / s, (c - g) / s]);
    } s = Math.sqrt(1 + i - a - e) * 2; return qNorm([(c + g) / s, (f + h) / s, s / 4, (d - b) / s]); }
    function mMul(a, b) { const r = []; for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
            r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; }
    function mT(a) { return [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]]; }
    function mApply(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
    const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vScale = (a, k) => [a[0] * k, a[1] * k, a[2] * k], vDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vNorm = a => vScale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
    // Look-at orientation: `eye` is the direction from the target to the eye, `up` the frame direction drawn upward.
    function qLook(eye, up) { const z = vNorm(eye), x = vNorm(vCross(up, z)), y = vCross(z, x); return matQ([...x, ...y, ...z]); }
    function trackballRotation(q, dx, dy, sensitivity = .008) {
        const length = Math.hypot(dx, dy);
        return length ? qNorm(qMul(qAxis([dy, dx, 0], length * sensitivity), q)) : q;
    }
    const wrapAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

    function touchPair(points) {
        const [a, b] = points.values();
        const dx = b[0] - a[0], dy = b[1] - a[1];
        return {
            center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
            distance: Math.hypot(dx, dy),
            angle: Math.atan2(dy, dx)
        };
    }

    function moveCameraPan(offset, dx, dy, viewDistance, zoom, height) {
        const unit = 2 * viewDistance / (scale * zoom * Math.max(1, height));
        offset[0] += dx * unit;
        offset[1] -= dy * unit;
    }

    function bindCameraGestures(surface, points, controls) {
        let dragging = false, press = null;
        surface.onpointerdown = event => {
            if (!controls.ready() || (event.button !== 0 && event.button !== 2)) return;
            controls.prepare?.();
            try {
                surface.setPointerCapture(event.pointerId);
            } catch {
                // Synthetic or already released pointers cannot be captured.
            }
            const point = [event.clientX, event.clientY];
            if (!points.size) press = point;
            dragging = points.size > 0;
            points.set(event.pointerId, point);
            controls.interact?.();
        };

        surface.onpointermove = event => {
            const previous = points.get(event.pointerId);
            if (!previous || !controls.ready()) return;
            const point = [event.clientX, event.clientY];
            const pair = points.size === 2 ? touchPair(points) : null;
            points.set(event.pointerId, point);

            const origin = dragging ? previous : press;
            const dx = point[0] - origin[0], dy = point[1] - origin[1];
            if (!dragging && Math.hypot(dx, dy) < 5) return;
            if (points.size > 2 || (!pair && !dx && !dy)) return;
            dragging = true;
            controls.beginMotion?.();
            controls.interact?.();

            if (pair) {
                const next = touchPair(points);
                if (pair.distance > 0 && next.distance > 0) {
                    controls.zoom(next.distance / pair.distance, false);
                    controls.roll(-wrapAngle(next.angle - pair.angle));
                }
                controls.pan(next.center[0] - pair.center[0], next.center[1] - pair.center[1]);
            } else if (event.shiftKey || (event.buttons & 2)) {
                controls.pan(dx, dy);
            } else if (event.altKey) {
                const rect = surface.getBoundingClientRect();
                const [x, y] = controls.rollCenter(rect);
                const angle = p => Math.atan2(p[1] - rect.top - y, p[0] - rect.left - x);
                controls.roll(-wrapAngle(angle(point) - angle(origin)));
            } else {
                controls.rotate(dx, dy);
            }
            render(false);
        };

        function cancelPointer(event) {
            if (points.delete(event.pointerId) && !points.size) controls.interact?.();
        }

        surface.onpointerup = event => {
            if (!points.has(event.pointerId)) return;
            const click = !dragging && event.button === 0 &&
                Math.hypot(event.clientX - press[0], event.clientY - press[1]) < 5;
            cancelPointer(event);
            if (click) controls.pick?.(event);
        };
        surface.onpointercancel = cancelPointer;
        surface.addEventListener('lostpointercapture', cancelPointer);
        window.addEventListener('blur', () => {
            if (!points.size) return;
            points.clear();
            controls.interact?.();
        });
        surface.oncontextmenu = event => event.preventDefault();

        surface.addEventListener('wheel', event => {
            if (!controls.ready()) return;
            event.preventDefault();
            controls.prepare?.();
            controls.interact?.();
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? controls.height() : 1);
            controls.zoom(Math.exp(-delta * .0015), false);
            render(false);
        }, { passive: false });

        surface.onkeydown = event => {
            if (!controls.ready()) return;
            if (event.key === 'Escape') {
                controls.clear?.();
                return;
            }
            const key = event.code === 'KeyQ' ? 'q' : event.code === 'KeyE' ? 'e' : event.key.toLowerCase();
            const actions = {
                arrowleft: () => controls.rotate(-.13, 0, 1),
                arrowright: () => controls.rotate(.13, 0, 1),
                arrowup: () => controls.rotate(0, .1, 1),
                arrowdown: () => controls.rotate(0, -.1, 1),
                q: () => controls.roll(.1),
                e: () => controls.roll(-.1),
                '+': () => controls.zoom(1.15),
                '=': () => controls.zoom(1.15),
                '-': () => controls.zoom(1 / 1.15),
                home: controls.reset
            };
            if (!Object.hasOwn(actions, key)) return;
            event.preventDefault();
            controls.beginMotion?.();
            actions[key]();
            render(controls.refreshPicking);
        };
    }

    const palettes = { atlas: { skin: '#d9a184', galea: '#d8dad3', pericranium: '#dcd6e4', bone: '#e2d5b8', brain: '#bca99d', muscle: '#b87367', fascia: '#a4c7ba', deepfascia: '#75a99a', fat: '#debd69', arteries: '#dd6268', veins: '#5f6fae', nerves: '#f2d776', dura: '#95b7bb', arachnoid: '#cfe3ea' }, surgical: { skin: '#cf9a7f', galea: '#dcdbd3', pericranium: '#d8d9e0', bone: '#dccdb0', brain: '#d4aa9c', muscle: '#82302a', fascia: '#e2ddd1', deepfascia: '#d9dcd8', fat: '#e3c677', arteries: '#c4423d', veins: '#5e3e66', nerves: '#ede3c6', dura: '#c4bcb5', arachnoid: '#e6eef1' } };
    const materialIds = { bone: 0, brain: 1, muscle: 2, fascia: 3, deepfascia: 3, fat: 4, arteries: 5, nerves: 6, dura: 7, veins: 8, arachnoid: 9, skin: 10, galea: 11, pericranium: 12 };

const MVD_VERTEX="attribute vec3 aPosition;attribute vec3 aNormal;uniform mediump float uLine;uniform float uLinePx,uLineNudge;uniform float uDistance,uAspect,uScale,uMotion,uSide;uniform float uCompositionShift, uScopeCortexDisplacement;uniform mat3 uView;uniform vec3 uGravity;uniform mediump float uAction;uniform vec2 uPan;uniform vec3 uTarget;uniform vec3 uOffset;uniform float uFlapAngle;uniform vec3 uFlapAxis,uFlapPivot;\nuniform float uCurlOn,uCurlIA;uniform vec3 uCurlPivot,uCurlAxis,uCurlAway,uCurlLift;uniform vec4 uCurlP;uniform float uCurlRow[16];uniform float uDrapeW;uniform vec4 uDrapeP;uniform float uDrape[96];uniform float uPartOn,uIncReveal;uniform vec4 uPart;uniform vec3 uInc[24];uniform mediump float uSplitKind;uniform vec4 uSplitPlane;uniform vec2 uSplitInc;\nvarying mediump vec3 vNormal;varying highp vec3 vOriginal;varying highp vec3 vEye;varying mediump float vAO;varying mediump vec3 vObjN;varying highp float vSplit;varying highp float vIncT;\n/* Curl / peel (see curlPoint in JS): hinge travelled uCurlP.z along away, pivot raised along lift to the tabulated\n   hinge height uCurlRow over the axial coordinate (start uCurlP.w, 1/step uCurlIA); radius uCurlP.x, angle uCurlP.y.\n   Drape (see drapeTable): beyond the roll, shift along li by uDrapeW x the 12 x 8 table uDrape over (a, d - R*Tf);\n   uDrapeP = (a0, 1/da, 1/de, R*Tf). */\nvec3 curlF(vec3 q){vec3 v=q-uCurlPivot;float d=dot(v,uCurlAway),dd=d-uCurlP.z;if(dd<=0.)return q;float a=dot(v,uCurlAxis),fi=clamp((a-uCurlP.w)*uCurlIA,0.,15.);int i0=int(floor(fi));int i1=i0<15?i0+1:15;float hp=mix(uCurlRow[i0],uCurlRow[i1],fi-float(i0)),hh=dot(v,uCurlLift),R=uCurlP.x,s=min(dd,R*uCurlP.y),ph=s/R,c=cos(ph),sn=sin(ph);vec3 aw=c*uCurlAway+sn*uCurlLift,li=c*uCurlLift-sn*uCurlAway;\n vec3 r=uCurlPivot+(uCurlP.z+R*sn)*uCurlAway+(hp+R*(1.-c))*uCurlLift+(v-d*uCurlAway-hh*uCurlLift)+(dd-s)*aw+(hh-hp)*li;\n if(uDrapeW>0.&&dd>s){float fa=clamp((a-uDrapeP.x)*uDrapeP.y,0.,11.),fe=clamp((d-uDrapeP.w)*uDrapeP.z,0.,7.);int j0=int(floor(fa));int k0=int(floor(fe));int j1=j0<11?j0+1:11;int k1=k0<7?k0+1:7;float u=fa-float(j0),w=fe-float(k0);\n  r+=li*(uDrapeW*smoothstep(0.,.4,dd-s)*mix(mix(uDrape[k0*12+j0],uDrape[k0*12+j1],u),mix(uDrape[k1*12+j0],uDrape[k1*12+j1],u),w));}\n return r;}\nuniform vec3 uLoopCenter,uLoopOffset;uniform float uLoopWidth;\nvoid main(){vAO=length(aNormal);vOriginal=vec3(aPosition.x*uSide,aPosition.y,aPosition.z);vec3 q=aPosition;vec3 norm=aNormal/max(vAO,1e-4);vSplit=1.;vIncT=0.;\n/* Incision (uInc, 24 points of this side): nearest segment in the plane tangent to the scalp shell (centre 0,-.4,-.4).\n   uPart = (knife progress, gap, side sign, falloff): skin/galea edges part behind the knife. uSplitKind 3: signed\n   offset to the flap side (uSplitInc = flap sign, margin), optionally limited by the plane uSplitPlane (n.p > w). */\nif(uPartOn>.5||uSplitKind>2.5||uIncReveal>.5){vec3 rad=normalize(aPosition-vec3(0.,-.4,-.4));float best=1e3,bt=0.;vec3 tg=vec3(0.,1.,0.),be=vec3(0.);\n for(int i=0;i<23;i++){vec3 a=uInc[i],ab=uInc[i+1]-a;float t=clamp(dot(aPosition-a,ab)/max(dot(ab,ab),1e-8),0.,1.);vec3 e=aPosition-a-ab*t;e-=dot(e,rad)*rad;float d=length(e);if(d<best){best=d;bt=(float(i)+t)/23.;tg=ab;be=e;}}\n vec3 perp=normalize(cross(normalize(tg),rad));vIncT=bt;\n if(uSplitKind>2.5)vSplit=min(dot(be,perp)*uSplitInc.x-uSplitInc.y,dot(aPosition,uSplitPlane.xyz)-uSplitPlane.w);\n if(uPartOn>.5)q+=perp*(uPart.z*uPart.y*(1.-smoothstep(0.,uPart.w,best))*smoothstep(0.,.05,uPart.x*1.05-bt)*(1.-smoothstep(.94,1.,bt)));}\n/* Curl: the normal is taken from the deformed surface itself (curlF at two offsets along the rest tangent plane), so\n   the roll, the hinge-height shear and the drape all shade correctly. */\nif(uCurlOn>.5){vec3 t1=normalize(cross(norm,abs(norm.x)<.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),t2=cross(norm,t1);vec3 q0=curlF(q);norm=normalize(cross(curlF(q+.002*t1)-q0,curlF(q+.002*t2)-q0));q=q0;}\nif(uFlapAngle!=0.){\n  float ct=cos(uFlapAngle),st=sin(uFlapAngle);vec3 k=uFlapAxis,v=q-uFlapPivot;\n  q=uFlapPivot+v*ct+cross(k,v)*st+k*dot(k,v)*(1.-ct);\n  norm=norm*ct+cross(k,norm)*st+k*dot(k,norm)*(1.-ct);\n}\nq+=uOffset + uLoopOffset*exp(-dot(aPosition-uLoopCenter,aPosition-uLoopCenter)*uLoopWidth);\n// View: uView = head(model)->view rotation (camera orientation x head pose), uTarget = orbit centre in model space.\n// q/norm are model-space (after flap motion); deformations belong above this line. uGravity (unit, model space) is\n// provided for later gravity-driven deformation and is optimised away while unused.\nif(uLine>0.){float w0=uDistance-(uView*(q-uTarget)).z;q+=norm*max(0.,w0*uLinePx-uLine);}vec3 p=uView*(q-uTarget);\n// Illustrative local retraction in the clinoid scope pass. Taper the displacement\n// away from the basal working corridor and leave skull and vessels registered.\nif(uScopeCortexDisplacement>0.){\n float weight=1.-smoothstep(.60,2.35,length(q-uTarget));\n p.xy+=vec2(-.24*uSide,-1.)*(uScopeCortexDisplacement*weight);\n}\nvNormal=uView*norm;vObjN=vec3(aNormal.x*uSide,aNormal.yz)/max(vAO,1e-4);float w=uDistance-p.z;vEye=vec3(-(p.x+uPan.x),-(p.y+uPan.y),w);float wz=uLine>0.?max(w-uLineNudge,.05):w;gl_Position=vec4((p.x+uPan.x)*uScale/uAspect+uCompositionShift*w,(p.y+uPan.y)*uScale,(1.0125786-1.0062893/wz)*w,w);}";
const MVD_FRAGMENT="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n#define FISSURE_N 4\nuniform sampler2D uInkMask;uniform vec4 uInkBounds;uniform float uInkProgress,uRidge;\nuniform mediump float uLine;uniform vec4 uColor;uniform float uSelected,uPick,uRegion,uCut,uChange,uWindowAction,uBurrs,uIsMarker,uMarkKind,uMarkAxis,uMarkReveal,uMaterial,uSurgical,uQuality;uniform vec3 uMarkCenter;uniform vec2 uMarkRange,uViewport;uniform mediump float uAction;uniform vec3 uFissure[FISSURE_N];uniform vec3 uCamPos;uniform float uFisVeil;uniform mediump float uSplitKind;uniform float uSplitPass;uniform vec4 uGroove;uniform vec3 uInner;varying mediump vec3 vNormal;varying vec3 vOriginal;varying vec3 vEye;varying mediump float vAO;varying mediump vec3 vObjN;varying float vSplit;varying float vIncT;\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nfloat hsh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\n#define NOISE 1.\n#else\nfloat hsh(vec3 p){return .5;}\n#define NOISE 0.\n#endif\nfloat vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hsh(i),hsh(i+vec3(1.,0.,0.)),f.x),mix(hsh(i+vec3(0.,1.,0.)),hsh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hsh(i+vec3(0.,0.,1.)),hsh(i+vec3(1.,0.,1.)),f.x),mix(hsh(i+vec3(0.,1.,1.)),hsh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}\nfloat fbm(vec3 p){float f=.5*vnoise(p)+.25*vnoise(p*2.03);f+=uQuality>.5?.125*vnoise(p*4.07):.0625;return f/.875;}\nfloat ridge(vec3 p){return NOISE*(1.-abs(2.*vnoise(p)-1.));}\nfloat fissureDist(vec3 p,out float t){float best=1e3;t=.5;for(int i=0;i<FISSURE_N-1;i++){vec3 a=uFissure[i],ab=uFissure[i+1]-a;float h=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-6),0.,1.);float d=distance(p,a+ab*h);if(d<best){best=d;t=(float(i)+h)/float(FISSURE_N-1);}}return best;}\nuniform vec3 uWindow,uHorizontal,uOut;uniform vec2 uWindowSize;uniform float uExclude,uInk;\nvoid main(){\n vec3 local=vOriginal-uWindow;\n vec2 xy=vec2(dot(local,uHorizontal),local.y);\n float radius=length(xy/max(vec2(.001),uWindowSize));\n if(uExclude>.5 && radius<1. && dot(local,uOut)>-.72)discard;\n if(uInk>=0. && xy.y>.8*(-1.+2.*uInk))discard;\n float veil=0.,fisE=10.;\nif(uPick>.5){gl_FragColor=uColor;return;}if(uLine>0.){vec3 n=normalize(vNormal),V=normalize(vEye);float nv=abs(dot(n,V));vec3 c=uColor.rgb*(.82+.18*max(0.,dot(n,normalize(vec3(-.35,.55,1.)))))+vec3(.10)*pow(nv,30.);c=mix(uColor.rgb*.45,c,smoothstep(.12,.45,nv));if(uSelected>.5)c=mix(c,vec3(.66,1.,.62),.5);gl_FragColor=vec4(c,1.);return;}\nvec3 n=normalize(vNormal),V=normalize(vEye);float nv=dot(n,V),ao=clamp(vAO,0.,1.),alpha=uColor.a,rim=pow(1.-abs(nv),2.);bool tissue=uMaterial>-.5&&uIsMarker<.5,arach=uMaterial>8.5&&uMaterial<9.5,slab=uMaterial>9.5&&uMaterial<10.5,skin=slab||uMaterial>12.5;\n/* skin slab faces (rest pose): outer skin srad > .45, inner (subcutaneous) < -.45, cut walls between; wall vertex\n   normals are tilted +-.34 toward/away from the shell centre at load, so srad runs from the epidermis (+.34) to the\n   deep subcutaneous edge (-.34) across a wall. */\nfloat srad=slab?dot(normalize(vObjN),normalize(vOriginal-vec3(0.,-.4,-.4))):1.;\nfloat light=.30+.55*abs(dot(n,normalize(vec3(-.5,.7,1.))))+.12*abs(dot(n,normalize(vec3(.9,-.2,.3))));vec3 c=uColor.rgb*light;\nif(tissue&&uSurgical<.5){if(skin&&srad<.45)c=uInner*light;c*=mix(1.,ao,.75);if(arach)alpha=clamp(alpha*(.55+.8*rim),0.,.85);}\nif(tissue&&uSurgical>.5){\n bool cutBone=uMaterial<.5&&nv<0.&&!gl_FrontFacing;if(nv<0.)n=-n;nv=abs(nv);\n vec3 P=vOriginal,base=uColor.rgb;float shin=30.,specI=.2,wrap=.3,sss=0.;\n if(uMaterial<.5){base*=.88+.16*fbm(P*38.);shin=14.;specI=.05;wrap=.1;if(cutBone){base*=.89;}}\n else if(uMaterial<1.5){float m=fbm(P*9.);base*=.91+.13*m;float v=smoothstep(.975,.995,ridge(P*3.+m*1.2))*.12+smoothstep(.985,.997,ridge(P*8.+3.1))*.06;base=mix(base,vec3(.66,.24,.25),v*mix(.6,1.,ao));shin=70.;specI=.42;wrap=.55;sss=.45;}\n else if(uMaterial<2.5){base*=.74+.42*vnoise(vec3(P.x*70.,P.y*3.5,P.z*70.));shin=36.;specI=.28;wrap=.45;sss=.35;}\n else if(uMaterial<3.5){base*=.88+.16*vnoise(vec3(P.x*55.,P.y*6.,P.z*55.));shin=95.;specI=.55;wrap=.35;}\n else if(uMaterial<4.5){float l=fbm(P*9.);base*=.92+.1*smoothstep(.25,.75,l)-.05*smoothstep(.95,.995,ridge(P*9.+l));shin=60.;specI=.3;wrap=.65;sss=.4;}\n else if(uMaterial<5.5){base*=.94+.08*vnoise(P*30.);shin=90.;specI=.55;wrap=.35;sss=.3;}\n else if(uMaterial<6.5){base*=.9+.12*vnoise(P*48.);shin=55.;specI=.32;wrap=.45;sss=.15;}\n else if(uMaterial<7.5){float m=fbm(P*5.);base*=.94+.06*m+.05*vnoise(vec3(P.x*30.,P.y*90.,P.z*30.));base=mix(base,vec3(.64,.67,.74),.22*smoothstep(.35,.75,fbm(P*2.3+3.)));shin=150.;specI=.24;wrap=.35;sss=.1;}\n else if(uMaterial<8.5){base*=.9+.12*vnoise(P*26.);shin=110.;specI=.6;wrap=.3;sss=.2;}\n else if(uMaterial<9.5){shin=130.;specI=.75;wrap=.6;}\n else if(skin){\n  /* skin: mottled warm epidermis with fine pores and a faint sheen; cut edge = pink-white dermis over lobulated\n     yellow subcutaneous fat with a thin bloody line at the epidermis; inner face = subcutaneous fat */\n  if(srad>.45){float m=fbm(P*3.5);base*=.96+.08*m;base=mix(base,base*vec3(1.04,.93,.92),.24*smoothstep(.45,.8,fbm(P*2.3+5.)));base*=1.-.025*NOISE*smoothstep(.68,.9,vnoise(P*60.));shin=16.;specI=.09;wrap=.57;sss=.6;}\n  else if(srad>-.45){float f=clamp(.5-srad*1.47,0.,1.);vec3 derm=vec3(.9,.72,.67)*(.93+.1*vnoise(P*120.)),fat=uInner*(.86+.2*fbm(P*45.));base=mix(derm,fat,smoothstep(.5,.62,f));base=mix(base,vec3(.52,.12,.1),.55*(1.-smoothstep(.02,.1,f)));shin=80.;specI=.4;wrap=.5;sss=.35;}\n  else{base=uInner*(.86+.2*fbm(P*40.));shin=70.;specI=.35;wrap=.6;sss=.4;}}\n else if(uMaterial<11.5){\n  /* galea: glistening white-grey aponeurosis with fibres running front to back and faint small vessels */\n  float fib=vnoise(vec3(P.x*55.,P.y*55.,P.z*7.));base*=.9+.12*fib+.04*vnoise(P*30.);base=mix(base,vec3(.7,.42,.42),.1*smoothstep(.986,.998,ridge(P*6.+fib)));shin=140.;specI=.65;wrap=.35;sss=.12;}\n else{\n  /* pericranium: thin translucent bluish-white membrane over the outer table (bone tone shows through), fine vessels */\n  float m=fbm(P*12.);vec3 bone=vec3(.86,.8,.7)*(.9+.1*m);base=mix(bone,base,.5+.25*smoothstep(.3,.8,fbm(P*3.5+2.)));base=mix(base,vec3(.72,.4,.42),.12*smoothstep(.985,.997,ridge(P*7.+m)));shin=110.;specI=.5;wrap=.4;sss=.15;}\n vec3 alb=base*base,L1=normalize(vec3(-.35,.55,1.));float n1=dot(n,L1),dAO=mix(1.,ao,.75);\n float d1=max(0.,(n1+wrap)/(1.+wrap)),d2=max(0.,(nv+wrap)/(1.+wrap));\n vec3 col=alb*(.50*d1+.36*d2)*dAO;\n col+=sss*alb*vec3(1.,.32,.22)*max(0.,(n1+.9)/1.9-max(0.,n1))*.9*dAO;\n col+=alb*mix(vec3(.07,.06,.06),vec3(.17,.17,.19),.5+.5*n.y)*ao;\n float F=.04+.96*pow(1.-nv,5.),s1=pow(max(0.,dot(n,normalize(L1+V))),shin),s2=pow(nv,shin*2.);\n col+=vec3(1.,.97,.93)*specI*(s1*.9+s2*.7)*(1.+2.*F)*mix(1.,ao,.8);\n vec2 sc=(gl_FragCoord.xy/uViewport-.5)*vec2(uViewport.x/uViewport.y,1.);\n col*=.8*mix(1.1,.66,smoothstep(.15,.9,length(sc)));\n col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);\n c=sqrt(clamp(col,0.,1.));light=clamp(dot(c,vec3(.33)),0.,1.);\n if(arach)alpha=clamp(alpha*(.55+1.3*pow(1.-nv,2.))+specI*(s1+s2)*.5,0.,.92);\n}\nif(uSelected>.5)c=mix(c,vec3(.66,1.,.62),.50);if(uIsMarker>.5)c=mix(c,uColor.rgb,.85);gl_FragColor=vec4(c,alpha);}";