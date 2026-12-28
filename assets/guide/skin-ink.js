// Rasterize markings in rest coordinates so they move with the rendered skin.
window.guideSkinInk = function skinInkTexture(gl, points) {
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
    };
