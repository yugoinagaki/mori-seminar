// =============================================================================
// Physics / 粒・積雪のシミュレーション（動的ハイトマップ方式）
//
// 各 surface は横方向に HEIGHT_RESOLUTION_PX（6px）ごとの heightMap を持つ。
// 粒が着地すると、着地点を中心に ±LAND_SPREAD_PX のガウシアンで小さな加算を
// 入れる（ピーク +LAND_PEAK = 0.4px）。1 粒の寄与は小さいので、時間とともに
// ゆっくり自然に積もる。描画時に移動平均で smoothing してから quadraticCurveTo で
// 塗りつぶすので、どんなに heightMap が荒くなっても画面上は滑らかな曲線。
//
// この構造により、今後「カーソルで heightMap を削る／盛る」操作を追加して
// 雪玉・雪だるま機能を実装できる。
// =============================================================================
import { SNOW } from './config.js';
import { SnowballManager } from './snowballs.js';

// ---- Spray（削り時の雪しぶき）プール ---------------------------------------
export class SprayPool {
    constructor(max) {
        this.max = max;
        this.x    = new Float32Array(max);
        this.y    = new Float32Array(max);
        this.vx   = new Float32Array(max);
        this.vy   = new Float32Array(max);
        this.r    = new Float32Array(max);
        this.life = new Float32Array(max);  // 残り寿命 (ms)
        this.maxLife = new Float32Array(max);
        this.alive = new Uint8Array(max);
    }
    spawn(x, y, vx, vy, r, life) {
        for (let i = 0; i < this.max; i++) {
            if (!this.alive[i]) {
                this.x[i] = x; this.y[i] = y;
                this.vx[i] = vx; this.vy[i] = vy;
                this.r[i] = r;
                this.life[i] = life;
                this.maxLife[i] = life;
                this.alive[i] = 1;
                return;
            }
        }
    }
    update(dt) {
        const g = SNOW.SPRAY_GRAVITY;
        for (let i = 0; i < this.max; i++) {
            if (!this.alive[i]) continue;
            this.vy[i] += g * dt;
            this.x[i] += this.vx[i];
            this.y[i] += this.vy[i];
            this.life[i] -= dt;
            if (this.life[i] <= 0) this.alive[i] = 0;
        }
    }
    render(ctx) {
        ctx.save();
        for (let i = 0; i < this.max; i++) {
            if (!this.alive[i]) continue;
            const t = Math.max(0, Math.min(1, this.life[i] / this.maxLife[i]));
            ctx.globalAlpha = t;
            ctx.fillStyle = SNOW.SPRAY_COLOR;
            ctx.beginPath();
            ctx.arc(this.x[i], this.y[i], this.r[i], 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

// ---- Flake（雪粒）プール ----------------------------------------------------
export class FlakePool {
    constructor(max) {
        this.max = max;
        this.x  = new Float32Array(max);
        this.y  = new Float32Array(max);
        this.vx = new Float32Array(max);
        this.vy = new Float32Array(max);
        this.r  = new Float32Array(max);
        this.alive = new Uint8Array(max);
        this.count = 0;
    }

    spawn(x, y, vx, vy, r) {
        if (this.count >= this.max) {
            const i = this.count % this.max;
            this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r;
            this.alive[i] = 1;
            return;
        }
        for (let i = 0; i < this.max; i++) {
            if (!this.alive[i]) {
                this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r;
                this.alive[i] = 1;
                this.count++;
                return;
            }
        }
    }

    kill(i) {
        if (this.alive[i]) { this.alive[i] = 0; this.count--; }
    }
}

// ---- 両端の丸み ---------------------------------------------------------
function smoothstep(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
}

function edgeFactor(x, width) {
    const e = SNOW.EDGE_SMOOTH_PX;
    if (x < e)                 return smoothstep(x / e);
    if (x > width - 1 - e)     return smoothstep((width - 1 - x) / e);
    return 1;
}

/**
 * surface のローカル x 座標（px）における現在の積雪高さを線形補間でサンプル。
 */
export function sampleHeight(s, x) {
    const res = s.resolution;
    const n = s.heightMap.length;
    const idxF = x / res;
    const idx0 = Math.floor(idxF);
    if (idx0 < 0) return s.heightMap[0] * edgeFactor(x, s.width);
    if (idx0 >= n - 1) return s.heightMap[n - 1] * edgeFactor(x, s.width);
    const t = idxF - idx0;
    const h = s.heightMap[idx0] * (1 - t) + s.heightMap[idx0 + 1] * t;
    return h * edgeFactor(x, s.width);
}

/** 複数波長のサイン波を合成した [-1, 1] の静的ノイズプロファイル。
 *  波長は px 単位で指定され、resolution 分だけサンプリング。 */
function buildTopNoise(n, resolution, wavelengths) {
    const wl = wavelengths || SNOW.TOP_NOISE_WAVELENGTHS;
    const wt = SNOW.TOP_NOISE_WEIGHTS;
    const phases = wl.map(() => Math.random() * Math.PI * 2);
    const weightSum = wt.reduce((a, b) => a + b, 0);
    const profile = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const xPx = i * resolution;
        let v = 0;
        for (let k = 0; k < wl.length; k++) {
            v += Math.sin((xPx / wl[k]) * Math.PI * 2 + phases[k]) * wt[k];
        }
        profile[i] = v / weightSum;
    }
    return profile;
}

// ---- Surface（積雪面）------------------------------------------------------
function makeSurface(kind, el, rect, maxHeight) {
    const w = Math.max(1, Math.ceil(rect.width));
    const res = SNOW.HEIGHT_RESOLUTION_PX;
    const n = Math.max(2, Math.ceil(w / res));
    const isGround = kind === 'ground';
    const wavelengths = isGround ? SNOW.TOP_NOISE_WAVELENGTHS_GROUND : SNOW.TOP_NOISE_WAVELENGTHS;
    const amp = isGround ? SNOW.TOP_NOISE_AMPLITUDE_GROUND : SNOW.TOP_NOISE_AMPLITUDE;
    return {
        el, kind, rect,
        width: w,
        resolution: res,
        maxHeight,
        heightMap: new Float32Array(n),
        topNoise: buildTopNoise(n, res, wavelengths),
        topNoiseAmp: amp,
    };
}

export function makeRectSurface(el, rect, maxHeight) {
    return makeSurface('rect', el, rect, maxHeight);
}

export function makeGroundSurface(rect, maxHeight) {
    return makeSurface('ground', null, rect, maxHeight);
}

// ---- 着地処理 --------------------------------------------------------------
/**
 * 粒 (x,y) が surface の積雪上端に到達したら、着地点中心にガウシアン加算 → true。
 * 加算は heightMap の離散点に対して行う。1 粒の寄与は小さく（ピーク +0.4px）。
 */
export function tryLand(s, x, y) {
    const lx = x - s.rect.left;
    if (lx < 0 || lx >= s.width) return false;
    const currentH = sampleHeight(s, lx);
    const topY = s.rect.top - currentH;
    if (y < topY || y > s.rect.top + 4) return false;

    const res   = s.resolution;
    const n     = s.heightMap.length;
    const peak  = SNOW.LAND_PEAK;
    const spread = SNOW.LAND_SPREAD_PX;
    const sigma2 = spread * spread * 0.5;
    const centerIdxF = lx / res;
    const rangeIdx   = Math.ceil(spread / res);
    const baseIdx    = Math.round(centerIdxF);

    for (let di = -rangeIdx; di <= rangeIdx; di++) {
        const idx = baseIdx + di;
        if (idx < 0 || idx >= n) continue;
        const dxPx = (idx - centerIdxF) * res;
        const w = Math.exp(-(dxPx * dxPx) / sigma2);
        // 端減衰（着地時のみ、積もった分は減らない）
        const localX = idx * res;
        const eF = edgeFactor(localX, s.width);
        const add = peak * w * eF;
        if (s.heightMap[idx] + add > s.maxHeight) s.heightMap[idx] = s.maxHeight;
        else s.heightMap[idx] += add;
    }
    return true;
}

// ---- カーソルで雪を削る --------------------------------------------------
/**
 * カーソル (x,y) 位置の surface の heightMap を放物線カーブで減算。
 * 削った合計高さを返す（単位 px）。
 */
export function carveSnow(s, x, y) {
    const localX = x - s.rect.left;
    if (localX < 0 || localX >= s.width) return 0;

    const currentH = sampleHeight(s, localX);
    const topY = s.rect.top - currentH;
    const botY = s.rect.top + SNOW.CARVE_BOTTOM_MARGIN;
    // カーソル hotspot（y）から下 CURSOR_REACH_Y まで有効（矢印カーソルの形に対応）
    const cursorBottomY = y + SNOW.CURSOR_REACH_Y;
    if (cursorBottomY < topY || y > botY) return 0;
    // 雪が無い場所では削らない
    if (currentH < 0.5) return 0;

    const res = s.resolution;
    const n   = s.heightMap.length;
    const radius = SNOW.CARVE_RADIUS;
    const depth  = SNOW.CARVE_DEPTH;
    const centerIdxF = localX / res;
    const rangeIdx   = Math.ceil(radius / res);
    const baseIdx    = Math.round(centerIdxF);

    let totalCarved = 0;
    for (let di = -rangeIdx; di <= rangeIdx; di++) {
        const idx = baseIdx + di;
        if (idx < 0 || idx >= n) continue;
        const dxPx = (idx - centerIdxF) * res;
        // 放物線: 中心で 1、端で 0
        const t = Math.max(0, 1 - (dxPx * dxPx) / (radius * radius));
        if (t <= 0) continue;
        const dec = depth * t;
        const prev = s.heightMap[idx];
        s.heightMap[idx] = Math.max(0, prev - dec);
        totalCarved += prev - s.heightMap[idx];
    }
    return totalCarved;
}

// ---- 描画用の平滑化 --------------------------------------------------------
/**
 * heightMap に対して水平方向の移動平均を passes 回かける。
 * これで heightMap がマウスで削られて凸凹しても、見た目は常に滑らか。
 */
function smoothedHeightMap(src, passes) {
    const n = src.length;
    if (n < 3 || passes <= 0) return src.slice();
    let cur = src.slice();
    let next = new Float32Array(n);
    for (let p = 0; p < passes; p++) {
        next[0]     = (cur[0] + cur[1]) * 0.5;
        next[n - 1] = (cur[n - 2] + cur[n - 1]) * 0.5;
        for (let i = 1; i < n - 1; i++) {
            next[i] = (cur[i - 1] + cur[i] + cur[i + 1]) / 3;
        }
        const tmp = cur; cur = next; next = tmp;
    }
    return cur;
}

// ---- 更新ループ ------------------------------------------------------------
export class Simulation {
    constructor({ canvas, ctx }) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.flakes = new FlakePool(this._calcMaxFlakes());
        this.spray  = new SprayPool(SNOW.MAX_SPRAY);
        this.snowballs = new SnowballManager();
        this.spawnRate = this._calcSpawnRate();
        this.surfaces = [];
        this.heroRect = null;
        this._t = 0;
        this._primed = false;

        this.mouseX = -1;
        this.mouseY = -1;
        this._prevMouseX = -1;
        this._prevMouseY = -1;
        this.mouseDown = false;
        this._wasDown  = false;
    }

    setSurfaces(list) { this.surfaces = list; }
    setHeroRect(rect) { this.heroRect = rect; }

    setMouse(x, y) {
        this.mouseX = x;
        this.mouseY = y;
    }

    setMouseDown(down) {
        this.mouseDown = down;
    }

    /** カーソル下に雪玉/雪だるまがあるか */
    hoverSnowball() {
        return this.snowballs.pickAt(this.mouseX, this.mouseY);
    }

    _calcMaxFlakes() {
        const w = window.innerWidth || 1440;
        const n = Math.round(SNOW.FLAKES_PER_1000PX * (w / 1000));
        return Math.max(SNOW.MIN_FLAKES, Math.min(n, SNOW.MAX_FLAKES));
    }

    _calcSpawnRate() {
        const w = window.innerWidth || 1440;
        return Math.max(0.03, SNOW.SPAWN_PER_FRAME_PER_1000PX * (w / 1000));
    }

    recalcDensity() {
        const newMax = this._calcMaxFlakes();
        if (newMax !== this.flakes.max) {
            this.flakes = new FlakePool(newMax);
            this._primed = false;
        }
        this.spawnRate = this._calcSpawnRate();
    }

    prime() {
        if (this._primed) return;
        this._primed = true;
        const W = window.innerWidth;
        const H = window.innerHeight;
        const target = Math.round(this.flakes.max * 0.9);
        for (let i = 0; i < target; i++) {
            this._spawnAt(Math.random() * W, Math.random() * H);
        }
    }

    spawnTop() {
        const W = window.innerWidth;
        const rate = this.spawnRate;
        const whole = Math.floor(rate);
        for (let i = 0; i < whole; i++) this._spawnAt(Math.random() * W, -4);
        if (Math.random() < rate - whole) this._spawnAt(Math.random() * W, -4);
    }

    _spawnAt(x, y) {
        const vx = (Math.random() - 0.5) * 0.4;
        const vy = SNOW.FLAKE_FALL_MIN + Math.random() * (SNOW.FLAKE_FALL_MAX - SNOW.FLAKE_FALL_MIN);
        const rad = SNOW.FLAKE_RADIUS_MIN + Math.random() * (SNOW.FLAKE_RADIUS_MAX - SNOW.FLAKE_RADIUS_MIN);
        this.flakes.spawn(x, y, vx, vy, rad);
    }

    step(dt) {
        this._t += dt;
        this.spawnTop();

        const f = this.flakes;
        const surfaces = this.surfaces;
        const W = window.innerWidth;
        const H = window.innerHeight;

        for (let i = 0; i < f.max; i++) {
            if (!f.alive[i]) continue;

            f.vx[i] *= 0.995;
            f.x[i] += f.vx[i];
            f.y[i] += f.vy[i];

            if (f.y[i] > H + 20 || f.x[i] < -20 || f.x[i] > W + 20) {
                f.kill(i);
                continue;
            }

            for (let si = 0; si < surfaces.length; si++) {
                if (tryLand(surfaces[si], f.x[i], f.y[i])) {
                    f.kill(i);
                    break;
                }
            }
        }

        // カーソル移動中、雪に触れていれば削る（雪玉機能は無効化）
        const prevX = this._prevMouseX, prevY = this._prevMouseY;
        const dx = this.mouseX - (prevX < 0 ? this.mouseX : prevX);
        const dy = this.mouseY - (prevY < 0 ? this.mouseY : prevY);
        const speed = Math.hypot(dx, dy);

        if (this.mouseX >= 0 && this._prevMouseX >= 0 && speed >= SNOW.CARVE_MIN_SPEED) {
            for (const s of this.surfaces) {
                const carved = carveSnow(s, this.mouseX, this.mouseY);
                if (carved > 0) {
                    this._spawnSpray(this.mouseX, this.mouseY, dx, dy);
                }
            }
        }

        this._prevMouseX = this.mouseX;
        this._prevMouseY = this.mouseY;

        // 雪しぶきの更新
        this.spray.update(dt);
    }

    _spawnSpray(x, y, moveDx, moveDy) {
        const count = SNOW.SPRAY_COUNT_PER_CARVE;
        for (let i = 0; i < count; i++) {
            const angle = -Math.PI + Math.random() * Math.PI;
            const sp    = SNOW.SPRAY_SPEED_MIN + Math.random() * (SNOW.SPRAY_SPEED_MAX - SNOW.SPRAY_SPEED_MIN);
            const vx    = Math.cos(angle) * sp + moveDx * SNOW.SPRAY_CURSOR_DRAG;
            const vy    = Math.sin(angle) * sp + moveDy * SNOW.SPRAY_CURSOR_DRAG * 0.3;
            const r     = SNOW.SPRAY_RADIUS_MIN + Math.random() * (SNOW.SPRAY_RADIUS_MAX - SNOW.SPRAY_RADIUS_MIN);
            this.spray.spawn(x, y, vx, vy, r, SNOW.SPRAY_LIFE_MS);
        }
    }

    /** 全方向にランダムに飛び散るバージョン（崩壊用） */
    _spawnSprayScatter(x, y, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const sp    = (SNOW.SPRAY_SPEED_MIN + Math.random() * (SNOW.SPRAY_SPEED_MAX - SNOW.SPRAY_SPEED_MIN)) * 1.5;
            const vx    = Math.cos(angle) * sp;
            const vy    = Math.sin(angle) * sp - 1;
            const r     = SNOW.SPRAY_RADIUS_MIN + Math.random() * (SNOW.SPRAY_RADIUS_MAX - SNOW.SPRAY_RADIUS_MIN);
            this.spray.spawn(x, y, vx, vy, r, SNOW.SPRAY_LIFE_MS * 1.2);
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        for (const s of this.surfaces) {
            let maxH = 0;
            for (let i = 0; i < s.heightMap.length; i++) {
                if (s.heightMap[i] > maxH) maxH = s.heightMap[i];
            }
            if (maxH < 0.2) {
                if (s.ctx && s.cssW && s.cssH) s.ctx.clearRect(0, 0, s.cssW, s.cssH);
                continue;
            }
            // surface が自前の overlay Canvas を持っていればそこに描く（要素と完全同期）
            // 持っていなければ本体 Canvas に描く（Ground など）
            if (s.ctx && s.cssW && s.cssH) this._drawSurfaceOnOverlay(s);
            else                           this._drawSurface(ctx, s);
        }

        // 粒
        const f = this.flakes;
        ctx.fillStyle = SNOW.FLAKE_COLOR;
        for (let i = 0; i < f.max; i++) {
            if (!f.alive[i]) continue;
            ctx.beginPath();
            ctx.arc(f.x[i], f.y[i], f.r[i], 0, Math.PI * 2);
            ctx.fill();
        }

        // 削り時の雪しぶき（最前面）
        this.spray.render(ctx);
    }

    _drawSurfaceOnOverlay(s) {
        const ctx = s.ctx;
        const w = s.width;
        const H = s.cssH;
        const xOff = s.overlayInsetX || 0;
        const step = s.resolution;
        const smoothed = smoothedHeightMap(s.heightMap, SNOW.RENDER_SMOOTH_PASSES);
        const overhang = SNOW.BASE_OVERHANG_PX;

        const heightAtPx = (x) => {
            const idxF = x / step;
            const idx0 = Math.floor(idxF);
            const n = smoothed.length;
            let h, noise;
            if (idx0 < 0) {
                h = smoothed[0]; noise = s.topNoise[0];
            } else if (idx0 >= n - 1) {
                h = smoothed[n - 1]; noise = s.topNoise[n - 1];
            } else {
                const t = idxF - idx0;
                h     = smoothed[idx0]     * (1 - t) + smoothed[idx0 + 1]     * t;
                noise = s.topNoise[idx0]   * (1 - t) + s.topNoise[idx0 + 1]   * t;
            }
            const base = h * edgeFactor(x, w);
            // base が TOP_NOISE_ONSET を超えたらフルノイズ（max の値に依存しない）
            const ratio = Math.min(1, base / SNOW.TOP_NOISE_ONSET);
            const amp = s.topNoiseAmp !== undefined ? s.topNoiseAmp : SNOW.TOP_NOISE_AMPLITUDE;
            return Math.max(0, base + noise * amp * ratio);
        };

        const topYAt = (x) => H - heightAtPx(x);
        const baseY  = H + 1.5;

        ctx.clearRect(0, 0, s.cssW, s.cssH);
        ctx.save();
        ctx.shadowColor   = SNOW.STACK_SHADOW_COLOR;
        ctx.shadowBlur    = SNOW.STACK_SHADOW_BLUR;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle     = SNOW.STACK_COLOR;

        ctx.beginPath();
        ctx.moveTo(xOff - overhang, baseY);
        ctx.lineTo(xOff, topYAt(0));

        let x = step;
        while (x + step <= w - 1) {
            const cpX = xOff + x;
            const cpY = topYAt(x);
            const nx  = x + step;
            const nxV = xOff + nx;
            const nyV = topYAt(nx);
            ctx.quadraticCurveTo(cpX, cpY, (cpX + nxV) / 2, (cpY + nyV) / 2);
            x += step;
        }
        ctx.lineTo(xOff + w - 1, topYAt(w - 1));
        ctx.lineTo(xOff + w - 1 + overhang, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    _drawSurface(ctx, s) {
        const r = s.rect;
        const w = s.width;
        const res = s.resolution;
        const smoothed = smoothedHeightMap(s.heightMap, SNOW.RENDER_SMOOTH_PASSES);
        const overhang = SNOW.BASE_OVERHANG_PX;

        const heightAtPx = (x) => {
            const idxF = x / res;
            const idx0 = Math.floor(idxF);
            const n = smoothed.length;
            let h, noise;
            if (idx0 < 0) {
                h = smoothed[0]; noise = s.topNoise[0];
            } else if (idx0 >= n - 1) {
                h = smoothed[n - 1]; noise = s.topNoise[n - 1];
            } else {
                const t = idxF - idx0;
                h     = smoothed[idx0]   * (1 - t) + smoothed[idx0 + 1]   * t;
                noise = s.topNoise[idx0] * (1 - t) + s.topNoise[idx0 + 1] * t;
            }
            const base  = h * edgeFactor(x, w);
            const ratio = Math.min(1, base / SNOW.TOP_NOISE_ONSET);
            const amp   = s.topNoiseAmp !== undefined ? s.topNoiseAmp : SNOW.TOP_NOISE_AMPLITUDE;
            return Math.max(0, base + noise * amp * ratio);
        };

        const topYAt = (x) => r.top - heightAtPx(x);
        const baseY  = r.top + 1.5;

        // サンプリング間隔は解像度に合わせる
        const step = res;

        ctx.save();
        ctx.shadowColor   = SNOW.STACK_SHADOW_COLOR;
        ctx.shadowBlur    = SNOW.STACK_SHADOW_BLUR;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle     = SNOW.STACK_COLOR;

        ctx.beginPath();
        ctx.moveTo(r.left - overhang, baseY);
        ctx.lineTo(r.left, topYAt(0));

        let x = step;
        while (x + step <= w - 1) {
            const cpX = r.left + x;
            const cpY = topYAt(x);
            const nx  = x + step;
            const nxV = r.left + nx;
            const nyV = topYAt(nx);
            ctx.quadraticCurveTo(cpX, cpY, (cpX + nxV) / 2, (cpY + nyV) / 2);
            x += step;
        }
        ctx.lineTo(r.left + w - 1, topYAt(w - 1));
        ctx.lineTo(r.left + w - 1 + overhang, baseY);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}
