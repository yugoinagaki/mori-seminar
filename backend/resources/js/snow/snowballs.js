// =============================================================================
// Snowballs / 雪玉と雪だるま
//
// - Snowball: 位置と半径だけの軽量データ
// - Stack: 下から順に積まれた雪玉のリスト（1個なら単独雪玉、2個なら雪だるま、3個で3段雪だるま）
// - SnowballManager: スポーン/ドラッグ/重力/合体/崩壊/描画 を統括
//
// ドラッグ中は manager.heldStack が参照する Stack がカーソルに追従する。
// =============================================================================
import { SNOW } from './config.js';
import { sampleHeight } from './physics.js';

class Snowball {
    constructor(x, y, r) {
        this.x = x; this.y = y; this.r = r;
    }
}

export class Stack {
    constructor(ball) {
        this.balls = [ball];
        this.vx = 0;
        this.vy = 0;
        this.state = 'falling';   // 'falling' | 'resting' | 'held'
        this.lastCollapse = -Infinity;  // 崩壊直後の再合体禁止用
    }
    bottom() { return this.balls[0]; }
    top()    { return this.balls[this.balls.length - 1]; }
    isSnowman() { return this.balls.length >= 2; }

    /** bottom ball を (x, y) に置き、上の玉は自動配置 */
    layoutFromBottom(bx, by) {
        this.balls[0].x = bx;
        this.balls[0].y = by;
        for (let i = 1; i < this.balls.length; i++) {
            const prev = this.balls[i - 1];
            const cur  = this.balls[i];
            cur.x = prev.x;
            cur.y = prev.y - prev.r - cur.r + 2;  // 少し埋め込む
        }
    }
}

export class SnowballManager {
    constructor() {
        this.stacks = [];
        this.collectedSnow = 0;
        this.heldStack = null;
        this.heldOffsetX = 0;
        this.heldOffsetY = 0;
    }

    /** heightMap を削った量を受け取り、閾値達成でスポーン */
    addSnow(amount, x, y) {
        this.collectedSnow += amount;
        if (this.collectedSnow >= SNOW.SPAWN_THRESHOLD) {
            this.spawn(x, y);
            this.collectedSnow = 0;
        }
    }

    spawn(x, y) {
        const r = SNOW.INITIAL_RADIUS;
        const ball = new Snowball(x, y - r, r);
        const stack = new Stack(ball);
        stack.state = 'falling';
        this.stacks.push(stack);
        while (this.stacks.length > SNOW.MAX_SNOWBALLS) {
            this.stacks.shift();
        }
    }

    /** (x,y) にある最も手前の stack を返す。無ければ null */
    pickAt(x, y) {
        for (let i = this.stacks.length - 1; i >= 0; i--) {
            const s = this.stacks[i];
            for (const b of s.balls) {
                if (Math.hypot(b.x - x, b.y - y) <= b.r + 2) return s;
            }
        }
        return null;
    }

    /** マウス押下時: カーソル下に stack があれば掴む */
    tryStartHold(x, y) {
        const s = this.pickAt(x, y);
        if (!s) return false;
        this.heldStack = s;
        s.state = 'held';
        this.heldOffsetX = x - s.bottom().x;
        this.heldOffsetY = y - s.bottom().y;
        // 手前に持ってくる（描画順）
        this.stacks = this.stacks.filter(k => k !== s).concat([s]);
        return true;
    }

    /** ドラッグ更新（カーソル追従）。dx は前フレームからの横移動（成長判定に使う） */
    updateHeld(x, y, dxPrev, surfaces) {
        if (!this.heldStack) return;
        const nx = x - this.heldOffsetX;
        const ny = y - this.heldOffsetY;
        this.heldStack.layoutFromBottom(nx, ny);
        // 単独雪玉なら、転がし成長
        if (this.heldStack.balls.length === 1) {
            this._rollGrow(this.heldStack.balls[0], dxPrev, surfaces);
        }
    }

    /** マウス解放時 */
    release(surfaces, spraySpawner) {
        if (!this.heldStack) return;
        const dropped = this.heldStack;
        this.heldStack = null;
        dropped.state = 'falling';
        dropped.vx = 0;
        dropped.vy = 0;

        // 合体判定（崩壊 or 成功 or 何もなし）
        this._tryMerge(dropped, surfaces, spraySpawner);
    }

