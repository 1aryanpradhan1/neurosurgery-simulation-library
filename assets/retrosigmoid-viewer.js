(async () => {
    'use strict';
    const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
    const payload = window.pterionalAnatomyChunks;
    const landmarks = window.pterionalExternalLandmarks;
    if (payload?.length !== 4 || landmarks?.length !== 12) {
        $('#anatomy-loading-message').textContent = 'Anatomy assets could not be loaded. Refresh the page to retry.';
        return;
    }
    const bytes = decode64(payload.join(''));
    delete window.pterionalAnatomyChunks;
    delete window.pterionalExternalLandmarks;
    const meshes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    const manifest = JSON.parse($('#retrosigmoid-manifest').textContent);
    if (meshes.length !== manifest.structure_count) {
        $('#anatomy-loading-message').textContent = 'Anatomy assets are incomplete. Refresh the page to retry.';
        return;
    }
    meshes.push(...landmarks);
    const nativeAtlas = [...meshes];
    // Preserve the intact vault, face and atlas meshes. The reference's
    // anterior surgical membranes, markings and tools are procedure-specific.
    const anatomical = meshes.filter(m =>
        !/^(ILL-|MARK-|TOOL-)/.test(m.id) ||
        /^ILL-(scalp|galea)(-flap|-context)?(-l)?$/.test(m.id));
    meshes.splice(0, meshes.length, ...anatomical);
    const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const mobileQuery = matchMedia('(max-width:760px)');
    let isMobile = mobileQuery.matches, viewZoom = 1;
    let steps = [], stage = 0, mode = '3d', selected = -1, contextAlpha = 1, contextSide = 'right', procedure = true, opening = 1, animationToken = 0, separateLayers = false, instrumentsOn = true, beforeCurrent = false, regionalContext = true;
    const enabled = { skin: true, galea: true, pericranium: true, bone: true, brain: true, muscle: true, fascia: true, deepfascia: true, fat: true, tumor: true, arteries: true, veins: true, nerves: true, dura: true, arachnoid: true };
    // Surgical palette: approximate unlit tissue albedo (sRGB) used by the material shader; Atlas keeps the manifest colours.
    const palettes = { atlas: { skin: '#d9a184', galea: '#d8dad3', pericranium: '#dcd6e4', bone: '#e2d5b8', brain: '#bca99d', muscle: '#b87367', fascia: '#a4c7ba', deepfascia: '#75a99a', fat: '#debd69', arteries: '#dd6268', veins: '#5f6fae', nerves: '#f2d776', dura: '#95b7bb', arachnoid: '#cfe3ea', tumor: '#d7a46f' }, surgical: { skin: '#cf9a7f', galea: '#dcdbd3', pericranium: '#d8d9e0', bone: '#dccdb0', brain: '#d4aa9c', muscle: '#82302a', fascia: '#e2ddd1', deepfascia: '#d9dcd8', fat: '#e3c677', arteries: '#c4423d', veins: '#5e3e66', nerves: '#ede3c6', dura: '#c4bcb5', arachnoid: '#e6eef1', tumor: '#c99763' } };
    // Distinct Surgical tones for the temporal fat pads and fascial laminae, so the separated planes stay
    // distinguishable (the Atlas palette keeps the manifest colours).
    const surgicalLayerTints = { 'ILL-subfat': '#d2a256', 'ILL-interfat': '#e3c677', 'ILL-suprafat': '#ece0bd', 'ILL-superfascia': '#e8e3d6', 'ILL-deepfascia': '#c3c8c4' };
    const materialIds = { bone: 0, brain: 1, muscle: 2, fascia: 3, deepfascia: 3, fat: 4, arteries: 5, nerves: 6, dura: 7, veins: 8, arachnoid: 9, skin: 10, galea: 11, pericranium: 12, tumor: 4 };
    let palette = 'surgical';
    try {
        if (localStorage.getItem('retrosigmoid-palette') === 'atlas')
            palette = 'atlas';
    }
    catch (error) { }
    const hexRgb = c => c.match(/\w\w/g).map(x => parseInt(x, 16) / 255);
    const surgicalRgb = Object.fromEntries(Object.entries(palettes.surgical).map(([k, c]) => [k, hexRgb(c)]));
    const allEnabled = Object.fromEntries(Object.keys(enabled).map(k => [k, false]));
    const canvas = $('#canvas'), host = $('#viewport');
    // Midpoint of the native cranial vault bounds, shared by every camera preset.
    const anatomyCenter = Object.freeze([0, -.35, -.41]);
    // Camera state: viewQ/camFrame are described with the orientation helpers below; distance, pan (screen
    // space, before projection) and viewZoom follow Pterional PR #1.
    let gl = null, program = null, uniforms = {}, buffer = null, available = false, viewQ = qFromAngles(1.0, .25, 0), camFrame = 'head', distance = 15, pan = [0, 0], aspect = 1, scheduled = false, pickDirty = true, interactionActive = false, interactionTimer = 0;
    const scale = 2.05, LINE_MIN_HALF_PX = 1.3, LINE_NUDGE = .03;
    function operativeSide() { return contextSide === 'left' ? 'left' : 'right'; }
    function sideSign() { return operativeSide() === 'left' ? -1 : 1; }
    function canonicalPoint(p) { return [p[0] * sideSign(), p[1], p[2]]; }
    // ---- Free rotation: orientation helpers -----------------------------------------------------------------------
    // Rotations are row-major 3x3 arrays [m00, m01, m02, m10, ...]; quaternions are [x, y, z, w].
    // View space: +x right, +y up, +z toward the viewer. The eye sits at +z = `distance` from the orbit target and the
    // perspective projection uses w = distance - z. Pan offsets the projected image in CSS pixels.
    // The camera orientation is the quaternion viewQ, which rotates the camera's reference frame (camFrame) into view
    // space:
    //   'head'  - patient model coordinates (+X patient left, +Y superior, +Z anterior). The camera moves with the head,
    //             so a head-pose change leaves the anatomy still on screen (only the room cues move). All anatomical
    //             presets are head-framed: Anterior/Right/Left/Top and step (recommended) views.
    //   'world' - the operating room (see the head-pose block below). The camera stays in the room while the head is
    //             posed; used by Surgeon's View, the 'position' step view and whenever the user changes the pose.
    // viewBasis() resolves the rotation and common anatomy center in model coordinates; the shader (uView, uTarget), transform(), project(),
    // picking, label anchors, depth sorting and cameraPosition() all use that basis.
    // Presets may still be authored as yaw/pitch(/roll): M = Rz(roll) * Rx(pitch) * Ry(yaw). The old
    // screenOrientation = -1 (image turned 180 degrees so the skull base is at the top) is roll = PI.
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
    // Best-effort yaw/pitch/roll of a head->view rotation (inverse of qFromAngles with |pitch| <= PI/2, so a view past
    // the vertex reports yaw + PI and roll + PI).
    function anglesOf(M) { return { yaw: Math.atan2(-M[6], M[8]), pitch: Math.asin(Math.max(-1, Math.min(1, M[7]))), roll: Math.atan2(-M[1], M[4]) }; }
    // ---- Surgical head positioning --------------------------------------------------------------------------------
    // World (operating-room) frame: patient supine, +Z_w toward the ceiling (gravity is -Z_w), +Y_w toward the head of
    // the table (where the surgeon sits), +X_w toward the patient's left. In the anatomical (neutral supine) pose the
    // model and world frames coincide. A head pose is a rigid rotation of the whole model (every mesh, marker,
    // instrument, label anchor and pick target) about POSE_PIVOT that maps model directions to world directions:
    //   P = Rx(-extension) * Rz(-s * lateral) * Ry(s * rotation),  s = sideSign(): +1 right-sided, -1 left (mirror)
    //   rotation  - contralateral turn about the patient's long axis (the face turns away from the operative side)
    //   extension - the vertex drops toward the floor (rotation about the table's left-right axis)
    //   lateral   - lateral flexion; positive tilts the vertex toward the contralateral shoulder
    //   world point = POSE_PIVOT + P * (model point - POSE_PIVOT)
    // POSE_PIVOT estimates the craniocervical junction from the atlas: the mean of the Occipital bone vertices within
    // 0.35 units (7 mm) of its lowest point (the occipital condyles beside the foramen magnum) is (0, -4.01, -1.30).
    // Neck and body are not modeled; the pivot only decides how the head swings relative to the table and the room.
    const POSE_PIVOT = [0, -4.0, -1.3];
    // Illustrative pose values are display defaults. The video provides positioning context.
    const POSE_DEFAULT = { rotation: 25, extension: -22, lateral: 7 }, POSE_KEYS = ['rotation', 'extension', 'lateral'];
    // poseSettings: the user-adjustable operative pose. poseOverride: null (follow the step), 'anatomical' or
    // 'operative' (Position toggle; cleared on every step change). poseShown/poseR: the pose drawn this frame.
    let poseSettings = { ...POSE_DEFAULT }, poseOverride = null, poseShown = { rotation: 0, extension: 0, lateral: 0 }, poseR = [1, 0, 0, 0, 1, 0, 0, 0, 1], poseBlend = null, poseClock = 0, propsOn = true, viewCache = null;
    // 0 = anatomical (neutral supine) ... 1 = operative pose, as the current step requests it. A step requests the
    // operative pose through its state ('position' is a state change like 'bone' or 'dura'): steps before 'position'
    // are anatomical, 'position' animates with the stage progress (opening slider, Before/After), later steps keep it.
    function poseFraction() { if (poseOverride)
        return poseOverride === 'operative' ? 1 : 0; const s = steps[stage]; if (!s)
        return 0; if (beforeCurrent)
        return s.beforeState.position ? 1 : 0; if (s.change === 'position')
        return smoothstep01(Math.max(0, Math.min(1, opening))); return s.state.position ? 1 : 0; }
    function requestedPose() { const f = poseFraction(); return Object.fromEntries(POSE_KEYS.map(k => [k, poseSettings[k] * f])); }
    function poseMatrix(p) { const s = sideSign(), r = Math.PI / 180; return qMat(qMul(qAxis([1, 0, 0], -p.extension * r), qMul(qAxis([0, 0, 1], -s * p.lateral * r), qAxis([0, 1, 0], s * p.rotation * r)))); }
    // Advance the displayed pose; called at the start of every draw. Step changes and the Anatomical/Operative toggle
    // glide over 0.65 s (poseBlend, timed by poseClock = the render frame time); slider input and the 'position' step
    // progress apply directly.
    function updatePose() { const want = requestedPose(); let shown = want; if (poseBlend && POSE_KEYS.every(k => Math.abs(poseBlend.from[k] - want[k]) < 1e-3))
        poseBlend = null; if (poseBlend) {
        const t = Math.max(0, Math.min(1, (poseClock - poseBlend.start) / poseBlend.duration)), e = smoothstep01(t);
        shown = Object.fromEntries(POSE_KEYS.map(k => [k, poseBlend.from[k] + (want[k] - poseBlend.from[k]) * e]));
        if (t >= 1)
            poseBlend = null;
        else
            render();
    } poseShown = shown; poseR = poseMatrix(shown); viewCache = null; }
    function startPoseBlend() { poseBlend = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : { from: { ...poseShown }, start: performance.now(), duration: 650 }; }
    function posePoint(p, P = poseR) { return vAdd(POSE_PIVOT, mApply(P, vSub(p, POSE_PIVOT))); } // model -> world
    function poseInverse(p, P = poseR) { return vAdd(POSE_PIVOT, mApply(mT(P), vSub(p, POSE_PIVOT))); } // world -> model
    // Unit gravity direction in raw model coordinates (x not mirrored; the canonical, operative-side-right direction
    // is [g[0] * sideSign(), g[1], g[2]]). Neutral supine: [0, 0, -1], toward the occiput. Also uploaded each frame as
    // the vertex-shader uniform uGravity (declared for later work such as brain relaxation; unused until then).
    function gravityInModel() { return [-poseR[6], -poseR[7], -poseR[8]]; }
    function viewChanged() { viewCache = null; }
    // All cameras look at the same anatomical point. Room framing changes the
    // orientation relative to the patient pose, while the center follows the anatomy.
    function viewBasis() {
        if (!viewCache) {
            const V = qMat(viewQ);
            viewCache = { M: camFrame === 'world' ? mMul(V, poseR) : V, target: anatomyCenter };
        }
        return viewCache;
    }
    let camGlide = null;
    // Change the orientation frame while keeping the model-space pivot fixed.
    function attachCamera(frame) {
        if (frame === camFrame) return;
        const pose = matQ(poseR);
        const convert = q => qNorm(qMul(q, frame === 'world' ? qConj(pose) : pose));
        viewQ = convert(viewQ);
        if (camGlide) {
            camGlide.from.q = convert(camGlide.from.q);
            camGlide.to.q = convert(camGlide.to.q);
        }
        camFrame = frame;
        viewChanged();
    }

    function applyCamera(v) {
        if (v.frame) attachCamera(v.frame);
        if (v.q) viewQ = qNorm(v.q);
        else if (v.eye) viewQ = qLook(v.eye, v.up || [0, 1, 0]);
        else if (v.yaw != null) viewQ = qFromAngles(v.yaw, v.pitch || 0, v.roll || 0);
        if (v.distance != null) distance = v.distance;
        if (v.zoom != null) viewZoom = v.zoom;
        pan = [0, 0];
        viewChanged();
    }

    // Route explicit presets through the same centered camera as Reset and Recommended.
    function setCamera(v = {}) {
        stopGlide();
        cameraExplicit = true;
        applyCamera(v);
        render();
    }

    // Apply PR #1's incremental trackball in the screen plane for every view.
    function trackballRotation(q, dx, dy, sensitivity = .008) {
        const length = Math.hypot(dx, dy);
        return length ? qNorm(qMul(qAxis([dy, dx, 0], length * sensitivity), q)) : q;
    }
    function rotateByDrag(dx, dy, sensitivity) {
        viewQ = trackballRotation(viewQ, dx, dy, sensitivity);
        viewChanged();
    }
    function markInteraction() { interactionActive = true; pickDirty = false; clearTimeout(interactionTimer); interactionTimer = setTimeout(() => { if (pointers.size)
        return; interactionActive = false; render(true); }, 140); }
    // Camera glide: slerp the orientation and ease distance and zoom to a preset (same frame) over
    // `duration` ms, timed by poseClock like the pose blend. Used when the 'position' step frames the room; any user
    // camera input or preset cancels it (stopGlide).
    function qSlerp(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) {
        b = b.map(x => -x);
        d = -d;
    } if (d > .9995)
        return qNorm(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), sa = Math.sin((1 - t) * th) / Math.sin(th), sb = Math.sin(t * th) / Math.sin(th); return a.map((x, i) => x * sa + b[i] * sb); }
    function glideCamera(v, duration = 1000) { attachCamera(v.frame || 'head'); const from = { q: viewQ, distance, zoom: viewZoom }; applyCamera(v); const to = { q: viewQ, distance, zoom: v.zoom ?? 1 }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        pan = [0, 0];
        viewZoom = to.zoom;
        camGlide = null;
    }
    else {
        viewQ = from.q;
        distance = from.distance;
        viewZoom = from.zoom;
        camGlide = { from, to, start: performance.now(), duration };
    } viewChanged(); render(); }
    // User camera input ends automatic room framing. An explicit preset also
    // prevents the Position step from taking control of the camera.
    let roomCameraAuto = false, cameraExplicit = false;
    function stopGlide(user = true) { camGlide = null; if (user)
        roomCameraAuto = false; }
    function updateGlide() { if (!camGlide)
        return; const { from, to } = camGlide, t = Math.max(0, Math.min(1, (poseClock - camGlide.start) / camGlide.duration)), e = smoothstep01(t), mix = (a, b) => a + (b - a) * e; viewQ = qSlerp(from.q, to.q, e); distance = mix(from.distance, to.distance); viewZoom = mix(from.zoom, to.zoom); viewChanged(); if (t >= 1)
        camGlide = null;
    else
        render(); }
    // Roll about the line of sight; a positive angle turns the image counter-clockwise.
    function rolledRotation(q, angle) { return qNorm(qMul(qAxis([0, 0, 1], angle), q)); }
    function rollView(angle) { viewQ = rolledRotation(viewQ, angle); viewChanged(); }
    function meshSide(m) { if (m.procedureSide)
        return m.procedureSide; if (m.nativeName.endsWith('.l'))
        return 'left'; if (m.nativeName.endsWith('.r'))
        return 'right'; return 'both'; }
    function onOperativeSide(m) { const side = meshSide(m); return side === 'both' || side === operativeSide(); }
    function baseId(m) { return m.baseId || m.id; }
    // contextOnly meshes count as relevant only for groups a step lists in contextGroups (the 'position' step shows the
    // whole skull, face included, so the head's orientation in the room is legible).
    function stepView(s) { const sign = sideSign(), v = s.view, mx = p => p && [p[0] * sign, p[1], p[2]]; return { ...v, frame: v.frame || 'head', yaw: v.yaw * sign, roll: (v.roll || 0) * sign, eye: mx(v.eye), up: mx(v.up) }; }
    function setProcedureSide(side) { if (!['right', 'left', 'both'].includes(side))
        return; contextSide = side; clearSelection(); syncControls(); updateChangeControls(); if (mode === '2d')
        showSourceFigures();
    else
        render(); }
    function setPalette(next) { if (!palettes[next])
        return; palette = next; try {
        localStorage.setItem('retrosigmoid-palette', next);
    }
    catch (error) { } syncControls(); if (mode === '2d')
        showSourceFigures();
    else
        render(); }
    function titleCase(value) { return String(value).replace(/\b([a-z][a-z0-9]*)\b/gi, (word, _, offset) => { const low = word.toLowerCase(); if (/^(ii|iii|iv|vi|vii|viii|ix|xi|xii|ica|mca|aca|sta|csf|m1|m2)$/.test(low))
        return low.toUpperCase(); if (offset > 0 && ['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with'].includes(low))
        return low; return low[0].toUpperCase() + low.slice(1); }); }
    function updateMobilePanelHeight() { if (isMobile)
        $('#mobileModelDock').style.setProperty('--mobile-panel-height', Math.max(0, host.clientHeight - 62) + 'px'); }
    function cameraZoom(zoom, factor) {
        return Number.isFinite(factor) && factor > 0 ? Math.max(.25, Math.min(16, zoom * factor)) : zoom;
    }
    function zoomBy(factor, refreshPicking = true) { viewZoom = cameraZoom(viewZoom, factor); render(refreshPicking); }
    function alignActiveStep() { const card = $$('.step')[stage], panel = $('#steps-panel'); if (!card || panel.hidden)
        return; if (isMobile) {
        panel.scrollTop += card.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    }
    else
        card.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    function updateMobileReaderHeight() { if (!isMobile)
        return; const card = $$('.step')[stage], panel = $('#steps-panel'), layout = $('.layout'); if (!card || panel.hidden || !panel.clientWidth)
        return; const probe = document.createElement('article'); probe.className = 'step active mobile-step-measure'; probe.setAttribute('aria-hidden', 'true'); probe.style.width = panel.clientWidth + 'px'; probe.innerHTML = `<div class="step-heading"><span class="step-number">${String(stage + 1).padStart(2, '0')}</span><div class="step-heading-text"><h2>${escape(steps[stage].title)}</h2></div></div><p>${escape(steps[stage].body.split(/(?<=[.!?])\s+/).slice(0, 2).join(' '))}</p>`; document.body.append(probe); const available = layout.getBoundingClientRect().height, desired = Math.ceil(probe.getBoundingClientRect().height + $('#guideTabs').getBoundingClientRect().height + 3), height = Math.min(Math.max(132, available * .42), Math.max(150, desired)); probe.remove(); layout.style.setProperty('--mobile-reader-height', Math.round(height) + 'px'); updateMobilePanelHeight(); alignActiveStep(); }
    function syncMobileLayout() { const next = mobileQuery.matches; if (next !== isMobile) {
        isMobile = next;
        clearSelection();
    } const layers = $('#layerControls'), reset = $('#resetView'), pager = $('#stepPager'); if (isMobile) {
        $('#mobileModelDock').append(layers, reset);
        $('#mobileStepNav').append(pager);
    }
    else {
        $('#viewport').append(layers);
        $('#viewTools').append(reset);
        $('#stepStatus').append(pager);
    } syncControls(); requestAnimationFrame(() => { updateMobileReaderHeight(); alignActiveStep(); render(); }); }
    function downloadBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
    function decode64(s) { const str = atob(s), bytes = new Uint8Array(str.length); for (let i = 0; i < str.length; i++)
        bytes[i] = str.charCodeAt(i); return bytes; }
    function setTab(t) { for (const k of ['overview', 'steps', 'indications', 'papers']) {
        $('#tab-' + k).setAttribute('aria-selected', k === t);
        $('#' + k + '-panel').hidden = k !== t;
    } if (t === 'steps') {
        updateMobileReaderHeight();
        alignActiveStep();
    } }
    $$('[role=tab]').forEach(b => b.onclick = () => setTab(b.id.slice(4)));
    function setMode(next) { if (mode === next) return; animationToken++; mode = next; selected = -1; $('#mode3d').setAttribute('aria-pressed', mode === '3d'); $('#mode2d').setAttribute('aria-pressed', mode === '2d'); for (const s of ['#canvas', '.floating', '.viewtools', '#mobileModelDock', '#stepLabels', '#labelLines', '#orientGizmo'])
        $(s).toggleAttribute('hidden', mode !== '3d'); $('#figurepanel').hidden = mode === '3d'; if (mode !== '3d') $('#scopeView').hidden = true; $('#popup').hidden = true; if (mode === '2d') {
        $('#labelLines').replaceChildren();
        $('#stepLabels').replaceChildren();
        showSourceFigures();
    }
    else {
        render();
    } updateChangeControls(); }
    $('#mode3d').onclick = () => setMode('3d');
    $('#mode2d').onclick = () => setMode('2d');
    $('#creditsOpen').onclick = () => $('#credits').showModal();
    $('#creditsClose').onclick = () => $('#credits').close();
    const study = window.retrosigmoidStudy;
    const papers = study.papers;
    const paperById = id => papers.find(p => p.id === id);
    const sourceLink = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
    const studyCitations = ids => ids.map(paperById).filter(Boolean);
    function stepCitations(ids) {
        return `<ul class="study-citations">${studyCitations(ids).map(p => `<li>${sourceLink(p.url, p.citation + ' ' + p.title)}</li>`).join('')}</ul>`;
    }
    function openStep(id) {
        const index = steps.findIndex(step => step.id === id);
        if (index < 0) return;
        setTab('steps');
        activate(index);
    }
    function renderIndications() {
        const panel = $('#indications');
        for (const [title, body, id, sources] of study.indications) {
            const card = document.createElement('article');
            card.className = 'indication-card';
            card.innerHTML = `<h2><button type="button">${escape(title)}</button></h2><p>${escape(body)}</p>${stepCitations(sources)}`;
            card.querySelector('button').onclick = () => openStep(id);
            panel.append(card);
        }
    }
    function renderPapers() {
        for (const paper of papers) {
            const card = document.createElement('article');
            card.className = 'paper-card';
            card.innerHTML = `<div class="meta">${escape(paper.citation)}</div><h2>${escape(paper.title)}</h2>
                <p>${escape(paper.summary)}</p><div class="paper-actions">${sourceLink(paper.url, 'Read source ↗')}
                ${sourceLink('https://doi.org/' + paper.doi, 'DOI ↗')}<button type="button">◇ Related anatomy</button></div>`;
            card.querySelector('button').onclick = () => openStep(steps.find(step => step.sources.includes(paper.id))?.id || 'orient');
            $('#papers').append(card);
        }
        $('#paperCount').textContent = papers.length;
    }
    function studyNotes(step) {
        const links = studyCitations(step.sources).map((p,i) => sourceLink(p.url, '[' + (i+1) + ']')).join(' ');
        return `<details class="study-notes"><summary>Details</summary>
            <section data-resident="junior"><h4>Anatomy and rationale</h4><p>${escape(step.junior + " " + study.context[step.id])} <span class="study-reference-links">${links}</span></p>
            <details><summary>Check your understanding · ${escape(step.question)}</summary><p>${escape(step.answer)}</p></details></section>
            <section data-resident="senior"><h4>Operative judgment and complications</h4><p>${escape(step.senior + " " + study.context[step.id])} <span class="study-reference-links">${links}</span></p>
            <details><summary>Board review · ${escape(step.question)}</summary><p>${escape(step.answer)}</p></details></section>
            <h4>Sources for this step</h4>${stepCitations(step.sources)}</details>`;
    }
    const timeLabel = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
    function showSourceFigures() {
        const step = steps[stage];
        const [time, caption] = step.still;
        const path = 'assets/retrosigmoid-media/frame-' + time + '.jpg';
        $('#figurepanel').innerHTML = `<section class="diagram source-figure-panel">
            <h2>${escape(step.title)}</h2><figure class="source-figure">
            <img src="${path}" alt="${escape(caption)}"><figcaption>
            <p><strong>${escape(caption)} · ${timeLabel(time)}</strong></p>
            <p class="figure-credit">Wang and Tatagiba, <i>Operative Neurosurgery</i>, 2023 · Right-sided case</p>
            ${sourceLink(paperById('wang').url, 'Open published source ↗')}</figcaption></figure></section>`;
        $('#figurepanel').querySelector('img').addEventListener('error', event => { event.target.hidden = true; }, { once:true });
    }
    const layerGroups = {
        surface: ['skin','bone'],
        soft: ['skin','galea','muscle','fascia','pericranium','bone','veins','arteries'],
        bone: ['bone','veins'],
        dura: ['bone','dura','veins','brain','fascia'],
        deep: ['bone','dura','fascia','brain','nerves','arteries','veins','arachnoid','tumor'],
        overview: ['bone','brain','nerves','arteries','veins','tumor']
    };
    function buildSteps() {
        let state = {};
        return study.steps.map(([id,title,body,junior,senior,question,answer,sources,layers,change,still,clip]) => {
            const beforeState = state;
            state = { ...state, ...change };
            const changes = Object.keys(change).filter(k => beforeState[k] !== state[k]);
            const surface = ['overview','surface'].includes(layers);
            return { id,title,body,junior,senior,question,answer,sources,still,clip,state,beforeState,changes,
                change: changes[0], groups: layerGroups[layers],
                contextGroups: ['bone','skin','galea','muscle'],
                view: { yaw: surface ? 2.28 : 2.43, pitch: .06, distance: surface ? 15 : 12, zoom: surface ? 1 : 1.27,
                    frame: id === 'position' ? 'world' : 'head' } };
        });
    }
    function rebuild() {
        steps = buildSteps();
        for (const [i, step] of steps.entries()) {
            const card = document.createElement('article');
            card.className = 'step';
            card.tabIndex = 0;
            card.innerHTML = `<div class="step-heading"><span class="step-number">${String(i+1).padStart(2,'0')}</span>
                <div class="step-heading-text"><h2>${escape(step.title)}</h2></div></div><p>${escape(step.body)}</p>${studyNotes(step)}`;
            card.onclick = event => { if (!event.target.closest('details, a, button')) activate(i); };
            card.onkeydown = event => {
                if (event.target !== card || !['Enter',' '].includes(event.key)) return;
                event.preventDefault();
                activate(i);
            };
            $('#steps').append(card);
        }
        renderPapers();
        renderIndications();
        activate(0);
    }
    function syncControls() { $$('[data-layer]').forEach(e => e.checked = enabled[e.dataset.layer]); $$('[data-swatch]').forEach(e => e.style.background = palettes[palette][e.dataset.swatch]); if ($('#palette'))
        $('#palette').value = palette; $$('[data-all-layer]').forEach(e => e.checked = allEnabled[e.dataset.allLayer]); $('#side').value = contextSide; $('#procedure').checked = procedure; $('#instruments').checked = instrumentsOn; }
        function applyRecommendedView({ preserveCamera = false } = {}) { const s = steps[stage]; for (const k in enabled)
        enabled[k] = s.groups.includes(k); contextAlpha = 1; procedure = true; meshes.forEach(m => m.hidden = false); if (!preserveCamera) {
        cameraExplicit = false;
        viewZoom = 1;
        regionalContext = true;
        for (const k in allEnabled)
            allEnabled[k] = false;
        stopGlide();
        applyCamera({ frame: 'head', ...stepView(s) }); // head-framed, or world-framed for the 'position' step
        pan = [0, 0];
    } syncControls(); clearSelection(); playStepAnimation(); updateChangeControls(); render(); }
    let activeStepId = null;
    const video = $('#pterionalVideo');
    const videoStatus = $('#pterionalVideoStatus');
    let localVideo, blobLoading, queuedSeek = null, guidedSeek = null, followingVideo = false;
    let previousVideoTime = null, resumeAfterFallback = false;
    const durationMatches = () => Math.abs(video.duration - 845.485) < 2;
    function applyVideoSeek() {
        if (queuedSeek === null || video.readyState < 1) return;
        if (!durationMatches()) {
            queuedSeek = null;
            video.pause();
            videoStatus.textContent = 'Choose the 14:05 operative recording in About to synchronize the guide.';
            return;
        }
        const seekable = video.seekable;
        if (!video.src.startsWith('blob:') && (!seekable.length || seekable.end(seekable.length - 1) < queuedSeek)) {
            if (blobLoading || !/^https?:$/.test(location.protocol)) return;
            const oldSrc = video.src;
            videoStatus.textContent = 'Loading the recording for timestamp navigation…';
            blobLoading = fetch(oldSrc).then(response => {
                if (!response.ok) throw Error('Unable to load the recording');
                return response.blob();
            }).then(blob => {
                if (video.src !== oldSrc) return;
                resumeAfterFallback = !video.paused;
                localVideo = URL.createObjectURL(blob);
                video.src = localVideo;
            }).catch(() => {
                if (video.src === oldSrc) videoStatus.textContent = 'Choose the matching MP4 in About to enable timestamp navigation.';
            }).finally(() => { blobLoading = null; });
            return;
        }
        videoStatus.textContent = '';
        if (Math.abs(video.currentTime - queuedSeek) > .05) {
            guidedSeek = queuedSeek;
            video.currentTime = queuedSeek;
        }
        queuedSeek = null;
        if (resumeAfterFallback) {
            resumeAfterFallback = false;
            video.play().catch(() => {});
        }
    }
    function syncOperativeVideo() {
        const clip = steps[stage].clip;
        $('#pterionalVideoTime').textContent = clip ? ' · ' + timeLabel(clip[0]) : '';
        if (followingVideo) return;
        queuedSeek = clip ? clip[0] : null;
        applyVideoSeek();
    }
    function followVideo(manual) {
        if (!durationMatches() || queuedSeek !== null || video.seeking) return;
        const time = video.currentTime, previous = previousVideoTime;
        previousVideoTime = time;
        const step = manual ? steps.find(s => s.clip && time >= s.clip[0] && time < s.clip[1])
            : steps.findLast(s => s.clip && previous !== null && s.clip[0] > previous && s.clip[0] <= time);
        if (!step || step.id === activeStepId) return;
        followingVideo = true;
        try { activate(steps.indexOf(step)); }
        finally { followingVideo = false; }
    }
    video.addEventListener('loadedmetadata', applyVideoSeek);
    video.addEventListener('progress', applyVideoSeek);
    video.addEventListener('seeked', () => {
        if (guidedSeek !== null) {
            guidedSeek = null;
            previousVideoTime = video.currentTime;
        } else {
            followVideo(true);
        }
    });
    video.addEventListener('timeupdate', () => {
        if (!video.paused && guidedSeek === null) followVideo(false);
    });
    video.addEventListener('error', () => {
        videoStatus.textContent = 'The recording is unavailable. Choose the matching MP4 in About.';
    });
    $('#pterionalVideoFile').addEventListener('change', event => {
        const file = event.target.files[0];
        if (!file) return;
        if (localVideo) URL.revokeObjectURL(localVideo);
        localVideo = URL.createObjectURL(file);
        queuedSeek = steps[stage].clip?.[0] ?? null;
        previousVideoTime = guidedSeek = null;
        videoStatus.textContent = '';
        video.src = localVideo;
        event.target.value = '';
    });
    $('#pterionalOperativeVideo').addEventListener('toggle', () => {
        updateMobileReaderHeight();
        alignActiveStep();
    });
    function activate(i) { animationToken++; stopGlide(false); startPoseBlend(); poseOverride = null; beforeCurrent = false; $('#compareChange').setAttribute('aria-pressed', false); $('#compareChange').textContent = 'Before'; stage = Math.max(0, Math.min(steps.length - 1, i)); opening = 1; $$('.step').forEach((c, j) => { c.classList.toggle('active', j === stage); c.setAttribute('aria-current', j === stage ? 'step' : 'false'); }); $('#stagecaption').textContent = String(stage + 1).padStart(2, '0') + ' · ' + steps[stage].title; $('#stagecount').textContent = String(stage + 1).padStart(2, '0') + ' / ' + steps.length; $('#previous').disabled = stage === 0; $('#next').disabled = stage === steps.length - 1; // Entering the 'position' step glides the camera to the step's room-fixed view while the head turns into the
    // operative pose (the camera is pinned to the room, so the head moves rather than the room around it). Leaving it
    // with that framing untouched glides on to the new step's recommended (head-framed) view, so the walkthrough
    // returns to the anatomy, which then looks as it did before positioning existed.
    const changed = activeStepId !== steps[stage].id;
    if (changed) clearScopeSelection();
    if (changed && steps[stage].change === 'position' && $('#positionControls'))
        $('#positionControls').open = true; if (changed && !cameraExplicit && steps[stage].change === 'position') {
        glideCamera(stepView(steps[stage]), 1100);
        roomCameraAuto = true;
    }
    else if (changed && !cameraExplicit && (roomCameraAuto || activeStepId === 'position' && camFrame === 'world')) {
        glideCamera(stepView(steps[stage]), 900);
        roomCameraAuto = false;
    } activeStepId = steps[stage].id; syncOperativeVideo(); applyRecommendedView({ preserveCamera: true }); updateChangeControls(); updateMobileReaderHeight(); alignActiveStep();
    if (mode === '2d') showSourceFigures();
    }
    $('#previous').onclick = () => { setTab('steps'); activate(stage - 1); };
    $('#next').onclick = () => { setTab('steps'); activate(stage + 1); };
    $('#recommendedView').onclick = () => applyRecommendedView();
    $$('[data-layer]').forEach(e => e.onchange = () => { enabled[e.dataset.layer] = e.checked; clearSelection(); updateChangeControls(); render(); });
    $$('[data-all-layer]').forEach(e => e.onchange = () => { allEnabled[e.dataset.allLayer] = e.checked; regionalContext = !Object.values(allEnabled).some(Boolean); clearSelection(); updateChangeControls(); render(); });
    $('#side').onchange = e => setProcedureSide(e.target.value);
    $('#palette').onchange = e => setPalette(e.target.value);
    $('#procedure').onchange = e => { procedure = e.target.checked; playStepAnimation(); render(); };
    $('#instruments').onchange = e => { instrumentsOn = e.target.checked; syncControls(); updateChangeControls(); if (mode === '2d')
        showSourceFigures();
    else
        render(); };
    $('#focusChange').onclick = () => applyRecommendedView();
    $('#compareChange').onclick = () => { clearScopeSelection(); startPoseBlend(); beforeCurrent = !beforeCurrent; animationToken++; opening = 1; $('#compareChange').setAttribute('aria-pressed', beforeCurrent); $('#compareChange').textContent = beforeCurrent ? 'After' : 'Before'; if (mode === '2d')
        showSourceFigures();
    else
        render(); };
    function playStepAnimation() { clearScopeSelection(); const token = ++animationToken; opening = 1; if (mode !== '3d' || !procedure || !hasStageChange() || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        $('#opening').value = 100;
        $('#openingValue').textContent = '100%';
        render();
        return;
    } const start = performance.now(); const duration = 1500; opening = 0; $('#opening').value = 0; $('#openingValue').textContent = '0%'; function tick(now) { if (token !== animationToken || mode !== '3d' || !procedure)
        return; opening = Math.min(1, (now - start) / duration); $('#opening').value = Math.round(opening * 100); $('#openingValue').textContent = Math.round(opening * 100) + '%'; render(); if (opening < 1)
        requestAnimationFrame(tick); } requestAnimationFrame(tick); }
    $('#replay').onclick = () => { beforeCurrent = false; $('#compareChange').setAttribute('aria-pressed', false); $('#compareChange').textContent = 'Before'; playStepAnimation(); };
    $('#opening').oninput = e => { clearScopeSelection(); animationToken++; opening = +e.target.value / 100; $('#openingValue').textContent = Math.round(opening * 100) + '%'; render(); };
    function stateProgress(key) {
        if (!procedure || !steps[stage]) return 0;
        const s = steps[stage], prior = Number(s.beforeState[key] || 0), target = Number(s.state[key] || 0);
        return beforeCurrent ? prior : prior + (target - prior) * opening;
    }
    function hasStageChange() {
        const step = steps[stage];
        return !!step && (step.changes.length > 0 || meshes.some(m => m.markerStages?.includes(step.id)));
    }
    function updateChangeControls() {
        if (!steps[stage]) return;
        const model = mode === '3d';
        $('#focusChange').hidden = !model;
        $('#surgeonView').hidden = !model;
        $('#compareChange').hidden = !model || !hasStageChange();
        $('#openingControl').hidden = !hasStageChange();
    }
    const regionalNames = /Occipital bone|Parietal bone|Temporal bone|semilunar lobule|Gracile lobule|quadrangular lobule|tonsil of cerebellum|flocculus|vermis|Medulla oblongata|^Pons\.|Cerebellar peduncle|Vestibulocochlear nerve|Vestibular nerve|Trigeminal nerve \(V\)|Facial nerve \(VII\)|inferior cerebellar artery|Superior cerebellar artery|^Occipital artery|Vertebral artery|Basilar artery|Occipitalis muscle/i;
    function relevantMesh(m) {
        return m.group === 'bone' || m.id.startsWith('rs-') || m.externalSurface || m.group === 'skin' || m.group === 'galea' || regionalNames.test(m.nativeName);
    }
    function visibilityLayer(m) {
        // The reflected superficial envelope stays parked throughout the
        // open-field steps. The fascia-layer seals remain visible independently.
        if (m.fittedSoft && stateProgress('soft') >= .999 && !separateLayers &&
            !steps[stage].groups.includes('muscle') && !allEnabled[m.group]) return false;
        return allEnabled[m.group] || enabled[m.group] && relevantMesh(m);
    }
    const overlyingCerebellum = /semilunar lobule|Gracile lobule|quadrangular lobule|Tonsil of cerebellum|Flocculus|Peduncle of flocculus|vermis|Lingula of cerebellum/i;
    const inferiorCerebellum = /Inferior semilunar lobule|Gracile lobule|Tonsil of cerebellum/i;
    const deepClearSteps = new Set(['orient','monitoring','corridor','tuebingen','iac','meatal-tumor','lower-nerves','debulk','nerves','resection','petrous-seal','hemostasis']);
    function isOccludingForStep(m, s) {
        if (!procedure || allEnabled[m.group]) return false;
        const side = meshSide(m);
        const onSide = side === operativeSide() || side === 'both';
        // Remove overlying ipsilateral cerebellum and retracted dura whenever working in the CPA/IAC/nerve corridors
        if (deepClearSteps.has(s.id)) {
            if (m.group === 'brain' && onSide && overlyingCerebellum.test(m.nativeName)) return true;
            if (m.group === 'dura' && m.fittedDura && side === operativeSide()) return true;
        }
        // On CSF cistern release, clear inferior cerebellar lobules and retracted dura so the cistern & PICA are unobstructed
        if (s.id === 'csf') {
            if (m.group === 'brain' && onSide && inferiorCerebellum.test(m.nativeName)) return true;
            if (m.group === 'dura' && m.fittedDura && side === operativeSide()) return true;
        }
        // On suboccipital muscle reflection, hide overlying skin/galea so the deeper muscle/fascia layer is unobstructed
        if (s.id === 'muscle' && (m.group === 'skin' || m.group === 'galea')) return true;
        // Prevent native Occipitalis muscle sheet from intersecting the illustrative suboccipital musculofascial envelope
        if (m.group === 'muscle' && /^Occipitalis muscle/i.test(m.nativeName) && side === operativeSide()) return true;
        return false;
    }
    function baseVisible(m, wholeStep = false) {
        const s = steps[stage], side = meshSide(m);
        if (!s || m.hidden) return false;
        if (m.pathology && (side !== operativeSide() || procedure && stateProgress('tumor') < .005)) return false;
        if (m.required && (side !== operativeSide() || stateProgress(m.required) < .6)) return false;
        if (m.marker) return procedure && side === operativeSide() && m.markerStages.includes(s.id) && (!beforeCurrent || !s.changes.length);
        if (m.instrument) return procedure && instrumentsOn && !beforeCurrent &&
            side === operativeSide() && m.instrumentStage === s.id;
        if (isOccludingForStep(m, s)) return false;
        if (contextSide !== 'both' && side !== 'both' && side !== contextSide && !['skin','galea','bone'].includes(m.group)) return false;
        if (m.group === 'arachnoid' && m.id.startsWith('rs-') && stateProgress('csf') >= .95) return false;
        if (m.group === 'arteries' && /^Occipital artery/.test(m.nativeName) && !allEnabled.arteries &&
            !['prepare','incision','muscle','soft-close','galea-close','skin-close'].includes(s.id)) return false;
        return visibilityLayer(m);
    }
    function visible(m) { return baseVisible(m); }
    function hiddenByClearance() { return new Set(); }
    function opacity(m) { return m.opacity ?? 1; }
    const windowBone = /^(Occipital bone|Parietal bone\.[lr]|Temporal bone\.[lr])$/;
    function surgicalState(m) {
        let cut = 0, motion = 0, action = 1, windowAction = 1, burrAction = 0;
        if (procedure && onOperativeSide(m) && !m.marker && !m.instrument) {
            if (m.group === 'bone' && windowBone.test(m.nativeName)) {
                action = stateProgress('iac');
                windowAction = stateProgress('bone') > 0 ? 1 : 0;
                burrAction = stateProgress('burr');
                const meatal = /^Temporal bone/.test(m.nativeName) && action > 0;
                cut = windowAction ? (meatal ? 4 : 1) : (meatal ? 6 : 0);
            }
            if (!m.externalSurface && (m.group === 'skin' || m.group === 'galea')) {
                cut = 10;
                action = stateProgress(m.group === 'galea' ? 'galea' : 'incision');
                windowAction = stateProgress('soft');
            }
            if (m.pathology) motion = stateProgress('tumor');
        }
        return { cut, motion, action, windowAction, burrAction };
    }
    function changeKind(m) {
        if (!procedure || !onOperativeSide(m) || m.marker || m.instrument) return 0;
        const s = steps[stage];
        if (m.group === 'bone' && s.changes.includes('bone')) return 1;
        if (/^Temporal bone/.test(m.nativeName) && s.id === 'iac') return 2;
        if (m.fittedDura && s.changes.includes('dura')) return 3;
        if (m.group === 'bone' && s.id === 'burr') return 7;
        return 0;
    }
    function windowCoordinates(p) {
        const [x,y,z] = canonicalPoint(p);
        return [-.76*x+.65*z, y, -.65*x-.76*z];
    }
    function inspectionCut(m) {
        return procedure && !beforeCurrent && steps[stage]?.id === 'nerves' &&
            onOperativeSide(m) && /semilunar lobule/.test(m.nativeName);
    }
    function pointRetained(m, p) {
        const [u,y,depth] = windowCoordinates(p), [x,,z] = canonicalPoint(p);
        const {cut,action,windowAction,burrAction} = surgicalState(m);
        if (inspectionCut(m) && x < -.83 && Math.hypot((y+2.64)/.63,(z+1.39)/.93)<1) return false;
        const windowRadius = Math.hypot((u+.62)/.88,(y+2.54)/.87);
        if ((cut === 1 || cut === 4) && depth > 2.4 && windowRadius < windowAction) return false;
        if (burrAction > 0 && depth > 2.5 && Math.hypot(u+.07,y+1.88) < .15*burrAction) return false;
        if ((cut === 4 || cut === 6) && Math.hypot((x+1.51)/.30,(y+2.68)/.22,(z+.69)/.52) < action) return false;
        const incT = Math.max(0, Math.min(1, (-1.66 - y) / 1.66));
        const incU = .02 - .14 * Math.sin(Math.PI * incT);
        if (cut === 10 && depth > 2.4 && (Math.abs(u - incU) < .07 * action && y > -3.32 && y < -1.66 && y > -1.66 - 1.66 * action)) return false;
        
        return true;
    }
    const CURL_NA = 16, SHELL_C = [0,-.4,-.4];
    const incisionMarker = () => null;
    function markReveal() { return beforeCurrent ? .9 : Math.max(.02,opening); }
    function meshOffset(m) {
        if (separateLayers && m.fittedSoft)
            return vScale([-.65*sideSign(),0,-.76], {pericranium: 0, muscle:.25, fascia:.52}[m.group] || 0);
        return [0,0,0];
    }
    const curlRow = new Float32Array(16);
    function deformation(m) {
        if (!procedure || !onOperativeSide(m) || m.externalSurface || m.marker || m.instrument) return null;
        const soft = m.fittedSoft || ['skin','galea'].includes(m.group);
        if (soft && separateLayers || !m.fittedDura && !soft) return null;
        const p = stateProgress(m.fittedDura ? 'dura' : 'soft');
        if (p <= 0) return null;
        const sign = sideSign(), openingShare = .28;
        const groove = m.fittedDura ? [Math.min(1,p/openingShare),0,2*Math.PI,1] : null;
        if (m.fittedDura && p <= openingShare) return {groove};
        const layerStep = m.group === 'skin' ? .24 : m.group === 'galea' ? .16 : .08;
        const pivot = soft ? [-2.89*sign,-2.52,-3.06-layerStep] : [-2.17*sign,-2.52,-2.55];
        const mo = { pivot, lift:[-.65*sign,0,-.76], away:[.76*sign,0,-.65], axis:[0,sign,0],
            R:soft ? .32 : .24, prof:{a0:-2,ia:3.75}, drape:null };
        const P = soft ? p : (p-openingShare)/(1-openingShare);
        return { groove, curl:{mo, P, dh:.60*(1-P), T:(soft ? 2.18 : 1.7)*P, row:curlRow, wD:0},
            split:{kind:soft ? 2 : 1}, leafCut:!soft };
    }
    const petrosalCerebellum = /semilunar lobule|Gracile lobule|quadrangular lobule|flocculus/i;
    const cerebellarSurfaceVessel = /Posterior inferior cerebellar artery|Superior cerebellar artery/i;
    function relaxation(m) {
        if (!onOperativeSide(m)) return 0;
        const hemisphere = m.group === 'brain' && petrosalCerebellum.test(m.nativeName);
        const attachedBranch = m.group === 'arteries' && cerebellarSurfaceVessel.test(m.nativeName);
        if (!hemisphere && !attachedBranch) return 0;
        return .62 * stateProgress('csf');
    }
    function cerebellarDisplacement(amount, p) {
        const medial = Math.max(0, Math.abs(p[0])-.42) * amount *
            smoothstep01(clamp01((-1.12-p[2])/.86));
        return [medial*sideSign(), medial*.19, -medial*.16];
    }
    function movePoint(m, p) {
        const def = deformation(m);
        let q = p;
        const [u,y] = windowCoordinates(p);
        const within = def?.split?.kind === 2
            ? Math.hypot((u+.63)/.95,(y+2.49)/.9) < 1
            : Math.hypot((u+.58)/.72,(y+2.54)/.76) < 1;
        if (def?.curl && within) q = curlPoint(def.curl,p);
        const relaxed = relaxation(m);
        if (relaxed) q = vAdd(q,cerebellarDisplacement(relaxed,p));
        if (m.pathology && procedure) q = vAdd(m.anchor,vScale(vSub(q,m.anchor),stateProgress('tumor')));
        return vAdd(q, meshOffset(m));
    }
    function procedureLabelRegion(m) { return {target: m.anchor, radius: /bone|skin|galea/.test(m.group) ? 4.6 : 2.3}; }
    $('#separateLayers').onclick = () => {
        separateLayers = !separateLayers;
        $('#separateLayers').setAttribute('aria-pressed', separateLayers);
        $('#separateLayers').textContent = separateLayers ? 'Join Fascial Layers' : 'Separate Fascial Layers';
        if (separateLayers) {
            enabled.muscle = enabled.fascia = enabled.pericranium = true;
            enabled.skin = enabled.galea = false;
            syncControls();
        }
        clearSelection();
    };
    // Model point -> view space (JS mirror of the vertex shader: p = uView * (q - uTarget)).
    function transform(p) { const { M, target: t } = viewBasis(); return mApply(M, [p[0] - t[0], p[1] - t[1], p[2] - t[2]]); }
    // Eye position in the canonical (operative-side = right) model frame used by the fragment shader (vOriginal).
    function cameraPosition({ M, target }, offset, distance) { return canonicalPoint(vAdd(target, mApply(mT(M), [-offset[0], -offset[1], distance]))); }
    // Match the shader projection, including PR #1 view-space pan.
    function project(p) { const t = transform(p), w = distance - t[2]; return [(t[0] + pan[0]) * scale * viewZoom / aspect / w * host.clientWidth / 2 + (1 + scopeCompositionShift()) * host.clientWidth / 2, host.clientHeight / 2 - (t[1] + pan[1]) * scale * viewZoom / w * host.clientHeight / 2]; }
    const smoothstep01 = t => t * t * (3 - 2 * t);
    const clamp01 = x => Math.max(0, Math.min(1, x)), mirrorX = (v, s) => [v[0] * s, v[1], v[2]];
    function curlPoint({mo, dh, T, row}, p) {
        const v = vSub(p, mo.pivot), d = vDot(v, mo.away), dd = d - dh;
        if (dd <= 0) return p;
        const f = Math.max(0, Math.min(CURL_NA - 1, (vDot(v, mo.axis) - mo.prof.a0) * mo.prof.ia));
        const i = Math.floor(f), next = Math.min(i + 1, CURL_NA - 1);
        const height = row[i] + (row[next] - row[i]) * (f - i), h = vDot(v, mo.lift);
        const length = Math.min(dd, mo.R * T), angle = length / mo.R;
        const c = Math.cos(angle), sn = Math.sin(angle);
        const away = vAdd(vScale(mo.away, c), vScale(mo.lift, sn));
        const lift = vSub(vScale(mo.lift, c), vScale(mo.away, sn));
        const rest = vSub(v, vAdd(vScale(mo.away, d), vScale(mo.lift, h)));
        return [mo.pivot, vScale(mo.away, dh + mo.R * sn), vScale(mo.lift, height + mo.R * (1 - c)),
            rest, vScale(away, dd - length), vScale(lift, h - height)].reduce(vAdd);
    }
    const labelVisibility = new Set(), surfaceAnchors = new Map();
    let pickPixels = null, pickWidth = 0, pickHeight = 0;
    function scanPickAnchors(pixels, w, h, cssw, cssh) { const stats = new Map(), out = new Map(); for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const k = (y * w + x) * 4, id = pixels[k] + (pixels[k + 1] << 8) + (pixels[k + 2] << 16) - 1;
            if (id < 0 || id >= meshes.length)
                continue;
            let s = stats.get(id);
            if (!s) {
                s = { x: 0, y: 0, n: 0, best: Infinity };
                stats.set(id, s);
            }
            s.x += x;
            s.y += y;
            s.n++;
        } for (const s of stats.values()) {
        s.x /= s.n;
        s.y /= s.n;
    } for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const k = (y * w + x) * 4, id = pixels[k] + (pixels[k + 1] << 8) + (pixels[k + 2] << 16) - 1, s = stats.get(id);
            if (!s)
                continue;
            const d = (x - s.x) ** 2 + (y - s.y) ** 2;
            if (d < s.best) {
                s.best = d;
                out.set(id, { x: (x + .5) / w * cssw, y: (h - y - .5) / h * cssh });
            }
        } return out; }
    function cacheLabelVisibility() { labelVisibility.clear(); surfaceAnchors.clear(); if (!available || !pickTarget)
        return; pickWidth = pickTarget.w; pickHeight = pickTarget.h; if (!pickPixels || pickPixels.length !== pickWidth * pickHeight * 4)
        pickPixels = new Uint8Array(pickWidth * pickHeight * 4); gl.readPixels(0, 0, pickWidth, pickHeight, gl.RGBA, gl.UNSIGNED_BYTE, pickPixels); }
    function pickIdAt(cssx, cssy) { if (!pickPixels || cssx < 0 || cssy < 0 || cssx >= host.clientWidth || cssy >= host.clientHeight || !host.clientWidth || !host.clientHeight)
        return -1; const x = Math.min(pickWidth - 1, Math.floor(cssx / host.clientWidth * pickWidth)), y = Math.min(pickHeight - 1, Math.floor((host.clientHeight - cssy) / host.clientHeight * pickHeight)); let best = -1, bestD = Infinity; for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= pickWidth || yy >= pickHeight)
                continue;
            const at = (yy * pickWidth + xx) * 4, id = pickPixels[at] + (pickPixels[at + 1] << 8) + (pickPixels[at + 2] << 16) - 1, d = dx * dx + dy * dy;
            if (id >= 0 && id < meshes.length && d < bestD) {
                best = id;
                bestD = d;
            }
        } return best; }
    function candidatesForLabel(m) { const spec = procedureLabelRegion(m), key = spec.target.join(',') + '|' + spec.radius; if (m.procedureCandidates?.key === key)
        return m.procedureCandidates.points; const a = m.vertexData, points = [], seen = new Set(); if (a)
        for (let i = 0; i < a.length; i += 6) {
            const p = [a[i], a[i + 1], a[i + 2]];
            if (spec.cranial && p[1] < -2.25)
                continue;
            const d = p.reduce((sum, x, j) => sum + (x - spec.target[j]) ** 2, 0);
            if (d > spec.radius ** 2)
                continue;
            const k = p.map(x => x.toFixed(5)).join(',');
            if (seen.has(k))
                continue;
            seen.add(k);
            points.push({ p, d });
        } points.sort((a, b) => a.d - b.d); // large shells (scalp layers): keep an even subsample so a hidden region costs at most ~1200 moved points per frame
    const keep = points.length > 1200 ? points.filter((_, i) => i % Math.ceil(points.length / 1200) === 0) : points; m.procedureCandidates = { key, points: keep.map(x => x.p) }; return m.procedureCandidates.points; }
    function regionSurfaceAnchor(m) { const points = candidatesForLabel(m), spec = procedureLabelRegion(m); for (const p of points) {
        if (!pointRetained(m, p))
            continue;
        const world = movePoint(m, p), q = project(world), x = Math.floor(q[0] / host.clientWidth * pickWidth), y = Math.floor((host.clientHeight - q[1]) / host.clientHeight * pickHeight);
        if (!pickPixels || q[0] < 0 || q[1] < 0 || q[0] >= host.clientWidth || q[1] >= host.clientHeight)
            continue;
        let found = false;
        for (let dy = -1; dy <= 1 && !found; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                const xx = x + dx, yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= pickWidth || yy >= pickHeight)
                    continue;
                const at = (yy * pickWidth + xx) * 4;
                if (pickPixels[at] + (pickPixels[at + 1] << 8) + (pickPixels[at + 2] << 16) - 1 === m.index) {
                    found = true;
                    break;
                }
            }
        if (found) {
            labelVisibility.add(m.index);
            return { x: q[0], y: q[1], visible: true, world };
        }
    } const q = project(movePoint(m, spec.target)); return { x: q[0], y: q[1], visible: false }; }
    function activeLabelMesh() {
        const mesh = meshes[selected];
        return selected >= 0 && visible(mesh) ? mesh : null;
    }
    function labelName(m) {
        return titleCase(m.name.replace(/\.[lr]$/, '').replace(/^(Right|Left) /, '').replace(/ — (original illustration|illustration|schematic)$/i, '')).replace(/\(x\)/gi, '(X)');
    }
    function fixedLabelRect(w, h) { return { x: Math.max(8, Math.min(14, host.clientWidth - w - 8)), y: Math.max(8, Math.min(isMobile ? 36 : 86, host.clientHeight - h - (isMobile ? 64 : 100))), w, h }; }
    let labelKey = '';
    function clearSelection() { selected = -1; labelKey = ''; render(); }
    function select(i) { if (i < 0 || i >= meshes.length || !visible(meshes[i])) {
        clearSelection();
        return;
    } selected = i; labelKey = ''; render(); }
    function updateStepLabels() { const popup = $('#popup'), svg = $('#labelLines'); $('#stepLabels').replaceChildren(); svg.replaceChildren(); if (mode !== '3d') {
        popup.hidden = true;
        return;
    } const scopeVisible = showScopeView();
    const m = activeLabelMesh();
    if (!m) {
        popup.hidden = true;
        labelKey = '';
        return;
    } const key = m.id + '|' + stage; if (labelKey !== key) {
        popup.replaceChildren();
        const close = document.createElement('button');
        close.className = 'close';
        close.textContent = '×';
        close.setAttribute('aria-label', 'Hide anatomy label');
        close.onclick = () => { selected = -1; labelKey = ''; syncControls(); render(); };
        const title = document.createElement('strong');
        title.textContent = labelName(m);
        title.title = m.description;
        const status = document.createElement('div');
        status.className = 'label-status';
        status.id = 'labelStatus';
        const row = document.createElement('div');
        row.className = 'popup-actions';
        for (const [label, fn] of [['Hide', () => { m.hidden = true; clearSelection(); }], ['Isolate', () => { meshes.forEach(x => x.hidden = x !== m); for (const k in enabled)
                    enabled[k] = k === m.group; if (m.instrument)
                    instrumentsOn = true; selected = m.index; syncControls(); render(); }]]) {
            const b = document.createElement('button');
            b.textContent = label;
            b.style.width = 'auto';
            b.onclick = fn;
            row.append(b);
        }
        popup.append(close, title, status, row);
        labelKey = key;
    } popup.hidden = isMobile && !!$('#layerControls').open; // on phones the open Layers & View dock takes precedence
    const a = regionSurfaceAnchor(m);
    $('#labelStatus').textContent = a.visible ? '' : procedureLabelRegion(m).cranial ? 'Cranial segment hidden in this view' : 'Region hidden in this view';
    const r = fixedLabelRect(popup.offsetWidth || 190, popup.offsetHeight || 75);
    if (scopeVisible) {
        const toolsTop = $('#viewTools').getBoundingClientRect().top - host.getBoundingClientRect().top;
        const controlEdge = toolsTop > 0 ? Math.min(toolsTop, host.clientHeight - 64) : host.clientHeight - 64;
        r.x = Math.max(8, host.clientWidth - r.w - 12);
        r.y = Math.max(8, controlEdge - r.h - 8);
    }
    popup.style.left = r.x + 'px';
    popup.style.top = r.y + 'px';
    if (a.visible) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', a.x);
        line.setAttribute('y1', a.y);
        line.setAttribute('x2', Math.max(r.x, Math.min(r.x + r.w, a.x)));
        line.setAttribute('y2', Math.max(r.y, Math.min(r.y + r.h, a.y)));
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('class', 'callout-dot');
        dot.setAttribute('cx', a.x);
        dot.setAttribute('cy', a.y);
        dot.setAttribute('r', '4.2');
        dot.setAttribute('fill', '#74f5a8');
        svg.append(line, dot);
    } }
    function overviewCamera() {
        const view = stepView(steps[0]);
        return { ...view, zoom: view.zoom ?? 1 };
    }
    function setView(v) {
        const views = { anterior: [0, 0], right: [Math.PI / 2, 0], left: [-Math.PI / 2, 0], posterior: [Math.PI, 0], superior: [0, 1.5] };
        if (!views[v]) return;
        const { distance, zoom } = overviewCamera();
        setCamera({ frame: 'head', yaw: views[v][0], pitch: views[v][1], distance, zoom });
    }
    function resetView() {
        // Restore the opening camera and leave the active procedure step in place.
        stopGlide();
        cameraExplicit = false;
        applyCamera(overviewCamera());
        render();
    }
    // Center the anatomy at the room-fixed surgeon preset’s posterolateral corridor with direct line of sight to the tumor.
    function setSurgeonView() {
        setCamera({ frame: 'world', eye: [-.70 * sideSign(), .20, -.69], up: [0, 1, 0], distance: 12.5, zoom: 1.2 });
    }
    // ---- Patient Position controls (Layers & View panel) -------------------------------------------------------------
    // Changing the pose re-attaches the camera to the room first (same image), so the head visibly turns while the
    // table, holder and gizmo stay put. Slider input applies directly; the toggle and the defaults glide.
    function headFixed() { if (poseOverride)
        return poseOverride === 'operative'; const s = steps[stage]; return !!s && !!(beforeCurrent ? s.beforeState.position : s.state.position); }
    function poseState() { return { shown: { ...poseShown }, requested: requestedPose(), fraction: poseFraction(), settings: { ...poseSettings }, override: poseOverride, defaults: { ...POSE_DEFAULT }, pivot: [...POSE_PIVOT], matrix: [...poseR], headFixed: headFixed(), props: propsOn && propsVisible() }; }
    // Reported by guideQA.getState(): the orientation plus best-effort legacy yaw/pitch/roll of the effective
    // head-relative view (screenOrientation -1 when the image is turned by more than 90 degrees).
    function cameraState() { const M = viewBasis().M, a = anglesOf(M); return { orientation: { q: [...viewQ], frame: camFrame, matrix: [...M] }, yaw: a.yaw, pitch: a.pitch, roll: a.roll, screenOrientation: Math.abs(a.roll) > Math.PI / 2 ? -1 : 1, pose: poseState(), gravity: gravityInModel() }; }
    function poseInput(k) { return $(`[data-pose="${k}"]`); }
    // Set operative-pose angles (degrees, clamped to the slider ranges). If the step shows the anatomical pose the
    // operative pose is switched on, otherwise the change would be invisible.
    function setPose(partial = {}) { attachCamera('world'); if (poseFraction() < 1) {
        startPoseBlend();
        poseOverride = 'operative';
    } for (const k of POSE_KEYS)
        if (Number.isFinite(+partial[k]) && partial[k] !== null && partial[k] !== '') {
            const el = poseInput(k);
            poseSettings[k] = el ? Math.max(+el.min, Math.min(+el.max, +partial[k])) : +partial[k];
        } syncPoseControls(); render(); }
    // 'anatomical' | 'operative' override the step until the next step change; null follows the step again.
    function setPoseMode(next) { if (!['anatomical', 'operative', null].includes(next))
        return; stopGlide(false); pan = [0, 0]; attachCamera('world'); startPoseBlend(); poseOverride = next; syncPoseControls(); render(); }
    function resetPose() { stopGlide(false); pan = [0, 0]; attachCamera('world'); startPoseBlend(); poseSettings = { ...POSE_DEFAULT }; syncPoseControls(); render(); }
    let poseUiKey = '';
    function syncPoseControls() { if (!$('#positionControls'))
        return; const operative = poseFraction() >= .5, key = POSE_KEYS.map(k => poseSettings[k]).join() + operative + propsOn + camFrame; if (key === poseUiKey)
        return; poseUiKey = key; for (const k of POSE_KEYS) {
        const el = poseInput(k);
        if (+el.value !== poseSettings[k])
            el.value = poseSettings[k];
        el.closest('.pose-slider').querySelector('output').textContent = Math.round(poseSettings[k]) + '°';
    } $('#poseAnatomical').setAttribute('aria-pressed', !operative); $('#poseOperative').setAttribute('aria-pressed', operative); $('#poseProps').checked = propsOn; }
    $$('[data-pose]').forEach(el => el.oninput = () => setPose({ [el.dataset.pose]: +el.value }));
    $('#poseAnatomical').onclick = () => setPoseMode('anatomical');
    $('#poseOperative').onclick = () => setPoseMode('operative');
    $('#poseReset').onclick = resetPose;
    $('#poseProps').onchange = e => { propsOn = e.target.checked; poseUiKey = ''; render(); };
    $('#surgeonView').onclick = setSurgeonView;
    $('#surgeonViewPanel').onclick = setSurgeonView;
    // ---- Schematic room cues: head holder and table edge ----------------------------------------------------------
    // Thin-tube line drawings in the style of the coloured markings: a Mayfield-type three-pin skull clamp fixed to the
    // head (single pin behind the operative-side ear, two-pin rocker on the contralateral side, C-frame behind the
    // occiput, swivel arm to the table) and the head end of the table fixed in the room. Pin sites are illustrative,
    // chosen away from the incision: points ray-cast onto the atlas calvaria (canonical right-sided procedure) with the
    // outward surface normals listed. Shown only in room-fixed views (camFrame 'world') once the head is fixed
    // (step 'position' onward or the Operative toggle), so head-framed anatomical views are unchanged.
    const HOLDER_PINS = { single: { at: [-3.32, -.77, -2.66], n: [-.95, -.09, -.3] }, pair: [{ at: [3.24, .31, 1.18], n: [.98, .05, .18] }, { at: [3.09, -.29, -3.23], n: [.89, .08, -.44] }] };
    // Room coordinates: table top 2.4 cm below the lowest occipital point in the neutral pose, head edge at the
    // shoulders about 12 cm below the craniocervical pivot, 44 cm wide; only the head edge and 10 cm of the side rails
    // are drawn. Illustrative.
    const TABLE = { topZ: -6.4, headY: -10, halfWidth: 11, footY: -15, mount: [0, -10, -7.2] };
    const PROP_COLORS = { holder: hexRgb('#7fd6e8'), table: hexRgb('#8aa4ae') };
    let propBuffer = null, propCache = null;
    function propsVisible() { return propsOn && mode === '3d' && camFrame === 'world' && headFixed(); }
    // Append an unindexed tube (position + unit normal per vertex) along a polyline; parallel-transport frames.
    function tubeInto(out, pts, r, caps = false, sides = 10) { const n = pts.length; if (n < 2)
        return; const T = pts.map((p, i) => vNorm(vSub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]))), rings = []; let u = vNorm(vCross(T[0], Math.abs(T[0][1]) < .9 ? [0, 1, 0] : [1, 0, 0])); for (let i = 0; i < n; i++) {
        if (i)
            u = vNorm(vSub(u, vScale(T[i], vDot(u, T[i]))));
        const v = vCross(T[i], u);
        rings.push(Array.from({ length: sides }, (_, k) => { const a = 2 * Math.PI * k / sides, d = vAdd(vScale(u, Math.cos(a)), vScale(v, Math.sin(a))); return [vAdd(pts[i], vScale(d, r)), d]; }));
    } const put = ([p, nn]) => out.push(p[0], p[1], p[2], nn[0], nn[1], nn[2]); for (let i = 0; i + 1 < n; i++)
        for (let k = 0; k < sides; k++) {
            const a = rings[i][k], b = rings[i][(k + 1) % sides], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % sides];
            [a, c, b, b, c, d].forEach(put);
        } if (caps)
        for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
            const nn = vScale(T[i], dir);
            for (let k = 0; k < sides; k++)
                [[pts[i], nn], [rings[i][k][0], nn], [rings[i][(k + 1) % sides][0], nn]].forEach(put);
        } }
    // Prop vertices in model coordinates for the displayed pose (room-fixed parts go through poseInverse).
    function propGeometry() { const sign = sideSign(), key = sign + '|' + poseR.map(x => x.toFixed(4)).join(); if (propCache?.key === key)
        return propCache; const mx = p => [p[0] * sign, p[1], p[2]], along = (pin, d) => mx(vAdd(pin.at, vScale(pin.n, d))), holder = [], table = [], single = HOLDER_PINS.single, [pa, pb] = HOLDER_PINS.pair; tubeInto(holder, [along(single, 0), along(single, .9)], .035); tubeInto(holder, [along(single, .9), along(single, 1.7)], .11, true); for (const pin of [pa, pb]) {
        tubeInto(holder, [along(pin, 0), along(pin, .7)], .035);
        tubeInto(holder, [along(pin, .7), along(pin, 1.1)], .09, true);
    } // Rocker: a bar bowed outward between the two pin barrels, with a stem from its middle.
    const ra = along(pa, 1.1), rb = along(pb, 1.1), outward = vNorm(mx(vAdd(pa.n, pb.n))), rmid = vScale(vAdd(ra, rb), .5); tubeInto(holder, Array.from({ length: 13 }, (_, i) => vAdd(vAdd(vScale(ra, 1 - i / 12), vScale(rb, i / 12)), vScale(outward, .45 * Math.sin(Math.PI * i / 12)))), .08); const stem = vAdd(rmid, vScale(outward, 1.25)); tubeInto(holder, [vAdd(rmid, vScale(outward, .45)), stem], .1, true); // C-frame: half ellipse from the single-pin barrel to the rocker stem, passing behind the occiput.
    const s0 = along(single, 1.7), half = vScale(vSub(stem, s0), .5), mid = vAdd(s0, half), back = [0, -.25, -1], w = vScale(vNorm(vSub(back, vScale(half, vDot(back, half) / vDot(half, half)))), 5.4), arc = Array.from({ length: 41 }, (_, i) => vAdd(vSub(mid, vScale(half, Math.cos(Math.PI * i / 40))), vScale(w, Math.sin(Math.PI * i / 40)))); tubeInto(holder, arc, .1); tubeInto(holder, [arc[20], poseInverse(TABLE.mount)], .09); const room = p => poseInverse(p), { topZ: z, headY: y0, halfWidth: hw, footY: y1 } = TABLE; for (const [a, b] of [[[-hw, y0, z], [hw, y0, z]], [[-hw, y0, z], [-hw, y1, z]], [[hw, y0, z], [hw, y1, z]], [[-hw, y0, z - .9], [hw, y0, z - .9]], [[-hw, y0, z], [-hw, y0, z - .9]], [[hw, y0, z], [hw, y0, z - .9]]])
        tubeInto(table, [room(a), room(b)], .07); /* top edge, side rails and the end face of the table top */ propCache = { key, data: new Float32Array([...holder, ...table]), parts: [{ first: 0, count: holder.length / 6, rgb: PROP_COLORS.holder }, { first: holder.length / 6, count: table.length / 6, rgb: PROP_COLORS.table }], uploaded: false }; return propCache; }
    const scopePanel = $('#scopeView');
    const scopeLens = scopePanel.querySelector('canvas');
    const scopeTitle = scopePanel.querySelector('.scope-title');
    const microscope = window.createRetrosigmoidScope(scopeLens);
    const scopeSelection = scopePanel.querySelector('.scope-selection');
    const scopeAtlas = {
        facial:['CTX-340','CTX-339'], vestibulocochlear:['CTX-378','CTX-377'],
        trigeminal:['CTX-372','CTX-371'], aica:['CTX-389','CTX-388'], pica:['CTX-472','CTX-471'],
        cerebellum:['CTX-174','CTX-173'], petrous:['ZA-34','ZA-33'], occipital:['CTX-20','CTX-20']
    };
    const scopeIllustrations = {
        sigmoid:'rs-sigmoid', dura:'rs-dura', petrosalVein:'rs-petrosal',
        ix:'rs-lower-0', x:'rs-lower-1', xi:'rs-lower-2', tumor:'rs-tumor',
        seal:'rs-petrous-seal', arachnoid:'rs-cistern'
    };
    const scopeRegionalNames = {
        petrous:'Petrous temporal bone', cerebellum:'Cerebellar hemisphere',
        iac:'Internal auditory canal (temporal bone)'
    };
    let scopeSelectionSide = null;
    function clearScopeSelection() {
        scopeSelection.hidden = true;
        scopeSelection.textContent = '';
        scopeSelection.removeAttribute('title');
        microscope.setSelection(null);
    }
    function identifyScope(event) {
        const rect = scopeLens.getBoundingClientRect();
        const x = (event.clientX - rect.left) * scopeLens.width / rect.width;
        const y = (event.clientY - rect.top) * scopeLens.height / rect.height;
        const key = microscope.pick(x, y);
        if (!key) return clearScopeSelection();
        const side = operativeSide(), atlasIds = scopeAtlas[key === 'iac' ? 'petrous' : key];
        const id = atlasIds?.[side === 'left' ? 1 : 0] || scopeIllustrations[key] + '-' + side;
        const mesh = meshes.find(item => item.id === id);
        if (!mesh) return clearScopeSelection();
        const label = labelName(mesh);
        scopeSelection.textContent = label;
        scopeSelection.title = atlasIds
            ? 'Atlas reference: ' + mesh.nativeName + ' (' + mesh.id + ')'
            : 'Schematic anatomy: ' + mesh.name;
        scopeSelection.hidden = false;
        microscope.setSelection({ label, x, y, key });
    }
    function showScopeView() {
        return !!microscope.views[steps[stage]?.id] && procedure && mode === '3d' &&
            !document.documentElement.classList.contains('library-preview');
    }
    function scopeCompositionShift() { return showScopeView() ? .24 : 0; }
    function drawScope() {
        scopePanel.hidden = !showScopeView();
        if (scopePanel.hidden) return;
        const step = steps[stage].id, side = operativeSide();
        if (scopeSelectionSide !== side) clearScopeSelection();
        scopeSelectionSide = side;
        const title = microscope.views[step][0];
        if (scopeTitle.textContent !== title) scopeTitle.textContent = title;
        microscope.paint(step, side, {
            before:beforeCurrent, opening,
            dura:stateProgress('dura'), csf:stateProgress('csf'), iac:stateProgress('iac'),
            tumor:stateProgress('tumor'), petrousSeal:stateProgress('petrousSeal')
        });
    }

    function bindVertexBuffer(buf) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [name, start] of [['aPosition', 0], ['aNormal', 12]])
        gl.vertexAttribPointer(gl.getAttribLocation(program, name), 3, gl.FLOAT, false, 24, start); }
    // Drawn opaque before the anatomy; in the picking pass as background (id 0) so they hide what they cover.
    function drawProps(picking) { if (!propsVisible())
        return; const geo = propGeometry(); if (!propBuffer)
        propBuffer = gl.createBuffer(); bindVertexBuffer(propBuffer); if (!geo.uploaded) {
        gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.DYNAMIC_DRAW);
        geo.uploaded = true;
    } for (const [n, v] of [['Material', -1], ['IsMarker', 1], ['Line', 0], ['MarkKind', 0], ['MarkReveal', 1], ['Cut', 0], ['Burrs', 0], ['Change', 0], ['FlapAngle', 0], ['Selected', 0], ['Region', 0], ['FisVeil', 0], ['WindowAction', 1], ['Action', 1], ['Motion', 0], ['Side', sideSign()], ['CurlOn', 0], ['PartOn', 0], ['IncReveal', 0], ['SplitKind', 0], ['SplitPass', 0]])
        gl.uniform1f(uniforms[n], v); gl.uniform4fv(uniforms.Groove, [0, 0, 0, 1]); gl.uniform3fv(uniforms.Offset, [0, 0, 0]); for (const part of geo.parts) {
        gl.uniform4fv(uniforms.Color, picking ? [0, 0, 0, 1] : [...part.rgb, 1]);
        gl.drawArrays(gl.TRIANGLES, part.first, part.count);
    } bindVertexBuffer(buffer); }
    // ---- Orientation gizmo -----------------------------------------------------------------------------------------
    // Viewport corner: the posed head's patient axes (S superior, A anterior, R/L) and an amber gravity arrow onto a
    // small floor tile, seen through the current camera, so pose changes stay legible during free rotation.
    let gizmoKey = '';
    function updateGizmo() { const box = $('#orientGizmo'); if (!box || mode !== '3d')
        return; const { M } = viewBasis(), W = mMul(M, mT(poseR)), R = 31, f = v => [v[0] * R, -v[1] * R], fx = n => n.toFixed(1), key = M.concat(W).map(x => x.toFixed(3)).join() + poseFraction() + camFrame + POSE_KEYS.map(k => Math.round(poseShown[k])).join(); if (key === gizmoKey)
        return; gizmoKey = key; const line = (a, b, color, width, opacity, dash) => `<line x1="${fx(a[0])}" y1="${fx(a[1])}" x2="${fx(b[0])}" y2="${fx(b[1])}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`, label = (p, s, color, opacity) => `<text x="${fx(p[0])}" y="${fx(p[1] + 3.2)}" fill="${color}" opacity="${opacity}">${s}</text>`, g = mApply(W, [0, 0, -1]), tile = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => f(mApply(W, [a * .4, b * .4, -1.08]))); let svg = `<polygon points="${tile.map(p => fx(p[0]) + ',' + fx(p[1])).join(' ')}" fill="#e9c35a24" stroke="#e9c35a99" stroke-width="1"/>`; const items = [{ d: mApply(M, [0, 1, 0]), text: 'S', color: '#a3db7f' }, { d: mApply(M, [0, 0, 1]), text: 'A', color: '#82bdff' }, { d: mApply(M, [-1, 0, 0]), text: 'R', color: '#ff9483' }, { d: mApply(M, [1, 0, 0]), text: 'L', color: '#ff9483', thin: true }, { d: g, text: 'Floor', color: '#f0c45a', gravity: true }].sort((a, b) => a.d[2] - b.d[2]); for (const it of items) {
        const tip = f(it.d), op = it.d[2] < -.05 ? .42 : 1, len = Math.hypot(tip[0], tip[1]);
        if (it.gravity) {
            const u = len > 1 ? [tip[0] / len, tip[1] / len] : [0, 1], end = [tip[0] * .9, tip[1] * .9];
            svg += line([0, 0], end, it.color, 2, op, '3 2.5') + (len > 4 ? `<polygon points="${fx(end[0] + u[0] * 5)},${fx(end[1] + u[1] * 5)} ${fx(end[0] - u[1] * 3.6)},${fx(end[1] + u[0] * 3.6)} ${fx(end[0] + u[1] * 3.6)},${fx(end[1] - u[0] * 3.6)}" fill="${it.color}" opacity="${op}"/>` : `<circle r="4" fill="none" stroke="${it.color}" stroke-width="1.6" opacity="${op}"/>`) + label(len < 12 ? [0, 15] : [tip[0] * 1.78, tip[1] * 1.78 + 2], it.text, it.color, op);
        }
        else // an axis pointing at the viewer is short: push its label off the centre
            svg += line([0, 0], tip, it.color, it.thin ? 1.3 : 2.6, op) + label(len < 12 ? [tip[0] + (tip[0] >= 0 ? 9 : -9), tip[1] - 8] : [tip[0] * 1.3, tip[1] * 1.3], it.text, it.color, op);
    } box.querySelector('svg').innerHTML = svg + '<circle r="2.4" fill="#d7e5da"/>'; }
    $$('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
    $('#resetView').onclick = resetView;
    $('#manifestDownload').onclick = () => downloadBlob(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }), 'retrosigmoid-mesh-manifest.json');
    mobileQuery.addEventListener?.('change', syncMobileLayout);
    $('#layerControls').addEventListener('toggle', () => { if (isMobile) updateStepLabels(); });
    window.addEventListener?.('resize', () => { if (isMobile)
        requestAnimationFrame(updateMobileReaderHeight); });
    syncMobileLayout();
    new ResizeObserver(() => { if (isMobile)
        updateMobileReaderHeight(); }).observe($('.layout'));
    const posteriorFossaBrainRe = /semilunar lobule|Gracile lobule|quadrangular lobule|Biventral lobule|Tonsil of cerebellum|Flocculus/i;
    const posteriorFossaVesselRe = /Posterior inferior cerebellar artery|Superior cerebellar artery/i;
    const aicaRe = /Anterior inferior cerebellar artery/i;
    function resolveTissueIntersections(m, floats) {
        if (m.id.startsWith('rs-')) return;
        const isBrain = m.group === 'brain' && posteriorFossaBrainRe.test(m.nativeName);
        const isCerebellarArt = m.group === 'arteries' && posteriorFossaVesselRe.test(m.nativeName);
        const isAica = m.group === 'arteries' && aicaRe.test(m.nativeName);
        if (!isBrain && !isCerebellarArt && !isAica) return;
        const ceilingFn = window.retrosigmoidDuraCeiling;
        for (let i = 0; i < floats.length; i += 6) {
            let x = floats[i], y = floats[i + 1], z = floats[i + 2];
            const sign = x <= 0 ? 1 : -1;
            const side = sign === 1 ? 'right' : 'left';
            // 1. Keep posterior fossa cerebellum & PICA/SCA strictly deep to the dura & bone inner table
            if ((isBrain || isCerebellarArt) && ceilingFn && y < -1.15) {
                const u = -.76 * sign * x + .65 * z;
                const d = -.65 * sign * x - .76 * z;
                const ceiling = ceilingFn(side, u, y);
                if (ceiling !== null && d > ceiling - .08) {
                    const push = d - (ceiling - .08);
                    x += .65 * sign * push;
                    z += .76 * push;
                }
            }
            // 2. Deflect AICA and cerebellar lobules cleanly around the vestibular schwannoma capsule
            if (isAica || isBrain) {
                const cx = -1.42 * sign, cy = -2.56, cz = -1.04;
                const dx = x - cx, dy = y - cy, dz = z - cz;
                const dist = Math.hypot(dx, dy, dz);
                const minR = .39;
                if (dist > 1e-4 && dist < minR) {
                    const k = minR / dist;
                    x = cx + dx * k;
                    y = cy + dy * k;
                    z = cz + dz * k;
                }
            }
            floats[i] = x; floats[i + 1] = y; floats[i + 2] = z;
        }
    }
    function ensureGeometry(m) { if (m.geometryReady)
        return; const bytes = decode64(m.data), floats = new Float32Array(bytes.buffer); if (floats.length !== m.count * 6)
        throw Error('Invalid geometry buffer ' + m.id); if (m.group === 'skin' && !m.externalSurface)
        tiltSkinWalls(floats); resolveTissueIntersections(m, floats); m.vertexData = floats; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, m.first * 24, floats); m.geometryReady = true; delete m.data; }
    // Skin slabs: cut-wall triangles (face normal across the shell radial) span the whole slab; tilt each wall vertex
    // normal by about 20 degrees outward (outer-surface vertex) or inward (inner-surface vertex), keeping its length
    // (baked AO). The fragment shader reads the interpolated tilt as depth across the wall (dermis over fat) and the
    // tilt also rounds the shading of the cut edge.
    function tiltSkinWalls(f) { const k = .36; for (let t = 0; t + 18 <= f.length; t += 18) {
        const P = [0, 1, 2].map(i => [f[t + i * 6], f[t + i * 6 + 1], f[t + i * 6 + 2]]), fn = vNorm(vCross(vSub(P[1], P[0]), vSub(P[2], P[0]))), rc = vNorm(vSub(vScale(vAdd(vAdd(P[0], P[1]), P[2]), 1 / 3), SHELL_C));
        if (Math.abs(vDot(fn, rc)) >= .5)
            continue;
        const r = P.map(q => Math.hypot(...vSub(q, SHELL_C))), mid = (Math.max(...r) + Math.min(...r)) / 2;
        if (Math.max(...r) - Math.min(...r) < 1e-4)
            continue;
        for (let i = 0; i < 3; i++) {
            const o = t + i * 6 + 3, n = [f[o], f[o + 1], f[o + 2]], len = Math.hypot(...n) || 1, out = vNorm(vSub(P[i], SHELL_C)), nn = vScale(vNorm(vAdd(vScale(n, 1 / len), vScale(out, r[i] > mid ? k : -k))), len);
            f[o] = nn[0]; f[o + 1] = nn[1]; f[o + 2] = nn[2];
        }
    } }
    function shader(type, text) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s)); return s; }
    function initGL() {
        skinInkMasks.clear();
        gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
        if (!gl)
            throw Error('WebGL is unavailable');
        const fragmentVectors = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) || 16;
        fissureN = fragmentVectors >= 64 ? 12 : fragmentVectors >= 40 ? 8 : 4;
        program = gl.createProgram();
        gl.attachShader(program, shader(gl.VERTEX_SHADER, `attribute vec3 aPosition;attribute vec3 aNormal;uniform mediump float uLine;uniform float uLinePx,uLineNudge;uniform float uDistance,uAspect,uScale,uMotion,uSide;uniform float uCompositionShift;uniform mat3 uView;uniform vec3 uGravity;uniform mediump float uAction;uniform vec2 uPan;uniform vec3 uTarget;uniform vec3 uOffset;uniform float uFlapAngle;uniform float uTumorScale,uRetraction;uniform vec3 uTumorCenter;uniform vec3 uFlapAxis,uFlapPivot;
uniform float uCurlOn,uCurlIA;uniform vec3 uCurlPivot,uCurlAxis,uCurlAway,uCurlLift;uniform vec4 uCurlP;uniform float uCurlRow[16];uniform float uDrapeW;uniform vec4 uDrapeP;uniform float uDrape[96];uniform float uPartOn,uIncReveal;uniform vec4 uPart;uniform vec3 uInc[24];uniform mediump float uSplitKind;uniform vec4 uSplitPlane;uniform vec2 uSplitInc;
varying mediump vec3 vNormal;varying highp vec3 vOriginal;varying highp vec3 vEye;varying mediump float vAO;varying mediump vec3 vObjN;varying highp float vSplit;varying highp float vIncT;
/* Curl / peel (see curlPoint in JS): hinge travelled uCurlP.z along away, pivot raised along lift to the tabulated
   hinge height uCurlRow over the axial coordinate (start uCurlP.w, 1/step uCurlIA); radius uCurlP.x, angle uCurlP.y.
   Drape (see drapeTable): beyond the roll, shift along li by uDrapeW x the 12 x 8 table uDrape over (a, d - R*Tf);
   uDrapeP = (a0, 1/da, 1/de, R*Tf). */
vec3 curlF(vec3 q){vec3 v=q-uCurlPivot;float d=dot(v,uCurlAway),dd=d-uCurlP.z;if(dd<=0.)return q;float a=dot(v,uCurlAxis),fi=clamp((a-uCurlP.w)*uCurlIA,0.,15.);int i0=int(floor(fi));int i1=i0<15?i0+1:15;float hp=mix(uCurlRow[i0],uCurlRow[i1],fi-float(i0)),hh=dot(v,uCurlLift),R=uCurlP.x,s=min(dd,R*uCurlP.y),ph=s/R,c=cos(ph),sn=sin(ph);vec3 aw=c*uCurlAway+sn*uCurlLift,li=c*uCurlLift-sn*uCurlAway;
 vec3 r=uCurlPivot+(uCurlP.z+R*sn)*uCurlAway+(hp+R*(1.-c))*uCurlLift+(v-d*uCurlAway-hh*uCurlLift)+(dd-s)*aw+(hh-hp)*li;
 if(uDrapeW>0.&&dd>s){float fa=clamp((a-uDrapeP.x)*uDrapeP.y,0.,11.),fe=clamp((d-uDrapeP.w)*uDrapeP.z,0.,7.);int j0=int(floor(fa));int k0=int(floor(fe));int j1=j0<11?j0+1:11;int k1=k0<7?k0+1:7;float u=fa-float(j0),w=fe-float(k0);
  r+=li*(uDrapeW*smoothstep(0.,.4,dd-s)*mix(mix(uDrape[k0*12+j0],uDrape[k0*12+j1],u),mix(uDrape[k1*12+j0],uDrape[k1*12+j1],u),w));}
 return r;}
void main(){vAO=length(aNormal);vOriginal=vec3(aPosition.x*uSide,aPosition.y,aPosition.z);vec3 q=aPosition;vec3 norm=aNormal/max(vAO,1e-4);vSplit=1.;vIncT=0.;
/* Incision (uInc, 24 points of this side): nearest segment in the plane tangent to the scalp shell (centre 0,-.4,-.4).
   uPart = (knife progress, gap, side sign, falloff): skin/galea edges part behind the knife. uSplitKind 3: signed
   offset to the flap side (uSplitInc = flap sign, margin), optionally limited by the plane uSplitPlane (n.p > w). */
if(uPartOn>.5||uSplitKind>2.5||uIncReveal>.5){vec3 rad=normalize(aPosition-vec3(0.,-.4,-.4));float best=1e3,bt=0.;vec3 tg=vec3(0.,1.,0.),be=vec3(0.);
 for(int i=0;i<23;i++){vec3 a=uInc[i],ab=uInc[i+1]-a;float t=clamp(dot(aPosition-a,ab)/max(dot(ab,ab),1e-8),0.,1.);vec3 e=aPosition-a-ab*t;e-=dot(e,rad)*rad;float d=length(e);if(d<best){best=d;bt=(float(i)+t)/23.;tg=ab;be=e;}}
 vec3 perp=normalize(cross(normalize(tg),rad));vIncT=bt;
 if(uSplitKind>2.5)vSplit=min(dot(be,perp)*uSplitInc.x-uSplitInc.y,dot(aPosition,uSplitPlane.xyz)-uSplitPlane.w);
 if(uPartOn>.5)q+=perp*(uPart.z*uPart.y*(1.-smoothstep(0.,uPart.w,best))*smoothstep(0.,.05,uPart.x*1.05-bt)*(1.-smoothstep(.94,1.,bt)));}
/* Curl: the normal is taken from the deformed surface itself (curlF at two offsets along the rest tangent plane), so
   the roll, the hinge-height shear and the drape all shade correctly. */
if(uCurlOn>.5){vec3 t1=normalize(cross(norm,abs(norm.x)<.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),t2=cross(norm,t1);vec3 q0=curlF(q);norm=normalize(cross(curlF(q+.002*t1)-q0,curlF(q+.002*t2)-q0));q=q0;}
if(uFlapAngle!=0.){
  float ct=cos(uFlapAngle),st=sin(uFlapAngle);vec3 k=uFlapAxis,v=q-uFlapPivot;
  q=uFlapPivot+v*ct+cross(k,v)*st+k*dot(k,v)*(1.-ct);
  norm=norm*ct+cross(k,norm)*st+k*dot(k,norm)*(1.-ct);
}
float relax=uRetraction*max(0.,abs(aPosition.x)-.42)*smoothstep(0.,.86,-1.12-aPosition.z);
q+=vec3(relax*uSide,relax*.19,-relax*.16);
if(uTumorScale>0.)q=uTumorCenter+(q-uTumorCenter)*uTumorScale;
q+=uOffset;
// View: uView = head(model)->view rotation (camera orientation x head pose), uTarget = orbit centre in model space.
// q/norm are model-space (after flap motion); deformations belong above this line. uGravity (unit, model space) is
// provided for later gravity-driven deformation and is optimised away while unused.
if(uLine>0.){float w0=uDistance-(uView*(q-uTarget)).z;q+=norm*max(0.,w0*uLinePx-uLine);}vec3 p=uView*(q-uTarget);
vNormal=uView*norm;vObjN=vec3(aNormal.x*uSide,aNormal.yz)/max(vAO,1e-4);float w=uDistance-p.z;vEye=vec3(-(p.x+uPan.x),-(p.y+uPan.y),w);float wz=uLine>0.?max(w-uLineNudge,.05):w;gl_Position=vec4((p.x+uPan.x)*uScale/uAspect+uCompositionShift*w,(p.y+uPan.y)*uScale,(1.0125786-1.0062893/wz)*w,w);}`));
        gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define FISSURE_N ${fissureN}
