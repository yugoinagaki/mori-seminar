<?php

namespace Tests\Feature;

use App\Models\SecretComment;
use App\Models\SecretLike;
use App\Models\SecretPhoto;
use App\Models\SecretPost;
use App\Support\SecretGate;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecretRoomTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['app.key' => 'base64:' . base64_encode(str_repeat("\x02", 32))]);
        CarbonImmutable::setTestNow(CarbonImmutable::create(2026, 12, 22, 12, 0, 0, 'Asia/Tokyo'));

        Storage::fake('local');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function authenticatedSession(string $fingerprint = 'fp-alice'): array
    {
        return [
            SecretGate::SESSION_KEY         => true,
            SecretGate::SESSION_FINGERPRINT => $fingerprint,
        ];
    }

    public function test_認証済みでroomが表示できる(): void
    {
        $res = $this->withSession($this->authenticatedSession())->get('/u/room');
        $res->assertStatus(200);
        $res->assertSee('ゼミ生専用シークレットページ');
    }

    public function test_写真1枚ごとに1投稿が作られる(): void
    {
        $res = $this->withSession(array_merge($this->authenticatedSession(), ['_token' => 't']))
            ->post('/u/room/posts', [
                '_token'      => 't',
                'author_name' => 'アリス',
                'caption'     => 'テストキャプション',
                'photos'      => [
                    UploadedFile::fake()->image('a.jpg', 100, 100),
                    UploadedFile::fake()->image('b.png', 100, 100),
                ],
            ]);

        $res->assertRedirect();
        $this->assertSame(2, SecretPost::count());
        $this->assertSame(2, SecretPhoto::count());

        // 全投稿が同じ author_name と caption
        $posts = SecretPost::all();
        $this->assertSame(['アリス', 'アリス'], $posts->pluck('author_name')->all());
        $this->assertSame(['テストキャプション', 'テストキャプション'], $posts->pluck('caption')->all());

        // 各投稿は 1 写真を持つ
        foreach ($posts as $post) {
            $this->assertSame(1, $post->photos()->count());
        }

        $this->assertSame('アリス', session(SecretGate::SESSION_AUTHOR_NAME));
    }

    public function test_自分の投稿のみ編集できる(): void
    {
        $alicePost = SecretPost::create([
            'author_name'         => 'アリス',
            'caption'             => 'before',
            'session_fingerprint' => 'fp-alice',
        ]);

        // Bob tries to edit Alice's post
        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->patch("/u/room/posts/{$alicePost->id}", [
                '_token'      => 't',
                'author_name' => 'ボブ',
                'caption'     => 'hacked',
            ])
            ->assertStatus(404);

        $this->assertSame('before', $alicePost->fresh()->caption);

        // Alice can edit her own
        $this->withSession(array_merge($this->authenticatedSession('fp-alice'), ['_token' => 't']))
            ->patch("/u/room/posts/{$alicePost->id}", [
                '_token'      => 't',
                'author_name' => 'アリス',
                'caption'     => 'after',
            ])
            ->assertRedirect();

        $this->assertSame('after', $alicePost->fresh()->caption);
    }

    public function test_自分の投稿のみ削除できる(): void
    {
        $post = SecretPost::create([
            'author_name'         => 'アリス',
            'caption'             => null,
            'session_fingerprint' => 'fp-alice',
        ]);
        SecretPhoto::create([
            'secret_post_id' => $post->id,
            'path'           => 'secret-photos/'.$post->id.'/fake.jpg',
            'sort_order'     => 0,
        ]);

        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->delete("/u/room/posts/{$post->id}", ['_token' => 't'])
            ->assertStatus(404);
        $this->assertSame(1, SecretPost::count());

        $this->withSession(array_merge($this->authenticatedSession('fp-alice'), ['_token' => 't']))
            ->delete("/u/room/posts/{$post->id}", ['_token' => 't'])
            ->assertRedirect();
        $this->assertSame(0, SecretPost::count());
        $this->assertSame(0, SecretPhoto::count());
    }

    public function test_未認証では画像取得できない(): void
    {
        $post = SecretPost::create([
            'author_name'         => 'アリス',
            'caption'             => null,
            'session_fingerprint' => 'fp-alice',
        ]);
        $photo = SecretPhoto::create([
            'secret_post_id' => $post->id,
            'path'           => 'secret-photos/'.$post->id.'/fake.jpg',
            'sort_order'     => 0,
        ]);

        $this->get("/u/room/photos/{$photo->id}")->assertStatus(404);
    }

    public function test_いいねは一人一回まで(): void
    {
        $post = SecretPost::create([
            'author_name'         => 'アリス',
            'caption'             => null,
            'session_fingerprint' => 'fp-alice',
        ]);

        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->post("/u/room/posts/{$post->id}/likes", ['_token' => 't', 'author_name' => 'ボブ'])
            ->assertRedirect();

        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->post("/u/room/posts/{$post->id}/likes", ['_token' => 't', 'author_name' => 'ボブ2'])
            ->assertRedirect();

        $this->assertSame(1, SecretLike::where('secret_post_id', $post->id)->count());

        // 違う fingerprint なら別のいいね
        $this->withSession(array_merge($this->authenticatedSession('fp-carol'), ['_token' => 't']))
            ->post("/u/room/posts/{$post->id}/likes", ['_token' => 't', 'author_name' => 'キャロル'])
            ->assertRedirect();

        $this->assertSame(2, SecretLike::where('secret_post_id', $post->id)->count());
    }

    public function test_コメント追加と自分の削除(): void
    {
        $post = SecretPost::create([
            'author_name'         => 'アリス',
            'caption'             => null,
            'session_fingerprint' => 'fp-alice',
        ]);

        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->post("/u/room/posts/{$post->id}/comments", [
                '_token'      => 't',
                'author_name' => 'ボブ',
                'body'        => 'いいね',
            ])
            ->assertRedirect();

        $comment = SecretComment::first();
        $this->assertSame('ボブ', $comment->author_name);

        // 他人は削除できない
        $this->withSession(array_merge($this->authenticatedSession('fp-alice'), ['_token' => 't']))
            ->delete("/u/room/comments/{$comment->id}", ['_token' => 't'])
            ->assertStatus(404);
        $this->assertSame(1, SecretComment::count());

        // 本人は削除できる
        $this->withSession(array_merge($this->authenticatedSession('fp-bob'), ['_token' => 't']))
            ->delete("/u/room/comments/{$comment->id}", ['_token' => 't'])
            ->assertRedirect();
        $this->assertSame(0, SecretComment::count());
    }

    public function test_週グルーピングは月曜始まりJST(): void
    {
        // JST 2026-12-22 (火) → 週は 12/21(月) 〜 12/27(日)
        $a = new SecretPost(['author_name' => 'A', 'session_fingerprint' => 'fp-a']);
        $a->created_at = '2026-12-22 03:00:00';
        $a->updated_at = '2026-12-22 03:00:00';
        $a->save();

        // JST 2026-12-15 (火) → 週は 12/14(月) 〜 12/20(日)
        $b = new SecretPost(['author_name' => 'B', 'session_fingerprint' => 'fp-b']);
        $b->created_at = '2026-12-15 03:00:00';
        $b->updated_at = '2026-12-15 03:00:00';
        $b->save();

        $res = $this->withSession($this->authenticatedSession())->get('/u/room');
        $res->assertStatus(200);
        $res->assertSee('12月21日');
        $res->assertSee('12月14日');
    }

    public function test_撮影日がある場合は撮影日の週にグルーピング(): void
    {
        // created_at は 12/22 (12/21の週) だが representative_taken_at は 12/15 (12/14の週)
        $post = new SecretPost([
            'author_name'             => 'A',
            'session_fingerprint'     => 'fp-a',
            'representative_taken_at' => '2026-12-15 10:00:00',
        ]);
        $post->created_at = '2026-12-22 03:00:00';
        $post->updated_at = '2026-12-22 03:00:00';
        $post->save();

        $res = $this->withSession($this->authenticatedSession())->get('/u/room');
        $res->assertStatus(200);
        $res->assertSee('12月14日'); // taken_at 由来の週
        $res->assertDontSee('12月21日'); // created_at 由来の週は使われない
    }

    public function test_未認証では投稿api全部404(): void
    {
        $this->post('/u/room/posts', ['_token' => 't'])->assertStatus(404);
    }
}