    _rollGrow(ball, dx, surfaces) {
        if (ball.r >= SNOW.MAX_RADIUS) return;
        if (Math.abs(dx) < 0.3) return;
        const ballBottomY = ball.y + ball.r;
        for (const s of surfaces) {
            if (ball.x < s.rect.left || ball.x > s.rect.right) continue;
            const localX = ball.x - s.rect.left;
            const h = sampleHeight(s, localX);
            const topY = s.rect.top - h;
            if (ballBottomY < topY - 6 || ballBottomY > topY + 12) continue;
            if (h < 1) continue;

            const res = s.resolution;
            const centerIdxF = localX / res;
            const radius = ball.r;
            const rangeIdx = Math.ceil(radius / res);
            const baseIdx  = Math.round(centerIdxF);
            const n = s.heightMap.length;
            const amount = Math.abs(dx) * 0.5;
            let totalCarved = 0;
            for (let di = -rangeIdx; di <= rangeIdx; di++) {
                const idx = baseIdx + di;
                if (idx < 0 || idx >= n) continue;
                const dxPx = (idx - centerIdxF) * res;
                const t = Math.max(0, 1 - (dxPx * dxPx) / (radius * radius));
                if (t <= 0) continue;
                const dec = amount * t;
                const prev = s.heightMap[idx];
                s.heightMap[idx] = Math.max(0, prev - dec);
                totalCarved += prev - s.heightMap[idx];
            }
            if (totalCarved > 0) {
                ball.r = Math.min(SNOW.MAX_RADIUS, ball.r + totalCarved * SNOW.ROLL_GROWTH);
            }
            break;
        }
    }

    _tryMerge(dropped, surfaces, spraySpawner) {
        const droppedBottom = dropped.bottom();
        for (const target of this.stacks) {
            if (target === dropped) continue;
            if (target.state !== 'resting') continue;
            if (performance.now() - target.lastCollapse < SNOW.COLLAPSE_GRACE_MS) continue;

            const top = target.top();
            const dx = droppedBottom.x - top.x;
            if (Math.abs(dx) > top.r * SNOW.MERGE_H_TOL) continue;

            // dropped bottom が top の近く（真上あたり）にあるか
            const droppedBottomY = droppedBottom.y + droppedBottom.r;
            const topTopY        = top.y - top.r;
            if (droppedBottomY > top.y + top.r || droppedBottomY < topTopY - SNOW.MERGE_V_TOL) continue;

            // バランス判定
            if (droppedBottom.r > top.r * SNOW.BALANCE_RATIO) {
                this._collapse(target, dropped, surfaces, spraySpawner);
                return;
            }
            this._stackOn(target, dropped);
            return;
        }
    }

    _stackOn(target, dropped) {
        // dropped の全 balls を target に積む
        for (const b of dropped.balls) target.balls.push(b);
        this.stacks = this.stacks.filter(s => s !== dropped);
        // 下から整列
        const bottom = target.balls[0];
        target.layoutFromBottom(bottom.x, bottom.y);
    }

    _collapse(target, dropped, surfaces, spraySpawner) {
        const allBalls = [...target.balls, ...dropped.balls];
        const perBall = Math.max(4, Math.ceil(SNOW.COLLAPSE_SPRAY / allBalls.length));
        for (const b of allBalls) {
            spraySpawner(b.x, b.y - b.r * 0.3, perBall);
        }
        // 直下に雪を還元
        for (const b of allBalls) {
            for (const s of surfaces) {
                if (b.x < s.rect.left || b.x > s.rect.right) continue;
                const localX = b.x - s.rect.left;
                const res = s.resolution;
                const idx = Math.round(localX / res);
                if (idx >= 0 && idx < s.heightMap.length) {
                    const add = SNOW.COLLAPSE_RESTORE;
                    s.heightMap[idx]     = Math.min(s.maxHeight, s.heightMap[idx] + add);
                    if (idx - 1 >= 0)                   s.heightMap[idx - 1] = Math.min(s.maxHeight, s.heightMap[idx - 1] + add * 0.5);
                    if (idx + 1 < s.heightMap.length)   s.heightMap[idx + 1] = Math.min(s.maxHeight, s.heightMap[idx + 1] + add * 0.5);
                }
                break;
            }
        }
        this.stacks = this.stacks.filter(s => s !== target && s !== dropped);
    }

    step(dt, surfaces) {
        const H = window.innerHeight;
        const W = window.innerWidth;

        for (const stack of this.stacks) {
            if (stack === this.heldStack) continue;
            if (stack.state === 'resting') continue;

            const bottom = stack.bottom();
            stack.vy += SNOW.BALL_GRAVITY * dt;
            stack.vx *= SNOW.BALL_FRICTION;
            const nx = bottom.x + stack.vx * dt / 16.67;
            const ny = bottom.y + stack.vy * dt / 16.67;
            stack.layoutFromBottom(nx, ny);

            // 着地
            const groundY = this._findGroundY(bottom.x, surfaces);
            if (bottom.y + bottom.r >= groundY) {
                stack.layoutFromBottom(bottom.x, groundY - bottom.r);
                stack.vy = 0;
                stack.vx *= 0.6;
                if (Math.abs(stack.vx) < 0.05) stack.vx = 0;
                stack.state = 'resting';
            } else {
                stack.state = 'falling';
            }
        }

        // 画面外落下で消す
        this.stacks = this.stacks.filter(s => {
            const b = s.bottom();
            return b.x > -200 && b.x < W + 200 && b.y < H + 400;
        });
    }

    _findGroundY(x, surfaces) {
        let best = Infinity;
        for (const s of surfaces) {
            if (x < s.rect.left || x > s.rect.right) continue;
            const localX = x - s.rect.left;
            const h = sampleHeight(s, localX);
            const topY = s.rect.top - h;
            if (topY < best) best = topY;
        }
        return best;
    }

