// =============================================================================
// Physics / 粒・積雪のシミュレーション
//
// 座標系: viewport 座標（px）
// 各積雪面（Surface）は rect（viewport 上の矩形）と、ローカル x の高さマップを持つ
// =============================================================================
import { SNOW } from './config.js';
import { NO_GROUND } from './text-mask.js';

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
            // 一番古いものを上書き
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

// ---- Surface（積雪面）------------------------------------------------------
// kind: 'rect' | 'text' | 'ground'
function buildNoiseProfile(width) {
    const p = new Float32Array(width);
    const phases = SNOW.NOISE_WAVELENGTHS.map(() => Math.random() * Math.PI * 2);
    for (let x = 0; x < width; x++) {
        let v = 0;
        for (let k = 0; k < SNOW.NOISE_WAVELENGTHS.length; k++) {
            const wl = SNOW.NOISE_WAVELENGTHS[k];
            v += Math.sin((x / wl) * Math.PI * 2 + phases[k]) / (k + 1);
        }
        // v: ~-1.8 ~ +1.8 → 0〜1 にマップ
        p[x] = Math.max(0, (v + 1.8) / 3.6);
    }
    return p;
}

export function makeRectSurface(el, rect, maxStack) {
    const w = Math.max(1, Math.ceil(rect.width));
    const noise = buildNoiseProfile(w);
    const snow  = new Float32Array(w);
    for (let i = 0; i < w; i++) snow[i] = noise[i] * SNOW.NOISE_AMPLITUDE * SNOW.NOISE_INIT_SCALE;
    return {
        el, kind: 'rect', rect,
        topGround: new Float32Array(w),
        snow,
        noise,
        maxStack,
    };
}

export function makeTextSurface(el, rect, mask, maxStack) {
    return {
        el, kind: 'text', rect,
        topGround: mask.topGround,
        snow: new Float32Array(mask.topGround.length),
        noise: buildNoiseProfile(mask.topGround.length),
        maxStack,
    };
}

export function makeGroundSurface(rect, maxStack) {
    const w = Math.max(1, Math.ceil(rect.width));
    const noise = buildNoiseProfile(w);
    const snow  = new Float32Array(w);
    for (let i = 0; i < w; i++) snow[i] = noise[i] * SNOW.NOISE_AMPLITUDE * SNOW.NOISE_INIT_SCALE;
    return {
        el: null, kind: 'ground', rect,
        topGround: new Float32Array(w),
        snow,
        noise,
        maxStack,
    };
}

// ---- 衝突判定 --------------------------------------------------------------
/** flake の viewport 座標 (x,y) が 積雪面 s の着地点なら true & 積雪高さを増やす */
export function tryLand(s, x, y) {
    const lx = Math.floor(x - s.rect.left);
    if (lx < 0 || lx >= s.topGround.length) return false;
    const g = s.topGround[lx];
    if (!isFinite(g)) return false;
    const ly = y - s.rect.top;
    const top = g - s.snow[lx];
    if (ly >= top && ly <= g + 4) {
        // ランダム要素:
        //  - 中心を ±LAND_CENTER_JITTER だけずらす（ムラ生成）
        //  - 加算量を ±LAND_PEAK_JITTER だけ揺らす
        //  - 広がりを ±LAND_SPREAD_JITTER だけ揺らす
        const centerJ = (Math.random() - 0.5) * 2 * SNOW.LAND_CENTER_JITTER;
        const center  = lx + centerJ;
        const peakS   = 1 + (Math.random() - 0.5) * 2 * SNOW.LAND_PEAK_JITTER;
        const spreadS = 1 + (Math.random() - 0.5) * 2 * SNOW.LAND_SPREAD_JITTER;
        const spread  = Math.max(1, SNOW.LAND_SPREAD * spreadS);
        const peak    = SNOW.LAND_PEAK * Math.max(0, peakS);
        const sigma2  = spread * spread * 0.5;
        const range   = Math.ceil(spread + Math.abs(centerJ));

        const base = Math.floor(center);
        for (let dx = -range; dx <= range; dx++) {
            const i = base + dx;
            if (i < 0 || i >= s.topGround.length) continue;
            if (!isFinite(s.topGround[i])) continue;
            const d = i - center;
            const w = Math.exp(-(d * d) / sigma2);
            const add = peak * w;
            if (s.snow[i] + add > s.maxStack) s.snow[i] = s.maxStack;
            else s.snow[i] += add;
        }
        return true;
    }
    return false;
}

