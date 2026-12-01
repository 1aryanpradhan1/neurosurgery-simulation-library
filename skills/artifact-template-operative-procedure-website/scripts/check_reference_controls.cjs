// Run from the library root with Node.js or JavaScriptCore.
const log = typeof print === 'function' ? print : console.log;
const html = typeof readFile === 'function' ? readFile('pterional-guide.html')
    : require('node:fs').readFileSync('pterional-guide.html', 'utf8');
const application = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), match => match[1])
    .find(script => script.includes('function bindCameraGestures'));
if (!application) throw Error('Reference application script not found');
new Function(application);

function section(start, end) {
    const first = application.indexOf(start);
    const last = application.indexOf(end, first + start.length);
    if (first < 0 || last < 0) throw Error('Missing reference section: ' + start);
    return application.slice(first, last);
}

const check = new Function(`
    function assert(condition, message) {
        if (!condition) throw Error(message);
    }
    function surface() {
        return {
            handlers: {},
            clientHeight: 240,
            getBoundingClientRect: () => ({left:0, top:0, width:240, height:240}),
            addEventListener(name, handler) { this.handlers[name] = handler; },
            setPointerCapture() {},
            setAttribute() {},
        };
    }
    const canvas = surface(), lens = surface(), window = surface(), pointers = new Map();
    const panel = {querySelector: () => lens};
    const $ = selector => selector === '#scopeView canvas' ? lens : panel;
    const host = {clientHeight:240}, anatomyCenter = [0,0,0], scale = 2.05;
    const config = {fissure:'yes'}, steps = [{id:'cistern'}, {id:'dura'}];
    const limitedCorridorScope = {target:[-1,-1,1], yaw:1, pitch:.2, distance:5};
    const scopeViews = {cistern:limitedCorridorScope, dura:{...limitedCorridorScope, yaw:1.2}};
    let stage = 0, mainMotion = 0;
    const pan = [0,0], distance = 9, viewZoom = 1, available = true;
    const rotateByDrag = () => { mainMotion++; }, rollView = rotateByDrag, zoomBy = rotateByDrag;
    const stopGlide = () => {}, markInteraction = () => {}, clearSelection = () => {};
    const project = () => [120,120], sideSign = () => 1, showScopeView = () => true;
    const render = () => {};
` + section('    function qMul(', '    function matQ(') +
    section('    function trackballRotation(', '    function rotateByDrag(') +
    section('    function rolledRotation(', '    function rollView(') +
    section('    function cameraZoom(', '    function zoomBy(') +
    section('    let scopeCamera = null;', '    function bindVertexBuffer(') +
    section('    const wrapAngle =', "    canvas.addEventListener('webglcontextlost'") + `
    const orientation = () => JSON.stringify(scopePass().M);
    const initial = orientation();
    function pointer(x, y, modifiers) {
        return {button:0, buttons:1, pointerId:1, clientX:x, clientY:y, ...modifiers};
    }
    function drag(target, modifiers) {
        target.onpointerdown(pointer(150,120,modifiers));
        target.onpointermove(pointer(180,150,modifiers));
        target.onpointerup(pointer(180,150,modifiers));
    }
    drag(lens);
    const afterDrag = orientation();
    assert(afterDrag !== initial, 'Microscope orbit failed');
    drag(lens, {altKey:true});
    assert(orientation() !== afterDrag, 'Microscope roll failed');
    drag(lens, {shiftKey:true});
    assert(scopePass().pan.some(Boolean), 'Microscope pan failed');
    lens.handlers.wheel({deltaY:-120, deltaMode:0, preventDefault(){}});
    assert(scopePass().zoom > 1.5, 'Microscope zoom failed');
    assert(!mainMotion && !pan.some(Boolean), 'Microscope interaction moved the main camera');
    lens.onkeydown({key:'Home', preventDefault(){}});
    assert(orientation() === initial && scopePass().zoom === 1.5 && !scopePass().pan.some(Boolean),
        'Microscope reset failed');
    drag(lens);
    stage = 1;
    scopePass();
    stage = 0;
    assert(orientation() === initial, 'Microscope step preset failed');
    drag(canvas);
    assert(mainMotion === 1 && orientation() === initial, 'Main orbit moved the microscope camera');
`);
check();
log('Reference syntax and isolated microscope orbit, roll, pan, zoom, reset and step presets passed.');
