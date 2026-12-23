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
    MAX_HEIGHT_BUTTON: 16,
    MAX_HEIGHT_CARD: 18,
    MAX_HEIGHT_GROUND: 52,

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

    // --- Ground 帯（下端の受け皿） ---
    GROUND_BAND_PX: 200,
};
