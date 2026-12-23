// =============================================================================
// Snow / エントリ
// - Canvas を body に作る
// - 対象要素の矩形 / 字形マスクを集めて積雪面を構築
// - fonts.ready と hero アニメ終了を待ってから走り出す
// - visibility / IntersectionObserver / resize / news-widget 閉じを監視
//
// 段階 1: ボタン・カード・文字・下端への積雪 のみ
// 段階 2: カーソルで雪を落とす
// 段階 3: 雪玉・雪だるま
// =============================================================================
import { SNOW } from './config.js';
import {
    Simulation,
    makeRectSurface, makeGroundSurface,
} from './physics.js';

export function initSnow() {
    // ----- 事前チェック --------------------------------------------------
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const hero = document.querySelector('section.min-h-screen');
    if (!hero) return;

    // 二重初期化防止
    if (document.getElementById('snow-canvas')) return;

    // ----- Canvas --------------------------------------------------------
    const canvas = document.createElement('canvas');
    canvas.id = 'snow-canvas';
    canvas.style.cssText = `
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 45;
    `;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resizeCanvas() {
        canvas.width  = Math.floor(window.innerWidth  * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        canvas.style.width  = window.innerWidth  + 'px';
        canvas.style.height = window.innerHeight + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();

    const sim = new Simulation({ canvas, ctx });

    // ----- 積雪面の収集 --------------------------------------------------
    // レイアウトは毎フレーム冒頭にまとめて再計測する
    // 段階1 では文字への積雪は使わない（ボタン / カード / 下端のみ）
    let targets = {
        buttons: [],   // 入ゼミ情報 / 研究テーマ / 森聡教授
        card: null,    // news-widget
    };

    function collectTargets() {
        targets.buttons = Array.from(
            document.querySelectorAll('#hero-buttons a, a[href="/news?type=admission"]')
        );
        // ニュース本体（close ボタンの帯 #news-widget-header を含まない a タグ）
        targets.card = document.getElementById('news-card-container');
    }

    // Surface キャッシュ: 要素（or sentinel key）ごとに baseHeight / profile を保持。
    // 毎フレーム rect だけ更新する。
    const surfaceCache = new Map();

    /**
     * ボタンの CSS border-radius を見て、積雪の左右マージンを計算する。
     * rounded-full (border-radius: 9999px) のピルボタンに対して、雪が
     * 矩形の端まで出ないように内側に詰める。
     */
    function computeButtonInset(el, rect) {
        const cs = getComputedStyle(el);
        const brTL = parseFloat(cs.borderTopLeftRadius)  || 0;
        const brTR = parseFloat(cs.borderTopRightRadius) || 0;
        const maxR = rect.height / 2;
        return Math.min(Math.max(brTL, brTR), maxR);
    }

    /**
     * 同じ親コンテナの中で、上から他のボタンに覆われているボタン（下段）を除外する。
     * flex-wrap でモバイル表示時に下段に回ったボタンは積雪対象外になる。
     * 親が違うボタン（入ゼミ CTA など別コンテナ）とは比較しない。
     */
    function filterTopRowButtons(buttons) {
        const data = buttons.map((el) => ({
            el,
            rect: el.getBoundingClientRect(),
            parent: el.parentElement,
        }));
        return data
            .filter((me, i) => {
                for (let j = 0; j < data.length; j++) {
                    if (i === j) continue;
                    const other = data[j];
                    if (other.parent !== me.parent) continue;
                    const xOverlap = me.rect.left < other.rect.right && me.rect.right > other.rect.left;
                    const above    = other.rect.bottom <= me.rect.top + 2;
                    if (xOverlap && above) return false;
                }
                return true;
            })
            .map((d) => d.el);
    }

    /**
     * forEl の祖先を辿って、overflow:hidden が付いていない最も近い要素を返す。
     * これを「Canvas を入れる host」にすることで、要素の上方向にはみ出る
     * 雪が親の clipping で切り取られないようにする。
     * 例: news-card-container は overflow-hidden なので、host は親の news-widget になる。
     */
    function pickCanvasHost(el) {
        let cur = el;
        while (cur && cur !== document.body) {
            const cs = getComputedStyle(cur);
            if (cs.overflow !== 'hidden' && cs.overflowX !== 'hidden' && cs.overflowY !== 'hidden') {
                return cur;
            }
            cur = cur.parentElement;
        }
        return el;
    }

    /**
     * forEl 用の overlay Canvas を host の子として設置し、surface に紐付ける。
     * Canvas は host 基準の absolute positioning で forEl のすぐ上端に貼り付く。
     * host と forEl が同じ場合（overflow-hidden 無しの要素）は left:0/top:-cssH で単純。
     */
    function attachOverlayToSurface(forEl, surface, cssW, cssH) {
        const host = pickCanvasHost(forEl);
        const hostCs = getComputedStyle(host);
        if (hostCs.position === 'static') host.style.position = 'relative';

        // この forEl 用の Canvas を識別するキー
        if (!forEl.dataset.snowId) {
            forEl.dataset.snowId = 'snow-' + Math.random().toString(36).slice(2, 10);
        }
        const selector = 'canvas.snow-overlay[data-snow-target="' + forEl.dataset.snowId + '"]';
        let c = host.querySelector(':scope > ' + selector);
        if (!c) {
            c = document.createElement('canvas');
            c.className = 'snow-overlay';
            c.dataset.snowTarget = forEl.dataset.snowId;
            c.style.position = 'absolute';
            c.style.pointerEvents = 'none';
            c.style.zIndex = '1';
            host.appendChild(c);
        }

        // 位置を forEl に合わせる（host と forEl が同じなら left:0 / top:-cssH）
        const hostR = host.getBoundingClientRect();
        const elR   = forEl.getBoundingClientRect();
        c.style.left = (elR.left - hostR.left) + 'px';
        c.style.top  = (elR.top  - hostR.top - cssH) + 'px';

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.floor(cssW * dpr));
        const targetH = Math.max(1, Math.floor(cssH * dpr));
        if (c.width !== targetW)   c.width = targetW;
        if (c.height !== targetH)  c.height = targetH;
        c.style.width  = cssW + 'px';
        c.style.height = cssH + 'px';

        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        surface.canvas = c;
        surface.ctx    = ctx;
        surface.cssW   = cssW;
        surface.cssH   = cssH;
    }

    function getOrCache(key, kind, rect, factory) {
        const w = Math.max(1, Math.ceil(rect.width));
        const existing = surfaceCache.get(key);
        if (existing) {
            if (existing.width !== w) {
                // 幅が変わったら Surface を作り直し、heightMap はできる範囲でコピー
                const fresh = factory();
                const copyLen = Math.min(existing.heightMap.length, fresh.heightMap.length);
                for (let i = 0; i < copyLen; i++) fresh.heightMap[i] = existing.heightMap[i];
                surfaceCache.set(key, fresh);
                return fresh;
            }
            existing.rect = rect;
            return existing;
        }
        const s = factory();
        surfaceCache.set(key, s);
        return s;
    }

    // ----- フレーム冒頭でまとめて計測 ------------------------------------
    function buildSurfaces() {
        const surfaces = [];
        const used = new Set();
        const heroRect = hero.getBoundingClientRect();
        sim.setHeroRect(heroRect);

        // 下端の受け皿: rect.top = ビューポート最下部ライン。
        // ここに向かって雪が「上向きに」積もる（他の surface と同じ論理）。
        const vpW = window.innerWidth;
        const vpH = window.innerHeight;
        const groundRect = {
            left: 0,
            top: vpH,
            right: vpW,
            bottom: vpH,
            width: vpW,
            height: 0,
        };
        used.add('__ground__');
        surfaces.push(getOrCache('__ground__', 'ground', groundRect,
            () => makeGroundSurface(groundRect, SNOW.MAX_HEIGHT_GROUND)));

        // ボタン: 同じ親の中で他のボタンに「上から覆われている」ボタンは除外
        //  → モバイルで flex-wrap により2段になったとき、下段のボタンには積もらない
        //
        // 重要: スクロールで viewport 外に出たときも「キャッシュは保持し、
        // 描画対象リストに入れないだけ」にする。こうしないと戻ってきたときに
        // heightMap がリセットされてしまう。
        const activeButtons = filterTopRowButtons(targets.buttons);
        for (const btn of activeButtons) {
            const r = btn.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;

            const inset = computeButtonInset(btn, r);
            const effectiveRect = inset > 0 && r.width - inset * 2 > 4 ? {
                left:   r.left + inset,
                right:  r.right - inset,
                top:    r.top,
                bottom: r.bottom,
                width:  r.width - inset * 2,
                height: r.height,
            } : r;

            used.add(btn);
            const s = getOrCache(btn, 'rect', effectiveRect,
                () => makeRectSurface(btn, effectiveRect, SNOW.MAX_HEIGHT_BUTTON));
            // ボタン自身に overlay Canvas を取り付け（スクロール同期用）
            // Canvas の幅は effectiveRect、高さは 最大積雪 + 余裕
            const cssH = SNOW.MAX_HEIGHT_BUTTON + 14;
            attachOverlayToSurface(btn, s, r.width, cssH);
            s.overlayInsetX = inset;  // ボタン端から inset 分ずらす

            // 描画対象は viewport 内のみ
            if (r.bottom < 0 || r.top > window.innerHeight) continue;
            surfaces.push(s);
        }

        // ニュースカード本体
        if (targets.card && targets.card.offsetParent !== null) {
            const r = targets.card.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                used.add(targets.card);
                const s = getOrCache(targets.card, 'rect', r,
                    () => makeRectSurface(targets.card, r, SNOW.MAX_HEIGHT_CARD));
                const cssH = SNOW.MAX_HEIGHT_CARD + 14;
                attachOverlayToSurface(targets.card, s, r.width, cssH);
                s.overlayInsetX = 0;
                if (!(r.bottom < 0 || r.top > window.innerHeight)) {
                    surfaces.push(s);
                }
            }
        }

        // 使われなかったキャッシュは破棄（例: ニュースカードが閉じられた場合）
        for (const key of surfaceCache.keys()) {
            if (!used.has(key)) surfaceCache.delete(key);
        }

        sim.setSurfaces(surfaces);
    }

    // ----- 走行制御 ------------------------------------------------------
    // step は Hero 可視性と関係なく走り続ける（粒を連続的に流す）。
    // render だけ Hero が viewport 内のときに実行し、外れたら Canvas 自体を隠す。
    let running = false;
    let heroInView = true;
    let lastT = performance.now();

    function frame(now) {
        if (!running) return;
        const dt = Math.min(now - lastT, 48);
        lastT = now;

        if (document.visibilityState !== 'hidden') {
            buildSurfaces();
            sim.step(dt);
            if (heroInView) sim.render();
        }

        requestAnimationFrame(frame);
    }

    function start() {
        if (running) return;
        running = true;
        lastT = performance.now();
        sim.prime();  // 定常状態から始める（塊 → 空白 → 定常 の立ち上がりを回避）
        requestAnimationFrame(frame);
    }
    function stop() { running = false; }

    // visibility（タブが隠れたときだけ完全停止）
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') stop();
        else start();
    });

    // Hero の可視性 → Canvas の表示切り替えのみ。step は継続。
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            heroInView = entries[0].isIntersecting;
            canvas.style.visibility = heroInView ? 'visible' : 'hidden';
        }, { threshold: 0.02 });
        io.observe(hero);
    }

    // resize
    window.addEventListener('resize', () => {
        resizeCanvas();
        sim.recalcDensity();
    });

    // マウス座標の監視（pointer-events: none の Canvas の邪魔にならないよう window で受ける）
    // preventDefault は呼ばない。クリックや文字選択に一切干渉しない。
    window.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        sim.setMouse(e.clientX, e.clientY);
    }, { passive: true });

    // ニュースカードの開閉検知: 消えたら積雪は自然に次フレームで消える（Surface 再構築しているため）

    // ----- 開始タイミング ------------------------------------------------
    const heroAnimEnd = () => window.__heroAnimEnd || 0;

    Promise.resolve()
        .then(() => {
            collectTargets();
            // hero アニメ終了 + 余裕（ボタンがフェードインして位置が確定するのを待つ）
            const wait = Math.max(0, heroAnimEnd() - performance.now()) + 600;
            return new Promise((r) => setTimeout(r, wait));
        })
        .then(() => {
            start();
        });
}
