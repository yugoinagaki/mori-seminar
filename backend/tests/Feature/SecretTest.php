<?php

namespace Tests\Feature;

use App\Support\SecretGate;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SecretTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // APP_KEY を固定（phpunit.xml に APP_KEY が無くても動くように）
        config(['app.key' => 'base64:' . base64_encode(str_repeat("\x01", 32))]);

        // JST 固定: 2026-12-22 12:00
        CarbonImmutable::setTestNow(CarbonImmutable::create(2026, 12, 22, 12, 0, 0, 'Asia/Tokyo'));
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_当日トークンで偽404が返り森が1回だけ含まれる(): void
    {
        $token = SecretGate::currentToken();

        $res = $this->get("/u/{$token}");

        $res->assertStatus(404);
        $res->assertSee('404');
        $res->assertSee('Not Found');
        $this->assertSame(1, mb_substr_count($res->getContent(), '森'));
        $this->assertSame('noindex, nofollow', $res->headers->get('X-Robots-Tag'));
        $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
    }

    public function test_不正トークンで通常404が返る(): void
    {
        $res = $this->get('/u/abcdef0123456789abcdef0123456789');
        $res->assertStatus(404);
        $res->assertDontSee('森');
    }

    public function test_前日トークンで通常404が返る(): void
    {
        $prev = SecretGate::tokenForDate('2026-12-21');
        $res = $this->get("/u/{$prev}");
        $res->assertStatus(404);
        $res->assertDontSee('森');
    }

    public function test_日本時間0時でトークンが切り替わる(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::create(2026, 12, 22, 23, 59, 0, 'Asia/Tokyo'));
        $late = SecretGate::currentToken();
        $this->get("/u/{$late}")->assertStatus(404)->assertSee('森');

        CarbonImmutable::setTestNow(CarbonImmutable::create(2026, 12, 23, 0, 0, 1, 'Asia/Tokyo'));
        $next = SecretGate::currentToken();

        $this->assertNotSame($late, $next);
        $this->get("/u/{$late}")->assertStatus(404)->assertDontSee('森');
        $this->get("/u/{$next}")->assertStatus(404)->assertSee('森');
    }

    public function test_UTC0時ではトークンが切り替わらない(): void
    {
        // JST 2026-12-23 08:59 と 09:00:01 は同日
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-22 23:59:00', 'UTC'));
        $before = SecretGate::currentToken();

        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-23 00:00:01', 'UTC'));
        $after = SecretGate::currentToken();

        $this->assertSame($before, $after);
    }

    public function test_正しいパスワードでroomに入れる(): void
    {
        $token = SecretGate::currentToken();
        $password = CarbonImmutable::now('Asia/Tokyo')->format('md');

        $res = $this->withSession(['_token' => 'tt'])
            ->post("/u/{$token}/gate", ['_token' => 'tt', 'password' => $password]);
        $res->assertRedirect(SecretGate::roomUrl());

        $room = $this->get(SecretGate::roomUrl());
        $room->assertStatus(200);
        $room->assertSee('ゼミ生専用シークレットページ');
        $this->assertSame('noindex, nofollow', $room->headers->get('X-Robots-Tag'));
        $this->assertStringContainsString('no-store', (string) $room->headers->get('Cache-Control'));
    }

    public function test_誤ったパスワードでは入れない(): void
    {
        $token = SecretGate::currentToken();

        $res = $this->withSession(['_token' => 'tt'])
            ->post("/u/{$token}/gate", ['_token' => 'tt', 'password' => '0000']);

        $res->assertRedirect(SecretGate::gateUrl($token));
        $res->assertSessionHas('error', 'パスワードが違います');

        $this->get(SecretGate::roomUrl())->assertStatus(404);
    }

    public function test_未認証でroomアクセスは通常404(): void
    {
        $res = $this->get(SecretGate::roomUrl());
        $res->assertStatus(404);
        $res->assertDontSee('ゼミ生専用シークレットページ');
    }

    public function test_membersの初期HTMLに🌳と当日URLとトークンが含まれない(): void
    {
        $res = $this->get('/members');
        $res->assertStatus(200);
        $res->assertDontSee('🌳');
        $res->assertDontSee(SecretGate::fake404Url());
        $res->assertDontSee(SecretGate::currentToken());
    }
}
