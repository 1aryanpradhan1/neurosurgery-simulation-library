// Coordinates share the library atlas frame. Positive depth points out of the
// right posterolateral skull. The left side samples its own native bone.
window.buildRetrosigmoidAnatomy = function (atlas, tubeInto) {
    const result = [], windowU = -.62, windowY = -2.54;
    const bone = atlas.filter(m => /^(Occipital bone|Parietal bone\.[lr]|Temporal bone\.[lr])$/.test(m.nativeName));
    const sideFrame = (u, y, depth, sign) => [sign * (-.76 * u - .65 * depth), y, .65 * u - .76 * depth];
    const projected = (x, y, z, sign) => [-.76 * sign * x + .65 * z, y, -.65 * sign * x - .76 * z];
    const unpack = m => new Float32Array(Uint8Array.from(atob(m.data), c => c.charCodeAt(0)).buffer);

    function locateSurface(sign) {
        const bins = new Map(), size = .18;
        const index = x => Math.floor(x / size);
        for (const mesh of bone) {
            const data = unpack(mesh);
            for (let i = 0; i < data.length; i += 18) {
                const tri = [0, 6, 12].map(k => projected(...data.subarray(i + k, i + k + 3), sign));
                if (tri.every(p => p[2] < 2.4)) continue;
                for (let u = index(Math.min(...tri.map(p => p[0]))); u <= index(Math.max(...tri.map(p => p[0]))); u++) {
                    for (let y = index(Math.min(...tri.map(p => p[1]))); y <= index(Math.max(...tri.map(p => p[1]))); y++) {
                        const key = u + ':' + y;
                        if (!bins.has(key)) bins.set(key, []);
                        bins.get(key).push(tri);
                    }
                }
            }
        }
        return (u, y) => {
            const hits = [];
            for (const [a, b, c] of bins.get(index(u) + ':' + index(y)) || []) {
                const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
                if (Math.abs(det) < 1e-8) continue;
                const s = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (y - c[1])) / det;
                const t = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (y - c[1])) / det;
                if (s >= 0 && t >= 0 && s + t <= 1) hits.push(s * a[2] + t * b[2] + (1 - s - t) * c[2]);
            }
            return hits.filter(x => x > 2.4).sort((a, b) => b - a);
        };
    }

    function save(id, name, group, color, data, side, properties) {
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < data.length; i += 6) {
            for (let axis = 0; axis < 3; axis++) {
                min[axis] = Math.min(min[axis], data[i + axis]);
                max[axis] = Math.max(max[axis], data[i + axis]);
            }
        }
        const bytes = new Uint8Array(new Float32Array(data).buffer);
        let encoded = '';
        for (let i = 0; i < bytes.length; i += 16384) encoded += String.fromCharCode(...bytes.subarray(i, i + 16384));
        result.push({ id: id + '-' + side, baseId: id, name, nativeName: name,
            group, procedureSide: side, bounds: [min, max], anchor: min.map((v, i) => (v + max[i]) / 2),
            color, count: data.length / 6, data: btoa(encoded),
            source: 'Original atlas-aligned educational illustration',
            description: 'Schematic anatomy in the shared atlas frame.', ...properties });
    }

    const duraCeilings = { right: new Map(), left: new Map() };
    window.retrosigmoidDuraCeiling = (side, u, y) => {
        const map = duraCeilings[side];
        if (!map || Math.hypot((u - windowU) / 1.28, (y - windowY) / 1.22) > 1) return null;
        const iu = Math.round(u * 10), iy = Math.round(y * 10);
        let best = Infinity;
        for (let du = -1; du <= 1; du++) for (let dy = -1; dy <= 1; dy++) {
            const v = map.get((iu + du) + ':' + (iy + dy));
            if (v !== undefined && v < best) best = v;
        }
        return best < Infinity ? best : null;
    };
    for (const [side, sign] of [['right', 1], ['left', -1]]) {
        const hits = locateSurface(sign);
        const mirror = p => [p[0] * sign, p[1], p[2]];
        const depthAt = (u, y) => hits(u, y)[0] || 3.9;
        const surface = (u, y, offset = 0) => sideFrame(u, y, depthAt(u, y) + offset, sign);
        const line = (id, name, group, color, points, radius, properties = {}) => {
            const data = [];
            tubeInto(data, points, radius, true, 10);
            save(id, name, group, color, data, side, properties);
        };
        const marker = (id, name, points, stage, color = '#ffb863') =>
            line(id, name, 'annotation', color, points, .025, { marker: true, markerStages: stage, markerRadius: .025 });
        const ring = (u, y, w, h, surfaceFn) => Array.from({length: 49}, (_, i) => {
            const a = i * Math.PI / 24;
            return surfaceFn(u + w * Math.cos(a), y + h * Math.sin(a));
        });
        const duraPoint = (u, y) => {
            const ray = hits(u, y), outer = ray[0] || 3.9;
            const inner = ray.find(d => outer - d > .065 && outer - d < .58) || outer - .22;
            return sideFrame(u, y, inner - .04, sign);
        };
        const sheet = (id, name, group, color, point, w, h, options) => {
            const data = [], sectors = 72, rings = 18, normal = [-.65 * sign, 0, -.76];
            const grid = Array.from({length:rings+1}, (_, ring) => Array.from({length:sectors}, (_, i) => {
                const theta = i*2*Math.PI/sectors, r = ring/rings;
                const u = windowU+w*r*Math.cos(theta), y = windowY+h*r*Math.sin(theta);
                // Smooth isolated inner-table hits over an atlas-sized neighborhood.
                const center = point(u,y), neighbors = [point(u-.055,y),point(u+.055,y),point(u,y-.055),point(u,y+.055)];
                const depths = neighbors.concat([center]).map(p => projected(...p,sign)[2]).sort((a,b) => a-b);
                const d = depths[2];
                if (id === 'rs-dura') {
                    const k = Math.round(u * 10) + ':' + Math.round(y * 10);
                    const prev = duraCeilings[side].get(k);
                    if (prev === undefined || d < prev) duraCeilings[side].set(k, d);
                }
                return sideFrame(u,y,d,sign);
            }));
            function triangle(a,b,c) {
                const order = sign === 1 ? [a,b,c] : [a,c,b];
                for (const p of order) data.push(...p,...normal);
            }
            for (let ring = 0; ring < rings; ring++) {
                for (let i = 0; i < sectors; i++) {
                    const next = (i+1)%sectors;
                    const a = grid[ring][i], b = grid[ring+1][i], c = grid[ring][next], d = grid[ring+1][next];
                    triangle(a,b,d);
                    if (ring) triangle(a,d,c);
                }
            }
            save(id, name, group, color, data, side, options);
        };
        sheet('rs-dura', 'Posterior Fossa Dura', 'dura', '#a9a4af', duraPoint, 1.12, 1.06, { fittedDura: true });
        sheet('rs-muscle', 'Suboccipital Musculofascial Envelope', 'muscle', '#b87e70',
            (u, y) => surface(u, y, .045), 1.02, .94, { fittedSoft: true });
        sheet('rs-fascia', 'Suboccipital Fascia', 'fascia', '#bdc3b9',
            (u, y) => surface(u, y, .072), 1.02, .94, { fittedSoft: true });
        sheet('rs-peri', 'Posterior Pericranium', 'pericranium', '#c0b5ae',
            (u, y) => surface(u, y, .018), 1.02, .94, { fittedSoft: true });

        const sinus = points => points.map(([u,y]) => {
            const ray = hits(u, y), outer = ray[0] || 3.9;
            const inner = ray.find(d => outer - d > .065 && outer - d < .58) || outer - .22;
            return sideFrame(u, y, inner - .025, sign);
        });
        line('rs-transverse', 'Transverse Sinus', 'veins', '#635f94',
            sinus([[-2.15,-1.54],[-1.62,-1.56],[-1.08,-1.59],[-.54,-1.64],[.02,-1.69],[.31,-1.79]]), .085);
        line('rs-sigmoid', 'Sigmoid Sinus', 'veins', '#625785',
            sinus([[.31,-1.79],[.42,-1.96],[.47,-2.19],[.45,-2.51],[.57,-2.80],[.74,-3.06]]), .085);
        line('rs-petrosal', 'Superior Petrosal Venous Complex', 'veins', '#78678c',
            [[-1.55,-1.92,-1.28],[-1.64,-1.77,-1.01],[-1.98,-1.68,-.87]].map(mirror), .046);
        const roots = [[-.66,-3.08,-.94],[-.65,-3.20,-.96],[-.62,-3.34,-1.00]];
        roots.forEach((root, i) => line('rs-lower-' + i, ['Glossopharyngeal Nerve (CN IX)','Vagus Nerve (CN X)','Accessory Nerve (CN XI)'][i],
            'nerves', '#e3c275', [root, [-.83,-3.12 - .11 * i,-.71],[-1.17,-3.36 - .10 * i,-.48]].map(mirror), .045));
        line('rs-cistern', 'Cerebellomedullary Arachnoid', 'arachnoid', '#cfe3ea',
            [[-.42,-3.30,-1.42],[-.63,-3.34,-1.58],[-.94,-3.23,-1.66],[-1.18,-3.12,-1.55]].map(mirror), .15, {opacity: .42});
        const tumor = [];
        const n = 34, rings = 18, center = [-1.42,-2.56,-1.04];
        function vertex(i, j) {
            const a = Math.PI * i / rings, b = 2 * Math.PI * j / n;
            const normal = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
            const bump = 1 + .055 * Math.sin(4 * b) * Math.sin(3 * a);
            const pos = center.map((v,k) => v + normal[k] * [.36,.34,.34][k] * bump);
            return [...mirror(pos), ...mirror(normal)];
        }
        for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) {
            const a = vertex(i,j), b = vertex(i+1,j), c = vertex(i,j+1), d = vertex(i+1,j+1);
            tumor.push(...(sign === 1 ? [a,c,b,b,c,d] : [a,b,c,b,d,c]).flat());
        }
        save('rs-tumor', 'Illustrative Vestibular Schwannoma', 'tumor', '#d7a46f', tumor, side, { pathology: true });
        const drawOnBone = (u,y) => surface(u,y,.035);
        marker('rs-asterion', 'Asterion Region', ring(.19,-1.68,.12,.12,drawOnBone), ['landmarks','burr']);
        marker('rs-window', 'Retrosigmoid Craniotomy Outline', ring(windowU,windowY,.88,.87,drawOnBone), ['landmarks','flap']);
        marker('rs-burr', 'Planned Burr Hole', ring(-.07,-1.88,.15,.15,drawOnBone), ['burr']);
        marker('rs-durotomy', 'Dural Incision', Array.from({length:23}, (_, i) =>
            duraPoint(-.06,-1.97 - .052 * i)), ['dura','tackup','dura-close']);
        marker('rs-tuebingen', 'Tübingen Line (Schematic)', [[-1.03,-2.54,-.81],[-1.38,-2.46,-.63],[-1.75,-2.37,-.43]].map(mirror), ['tuebingen','iac']);
        line('rs-mastoid-seal', 'Mastoid Air-Cell Seal', 'fascia', '#e6dac1',
            [[.19,-2.36],[.25,-2.49],[.25,-2.61]].map(([u,y]) => drawOnBone(u,y)), .085, { required: 'mastoidSeal' });
        line('rs-petrous-seal', 'Internal Auditory Canal Seal', 'fascia', '#e6dac1',
            [[-1.34,-2.68,-.78],[-1.55,-2.66,-.73],[-1.76,-2.64,-.68]].map(mirror), .075, { required: 'petrousSeal' });
        const entry = (u,y,d) => surface(u,y,d);
        for (const [id,name,stage,points] of [
            ['rs-drill','Burr Drill','burr',[entry(-.07,-1.88,.04),entry(-.07,-1.88,1.10)]],
            ['rs-craniotome','Craniotome','flap',[entry(-1.07,-1.9,.05),entry(-1.07,-1.9,1.15)]],
            ['rs-scissors','Microscissors','dura',[duraPoint(-.06,-2.3),entry(-.34,-2.32,.95)]],
            ['rs-diamond','Diamond Drill','iac',[[-1.50,-2.69,-.64],[-1.82,-2.72,-1.58],[-2.57,-2.78,-3.18]].map(mirror)],
            ['rs-endoscope','Endoscope','resection',[[-1.37,-2.71,-.70],[-1.85,-2.78,-1.70],[-2.57,-2.85,-3.18]].map(mirror)]
        ]) line(id, name, 'instrument', '#70ddeb', points, .047, {instrument: true, instrumentStage: stage, markerRadius: .047});
    }
    return result;
};
