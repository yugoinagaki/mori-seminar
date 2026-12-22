<?php

namespace App\Http\Controllers;

use App\Models\SecretComment;
use App\Models\SecretLike;
use App\Models\SecretPhoto;
use App\Models\SecretPost;
use App\Support\PhotoExif;
use App\Support\SecretGate;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class SecretRoomController extends Controller
{
    private const MAX_PHOTOS       = 6;
    private const MAX_PHOTO_KB     = 10 * 1024;
    private const CAPTION_MAX      = 500;
    private const NAME_MAX         = 60;
    private const COMMENT_MAX      = 500;
    private const PHOTO_MIME_TYPES = ['jpeg', 'png', 'webp'];

    public function index()
    {
        $posts = SecretPost::with(['photos', 'likes', 'comments'])
            ->orderByRaw('COALESCE(representative_taken_at, created_at) DESC')
            ->get();

        $weeks = $posts->groupBy(function (SecretPost $post) {
            $basis = $post->representative_taken_at ?? $post->created_at;
            $dt = CarbonImmutable::parse($basis)->setTimezone('Asia/Tokyo');
            return $dt->startOfWeek(CarbonImmutable::MONDAY)->format('Y-m-d');
        })->sortKeysDesc();

        return response()->view('secret.room', [
            'weeks'       => $weeks,
            'fingerprint' => SecretGate::fingerprint(),
            'authorName'  => SecretGate::savedAuthorName() ?? '',
        ]);
    }

    public function storePost(Request $request)
    {
        $validated = $request->validate([
            'author_name' => ['required', 'string', 'max:' . self::NAME_MAX],
            'caption'     => ['nullable', 'string', 'max:' . self::CAPTION_MAX],
            'photos'      => ['required', 'array', 'min:1', 'max:' . self::MAX_PHOTOS],
            'photos.*'    => [
                'file',
                'max:' . self::MAX_PHOTO_KB,
                'mimes:' . implode(',', self::PHOTO_MIME_TYPES),
            ],
        ]);

        $fingerprint = SecretGate::fingerprint();
        $authorName  = trim($validated['author_name']);

        $request->session()->put(SecretGate::SESSION_AUTHOR_NAME, $authorName);

        $caption = $validated['caption'] ?? null;

        DB::transaction(function () use ($request, $fingerprint, $authorName, $caption) {
            foreach ($request->file('photos') as $uploaded) {
                $takenAt = PhotoExif::takenAt($uploaded);

                $post = SecretPost::create([
                    'author_name'             => $authorName,
                    'caption'                 => $caption,
                    'session_fingerprint'     => $fingerprint,
                    'representative_taken_at' => $takenAt,
                ]);

                $path = $uploaded->store('secret-photos/' . $post->id, 'local');
                SecretPhoto::create([
                    'secret_post_id' => $post->id,
                    'path'           => $path,
                    'sort_order'     => 0,
                    'taken_at'       => $takenAt,
                ]);
            }
        });

        return redirect(SecretGate::roomUrl());
    }

    public function updatePost(Request $request, SecretPost $post)
    {
        $this->abortIfNotOwner($post);

        $validated = $request->validate([
            'author_name' => ['required', 'string', 'max:' . self::NAME_MAX],
            'caption'     => ['nullable', 'string', 'max:' . self::CAPTION_MAX],
        ]);

        $authorName = trim($validated['author_name']);
        $post->update([
            'author_name' => $authorName,
            'caption'     => $validated['caption'] ?? null,
        ]);

        $request->session()->put(SecretGate::SESSION_AUTHOR_NAME, $authorName);

        return redirect(SecretGate::roomUrl() . '#post-' . $post->id);
    }

    public function destroyPost(SecretPost $post)
    {
        $this->abortIfNotOwner($post);

        DB::transaction(function () use ($post) {
            foreach ($post->photos as $photo) {
                Storage::disk('local')->delete($photo->path);
            }
            $post->delete();
        });

        return redirect(SecretGate::roomUrl());
    }

    public function like(Request $request, SecretPost $post)
    {
        $validated = $request->validate([
            'author_name' => ['required', 'string', 'max:' . self::NAME_MAX],
        ]);

        $fingerprint = SecretGate::fingerprint();
        $authorName  = trim($validated['author_name']);

        $request->session()->put(SecretGate::SESSION_AUTHOR_NAME, $authorName);

        SecretLike::updateOrCreate(
            [
                'secret_post_id'      => $post->id,
                'session_fingerprint' => $fingerprint,
            ],
            [
                'author_name' => $authorName,
            ]
        );

        return back(fallback: SecretGate::roomUrl() . '#post-' . $post->id);
    }

    public function unlike(SecretPost $post)
    {
        SecretLike::where('secret_post_id', $post->id)
            ->where('session_fingerprint', SecretGate::fingerprint())
            ->delete();

        return back(fallback: SecretGate::roomUrl() . '#post-' . $post->id);
    }

    public function storeComment(Request $request, SecretPost $post)
    {
        $validated = $request->validate([
            'author_name' => ['required', 'string', 'max:' . self::NAME_MAX],
            'body'        => ['required', 'string', 'max:' . self::COMMENT_MAX],
        ]);

        $authorName = trim($validated['author_name']);
        $request->session()->put(SecretGate::SESSION_AUTHOR_NAME, $authorName);

        SecretComment::create([
            'secret_post_id'      => $post->id,
            'author_name'         => $authorName,
            'body'                => $validated['body'],
            'session_fingerprint' => SecretGate::fingerprint(),
        ]);

        return back(fallback: SecretGate::roomUrl() . '#post-' . $post->id);
    }

    public function destroyComment(SecretComment $comment)
    {
        if (! $comment->isOwnedBy(SecretGate::fingerprint() ?? '')) {
            abort(404);
        }
        $comment->delete();

        return back(fallback: SecretGate::roomUrl() . '#post-' . $comment->secret_post_id);
    }

    private function abortIfNotOwner(SecretPost $post): void
    {
        if (! $post->isOwnedBy(SecretGate::fingerprint() ?? '')) {
            abort(404);
        }
    }
}