uniform sampler2D uInkMask;uniform vec4 uInkBounds;uniform float uInkProgress,uRidge,uInspectionCut;
uniform mediump float uLine;uniform vec4 uColor;uniform float uSelected,uPick,uRegion,uCut,uChange,uWindowAction,uBurrs,uIsMarker,uMarkKind,uMarkAxis,uMarkReveal,uMaterial,uSurgical,uQuality;uniform vec3 uMarkCenter;uniform vec2 uMarkRange,uViewport;uniform mediump float uAction;uniform vec3 uFissure[FISSURE_N];uniform vec3 uCamPos;uniform float uFisVeil;uniform mediump float uSplitKind;uniform float uSplitPass;uniform vec4 uGroove;uniform vec3 uInner;varying mediump vec3 vNormal;varying vec3 vOriginal;varying vec3 vEye;varying mediump float vAO;varying mediump vec3 vObjN;varying float vSplit;varying float vIncT;
#ifdef GL_FRAGMENT_PRECISION_HIGH
float hsh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
#define NOISE 1.
#else
float hsh(vec3 p){return .5;}
#define NOISE 0.
#endif
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hsh(i),hsh(i+vec3(1.,0.,0.)),f.x),mix(hsh(i+vec3(0.,1.,0.)),hsh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(hsh(i+vec3(0.,0.,1.)),hsh(i+vec3(1.,0.,1.)),f.x),mix(hsh(i+vec3(0.,1.,1.)),hsh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
float fbm(vec3 p){float f=.5*vnoise(p)+.25*vnoise(p*2.03);f+=uQuality>.5?.125*vnoise(p*4.07):.0625;return f/.875;}
float ridge(vec3 p){return NOISE*(1.-abs(2.*vnoise(p)-1.));}
float fissureDist(vec3 p,out float t){float best=1e3;t=.5;for(int i=0;i<FISSURE_N-1;i++){vec3 a=uFissure[i],ab=uFissure[i+1]-a;float h=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-6),0.,1.);float d=distance(p,a+ab*h);if(d<best){best=d;t=(float(i)+h)/float(FISSURE_N-1);}}return best;}
void main(){if(uIsMarker>.5){if(uMarkReveal<=.001)discard;float t=0.;if(uMarkKind==1.)t=(atan(vOriginal.z-uMarkCenter.z,vOriginal.y-uMarkCenter.y)+3.14159265)/6.2831853;else if(uMarkKind==2.){float v=uMarkAxis==2.?vOriginal.z:uMarkAxis==0.?vOriginal.x:vOriginal.y;t=(v-uMarkRange.x)/max(.001,uMarkRange.y-uMarkRange.x);}else if(uMarkKind==3.)t=vIncT;if(t>uMarkReveal)discard;}float u=-.76*vOriginal.x+.65*vOriginal.z;
float d=-.65*vOriginal.x-.76*vOriginal.z;
if(uInspectionCut>.5&&vOriginal.x<-.83&&length(vec2((vOriginal.y+2.64)/.63,(vOriginal.z+1.39)/.93))<1.)discard;
vec2 q=vec2((u+.62)/.88,(vOriginal.y+2.54)/.87);
bool window=dot(q,q)<uWindowAction*uWindowAction&&d>2.4;
vec3 cq=(vOriginal-vec3(-1.51,-2.68,-.69))/vec3(.30,.22,.52);
vec2 dq=vec2((u+.58)/.72,(vOriginal.y+2.54)/.76),lq=vec2((u+.63)/.95,(vOriginal.y+2.49)/.9);
if((uCut==1.||uCut==4.)&&window)discard;
if(uCut==7.&&!window)discard;
if((uCut==4.||uCut==6.)&&dot(cq,cq)<uAction*uAction)discard;
if(uSplitKind>.5){vec2 splitPoint=uSplitKind<1.5?dq:lq;bool ins=dot(splitPoint,splitPoint)<1.;if(uSplitPass<1.5?ins:!ins)discard;}
if(uBurrs>0.&&d>2.5&&length(vec2(u+.07,vOriginal.y+1.88))<.15*uBurrs)discard;
float incT=clamp((-1.66-vOriginal.y)/1.66,0.,1.);float incU=.02-.14*sin(3.14159265*incT);
if(uCut==10.&&d>2.4&&abs(u-incU)<.07*uAction&&vOriginal.y> -3.32&&vOriginal.y< -1.66&&vOriginal.y> -1.66-1.66*uAction)discard;

float ridgeEdge=10.,fisE=10.,veil=0.;
if(uPick>.5){gl_FragColor=uColor;return;}if(uLine>0.){vec3 n=normalize(vNormal),V=normalize(vEye);float nv=abs(dot(n,V));vec3 c=uColor.rgb*(.82+.18*max(0.,dot(n,normalize(vec3(-.35,.55,1.)))))+vec3(.10)*pow(nv,30.);c=mix(uColor.rgb*.45,c,smoothstep(.12,.45,nv));if(uSelected>.5)c=mix(c,vec3(.66,1.,.62),.5);gl_FragColor=vec4(c,1.);return;}
vec3 n=normalize(vNormal),V=normalize(vEye);float nv=dot(n,V),ao=clamp(vAO,0.,1.),alpha=uColor.a,rim=pow(1.-abs(nv),2.);bool tissue=uMaterial>-.5&&uIsMarker<.5,arach=uMaterial>8.5&&uMaterial<9.5,slab=uMaterial>9.5&&uMaterial<10.5,skin=slab||uMaterial>12.5;
/* skin slab faces (rest pose): outer skin srad > .45, inner (subcutaneous) < -.45, cut walls between; wall vertex
   normals are tilted +-.34 toward/away from the shell centre at load, so srad runs from the epidermis (+.34) to the
   deep subcutaneous edge (-.34) across a wall. */
float srad=slab?dot(normalize(vObjN),normalize(vOriginal-vec3(0.,-.4,-.4))):1.;
float light=.30+.55*abs(dot(n,normalize(vec3(-.5,.7,1.))))+.12*abs(dot(n,normalize(vec3(.9,-.2,.3))));vec3 c=uColor.rgb*light;
if(tissue&&uSurgical<.5){if(skin&&srad<.45)c=uInner*light;c*=mix(1.,ao,.75);if(arach)alpha=clamp(alpha*(.55+.8*rim),0.,.85);}
if(tissue&&uSurgical>.5){
 bool cutBone=uMaterial<.5&&nv<0.&&!gl_FrontFacing&&(uCut==1.||uCut==4.||uCut==7.)&&abs(length(q)-1.)<.16;if(nv<0.)n=-n;nv=abs(nv);
 vec3 P=vOriginal,base=uColor.rgb;float shin=30.,specI=.2,wrap=.3,sss=0.;
 if(uMaterial<.5){base*=.88+.16*fbm(P*38.);shin=14.;specI=.05;wrap=.1;if(cutBone){
  vec3 rd=normalize(P-uCamPos);vec2 o=vec2((-.76*uCamPos.x+.65*uCamPos.z+.62)/.88,(uCamPos.y+2.54)/.87),d2=vec2((-.76*rd.x+.65*rd.z)/.88,rd.y/.87);float A=dot(d2,d2),B=dot(o,d2),Cq=dot(o,o)-uWindowAction*uWindowAction,disc=B*B-A*Cq,h=.1;
  if(disc>0.&&A>1e-6){float t1=(-B+sqrt(disc))/A,tp=distance(P,uCamPos);if(t1<tp)h=(tp-t1)*abs(dot(rd,normalize(vObjN)));}
  bool outerT=dot(vObjN,P-vec3(0.,.3,.6))>0.;float dip=smoothstep(.025,.05,h)*(1.-smoothstep(.13,.17,h));
  vec3 cort=vec3(.86,.82,.74)*(.92+.1*vnoise(P*60.)),dipl=vec3(.74,.53,.47)*(.78+.3*vnoise(P*80.))-.12*smoothstep(.6,.9,vnoise(P*140.));
  base=mix(cort,dipl,dip*(outerT?.85:1.));specI=.06;shin=20.;wrap=.3;sss=.1*dip;}}
 else if(uMaterial<1.5){float m=fbm(P*9.);base*=.91+.13*m;float v=smoothstep(.975,.995,ridge(P*3.+m*1.2))*.12+smoothstep(.985,.997,ridge(P*8.+3.1))*.06;base=mix(base,vec3(.66,.24,.25),v*mix(.6,1.,ao));shin=70.;specI=.42;wrap=.55;sss=.45;}
 else if(uMaterial<2.5){base*=.74+.42*vnoise(vec3(P.x*70.,P.y*3.5,P.z*70.));shin=36.;specI=.28;wrap=.45;sss=.35;}
 else if(uMaterial<3.5){base*=.88+.16*vnoise(vec3(P.x*55.,P.y*6.,P.z*55.));shin=95.;specI=.55;wrap=.35;}
 else if(uMaterial<4.5){float l=fbm(P*9.);base*=.92+.1*smoothstep(.25,.75,l)-.05*smoothstep(.95,.995,ridge(P*9.+l));shin=60.;specI=.3;wrap=.65;sss=.4;}
 else if(uMaterial<5.5){base*=.94+.08*vnoise(P*30.);shin=90.;specI=.55;wrap=.35;sss=.3;}
 else if(uMaterial<6.5){base*=.9+.12*vnoise(P*48.);shin=55.;specI=.32;wrap=.45;sss=.15;}
 else if(uMaterial<7.5){float m=fbm(P*5.);base*=.94+.06*m+.05*vnoise(vec3(P.x*30.,P.y*90.,P.z*30.));base=mix(base,vec3(.64,.67,.74),.22*smoothstep(.35,.75,fbm(P*2.3+3.)));shin=150.;specI=.24;wrap=.35;sss=.1;}
 else if(uMaterial<8.5){base*=.9+.12*vnoise(P*26.);shin=110.;specI=.6;wrap=.3;sss=.2;}
 else if(uMaterial<9.5){shin=130.;specI=.75;wrap=.6;}
 else if(skin){
  /* skin: mottled warm epidermis with fine pores and a faint sheen; cut edge = pink-white dermis over lobulated
     yellow subcutaneous fat with a thin bloody line at the epidermis; inner face = subcutaneous fat */
  if(srad>.45){float m=fbm(P*3.5);base*=.96+.08*m;base=mix(base,base*vec3(1.04,.93,.92),.24*smoothstep(.45,.8,fbm(P*2.3+5.)));base*=1.-.025*NOISE*smoothstep(.68,.9,vnoise(P*60.));shin=16.;specI=.09;wrap=.57;sss=.6;}
  else if(srad>-.45){float f=clamp(.5-srad*1.47,0.,1.);vec3 derm=vec3(.9,.72,.67)*(.93+.1*vnoise(P*120.)),fat=uInner*(.86+.2*fbm(P*45.));base=mix(derm,fat,smoothstep(.5,.62,f));base=mix(base,vec3(.52,.12,.1),.55*(1.-smoothstep(.02,.1,f)));shin=80.;specI=.4;wrap=.5;sss=.35;}
  else{base=uInner*(.86+.2*fbm(P*40.));shin=70.;specI=.35;wrap=.6;sss=.4;}}
 else if(uMaterial<11.5){
  /* galea: glistening white-grey aponeurosis with fibres running front to back and faint small vessels */
  float fib=vnoise(vec3(P.x*55.,P.y*55.,P.z*7.));base*=.9+.12*fib+.04*vnoise(P*30.);base=mix(base,vec3(.7,.42,.42),.1*smoothstep(.986,.998,ridge(P*6.+fib)));shin=140.;specI=.65;wrap=.35;sss=.12;}
 else{
  /* pericranium: thin translucent bluish-white membrane over the outer table (bone tone shows through), fine vessels */
  float m=fbm(P*12.);vec3 bone=vec3(.86,.8,.7)*(.9+.1*m);base=mix(bone,base,.5+.25*smoothstep(.3,.8,fbm(P*3.5+2.)));base=mix(base,vec3(.72,.4,.42),.12*smoothstep(.985,.997,ridge(P*7.+m)));shin=110.;specI=.5;wrap=.4;sss=.15;}
 vec3 alb=base*base,L1=normalize(vec3(-.35,.55,1.));float n1=dot(n,L1),dAO=mix(1.,ao,.75);
 float d1=max(0.,(n1+wrap)/(1.+wrap)),d2=max(0.,(nv+wrap)/(1.+wrap));
 vec3 col=alb*(.50*d1+.36*d2)*dAO;
 col+=sss*alb*vec3(1.,.32,.22)*max(0.,(n1+.9)/1.9-max(0.,n1))*.9*dAO;
 col+=alb*mix(vec3(.07,.06,.06),vec3(.17,.17,.19),.5+.5*n.y)*ao;
 float F=.04+.96*pow(1.-nv,5.),s1=pow(max(0.,dot(n,normalize(L1+V))),shin),s2=pow(nv,shin*2.);
 col+=vec3(1.,.97,.93)*specI*(s1*.9+s2*.7)*(1.+2.*F)*mix(1.,ao,.8);
 vec2 sc=(gl_FragCoord.xy/uViewport-.5)*vec2(uViewport.x/uViewport.y,1.);
 col*=.8*mix(1.1,.66,smoothstep(.15,.9,length(sc)));
 col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
 c=sqrt(clamp(col,0.,1.));light=clamp(dot(c,vec3(.33)),0.,1.);
 if(arach)alpha=clamp(alpha*(.55+1.3*pow(1.-nv,2.))+specI*(s1+s2)*.5,0.,.92);
}
if(arach&&veil>0.){c=mix(c,vec3(.92,.94,.95),.4*veil);alpha=max(alpha,.62*veil);}if(arach&&fisE<.03){float e=1.-fisE/.03;c=mix(c,vec3(.93,.95,.95),.45*e);alpha=max(alpha,.75*e);}
float edge=uRidge>0.?abs(ridgeEdge):10.;if(uCut==1.||uCut==4.)edge=min(edge,abs(length(q)-uWindowAction));if(uCut==3.)edge=abs(length(dq)-uAction);if(uCut==5.)edge=abs(length(lq)-uAction);if(uCut==4.||uCut==6.)edge=min(edge,abs(length(cq)-uAction));if(uSplitKind==1.)edge=min(edge,abs(length(dq)-1.));if(uSplitKind==2.)edge=min(edge,abs(length(lq)-1.));if(uSplitKind>2.5)edge=min(edge,abs(vSplit)*.6);if(edge<.025)c*=uSurgical>.5?.72:.55;
/* dural C-cut drawn in along the rim before the leaf folds: uGroove = (revealed share, start angle, arc, 1 circle | 2 ellipse) */
float grooveT=-1.;if(uGroove.z>0.){vec2 g=uGroove.w<1.5?dq:lq;float gr=abs(length(g)-1.),gt=mod(atan(g.y,g.x)-uGroove.y,6.2831853)/uGroove.z;grooveT=gt;if(gt<uGroove.x&&gr<.035)c=mix(c,vec3(.3,.05,.05),.8*(1.-smoothstep(.012,.035,gr)));}
float region=0.,hs=0.,od=10.;
if(uChange==1.&&d>2.4){float r=length(q);region=1.-smoothstep(1.12,1.2,r);hs=.65;od=abs(r-1.)*1.6;}
if(uChange==2.){float r=length(cq);region=1.-smoothstep(1.55,1.7,r);hs=.85;od=abs(r-uAction)*.55;}
if(uChange==3.){float r=length(dq);region=1.-smoothstep(1.12,1.2,r);hs=.65;od=abs(r-uAction)*1.08;}
if(uChange==4.){float r=length(lq);region=1.-smoothstep(1.15,1.25,r);hs=.65;od=abs(r-uAction)*.45;}
/* while the dural C-cut is drawn (uGroove arc > 0) the amber outline of the opening follows it: only the cut part */
if(uGroove.z>0.&&(uChange==3.||uChange==4.)&&grooveT>=uGroove.x)od=10.;
if(uChange==5.){region=1.;hs=.35;}
if(uChange==7.&&d>2.5){float r=length(vec2(u+.07,vOriginal.y+1.88));region=1.-smoothstep(.16,.22,r);hs=.8;od=abs(r-.15);}

float highlight=region*(hs*(.22+.78*rim)+.75*(1.-smoothstep(.012,.04,od)));
c=mix(c,vec3(1.,.65,.17)*(.6+.4*light),clamp(highlight,0.,.9));if(arach)alpha=max(alpha,.8*highlight);
if(uInkProgress>0.&&d>2.4){
  vec2 uv=(vec2(u,vOriginal.y)-uInkBounds.xy)/uInkBounds.zw;
  vec4 ink=texture2D(uInkMask,uv);
  float outer=smoothstep(.18,.55,dot(vObjN, normalize(vOriginal - vec3(0., -.4, -.4))));
  c=mix(c,vec3(.052,.041,.038),ink.a*outer*step(ink.r,uInkProgress));
}
if(uSelected>.5)c=mix(c,vec3(.66,1.,.62),.50);if(uIsMarker>.5)c=mix(c,uColor.rgb,.8);gl_FragColor=vec4(c,alpha);}`));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        ['TumorScale', 'TumorCenter', 'Retraction', 'InspectionCut', 'InkMask', 'InkBounds', 'InkProgress', 'View', 'Gravity', 'Distance', 'Aspect', 'Scale', 'CompositionShift', 'Pan', 'Color', 'Selected', 'Pick', 'Region', 'Target', 'Cut', 'Ridge', 'Motion', 'Action', 'Offset', 'Change', 'WindowAction', 'FlapAngle', 'Side', 'Burrs', 'IsMarker', 'Line', 'LinePx', 'LineNudge', 'MarkKind', 'MarkAxis', 'MarkReveal', 'MarkCenter', 'MarkRange', 'Material', 'Surgical', 'Quality', 'Viewport', 'Fissure', 'FlapAxis', 'FlapPivot', 'CamPos', 'FisVeil', 'CurlOn', 'CurlIA', 'CurlPivot', 'CurlAxis', 'CurlAway', 'CurlLift', 'CurlP', 'CurlRow', 'DrapeW', 'DrapeP', 'Drape', 'PartOn', 'Part', 'Inc', 'IncReveal', 'SplitKind', 'SplitPlane', 'SplitInc', 'SplitPass', 'Groove', 'Inner'].forEach(n => uniforms[n] = gl.getUniformLocation(program, 'u' + n));
        gl.uniform1i(uniforms.InkMask, 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.activeTexture(gl.TEXTURE0);
            let vertexCount = 0;
        meshes.forEach((m, i) => { m.index = i; m.hidden = false; m.first = vertexCount; vertexCount += m.count; m.rgb = m.color.match(/\w\w/g).map(x => parseInt(x, 16) / 255); m.innerRgb = m.innerColor ? hexRgb(m.innerColor) : null; m.surgicalTint = /^EXT-brow/.test(m.id) ? m.rgb : /^ILL-sulcal-backing/.test(m.id) ? surgicalRgb.brain.map(x => x * .62) : surgicalLayerTints[baseId(m)] ? hexRgb(surgicalLayerTints[baseId(m)]) : null; });
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertexCount * 24, gl.STATIC_DRAW);
        meshes.filter(m => !m.contextOnly).forEach(ensureGeometry);
        for (const [name, start] of [['aPosition', 0], ['aNormal', 12]]) {
            const loc = gl.getAttribLocation(program, name);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 24, start);
        }
        available = true;
        window.guideQA = {
            activate, setMode, setTab, setProcedureSide, setSurgeonView, stateProgress, visible, deformation,
            surgicalState, pointRetained, movePoint,
            getSteps: () => steps, getMeshes: () => meshes,
            getCamera: () => ({ q:[...viewQ], pan:[...pan], distance, zoom:viewZoom, frame:camFrame }),
            getState: () => ({ stage, mode, contextSide, procedure, opening, beforeCurrent, palette })
        };
        $('#loading').hidden = true;
        render();
    }
    let pickTarget = null, fissureN = 12;
    function fissureUniform(m) { if (m.fissureCache?.n !== fissureN) {
        // Resample the record's fissure polyline to fissureN points at equal arc length.
        const pts = m.fissureLine, lens = [0];
        for (let i = 1; i < pts.length; i++)
            lens.push(lens[i - 1] + Math.hypot(...pts[i].map((x, j) => x - pts[i - 1][j])));
        const total = lens[lens.length - 1] || 1, out = [];
        for (let k = 0, i = 1; k < fissureN; k++) {
            const d = total * k / (fissureN - 1);
            while (i < pts.length - 1 && lens[i] < d)
                i++;
            const f = Math.max(0, Math.min(1, (d - lens[i - 1]) / ((lens[i] - lens[i - 1]) || 1)));
            out.push(pts[i - 1].map((x, j) => x + (pts[i][j] - x) * f));
        }
        m.fissureCache = { n: fissureN, points: out };
    } return m.fissureCache.points.flatMap(canonicalPoint); }
    function preparePickTarget(w, h) { if (pickTarget && pickTarget.w === w && pickTarget.h === h)
        return; if (pickTarget) {
        gl.deleteFramebuffer(pickTarget.fbo);
        gl.deleteTexture(pickTarget.texture);
        gl.deleteRenderbuffer(pickTarget.depth);
    } const fbo = gl.createFramebuffer(), texture = gl.createTexture(), depth = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('Selection buffer is unavailable'); pickTarget = { fbo, texture, depth, w, h }; gl.bindTexture(gl.TEXTURE_2D, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); }
    // Deformation uniforms (see the vertex shader): curl / peel, incision parting and two-pass regions.
    function setCurlUniforms(cs) { gl.uniform1f(uniforms.CurlOn, cs ? 1 : 0); if (!cs)
        return; const mo = cs.mo; gl.uniform3fv(uniforms.CurlPivot, mo.pivot); gl.uniform3fv(uniforms.CurlAxis, mo.axis); gl.uniform3fv(uniforms.CurlAway, mo.away); gl.uniform3fv(uniforms.CurlLift, mo.lift); gl.uniform4f(uniforms.CurlP, mo.R, cs.T, cs.dh, mo.prof.a0); gl.uniform1f(uniforms.CurlIA, mo.prof.ia); gl.uniform1fv(uniforms.CurlRow, cs.row); const dr = cs.wD > 0 && mo.drape; gl.uniform1f(uniforms.DrapeW, dr ? cs.wD : 0); if (dr) {
        gl.uniform4f(uniforms.DrapeP, dr.a0, dr.ia, dr.ie, dr.RT);
        gl.uniform1fv(uniforms.Drape, dr.tab);
    } }
    function setPartUniforms(pt, sp) { gl.uniform1f(uniforms.PartOn, pt ? 1 : 0); const inc = pt?.inc || (sp?.kind === 3 ? sp.inc : null); if (inc)
        gl.uniform3fv(uniforms.Inc, inc.flat); if (pt)
        gl.uniform4f(uniforms.Part, pt.reveal, pt.gap, pt.sign, PART_FALLOFF); }
    // pass 0: none; 1: stationary (discard inside the region); 2: moving part (discard outside).
    function setSplitUniforms(sp, pass) { gl.uniform1f(uniforms.SplitKind, sp && pass ? sp.kind : 0); gl.uniform1f(uniforms.SplitPass, pass); if (sp?.kind === 3) {
        gl.uniform2f(uniforms.SplitInc, sp.inc.sign, sp.margin);
        gl.uniform4fv(uniforms.SplitPlane, sp.plane || [0, 0, 0, -1e4]);
    } }
    function boneFlapTravel(state) {
        if (beforeCurrent || state.cut !== 1 && state.cut !== 4 || !steps[stage].changes.includes('bone'))
            return null;
        const progress = stateProgress('bone');
        if (progress >= 1)
            return null;
        // Lift from the inferior edge first, then carry the freed piece laterally.
        const lift = Math.min(1, progress / .38);
        const carry = Math.max(0, (progress - .38) / .62);
        const ease = t => t * t * (3 - 2 * t);
        return {
            angle: sideSign() * .16 * ease(Math.max(0,(progress-.22)/.78)),
            offset: [-sideSign() * (.42*ease(lift)+2.1*ease(carry)), 1.6*ease(carry), -.48*ease(lift)-2.3*ease(carry)]
        };
    }
    // Largest drawable size (an oversized layout, e.g. a very wide page, must not break the selection buffer).
    let drawLimitCache = 0;
    function drawLimit() { if (!drawLimitCache) {
        const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
        drawLimitCache = Math.max(256, Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096, vp ? Math.min(vp[0], vp[1]) : 4096));
    } return drawLimitCache; }
    function skinInkPath() {
        return Array.from({length:24}, (_,i) => {
            const t = i/23;
            return [.02 - .14 * Math.sin(Math.PI * t), -1.66 - 1.66 * t];
        });
    }
    // parted edges, reflected flap and closure through the existing mesh transforms.
    const skinInkMasks = new Map();
    function skinInkTexture(points) {
        const size = 512, radius = .065, padding = .12;
        const left = Math.min(...points.map(([x]) => x)) - padding;
        const bottom = Math.min(...points.map(([, y]) => y)) - padding;
        const width = Math.max(...points.map(([x]) => x)) + padding - left;
        const height = Math.max(...points.map(([, y]) => y)) + padding - bottom;
        const pixels = new Uint8Array(size * size * 4);
        const u = x => (x - left) / width * size;
        const v = y => (y - bottom) / height * size;
        const clampPixel = n => Math.min(size - 1, Math.max(0, Math.floor(n)));
        for (let i = 1; i < points.length; i++) {
            const [ax, ay] = points[i - 1], [bx, by] = points[i];
            const dx = bx - ax, dy = by - ay, lengthSquared = dx * dx + dy * dy;
            for (let py = clampPixel(v(Math.min(ay, by) - radius)); py <= clampPixel(v(Math.max(ay, by) + radius)); py++) {
                for (let px = clampPixel(u(Math.min(ax, bx) - radius)); px <= clampPixel(u(Math.max(ax, bx) + radius)); px++) {
                    const x = left + (px + .5) * width / size - ax;
                    const y = bottom + (py + .5) * height / size - ay;
                    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (lengthSquared || 1)));
                    const alpha = Math.round(255 * Math.max(0, Math.min(1, (radius - Math.hypot(x - dx * t, y - dy * t)) / .02)));
                    const index = 4 * (py * size + px);
                    if (alpha <= pixels[index + 3]) continue;
                    pixels[index] = Math.round(255 * (i - 1 + t) / (points.length - 1));
                    pixels[index + 3] = alpha;
                }
            }
        }
        const texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.activeTexture(gl.TEXTURE0);
        return { texture, bounds: [left, bottom, width, height] };
    }

    function prepareSkinInk(picking) {
        if (picking || !procedure) return 0;
        const marking = steps.findIndex(step => step.id === 'prepare');
        if (marking < 0 || stage < marking || stage === marking && beforeCurrent) return 0;
        const progress = stage === marking ? opening : 1;
        if (progress <= 0) return 0;
        const key = operativeSide();
        if (!skinInkMasks.has(key)) {
            const points = skinInkPath();
            if (!points?.length) return 0;
            skinInkMasks.set(key, skinInkTexture(points));
        }
        const { texture, bounds } = skinInkMasks.get(key);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform4fv(uniforms.InkBounds, bounds);
        return progress;
    }

    function draw(picking = false) {
        if (!available)
            return;
        updateGlide();
        updatePose();
        if (!picking) drawScope();
        const ratio = picking ? 1 : Math.min(devicePixelRatio || 1, 1.5), maxDim = drawLimit(), w = Math.max(1, Math.min(maxDim, Math.round(host.clientWidth * ratio))), h = Math.max(1, Math.min(maxDim, Math.round(host.clientHeight * ratio)));
        if (!picking && (canvas.width !== w || canvas.height !== h)) {
            canvas.width = w;
            canvas.height = h;
        }
        aspect = w / h;
        drawScene(picking, w, h);
        if (!picking) {
            updateStepLabels();
            updateGizmo();
            syncPoseControls();
        }
    }
    function drawScene(picking, w, h) {
        const basis = viewBasis(), passDistance = distance, passZoom = viewZoom, passPan = pan;
        if (picking)
            preparePickTarget(w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, picking ? pickTarget.fbo : null);
        gl.viewport(0, 0, w, h);
        gl.clearColor(picking ? 0 : .058, picking ? 0 : .093, picking ? 0 : .12, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.DITHER);
        gl.uniformMatrix3fv(uniforms.View, false, mT(basis.M)); // GLSL mat3 is column-major
        gl.uniform3fv(uniforms.Gravity, gravityInModel());
        gl.uniform1f(uniforms.Distance, passDistance);
        gl.uniform1f(uniforms.Aspect, w / h);
        gl.uniform1f(uniforms.CompositionShift, scopeCompositionShift());

        gl.uniform1f(uniforms.Scale, scale * passZoom); gl.uniform1f(uniforms.LinePx, 2 * LINE_MIN_HALF_PX / (scale * passZoom * h)); gl.uniform1f(uniforms.LineNudge, LINE_NUDGE);
        // Scale by w in the vertex shader so the offset is uniform after perspective division.
        gl.uniform2fv(uniforms.Pan, passPan);
        gl.uniform3fv(uniforms.Target, basis.target);
        gl.uniform1f(uniforms.Pick, picking ? 1 : 0);
        gl.uniform1f(uniforms.Surgical, palette === 'surgical' ? 1 : 0);
        gl.uniform1f(uniforms.Quality, isMobile ? 0 : 1);
        gl.uniform2f(uniforms.Viewport, w, h);
        gl.uniform3fv(uniforms.CamPos, cameraPosition(basis, passPan, passDistance));
        // Opaque meshes first; translucent ones afterwards, back to front, without depth writes. In the picking
        // pass translucent meshes are drawn after the opaque ones with the depth test, so a click identifies the
        // nearest surface; the arachnoid veil is left out (pickThrough) so clicks reach the cortex and vessels.
        const hidden = hiddenByClearance();
        const visibleList = meshes.filter(m => baseVisible(m) && !hidden.has(m.id)), opaque = visibleList.filter(m => opacity(m) >= 1), depth = m => mApply(basis.M, vSub(movePoint(m, m.anchor), basis.target))[2];
        const translucent = visibleList.filter(m => opacity(m) < 1 && opacity(m) > 0 && !(picking && m.group === 'arachnoid')).map(m => [depth(m), m]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
        const list = [...opaque, ...translucent];
        gl.disable(gl.BLEND);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.uniform1f(uniforms.InkProgress, 0);
        gl.uniform1f(uniforms.TumorScale, 0);
        gl.uniform1f(uniforms.Retraction, 0);
        gl.uniform1f(uniforms.InspectionCut, 0);
        gl.uniform1f(uniforms.Ridge, -1);
        drawProps(picking); // schematic head holder and table (room views only); restores the anatomy buffer
        const inkProgress = prepareSkinInk(picking);
        for (const m of list) {
            ensureGeometry(m);
            const flat = m.marker || m.instrument || !(m.group in materialIds), see = !picking && opacity(m) < 1;
            // The illustrative sulcal backing gets a darker, recessed cortex tone in the Surgical palette too.
            let rgb = palette === 'surgical' && !flat ? (m.surgicalTint || surgicalRgb[m.group]) : m.rgb;
            gl.uniform1f(uniforms.InkProgress, m.group === 'skin' && onOperativeSide(m) ? inkProgress : 0);
            if (see) {
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            }
            gl.uniform1f(uniforms.Material, flat ? -1 : m.externalSurface ? 13 : materialIds[m.group]);
            if (picking) {
                const id = m.index + 1;
                rgb = [(id & 255) / 255, ((id >> 8) & 255) / 255, ((id >> 16) & 255) / 255];
            }
            const state = surgicalState(m);
            gl.uniform1f(uniforms.Retraction, relaxation(m));
            gl.uniform1f(uniforms.InspectionCut, inspectionCut(m) ? 1 : 0);
            gl.uniform1f(uniforms.TumorScale, m.pathology ? state.motion || 1 : 0);
            if (m.pathology) gl.uniform3fv(uniforms.TumorCenter, m.anchor);
            gl.uniform1f(uniforms.Side, sideSign());
            gl.uniform1f(uniforms.Burrs, state.burrAction);
            gl.uniform1f(uniforms.IsMarker, m.marker ? 1 : 0); gl.uniform1f(uniforms.Line, (m.marker || m.instrument) ? (m.markerRadius || .035) : 0);
            const incMark = m.marker ? incisionMarker(m) : null;
            gl.uniform1f(uniforms.MarkKind, incMark ? 3 : m.markerKind || 0);
            gl.uniform1f(uniforms.MarkAxis, m.markerAxis || 1);
            gl.uniform1f(uniforms.MarkReveal, m.marker ? markReveal(m) : 1);
            gl.uniform3fv(uniforms.MarkCenter, canonicalPoint(m.markerCenter || [0, 0, 0]));
            gl.uniform2fv(uniforms.MarkRange, m.markerRange || [0, 1]);
            gl.uniform1f(uniforms.WindowAction, state.windowAction);
            gl.uniform1f(uniforms.Change, changeKind(m));
            gl.uniform3fv(uniforms.Offset, meshOffset(m));
            gl.uniform1f(uniforms.Cut, state.cut);
            gl.uniform1f(uniforms.Ridge, -1);
            gl.uniform1f(uniforms.Motion, state.motion);
            gl.uniform1f(uniforms.Action, state.action);
            gl.depthMask(!see);
            gl.uniform4fv(uniforms.Color, [...rgb, picking ? 1 : opacity(m)]);
            gl.uniform1f(uniforms.Selected, m.index === selected ? 1 : 0);
            gl.uniform1f(uniforms.Region, procedure && m.name === steps[stage].focus ? 1 : 0);
            gl.uniform1f(uniforms.FlapAngle, 0);
            gl.uniform3fv(uniforms.Inner, m.innerRgb || m.rgb);
            const def = deformation(m);
            setPartUniforms(def?.part || null, def?.split || null);
            gl.uniform1f(uniforms.IncReveal, incMark ? 1 : 0);
            if (incMark)
                gl.uniform3fv(uniforms.Inc, incMark.flat);
            gl.uniform4fv(uniforms.Groove, def?.groove || [0, 0, 0, 1]);
            gl.uniform1f(uniforms.FisVeil, m.group === 'arachnoid' && m.fissureLine?.length > 1 ? 1 : 0);
            if (m.group === 'arachnoid' && m.fissureLine?.length > 1 && state.cut !== 8)
                gl.uniform3fv(uniforms.Fissure, fissureUniform(m));
            if (state.keep) {
                gl.uniform3fv(uniforms.MarkCenter, canonicalPoint(state.keep.center));
                gl.uniform2fv(uniforms.MarkRange, [state.keep.radius, 0]);
            }
            if (def?.split && (def.curl || def.leafCut)) {
                // Two passes with complementary rest-pose regions: the stationary tissue, then the moving part
                // (curled), so the cut edge is exact in both.
                setSplitUniforms(def.split, 1);
                setCurlUniforms(null);
                gl.drawArrays(gl.TRIANGLES, m.first, m.count);
                setSplitUniforms(def.split, 2);
                setCurlUniforms(def.curl);
                if (def.leafCut) gl.uniform1f(uniforms.Cut, 0);
                gl.drawArrays(gl.TRIANGLES, m.first, m.count);
                gl.uniform1f(uniforms.Cut, state.cut);
                gl.uniform1f(uniforms.Ridge, -1);
            }
            else {
                setSplitUniforms(null, 0);
                setCurlUniforms(def?.curl || null);
                gl.drawArrays(gl.TRIANGLES, m.first, m.count);
            }
            const flap = boneFlapTravel(state);
            if (flap) {
                setSplitUniforms(null, 0);
                setCurlUniforms(null);
                setPartUniforms(null, null);
                gl.uniform1f(uniforms.Cut, 7);
                gl.uniform1f(uniforms.FlapAngle, flap.angle);
                gl.uniform3fv(uniforms.FlapAxis, [0, 0, 1]);
                gl.uniform3fv(uniforms.FlapPivot, [-2.18 * sideSign(), -2.54, -3.42]);
                gl.uniform3fv(uniforms.Offset, flap.offset);
                gl.uniform1f(uniforms.Change, 0);
                gl.drawArrays(gl.TRIANGLES, m.first, m.count);
            }
        }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
    }
    function render(refreshPicking = true) { if (interactionActive)
        pickDirty = false;
    else if (refreshPicking)
        pickDirty = true; if (scheduled)
        return; scheduled = true; requestAnimationFrame(now => { scheduled = false; poseClock = now; if (mode === '3d') {
        if (pickDirty) { pickDirty = false; draw(true); cacheLabelVisibility(); }
        draw();
    } }); }
    // Pterional PR #1 trackball, pan, pinch, twist and keyboard gestures.
    const pointers = new Map();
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

    bindCameraGestures(canvas, pointers, {
        ready: () => true,
        prepare: () => stopGlide(false),
        beginMotion: stopGlide,
        interact: markInteraction,
        rotate: rotateByDrag,
        roll: rollView,
        zoom: zoomBy,
        pan: (dx, dy) => moveCameraPan(pan, dx, dy, distance, viewZoom, host.clientHeight),
        height: () => host.clientHeight,
        rollCenter: () => project(anatomyCenter),
        pick: event => {
            if (!available) return;
            draw(true);
            cacheLabelVisibility();
            const rect = canvas.getBoundingClientRect();
            select(pickIdAt(event.clientX - rect.left, event.clientY - rect.top));
            render();
        },
        reset: () => $('#resetView').click(),
        clear: clearSelection,
        refreshPicking: true
    });

    scopeLens.addEventListener('click', identifyScope);
    scopeLens.addEventListener('keydown', event => {
        if (event.key === 'Escape') clearScopeSelection();
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); available = false; $('#noGL').hidden = false; });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    new ResizeObserver(() => { updateMobilePanelHeight(); render(); }).observe(host);
    meshes.push(...window.buildRetrosigmoidAnatomy(nativeAtlas, tubeInto));
    manifest.structures = meshes.map(({data, ...m}) => m);
    manifest.illustrations = meshes.filter(m => m.id.startsWith('rs-')).length;
    rebuild();
    applyRecommendedView();
    $('#anatomy-loading')?.remove();
    requestAnimationFrame(() => { try {
        initGL();
    }
    catch (error) {
        $('#loading').hidden = true;
        $('#noGL').hidden = false;
        $('#noGL').textContent = 'The 3D renderer could not start: ' + error.message + '. The paper library and reading sequence remain available.';
        console.error(error);
    } });
})().catch(error => {
    document.body.textContent = 'Unable to load anatomy: ' + error.message;
});
