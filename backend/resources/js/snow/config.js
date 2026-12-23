// =============================================================================
// Snow / 雪の演出 — 全ての定数はここに集約する
// 粒の密度、積もる高さ、カーソルの強さ、雪玉・雪だるまのしきい値などを調整する
// =============================================================================
export const SNOW = {
    // --- 降雪（密度は画面幅に比例、粒の寿命も加味） ---
    FLAKES_PER_1000PX: 60,               // 1000px あたりの目標粒数
    SPAWN_PER_FRAME_PER_1000PX: 0.22,    // 1000px あたりの 1 フレーム spawn 期待値
    MIN_FLAKES: 18,                      // モバイルでも最低これだけは
    MAX_FLAKES: 140,                     // 広い画面でも上限
    FLAKE_RADIUS_MIN: 0.8,
    FLAKE_RADIUS_MAX: 2.2,
    FLAKE_FALL_MIN: 0.15,       // しっとり落ちる速度（0.5 倍）
    FLAKE_FALL_MAX: 0.42,
    FLAKE_SWAY_AMP: 0,      // 横揺れ無効（有効にすると時間経過で群がうねる）
    FLAKE_SWAY_FREQ: 0.015,
    FLAKE_COLOR: 'rgba(255,255,255,0.92)',

    // --- 積雪の最大高さ（事実上の上限なし、暴走防止の天井） ---
    STACK_MAX_BUTTON: 200,
    STACK_MAX_CARD: 200,
    STACK_MAX_GROUND: 300,

    // --- 積雪の見た目 ---
    STACK_COLOR: 'rgba(255,255,255,0.97)',
    LAND_SPREAD: 5,
    LAND_PEAK: 8.0,
    LAND_PEAK_JITTER: 0.5,
    LAND_CENTER_JITTER: 3,
    LAND_SPREAD_JITTER: 0.4,
    STACK_SMOOTH_KERNEL: 2,

    // --- Passive accumulation（降雪と無関係に時間で積もる） ---
    PASSIVE_DELAY_MS: 150,
    PASSIVE_RATE: 0.9,
    PASSIVE_RATE_JITTER: 2.0,
    HOT_SPOT_CHANCE: 1.4,          // 1 超は複数回発生の期待値
    HOT_SPOT_PEAK: 12,
    HOT_SPOT_PEAK_JITTER: 0.8,
    HOT_SPOT_SPREAD: 22,
    HOT_SPOT_SPREAD_JITTER: 0.7,

    // --- ベースライン noise（最初から静的なムラをプレ生成） ---
    NOISE_AMPLITUDE: 14,           // noise プロファイルの最大振幅
    NOISE_WAVELENGTHS: [28, 90, 180], // 3 層の正弦波を重ねて疑似 Perlin
    NOISE_INIT_SCALE: 1.0,         // 起動時に適用する倍率

    // --- Ground 帯の見える厚み（下端の雪の受け皿） ---
    GROUND_BAND_PX: 300,

    // --- カーソル（不可視の円） ---
    CURSOR_RADIUS: 22,
    CURSOR_MOVE_EPSILON: 0.6,   // これ未満の移動では反応しない（スクロール由来を無視）
    CURSOR_SCATTER_SPEED: 7,    // この速度以上だと雪が粒になって飛び散る
    CURSOR_PUSH_FORCE: 0.55,
    CURSOR_GATHER_SPEED_MAX: 3, // この速度以下のゆっくり横押しで雪玉化しやすい
    CURSOR_SAMPLE_STEP: 6,      // CCD の線分サンプル間隔（px）

    // --- 雪玉 ---
    MAX_SNOWBALLS: 8,
    SNOWBALL_RADIUS_MIN: 6,
    SNOWBALL_RADIUS_MAX: 46,
    SNOWBALL_GROW_RATE: 0.08,
    SNOWBALL_FRICTION: 0.92,
    SNOWBALL_GRAVITY: 0.35,

    // --- 雪だるま ---
    SNOWMAN_MIN_RADIUS: 26,     // この半径以上の雪玉同士で雪だるま化する
    SNOWMAN_SMALL_MERGE: 18,    // 小さい雪玉同士はぶつかると単に合体
    SNOWMAN_GRACE_MS: 1000,     // 崩壊直後の再合体禁止時間
    SNOWMAN_SHAKE_V: 2,         // この速度で当たると揺れる
    SNOWMAN_CRUMBLE_V: 8,       // この速度で当たると崩れる

    // --- 性能 ---
    TARGET_MS: 1000 / 60,
    SKIP_IF_HIDDEN: true,
};