    render(ctx) {
        for (const stack of this.stacks) {
            this._drawBalls(ctx, stack);
            this._drawDecorations(ctx, stack);
        }
    }

    _drawBalls(ctx, stack) {
        ctx.save();
        ctx.fillStyle   = SNOW.SNOWBALL_COLOR;
        ctx.strokeStyle = SNOW.SNOWBALL_EDGE;
        ctx.lineWidth   = 1;
        ctx.shadowColor = 'rgba(0,0,0,0.18)';
        ctx.shadowBlur  = 6;
        ctx.shadowOffsetY = 2;
        for (const b of stack.balls) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        // 輪郭
        ctx.save();
        ctx.strokeStyle = SNOW.SNOWBALL_EDGE;
        ctx.lineWidth = 1;
        for (const b of stack.balls) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawDecorations(ctx, stack) {
        const n = stack.balls.length;
        if (n < 2) return;

        if (n === 2) {
            const [body, head] = stack.balls;
            this._drawArms(ctx, body);
            this._drawFace(ctx, head);
            return;
        }
        if (n >= 3) {
            const bottom = stack.balls[0];
            const middle = stack.balls[1];
            const head   = stack.balls[stack.balls.length - 1];
            this._drawArms(ctx, middle);
            this._drawButtons(ctx, middle);
            this._drawScarf(ctx, middle, head);
            this._drawFace(ctx, head);
            return;
        }
    }

    _drawFace(ctx, head) {
        ctx.save();
        ctx.fillStyle = SNOW.EYE_COLOR;
        const eyeR = Math.max(1.8, head.r * 0.12);
        const eyeDx = head.r * 0.32;
        const eyeDy = head.r * 0.22;
        ctx.beginPath();
        ctx.arc(head.x - eyeDx, head.y - eyeDy, eyeR, 0, Math.PI * 2);
        ctx.arc(head.x + eyeDx, head.y - eyeDy, eyeR, 0, Math.PI * 2);
        ctx.fill();

        // ニンジン鼻（三角）
        ctx.fillStyle = SNOW.NOSE_COLOR;
        const noseL = head.r * 0.55;
        ctx.beginPath();
        ctx.moveTo(head.x,           head.y - head.r * 0.02);
        ctx.lineTo(head.x,           head.y + head.r * 0.18);
        ctx.lineTo(head.x + noseL,   head.y + head.r * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    _drawArms(ctx, body) {
        ctx.save();
        ctx.strokeStyle = SNOW.ARM_COLOR;
        ctx.lineWidth = Math.max(2, body.r * 0.08);
        ctx.lineCap = 'round';

        const sy = body.y - body.r * 0.15;
        // 左腕
        ctx.beginPath();
        ctx.moveTo(body.x - body.r * 0.75, sy);
        ctx.lineTo(body.x - body.r * 1.9,  sy - body.r * 0.55);
        ctx.stroke();
        // 右腕
        ctx.beginPath();
        ctx.moveTo(body.x + body.r * 0.75, sy);
        ctx.lineTo(body.x + body.r * 1.9,  sy - body.r * 0.55);
        ctx.stroke();
        // 枝分かれ（小枝）
        const branch = (fromX, fromY, toX, toY) => {
            ctx.beginPath();
            ctx.moveTo(fromX, fromY);
            ctx.lineTo(toX, toY);
            ctx.stroke();
        };
        branch(body.x - body.r * 1.5, sy - body.r * 0.32,
               body.x - body.r * 1.9, sy - body.r * 0.75);
        branch(body.x + body.r * 1.5, sy - body.r * 0.32,
               body.x + body.r * 1.9, sy - body.r * 0.75);
        ctx.restore();
    }

    _drawButtons(ctx, body) {
        ctx.save();
        ctx.fillStyle = SNOW.BUTTON_COLOR;
        const btnR = Math.max(1.8, body.r * 0.11);
        ctx.beginPath();
        ctx.arc(body.x, body.y - body.r * 0.25, btnR, 0, Math.PI * 2);
        ctx.arc(body.x, body.y + body.r * 0.05, btnR, 0, Math.PI * 2);
        ctx.arc(body.x, body.y + body.r * 0.35, btnR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    _drawScarf(ctx, middle, head) {
        ctx.save();
        ctx.fillStyle = SNOW.SCARF_COLOR;
        // 首 Y = (middle 上端 + head 下端) の中間
        const neckY = (middle.y - middle.r + head.y + head.r) / 2;
        const w = head.r * 2.3;
        const h = Math.max(4, head.r * 0.32);
        // 巻き部分
        ctx.fillRect(head.x - w / 2, neckY - h / 2, w, h);
        // 垂れ下がり
        const tailW = head.r * 0.45;
        const tailH = head.r * 1.1;
        ctx.fillRect(head.x + head.r * 0.35, neckY + h / 2, tailW, tailH);
        // 先端のフリンジ
        ctx.fillRect(head.x + head.r * 0.35, neckY + h / 2 + tailH, tailW, 3);
        ctx.restore();
    }
}
