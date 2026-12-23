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

    // Surface キャッシュ: 要素（or sentinel key）ごとに積雪データを保持し
    // 毎フレーム rect だけ更新する。こうしないと snow 配列がリセットされて積もらない。
    const surfaceCache = new Map();

    function resizeSnow(s, newWidth) {
        if (s.snow.length === newWidth) return;
        const next = new Float32Array(newWidth);
        const copy = Math.min(s.snow.length, newWidth);
        for (let i = 0; i < copy; i++) next[i] = s.snow[i];
        s.snow = next;
        if (s.kind === 'rect' || s.kind === 'ground') {
            // rect/ground は topGround が平坦なので作り直し
            s.topGround = new Float32Array(newWidth);
        }
        // text は字形依存なので再計算は recomputeMasks 側に任せる
    }

    function getOrCache(key, kind, rect, factory) {
        const existing = surfaceCache.get(key);
        if (existing) {
            existing.rect = rect;
            const w = Math.max(1, Math.ceil(rect.width));
            resizeSnow(existing, w);
            return existing;
        }
        const s = factory();
        surfaceCache.set(key, s);
        return s;
    }

    // ----- フレーム冒頭でまとめて計測 ------------------------------------
    // 現在は積雪機能を無効化。降雪のみ表示する。
    function buildSurfaces() {
        const heroRect = hero.getBoundingClientRect();
        sim.setHeroRect(heroRect);
        sim.setSurfaces([]);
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