/**
 * 時間経過で表面全体にうっすら積もらせる（降雪とは独立）。
 * 各列に 0〜(1+JITTER) の乱数係数で加算して、自然なムラを生成。
 * 加えて時々「ホットスポット」としてランダムな位置に厚めに盛る。
 */
export function applyPassive(s, dt) {
    const step  = dt / 16.67;
    const base  = SNOW.PASSIVE_RATE * step;
    const jit   = SNOW.PASSIVE_RATE_JITTER;
    const snow  = s.snow;
    const g     = s.topGround;
    const n     = s.noise;
    const max   = s.maxStack;
    for (let i = 0; i < snow.length; i++) {
        if (!isFinite(g[i])) continue;
        // noise プロファイルで列ごとに積もりやすさが違う → 自然なムラ
        const bias = n ? (0.3 + n[i] * 1.7) : 1;
        const r = Math.random() * (1 + jit) * bias;
        const add = base * r;
        if (snow[i] + add > max) snow[i] = max;
        else snow[i] += add;
    }

    // ホットスポット: 期待値が 1 を超える場合は複数回発生
    let chance = SNOW.HOT_SPOT_CHANCE * step;
    while (chance > 0) {
        if (Math.random() >= chance) break;
        chance -= 1;
        const center  = Math.random() * snow.length;
        const spread  = SNOW.HOT_SPOT_SPREAD * (1 + (Math.random() - 0.5) * 2 * SNOW.HOT_SPOT_SPREAD_JITTER);
        const peak    = SNOW.HOT_SPOT_PEAK   * (1 + (Math.random() - 0.5) * 2 * SNOW.HOT_SPOT_PEAK_JITTER);
        const sigma2  = Math.max(1, spread * spread * 0.5);
        const range   = Math.ceil(Math.max(1, spread));
        const baseIdx = Math.floor(center);
        for (let dx = -range; dx <= range; dx++) {
            const i = baseIdx + dx;
            if (i < 0 || i >= snow.length) continue;
            if (!isFinite(g[i])) continue;
            const d = i - center;
            const w = Math.exp(-(d * d) / sigma2);
            const add = peak * w;
            if (snow[i] + add > max) snow[i] = max;
            else snow[i] += add;
        }
    }
}

/** 水平方向に軽く平滑化（箱フィルタ）。render 直前に呼ぶ想定 */
export function smoothSnow(s, radius) {
    const n = s.snow.length;
    if (n < 2) return;
    const src = s.snow;
    const tmp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        let sum = 0, cnt = 0;
        const lo = Math.max(0, i - radius);
        const hi = Math.min(n - 1, i + radius);
        for (let k = lo; k <= hi; k++) {
            if (!isFinite(s.topGround[k])) continue;
            sum += src[k];
            cnt++;
        }
        tmp[i] = cnt ? sum / cnt : src[i];
    }
    s.snow = tmp;
}

