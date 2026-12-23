// =============================================================================
// Text mask / 字形マスク
// テキスト要素の上端（文字の最上段ピクセル）を x 列ごとに計測する
// = 空白はスキップされ、字の形に沿って雪が積もる
// =============================================================================

/**
 * 要素の computed style から Canvas 用の font 文字列を作る
 */
function fontStringFrom(el) {
    const cs = getComputedStyle(el);
    const style  = cs.fontStyle || 'normal';
    const weight = cs.fontWeight || '400';
    const size   = cs.fontSize || '16px';
    const family = cs.fontFamily || 'sans-serif';
    return `${style} ${weight} ${size} ${family}`;
}

/**
 * テキストを描いて、x 列ごとの最上段 Y を Float32Array で返す。
 *
 * @param {HTMLElement} el テキスト要素（innerText を使う）
 * @returns {{ width:number, height:number, topGround:Float32Array } | null}
 */
export function buildTextMask(el) {
    if (!el) return null;
    const text = (el.innerText || el.textContent || '').trim();
    if (!text) return null;

    const rect = el.getBoundingClientRect();
    const width  = Math.ceil(rect.width);
    const height = Math.ceil(rect.height);
    if (width <= 0 || height <= 0) return null;

    const cs = getComputedStyle(el);
    const letterSpacing = cs.letterSpacing && cs.letterSpacing !== 'normal' ? cs.letterSpacing : '0px';
    const align = cs.textAlign; // 'center', 'start' など

    const off = document.createElement('canvas');
    off.width  = width;
    off.height = height;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.clearRect(0, 0, width, height);
    ctx.font = fontStringFrom(el);
    // letterSpacing は Canvas API では 2024 以降広く利用可能だが未対応は無視される
    try { ctx.letterSpacing = letterSpacing; } catch (_) {}
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';

    // ベースラインは行の下から約 20% 上。font-size によって揺れるがおおよそで OK
    const baseY = Math.floor(height * 0.78);

    // 水平位置（text-align）
    let x0 = 0;
    const w = ctx.measureText(text).width;
    if (align === 'center' || align === '-webkit-center') {
        x0 = Math.floor((width - w) / 2);
    } else if (align === 'right' || align === 'end') {
        x0 = Math.floor(width - w);
    }
    if (x0 < 0) x0 = 0;

    ctx.fillText(text, x0, baseY);

    const img = ctx.getImageData(0, 0, width, height).data;
    const topGround = new Float32Array(width);
    const NONE = Infinity;
    topGround.fill(NONE);

    for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
            const alpha = img[(y * width + x) * 4 + 3];
            if (alpha > 32) { topGround[x] = y; break; }
        }
    }

    return { width, height, topGround };
}

/**
 * 「地面なし」（空白列）のセンチネル値。physics 側で参照される。
 */
export const NO_GROUND = Infinity;
