// Enhanced operative-microscope illustration with animated instruments,
// Warner-style callout leader lines, and unobstructed deep microsurgical views.
window.createRetrosigmoidScope = canvas => {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const views = {
        dura: ['Dural opening', 'shallow'],
        tackup: ['Dural edge & tack-up', 'shallow'],
        csf: ['Cerebellomedullary cistern', 'inferior'],
        corridor: ['Cerebellopontine angle', 'cisternal'],
        tuebingen: ['Posterior petrous surface', 'meatal'],
        iac: ['Posterior internal auditory canal', 'meatal'],
        'meatal-tumor': ['Canal & intrameatal tumor', 'meatal'],
        'lower-nerves': ['Lower cranial nerves (CN IX–XI)', 'inferior'],
        debulk: ['Cisternal tumor debulking', 'cisternal'],
        nerves: ['CN VII / CN VIII dissection', 'cisternal'],
        resection: ['Porus & IAC endoscopic check', 'meatal'],
        'petrous-seal': ['Petrous air-cell seal', 'meatal'],
        hemostasis: ['Resection bed & CN VII stim', 'cisternal'],
        'dura-close': ['Watertight dural repair', 'shallow']
    };
    const palette = {
        dura: ['#f6cbb6', '#ba7464', '#5b2e29'],
        leaf: ['#eab49a', '#b36654', '#4e2722'],
        bone: ['#f8e0b8', '#b8906b', '#604331'],
        cerebellum: ['#ef9f96', '#ac5550', '#4d1f22'],
        tumor: ['#ffd6a5', '#c17d60', '#6d3832'],
        bed: ['#7b3c35', '#441c20', '#1d0e13'],
        moisture: ['#8e4842', '#4c1e25', '#210e13'],
        nerve: ['#fff3c8', '#d7ab6a', '#7c5335'],
        muscle: ['#e29d90', '#a25648', '#5e2c29'],
        vein: ['#9b6d85', '#5a3a4f', '#311a27']
    };
    const dotColors = {
        nerve: '#f7d979', artery: '#ef6760', vein: '#8e86d6',
        tumor: '#f0b174', bone: '#e6d3b3', dura: '#c9d7db',
        seal: '#e8d7aa', cerebellum: '#e59a92'
    };

    const grain = document.createElement('canvas');
    grain.width = grain.height = size;
    const noise = grain.getContext('2d');
    const pixels = noise.createImageData(size, size);
    let seed = 9013;
    for (let k = 0; k < pixels.data.length; k += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = seed >>> 24;
        pixels.data[k] = pixels.data[k + 1] = pixels.data[k + 2] = n;
        pixels.data[k + 3] = 24;
    }
    noise.putImageData(pixels, 0, 0);

    const mottling = document.createElement('canvas');
    mottling.width = mottling.height = 256;
    const mctx = mottling.getContext('2d');
    const mdata = mctx.createImageData(256, 256);
    const grids = [8, 19, 51].map(n => {
        const values = Array.from({ length: (n + 1) * (n + 1) }, () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return (seed >>> 24) / 255;
        });
        return (x, y) => {
            const u = x * n / 256, v = y * n / 256, a = Math.floor(u), b = Math.floor(v);
            const fx = u - a, fy = v - b, i = a + b * (n + 1);
            return (values[i] * (1 - fx) + values[i + 1] * fx) * (1 - fy) +
                (values[i + n + 1] * (1 - fx) + values[i + n + 2] * fx) * fy;
        };
    });
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        const n = .55 * grids[0](x, y) + .28 * grids[1](x, y) + .17 * grids[2](x, y);
        mdata.data[i] = n < .52 ? 68 : 255;
        mdata.data[i + 1] = n < .52 ? 20 : 192;
        mdata.data[i + 2] = n < .52 ? 34 : 142;
        mdata.data[i + 3] = Math.abs(n - .52) * 165;
    }
    mctx.putImageData(mdata, 0, 0);

    const outline = source => new Path2D(source);
    function light(colors, x, y, r) {
        const g = ctx.createRadialGradient(x, y, 3, x, y, r);
        g.addColorStop(0, colors[0]);
        g.addColorStop(.5, colors[1]);
        g.addColorStop(1, colors[2]);
        return g;
    }
    const hits = [];
    function feature(shape, id, rule = 'nonzero', stroke = 0) {
        hits.push({ shape, id, rule, stroke, inverse: ctx.getTransform().invertSelf() });
    }
    function surface(path, type, x, y, r, id = null, rule = 'nonzero') {
        const shape = typeof path === 'string' ? outline(path) : path;
        feature(shape, id, rule);
        ctx.fillStyle = light(palette[type], x, y, r);
        ctx.fill(shape, rule);
        ctx.save();
        ctx.clip(shape, rule);
        ctx.drawImage(mottling, -104, -104, 720, 720);
        ctx.restore();
    }
    function trace(path, color, width) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(outline(path));
    }
    function tube(path, type, width, id) {
        const colors = {
            nerve: ['#4f311d', '#d8ae70', '#fff4cc'],
            artery: ['#521a1c', '#b93f38', '#f58c7a'],
            vein: ['#381c29', '#70445b', '#ba8a9b']
        }[type];
        if (id) feature(outline(path), id, 'nonzero', width + 6);
        trace(path, colors[0], width + 2.4);
        trace(path, colors[1], width);
        ctx.save();
        ctx.translate(0, -width * .2);
        trace(path, colors[2], Math.max(.9, width * .3));
        ctx.restore();
    }
    function spot(x, y, rx, ry, angle = .2, intensity = .38) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(rx, ry);
        const s = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        s.addColorStop(0, `rgba(255,245,226,${intensity})`);
        s.addColorStop(.4, `rgba(255,224,210,${intensity * .36})`);
        s.addColorStop(1, 'rgba(255,224,210,0)');
        ctx.fillStyle = s;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }
    function drawShaft(x1, y1, x2, y2, w1, w2) {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.52)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 4;
        ctx.shadowOffsetY = 5;
        const grad = ctx.createLinearGradient(x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1);
        grad.addColorStop(0, '#444e56');
        grad.addColorStop(.32, '#cfd9e0');
        grad.addColorStop(.55, '#eef4f8');
        grad.addColorStop(.82, '#626f78');
        grad.addColorStop(1, '#2a3238');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
        ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
        ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
        ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawInstrument(stage, state) {
        if (state.before) return;
        const p = Math.max(0, Math.min(1, state.opening ?? 1));
        ctx.save();
        if (stage === 'dura') {
            const y = 165 + p * 170, x = 348 - state.dura * 95;
            drawShaft(120, 490, x, y, 8, 2.5);
            ctx.strokeStyle = '#dce6ec'; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12, y - 10); ctx.moveTo(x, y); ctx.lineTo(x + 14, y + 6); ctx.stroke();
        } else if (stage === 'tackup') {
            const y = 215 + Math.sin(p * Math.PI) * 30;
            drawShaft(495, 440, 372, y, 7, 2.2);
            trace(`M372 ${y} Q396 ${y - 16} 418 ${y - 6}`, '#d8e6f2', 1.5);
        } else if (stage === 'csf') {
            const x = 260 + p * 16, y = 290 + p * 12;
            drawShaft(100, 480, x, y, 8, 3);
            ctx.fillStyle = '#1f282e';
            ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
        } else if (stage === 'corridor') {
            drawShaft(85, 455, 198, 268, 8.5, 3);
            ctx.fillStyle = '#f2ede2';
            ctx.beginPath(); ctx.ellipse(198, 266, 15, 24, -.2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#b8b0a0'; ctx.lineWidth = 1.4; ctx.stroke();
        } else if (stage === 'tuebingen') {
            const x = 352 + p * 68, y = 204 - p * 18;
            drawShaft(130, 470, x, y, 7.5, 2.2);
            spot(x, y, 12, 12, 0, .55);
        } else if (stage === 'iac') {
            const sweep = Math.sin(p * Math.PI * 2.5) * 20;
            const bx = 374 + sweep * .7, by = 242 - sweep * .4;
            drawShaft(125, 485, bx, by, 10, 4.5);
            const g = ctx.createRadialGradient(bx - 3, by - 3, 2, bx, by, 12);
            g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#c4cdd4'); g.addColorStop(1, '#5d6770');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(bx, by, 11.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255,244,218,0.55)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(bx, by, 15 + (p * 4) % 4, 0, Math.PI * 2); ctx.stroke();
        } else if (stage === 'meatal-tumor') {
            const rx = 364 - p * 22, ry = 242 + Math.sin(p * Math.PI) * 10;
            drawShaft(130, 490, rx - 8, ry + 8, 8, 2.5);
            ctx.strokeStyle = '#dce6ee'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(rx, ry, 13, 10, -.4, 0, Math.PI * 2); ctx.stroke();
            drawShaft(420, 495, 315, 278, 7.5, 2.8);
        } else if (stage === 'lower-nerves') {
            drawShaft(120, 495, 294, 344, 7.5, 2.2);
            ctx.strokeStyle = '#dce6ee'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(294, 344); ctx.lineTo(312, 336); ctx.stroke();
        } else if (stage === 'debulk') {
            const ang = p * Math.PI * 2;
            const rx = 276 + Math.cos(ang) * 26, ry = 239 + Math.sin(ang) * 20;
            drawShaft(110, 490, rx - 10, ry + 10, 8.5, 2.8);
            ctx.strokeStyle = '#e5eef4'; ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.ellipse(rx, ry, 16, 12, .2, 0, Math.PI * 2); ctx.stroke();
            drawShaft(435, 490, 326, 286, 8, 3);
        } else if (stage === 'nerves') {
            const dx = 225 + p * 75, dy = 216 - Math.sin(p * Math.PI) * 14;
            drawShaft(95, 470, dx, dy, 8, 2.2);
            ctx.strokeStyle = '#e5eef4'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(dx, dy); ctx.quadraticCurveTo(dx + 10, dy - 6, dx + 18, dy - 2); ctx.stroke();
            drawShaft(430, 485, 298, 270, 7.5, 2.6);
        } else if (stage === 'resection') {
            const ex = 315 + p * 18, ey = 252 - p * 8;
            const cone = ctx.createRadialGradient(ex, ey, 4, ex + 42, ey - 16, 62);
            cone.addColorStop(0, 'rgba(210,242,255,0.42)');
            cone.addColorStop(1, 'rgba(210,242,255,0)');
            ctx.fillStyle = cone;
            ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + 76, ey - 48); ctx.lineTo(ex + 72, ey + 28); ctx.closePath(); ctx.fill();
            drawShaft(135, 485, ex, ey, 11, 7.5);
            ctx.fillStyle = '#9fe2ff';
            ctx.beginPath(); ctx.ellipse(ex, ey, 7, 5, -.4, 0, Math.PI * 2); ctx.fill();
        } else if (stage === 'petrous-seal') {
            const fx = 368, fy = 240 - (1 - p) * 28;
            drawShaft(145, 485, fx - 6, fy + 6, 7.5, 2.2);
            drawShaft(162, 495, fx + 4, fy + 8, 7.5, 2.2);
        } else if (stage === 'hemostasis') {
            const sx = 278, sy = 196;
            drawShaft(125, 480, sx, sy, 7.5, 2.2);
            ctx.strokeStyle = 'rgba(116,245,168,0.85)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(sx, sy, 8 + p * 12, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#74f5a8';
            ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
        } else if (stage === 'dura-close') {
            const sy = 185 + p * 145;
            drawShaft(475, 460, 350, sy, 7.5, 2.4);
        }
        ctx.restore();
    }

    function base() {
        surface('M-180-180H700V700H-180Z', 'bed', 268, 220, 410);
        surface('M140 470Q204 330 163 215Q173 145 266 127Q328 93 400 152Q462 232 435 340Q396 414 320 470Z', 'moisture', 288, 244, 194);
        spot(280, 196, 66, 30, -.34, .32);
        spot(315, 334, 70, 25, .13, .28);
    }
    function shallow(state, stage) {
        base();
        surface('M47 238C54 131 122 77 233 81C344 66 453 123 466 218C483 320 430 402 345 431C220 466 62 401 47 238Z', 'vein', 248, 121, 342);
        tube('M414 149C452 177 462 227 446 287Q436 334 405 366', 'vein', 16, 'sigmoid');
        const open = state.dura;
        const seam = 335 - open * 161;
        surface(`M71 252C77 144 180 85 290 103C324 108 350 126 354 151
            C${seam} 195 ${seam - 14} 298 ${seam + 6} 356C294 410 158 404 92 334Q70 301 71 252Z`, 'dura', 184, 185, 250, 'dura');
        surface(`M354 151C409 139 448 198 442 265Q437 339 376 368
            C${359 + open * 20} 324 ${350 + open * 19} 229 354 151Z`, 'leaf', 391, 216, 165, 'dura');
        trace(`M354 151C${seam + 7} 203 ${seam - 9} 296 ${seam + 6} 356`, '#6c2a27', 3.2);
        if (stage === 'dura-close' || stage === 'tackup') {
            ctx.save();
            ctx.globalAlpha = stage === 'tackup' ? 1 : 1 - open;
            for (let i = 0; i < 6; i++) {
                const y = 179 + i * 29, x = stage === 'tackup' ? 367 : 344 - 9 * Math.sin(i * .55);
                trace(`M${x - 13} ${y + 7}q10 -27 24 -3m-13 0q4 20 18 18`, '#3d2a34', 1.7);
            }
            ctx.restore();
        }
        spot(179, 188, 91, 61, -.6);
        spot(401, 224, 29, 63, .2);
        const rim = 'M-90-90H602V602H-90Z M46 238C52 130 121 64 236 69C347 54 460 116 476 215C499 331 430 417 347 446C214 482 54 407 46 238Z';
        ctx.fillStyle = light(palette.bone, 193, 134, 450);
        const bone = outline(rim);
        feature(bone, 'occipital', 'evenodd');
        ctx.fill(bone, 'evenodd');
        trace('M46 238C52 130 121 64 236 69C347 54 460 116 476 215C499 331 430 417 347 446C214 482 54 407 46 238Z', '#f4cda8', 6.5);
    }
    function petrous(state, meatal, stage) {
        const wall = 'M370-65C326 8 319 72 329 137C337 179 350 209 362 245C370 313 327 417 284 490L273 574H600V-65Z';
        surface(wall, 'bone', 396, 215, 245, 'petrous');
        trace('M385 100Q355 145 383 166Q414 203 420 252Q419 336 366 387', '#a16c55', 4);
        trace('M390 97Q371 141 397 168Q428 202 434 252', '#f2caaa', 2);
        spot(425, 204, 55, 142, -.19);
        if (!meatal) return;
        if (stage === 'tuebingen') {
            trace('M347 205Q381 183 435 182', '#75483e', 3.4);
            trace('M346 209Q383 190 434 186', '#f7d2a8', 1.6);
        }
        if (state.iac > .01) {
            ctx.save();
            ctx.translate(374, 239);
            ctx.rotate(-.47);
            ctx.scale(.50 + state.iac * .50, .16 + state.iac * .84);
            surface('M-71-10C-66-38-32-61 16-51C54-44 89-29 87-4C88 29 42 51 1 45C-43 43-73 18-71-10Z', 'bed', -7, -23, 108, 'iac');
            trace('M-71-10C-66-38-32-61 16-51C54-44 89-29 87-4C88 29 42 51 1 45C-43 43-73 18-71-10Z', '#e8be90', 7);
            if (state.petrousSeal > .02) {
                ctx.save();
                ctx.globalAlpha = state.petrousSeal;
                surface('M-62-12C-48-43-4-48 24-37C52-39 74-20 74-2Q62 25 26 29C-14 40-62 14-62-12Z', 'muscle', -3, -16, 80, 'seal');
                ctx.restore();
            }
            if (state.tumor > .55 && stage !== 'petrous-seal') {
                ctx.save();
                const rem = .38 + .54 * Math.max(0, (state.tumor - .55) / .45);
                ctx.translate(0, -14);
                ctx.scale(rem, rem);
                surface('M-39-7C-32-34 13-35 39-14C57-4 48 11 23 17C-8 26-46 13-39-7Z', 'tumor', -8, -14, 63, 'tumor');
                ctx.restore();
            }
            tube('M-49 2C-23 15 24 10 65-6', 'nerve', 9.5, 'facial');
            tube('M-42 14C-11 27 35 21 68 3', 'nerve', 7.5, 'vestibulocochlear');
            ctx.restore();
        }
    }
    function lowerNerves() {
        tube('M258 312C290 338 330 359 375 389', 'nerve', 8.5, 'ix');
        tube('M250 335C282 358 320 379 363 408', 'nerve', 8.5, 'x');
        tube('M240 358C272 384 306 402 347 423', 'nerve', 6.5, 'xi');
        tube('M186 413C228 392 252 370 255 346C262 324 290 320 305 305', 'artery', 8, 'pica');
    }
    function middleNerves(stage) {
        if (stage === 'nerves') return;
        tube('M220 250C254 208 285 204 328 218', 'nerve', 10, 'facial');
        tube('M222 270C258 238 295 224 329 228', 'nerve', 11.5, 'vestibulocochlear');
        tube('M192 303C232 297 239 275 269 271Q299 271 321 249', 'artery', 7.5, 'aica');
        tube('M220 155Q272 111 316 120', 'nerve', 8.5, 'trigeminal');
        tube('M260 67Q300 116 316 145', 'vein', 9, 'petrosalVein');
    }
    function tumor(volume) {
        if (volume < .02) return;
        ctx.save();
        ctx.translate(276, 239);
        const r = .28 + .72 * volume;
        ctx.scale(r, r);
        surface('M-90 1C-91-43-50-77-9-80Q52-90 84-39C111 1 95 57 63 81C15 112-35 100-69 67Q-90 43-90 1Z', 'tumor', -20, -38, 137, 'tumor');
        trace('M-74-21Q-54-66-7-69Q44-76 70-43', 'rgba(255,226,178,.36)', 3.2);
        spot(-21, -34, 48, 32, -.19, .45);
        ctx.restore();
    }
    function cerebellum(state, kind, stage) {
        // On deep nerve/IAC/tumor dissection steps, retract the cerebellar edge well
        // back out of the field so the underlying CN VII/VIII, CN IX-XI, and IAC are unobstructed.
        const deepUnobstructed = ['corridor', 'tuebingen', 'iac', 'meatal-tumor', 'lower-nerves', 'debulk', 'nerves', 'resection', 'petrous-seal', 'hemostasis'].includes(stage);
        const inferior = kind === 'inferior';
        ctx.save();
        const shiftX = deepUnobstructed && !state.before ? -112 : -state.csf * 54;
        const shiftY = inferior ? (deepUnobstructed && !state.before ? -125 : -state.csf * 95) : 0;
        ctx.translate(shiftX, shiftY);
        const shape = inferior
            ? 'M-120-90H309C342-22 328 49 297 100C270 146 225 168 216 218C215 247 187 282 154 297L57 332L-120 385Z'
            : 'M-115-80H232C264-42 310 13 292 62C292 112 269 139 249 165C226 189 220 208 211 247C198 300 191 348 160 409C127 470 104 513 79 587H-115Z';
        const field = outline(shape);
        ctx.save();
        ctx.clip(field);
        surface(shape, 'cerebellum', 122, 144, 306, 'cerebellum');
        const folds = [
            'M-42 96Q92 53 253 108', 'M-46 149Q86 100 250 151', 'M-66 206Q75 159 232 194',
            'M-54 257Q79 214 209 239', 'M-62 313Q54 273 198 290', 'M-67 368Q40 337 178 341'
        ];
        folds.forEach(p => {
            trace(p, 'rgba(75,25,31,.52)', 5.5);
            ctx.save(); ctx.translate(0, -3); trace(p, 'rgba(254,175,156,.30)', 2.8); ctx.restore();
        });
        tube('M30 347Q73 276 118 264Q158 253 170 226Q182 202 195 198', 'artery', 4);
        spot(116, 151, 83, 75, -.23);
        ctx.restore();
        ctx.restore();
    }
    function deep(state, kind, stage) {
        base();
        petrous(state, kind === 'meatal', stage);
        if (kind === 'inferior') lowerNerves();
        if (kind === 'cisternal') {
            middleNerves(stage);
            tumor(state.tumor);
            if (stage === 'nerves' || stage === 'hemostasis') {
                const d = stage === 'nerves';
                tube(d ? 'M158 215C210 196 250 182 284 190Q309 192 325 211' : 'M215 198C255 184 298 190 325 211', 'nerve', 9, 'facial');
                tube(d ? 'M152 269C190 272 214 287 251 285Q296 276 326 235' : 'M212 274C250 288 296 276 326 235', 'nerve', 10.5, 'vestibulocochlear');
            }
        }
        cerebellum(state, kind, stage);
        if (stage === 'csf' && state.csf < 1) {
            ctx.globalAlpha = (1 - state.csf) * .52;
            surface('M183 281Q229 204 341 237Q376 268 361 309Q303 353 204 354Z', 'vein', 257, 271, 145, 'arachnoid');
            trace('M187 287Q235 230 349 250', '#fae6da', 2);
            ctx.globalAlpha = 1;
        }
        surface('M610 531H384C435 467 448 406 466 358Q505 343 597 358Z', 'dura', 476, 451, 158, 'dura');
        spot(467, 404, 37, 60, .34);
    }

    // Warner-style callout definitions in 512x512 scene coords: [label, dotType, [tx, ty], [lx, ly]]
    const callouts = {
        dura: [['Sigmoid Sinus', 'vein', [438, 224], [342, 92]], ['Posterior Fossa Dura', 'dura', [265, 250], [160, 114]]],
        tackup: [['Sigmoid Sinus', 'vein', [438, 224], [342, 92]], ['Tack-up sutures', 'dura', [366, 236], [176, 128]]],
        csf: [['Cerebellomedullary cistern', 'vein', [278, 286], [186, 112]], ['PICA', 'artery', [254, 352], [172, 412]], ['CN IX–XI', 'nerve', [318, 366], [358, 418]]],
        corridor: [['Trigeminal Nerve (V)', 'nerve', [276, 124], [176, 88]], ['Sup. Petrosal Vein', 'vein', [296, 112], [352, 122]], ['Tumor', 'tumor', [276, 239], [148, 186]], ['AICA', 'artery', [268, 271], [174, 396]]],
        tuebingen: [['Tübingen line', 'bone', [388, 192], [238, 108]], ['Petrous wall', 'bone', [396, 285], [220, 396]]],
        iac: [['Posterior IAC', 'bone', [374, 239], [232, 108]], ['Facial & Vestibulocochlear Nerves', 'nerve', [374, 244], [218, 394]]],
        'meatal-tumor': [['Intrameatal tumor', 'tumor', [368, 232], [224, 108]], ['Facial Nerve (VII)', 'nerve', [382, 240], [228, 392]]],
        'lower-nerves': [['CN IX', 'nerve', [312, 348], [192, 124]], ['CN X / XI', 'nerve', [305, 386], [352, 416]], ['PICA', 'artery', [252, 355], [168, 404]]],
        debulk: [['Cisternal tumor', 'tumor', [276, 239], [196, 104]], ['Facial & Vestibulocochlear Nerves', 'nerve', [282, 224], [346, 122]], ['AICA', 'artery', [268, 271], [180, 402]]],
        nerves: [['Facial Nerve (VII)', 'nerve', [268, 188], [226, 98]], ['Vestibulocochlear Nerve (VIII)', 'nerve', [262, 281], [218, 404]], ['Residual capsule', 'tumor', [276, 239], [358, 146]]],
        resection: [['IAC fundus', 'bone', [378, 236], [230, 104]], ['Intact CN VII / VIII', 'nerve', [368, 246], [218, 400]]],
        'petrous-seal': [['Internal Auditory Canal Seal', 'seal', [374, 239], [224, 104]], ['Petrous wall', 'bone', [404, 300], [224, 396]]],
        hemostasis: [['CN VII (stimulated)', 'nerve', [278, 196], [224, 98]], ['Vestibulocochlear Nerve (VIII)', 'nerve', [274, 276], [220, 402]], ['Resection bed', 'dura', [272, 236], [356, 368]]],
        'dura-close': [['Watertight sutures', 'dura', [345, 248], [214, 104]], ['Sigmoid Sinus', 'vein', [438, 230], [340, 396]]]
    };

    function drawCallouts(stage, side, focus, zoom) {
        const list = callouts[stage];
        if (!list) return;
        const sc = size / 512;
        const mapPt = ([x, y]) => {
            const sx = ((x - focus[0]) * zoom * (side === 'left' ? -1 : 1) + 256) * sc;
            const sy = ((y - focus[1]) * zoom + 256) * sc;
            return [sx, sy];
        };
        ctx.save();
        ctx.font = `600 ${Math.round(13.5 * sc)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textBaseline = 'middle';
        for (const [text, kind, target, badgePos] of list) {
            const [tx, ty] = mapPt(target);
            const [bx, by] = [badgePos[0] * sc, badgePos[1] * sc];
            const tw = ctx.measureText(text).width;
            const padX = 11 * sc, dotR = 3.8 * sc, ph = 24 * sc;
            const pw = tw + padX * 2 + dotR * 3.2;
            const ry = Math.max(30 * sc, Math.min(size - ph - 30 * sc, by - ph / 2));
            const dy = ry + ph / 2 - size * .5;
            const chord = Math.sqrt(Math.max(0, (size * .455) ** 2 - dy * dy));
            const minRx = Math.max(22 * sc, size * .5 - chord);
            const maxRx = Math.min(size - pw - 22 * sc, size * .5 + chord - pw);
            const rx = maxRx >= minRx ? Math.max(minRx, Math.min(maxRx, bx - pw / 2)) : (size - pw) / 2;
            const cx = rx + pw / 2;
            const edgeY = ty > ry + ph / 2 ? ry + ph : ry;

            // Crisp white leader line with subtle shadow
            ctx.save();
            ctx.strokeStyle = 'rgba(0,0,0,0.55)';
            ctx.lineWidth = 3 * sc;
            ctx.beginPath(); ctx.moveTo(cx, edgeY); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.92)';
            ctx.lineWidth = 1.45 * sc;
            ctx.beginPath(); ctx.moveTo(cx, edgeY); ctx.lineTo(tx, ty); ctx.stroke();

            // Glowing anchor dot on the exact anatomical target
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.beginPath(); ctx.arc(tx, ty, 5.2 * sc, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(tx, ty, 3.6 * sc, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = dotColors[kind] || '#ffffff';
            ctx.beginPath(); ctx.arc(tx, ty, 2.0 * sc, 0, Math.PI * 2); ctx.fill();

            // Dark pill badge
            const r = 7 * sc;
            ctx.fillStyle = 'rgba(14, 21, 25, 0.88)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.lineWidth = 1.1 * sc;
            ctx.beginPath();
            ctx.roundRect(rx, ry, pw, ph, r);
            ctx.fill();
            ctx.stroke();

            // Colored dot + label text
            ctx.fillStyle = dotColors[kind] || '#ffffff';
            ctx.beginPath(); ctx.arc(rx + padX + dotR * .6, ry + ph / 2, dotR, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f3f7f5';
            ctx.fillText(text, rx + padX + dotR * 3.1, ry + ph / 2 + .5 * sc);
            ctx.restore();
        }
        ctx.restore();
    }

    const selectionKinds = {
        facial: 'nerve', vestibulocochlear: 'nerve', trigeminal: 'nerve', ix: 'nerve', x: 'nerve', xi: 'nerve',
        aica: 'artery', pica: 'artery', sigmoid: 'vein', petrosalVein: 'vein', arachnoid: 'vein',
        tumor: 'tumor', petrous: 'bone', occipital: 'bone', iac: 'bone', dura: 'dura', seal: 'seal', cerebellum: 'cerebellum'
    };
    let activeSelection = null, lastArgs = null;

    function drawSelectionCallout(sel) {
        if (!sel) return;
        const sc = size / 512;
        const tx = sel.x, ty = sel.y;
        ctx.save();
        ctx.font = `600 ${Math.round(13.5 * sc)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textBaseline = 'middle';
        const text = sel.label;
        const tw = ctx.measureText(text).width;
        const padX = 11 * sc, dotR = 3.8 * sc, ph = 24 * sc;
        const pw = tw + padX * 2 + dotR * 3.2;

        // Pull the badge gently toward the interior of the lens so edge clicks (e.g. Temporal Bone) stay cleanly framed
        const by = ty > size * .52
            ? Math.max(72 * sc, ty - 76 * sc)
            : Math.min(size - 72 * sc, ty + 76 * sc);
        const ry = Math.max(30 * sc, Math.min(size - ph - 30 * sc, by - ph / 2));
        const dy = ry + ph / 2 - size * .5;
        const maxChord = Math.sqrt(Math.max(0, (size * .45) ** 2 - dy * dy));
        const minRx = Math.max(24 * sc, size * .5 - maxChord);
        const maxRx = Math.min(size - pw - 24 * sc, size * .5 + maxChord - pw);
        const desiredX = tx + (size * .5 - tx) * .28 - pw / 2;
        const rx = maxRx >= minRx
            ? Math.max(minRx, Math.min(maxRx, desiredX))
            : (size - pw) / 2;
        const cx = Math.max(rx + 12 * sc, Math.min(rx + pw - 12 * sc, tx));
        const edgeY = ty > ry + ph / 2 ? ry + ph : ry;
        const dotColor = dotColors[selectionKinds[sel.key]] || '#74f5a8';

        // Crisp white leader line matching the Tumor / Warner-style callouts
        ctx.strokeStyle = 'rgba(0,0,0,0.60)';
        ctx.lineWidth = 3.2 * sc;
        ctx.beginPath(); ctx.moveTo(cx, edgeY); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 1.55 * sc;
        ctx.beginPath(); ctx.moveTo(cx, edgeY); ctx.lineTo(tx, ty); ctx.stroke();

        // Target anchor dot on the exact clicked point
        ctx.fillStyle = 'rgba(0,0,0,0.60)';
        ctx.beginPath(); ctx.arc(tx, ty, 5.4 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(tx, ty, 3.8 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = dotColor;
        ctx.beginPath(); ctx.arc(tx, ty, 2.2 * sc, 0, Math.PI * 2); ctx.fill();

        // Dark-glass pill badge matching the Tumor callout style
        const r = 7 * sc;
        ctx.fillStyle = 'rgba(14, 21, 25, 0.92)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.25 * sc;
        ctx.beginPath();
        ctx.roundRect(rx, ry, pw, ph, r);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = dotColor;
        ctx.beginPath(); ctx.arc(rx + padX + dotR * .6, ry + ph / 2, dotR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f3f7f5';
        ctx.fillText(text, rx + padX + dotR * 3.1, ry + ph / 2 + .5 * sc);
        ctx.restore();
    }

    let lastFrame = '';
    function paint(stage, side, state) {
        if (!views[stage]) return;
        lastArgs = [stage, side, { ...state }];
        const [title, kind] = views[stage];
        const selKey = activeSelection ? `${activeSelection.label}@${Math.round(activeSelection.x)},${Math.round(activeSelection.y)}` : '';
        const key = [stage, side, ...Object.values(state), selKey].join('|');
        if (key === lastFrame) return;
        lastFrame = key;
        hits.length = 0;
        ctx.clearRect(0, 0, size, size);
        const focus = stage === 'resection' ? [338, 244]
            : ['iac', 'meatal-tumor', 'petrous-seal'].includes(stage) ? [298, 250] : [256, 256];
        const zoom = stage === 'resection' ? 1.23 : 1;

        ctx.save();
        ctx.scale(size / 512, size / 512);
        ctx.fillStyle = '#241317';
        ctx.fillRect(0, 0, 512, 512);
        ctx.translate(256, 256);
        ctx.scale(side === 'left' ? -1 : 1, 1);
        ctx.scale(zoom, zoom);
        ctx.translate(-focus[0], -focus[1]);
        ctx.lineCap = ctx.lineJoin = 'round';
        if (kind === 'shallow') shallow(state, stage);
        else deep(state, kind, stage);
        drawInstrument(stage, state);
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.drawImage(grain, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        const shade = ctx.createRadialGradient(size * .51, size * .45, size * .24, size * .5, size * .5, size * .58);
        shade.addColorStop(0, 'rgba(20,6,10,0)');
        shade.addColorStop(.64, 'rgba(20,6,10,.14)');
        shade.addColorStop(1, 'rgba(10,3,8,.86)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();

        drawCallouts(stage, side, focus, zoom);
        drawSelectionCallout(activeSelection);
        canvas.setAttribute('aria-label', title + '. Animated simulated operating microscope view with anatomical leader lines. Click tissue to identify it.');
    }
    function setSelection(sel) {
        activeSelection = sel;
        lastFrame = '';
        if (lastArgs) paint(...lastArgs);
    }
    function pick(x, y) {
        ctx.save();
        ctx.resetTransform();
        try {
            for (let i = hits.length - 1; i >= 0; i--) {
                const { shape, id, rule, stroke, inverse, clip } = hits[i];
                const point = inverse.transformPoint({ x, y });
                if (clip && !ctx.isPointInPath(clip, point.x, point.y)) continue;
                ctx.lineWidth = stroke || 1;
                ctx.lineCap = ctx.lineJoin = 'round';
                if (stroke ? ctx.isPointInStroke(shape, point.x, point.y) : ctx.isPointInPath(shape, point.x, point.y, rule)) return id;
            }
            return null;
        } finally { ctx.restore(); }
    }
    return { views, paint, pick, setSelection };
};
