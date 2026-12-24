// =============================================================================
// Snow / 雪の演出 — 全ての定数はここに集約する
// =============================================================================
export const SNOW = {
    // --- 降雪（密度は画面幅に比例） ---
    FLAKES_PER_1000PX: 60,
    SPAWN_PER_FRAME_PER_1000PX: 0.22,
    MIN_FLAKES: 18,
    MAX_FLAKES: 140,
    FLAKE_RADIUS_MIN: 0.8,
    FLAKE_RADIUS_MAX: 2.2,
    FLAKE_FALL_MIN: 0.15,
    FLAKE_FALL_MAX: 0.42,
    FLAKE_SWAY_AMP: 0,
    FLAKE_SWAY_FREQ: 0.015,
    FLAKE_COLOR: 'rgba(255,255,255,0.92)',

    // --- 動的ハイトマップ ---
    // 各 surface は横方向に HEIGHT_RESOLUTION_PX ごとの高さ配列を持つ
    HEIGHT_RESOLUTION_PX: 6,

    // --- 積雪の上限（天井、px） ---
    MAX_HEIGHT_BUTTON: 30,
    MAX_HEIGHT_CARD: 32,
    MAX_HEIGHT_GROUND: 110,

    // --- 1 粒着地時のガウシアン加算 ---
    LAND_PEAK: 0.4,                     // 中心列への加算量（小さく）
    LAND_SPREAD_PX: 35,                 // 加算の広がり（広く）

    // --- 両端の丸み（smoothstep で 0→1） ---
    EDGE_SMOOTH_PX: 22,

    // --- 底辺の外側へのはみ出し（雪の布団感） ---
    BASE_OVERHANG_PX: 3,

    // --- 色（単層、薄い白シャドウのみ） ---
    STACK_COLOR: '#f8fafc',
    STACK_SHADOW_COLOR: 'rgba(255, 255, 255, 0.3)',
    STACK_SHADOW_BLUR: 6,

    // --- 描画時のスムージング ---
    RENDER_SMOOTH_PASSES: 3,            // 移動平均の反復回数

    // --- 表面ノイズ（積もりすぎても平坦にならないよう凹凸を残す） ---
    // UI 要素は幅 150〜260px なので短い波長、下端は 1440〜1920px の広い面なので長波長
    TOP_NOISE_WAVELENGTHS:        [55, 110, 190],
    TOP_NOISE_WAVELENGTHS_GROUND: [280, 540, 880],
    TOP_NOISE_WEIGHTS: [1.0, 0.6, 0.4],
    TOP_NOISE_AMPLITUDE: 3.2,            // UI 要素の振幅（px）
    TOP_NOISE_AMPLITUDE_GROUND: 14,      // 下端の振幅（大きな丘になる）
    TOP_NOISE_ONSET: 8,                  // この高さを超えたらフルノイズ

    // --- Ground 帯（下端の受け皿） ---
    GROUND_BAND_PX: 200,

    // --- カーソルで削る ---
    CARVE_RADIUS: 24,                   // カーソル中心からこの半径を削る
    CARVE_DEPTH: 0.9,                   // 1 フレームで中心が減る量 (px)
    CARVE_MIN_SPEED: 0.6,               // これ未満の移動では削らない（静止中の誤反応回避）
    CARVE_BOTTOM_MARGIN: 8,             // 雪の底辺より下の判定余裕
    CURSOR_REACH_Y: 20,                 // カーソル hotspot から下 N px まで判定（矢印の長さ分）

    // --- 雪しぶき（削った瞬間に飛び散るパーティクル） ---
    MAX_SPRAY: 120,
    SPRAY_COUNT_PER_CARVE: 6,
    SPRAY_SPEED_MIN: 1.4,
    SPRAY_SPEED_MAX: 3.8,
    SPRAY_GRAVITY: 0.00040,             // px/ms^2
    SPRAY_LIFE_MS: 550,
    SPRAY_RADIUS_MIN: 0.9,
    SPRAY_RADIUS_MAX: 2.2,
    SPRAY_COLOR: 'rgba(255, 255, 255, 0.9)',
    SPRAY_CURSOR_DRAG: 0.35,            // カーソルの移動方向への引きずり係数

    // --- 雪玉 ---
    MAX_SNOWBALLS: 6,                   // 同時存在数
    SPAWN_THRESHOLD: 20,                // collectedSnow (px) がこれを超えたら 1 つ生成
    INITIAL_RADIUS: 10,
    MAX_RADIUS: 38,
    ROLL_GROWTH: 0.045,                 // 1px 削るごとに半径が増える量
    BALL_GRAVITY: 0.0012,               // px/ms^2
    BALL_FRICTION: 0.90,
    MERGE_H_TOL: 1.0,                   // 水平距離が top.r × これ以内で合体判定
    MERGE_V_TOL: 40,                    // 垂直の許容 px
    BALANCE_RATIO: 1.05,                // 上の玉がこれ以下なら積める

    // --- 崩壊 ---
    COLLAPSE_SPRAY: 36,                 // 粒数
    COLLAPSE_RESTORE: 10,               // 直下 heightMap に加算する量
    COLLAPSE_GRACE_MS: 1000,

    // --- 雪玉と雪だるまの色 ---
    SNOWBALL_COLOR: '#ffffff',
    SNOWBALL_EDGE: 'rgba(170, 200, 230, 0.55)',
    EYE_COLOR: '#1a1a1a',
    NOSE_COLOR: '#f97316',
    ARM_COLOR: '#6b3a1c',
    BUTTON_COLOR: '#1a1a1a',
    SCARF_COLOR: '#c0392b',
};