// ---- 更新ループ ------------------------------------------------------------
export class Simulation {
    constructor({ canvas, ctx }) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.flakes = new FlakePool(this._calcMaxFlakes());
        this.spawnRate = this._calcSpawnRate();
        this.surfaces = [];
        this.heroRect = null;
        this._t = 0;
        this._primed = false;
    }

    setSurfaces(list) { this.surfaces = list; }
    setHeroRect(rect) { this.heroRect = rect; }

    _calcMaxFlakes() {
        const w = window.innerWidth || 1440;
        const n = Math.round(SNOW.FLAKES_PER_1000PX * (w / 1000));
        return Math.max(SNOW.MIN_FLAKES, Math.min(n, SNOW.MAX_FLAKES));
    }

    _calcSpawnRate() {
        const w = window.innerWidth || 1440;
        return Math.max(0.03, SNOW.SPAWN_PER_FRAME_PER_1000PX * (w / 1000));
    }

    /** 画面幅が変わったら pool と spawn 速度を再計算 */
    recalcDensity() {
        const newMax = this._calcMaxFlakes();
        if (newMax !== this.flakes.max) {
            this.flakes = new FlakePool(newMax);
            this._primed = false;
        }
        this.spawnRate = this._calcSpawnRate();
    }

    /**
     * 画面全体に粒をランダム配置して、いきなり定常状態から始める。
     * これをやらないと start 直後は上空に粒が集中して「塊 → 空白 → 定常」の
     * 不自然な立ち上がりになる。
     */
    prime() {
        if (this._primed) return;
        this._primed = true;
        const W = window.innerWidth;
        const H = window.innerHeight;
        const target = Math.round(this.flakes.max * 0.9);
        for (let i = 0; i < target; i++) {
            const x = Math.random() * W;
            const y = Math.random() * H;
            const vx = (Math.random() - 0.5) * 0.4;
            const vy = SNOW.FLAKE_FALL_MIN + Math.random() * (SNOW.FLAKE_FALL_MAX - SNOW.FLAKE_FALL_MIN);
            const rad = SNOW.FLAKE_RADIUS_MIN + Math.random() * (SNOW.FLAKE_RADIUS_MAX - SNOW.FLAKE_RADIUS_MIN);
            this.flakes.spawn(x, y, vx, vy, rad);
        }
    }

    spawnTop() {
        // 粒は常に viewport の上端から降らせる（Hero の位置に依存しない）。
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

            // 横揺れ: 位相を粒ごとにずらすため y を使う
            f.vx[i] += Math.sin((this._t + i * 7) * SNOW.FLAKE_SWAY_FREQ) * SNOW.FLAKE_SWAY_AMP * 0.02;
            f.vx[i] *= 0.995;

            f.x[i] += f.vx[i];
            f.y[i] += f.vy[i];

            // viewport 外に出たら kill（Hero の位置と無関係）
            if (f.y[i] > H + 20 || f.x[i] < -20 || f.x[i] > W + 20) {
                f.kill(i);
                continue;
            }

            // 着地判定（全 Surface をスキャン）
            for (let si = 0; si < surfaces.length; si++) {
                if (tryLand(surfaces[si], f.x[i], f.y[i])) {
                    f.kill(i);
                    break;
                }
            }
        }

        // Passive accumulation: 時間経過で全面にうっすら積もる + ランダムなホットスポット
        for (const s of surfaces) {
            if (s._activatedAt === undefined) s._activatedAt = this._t;
            if (this._t - s._activatedAt < SNOW.PASSIVE_DELAY_MS) continue;
            applyPassive(s, dt);
        }
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 積雪（描画用に軽く平滑化した一時コピーを使う。snow 本体は維持）
        ctx.fillStyle = SNOW.STACK_COLOR;
        const kernel = SNOW.STACK_SMOOTH_KERNEL;
        for (const s of this.surfaces) {
            const r = s.rect;
            const g = s.topGround;
            const smooth = this._smoothedForRender(s, kernel);

            ctx.save();
            ctx.beginPath();
            // ボタン/カードは矩形クリップ（枠の外にはみ出さない）
            ctx.rect(r.left, r.top, r.width, r.height);
            ctx.clip();

            ctx.beginPath();
            let drawing = false;
            for (let x = 0; x < g.length; x++) {
                if (!isFinite(g[x]) || smooth[x] <= 0.3) {
                    if (drawing) {
                        const prev = x - 1;
                        ctx.lineTo(r.left + prev, r.top + g[prev] + 1.5);
                        ctx.closePath();
                        ctx.fill();
                        ctx.beginPath();
                        drawing = false;
                    }
                    continue;
                }
                const vx = r.left + x;
                const topY = r.top + g[x] - smooth[x];
                const botY = r.top + g[x] + 1.5;
                if (!drawing) {
                    ctx.moveTo(vx, botY);
                    drawing = true;
                }
                ctx.lineTo(vx, topY);
            }
            if (drawing) {
                const lastIdx = g.length - 1;
                ctx.lineTo(r.left + lastIdx, r.top + g[lastIdx] + 1.5);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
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
    }

    _smoothedForRender(s, radius) {
        const n = s.snow.length;
        const src = s.snow;
        // 使い回し用バッファ
        if (!this._tmpBuf || this._tmpBuf.length < n) this._tmpBuf = new Float32Array(n);
        const out = this._tmpBuf;
        for (let i = 0; i < n; i++) {
            let sum = 0, cnt = 0;
            const lo = Math.max(0, i - radius);
            const hi = Math.min(n - 1, i + radius);
            for (let k = lo; k <= hi; k++) {
                if (!isFinite(s.topGround[k])) continue;
                sum += src[k];
                cnt++;
            }
            out[i] = cnt ? sum / cnt : 0;
        }
        return out;
    }
}
