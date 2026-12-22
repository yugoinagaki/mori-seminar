@extends('layouts.app')

@section('title', '')

@section('content')
@php
    use Carbon\CarbonImmutable;
    $myFingerprint = $fingerprint;
@endphp

<div class="max-w-3xl mx-auto px-4 md:px-6 pt-24 pb-24">
    <header class="mb-10">
        <p class="text-[10px] tracking-[0.4em] uppercase text-gray-400 mb-2">Members Only</p>
        <h1 class="text-2xl md:text-3xl font-bold text-gray-900">ゼミ生専用シークレットページ</h1>
        <p class="mt-2 text-sm text-gray-500">写真と短いひとことを置いていける場所。週ごとにまとまります。</p>
    </header>

    {{-- 投稿フォーム --}}
    <section class="mb-14 border border-gray-200 bg-white">
        <details class="group" @if($errors->isNotEmpty()) open @endif>
            <summary class="list-none flex items-center justify-between px-5 py-4 cursor-pointer select-none">
                <span class="text-sm font-semibold text-gray-800">新しく投稿する</span>
                <span class="text-xs text-gray-400 group-open:hidden">タップで開く</span>
                <span class="text-xs text-gray-400 hidden group-open:inline">閉じる</span>
            </summary>
            <form action="/u/room/posts" method="POST" enctype="multipart/form-data" class="px-5 pb-5 pt-2 space-y-4">
                @csrf
                <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1.5">お名前</label>
                    <input type="text" name="author_name" required maxlength="60"
                           value="{{ old('author_name', $authorName) }}"
                           class="w-full px-3 py-2 border border-gray-300 focus:border-primary-700 focus:ring-1 focus:ring-primary-700 outline-none text-sm">
                    @error('author_name')<p class="mt-1 text-xs text-red-600">{{ $message }}</p>@enderror
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1.5">ひとこと（任意、500字まで）</label>
                    <textarea name="caption" rows="3" maxlength="500"
                              class="w-full px-3 py-2 border border-gray-300 focus:border-primary-700 focus:ring-1 focus:ring-primary-700 outline-none text-sm">{{ old('caption') }}</textarea>
                    @error('caption')<p class="mt-1 text-xs text-red-600">{{ $message }}</p>@enderror
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-600 mb-1.5">写真（1〜6枚、各10MBまで、jpeg/png/webp）</label>
                    <input type="file" name="photos[]" multiple required accept="image/jpeg,image/png,image/webp"
                           class="block w-full text-sm text-gray-700 file:mr-3 file:py-1.5 file:px-3 file:border-0 file:bg-primary-700 file:text-white file:text-xs file:font-semibold hover:file:bg-primary-800">
                    @error('photos')<p class="mt-1 text-xs text-red-600">{{ $message }}</p>@enderror
                    @error('photos.*')<p class="mt-1 text-xs text-red-600">{{ $message }}</p>@enderror
                </div>
                <button type="submit" class="w-full py-2.5 bg-primary-700 text-white text-sm font-semibold hover:bg-primary-800 transition-colors">
                    投稿する
                </button>
            </form>
        </details>
    </section>

    @forelse($weeks as $weekStart => $postsInWeek)
        @php
            $start = CarbonImmutable::parse($weekStart, 'Asia/Tokyo');
            $end   = $start->addDays(6);
        @endphp
        <section class="mb-14">
            <div class="flex items-baseline gap-3 mb-5 pb-2 border-b border-gray-200">
                <h2 class="text-sm font-bold text-gray-900">
                    {{ $start->format('n月j日') }} – {{ $end->format('n月j日') }}
                </h2>
                <span class="text-[10px] font-mono text-gray-400 tracking-wider">
                    {{ $start->format('Y') }} · week of {{ $start->format('M j') }}
                </span>
            </div>

            <div class="space-y-10">
            @foreach($postsInWeek as $post)
                @php
                    $isOwner    = $myFingerprint !== null && $post->isOwnedBy($myFingerprint);
                    $likeCount  = $post->likes->count();
                    $likedByMe  = $myFingerprint !== null
                        && $post->likes->firstWhere('session_fingerprint', $myFingerprint) !== null;
                    $likeNames  = $post->likes->pluck('author_name')->all();
                @endphp
                <article id="post-{{ $post->id }}" class="border border-gray-200 bg-white">
                    <header class="flex items-center justify-between px-5 pt-4">
                        <div>
                            <p class="text-sm font-semibold text-gray-900">{{ $post->author_name }}</p>
                            <p class="text-[11px] text-gray-400 mt-0.5">
                                {{ CarbonImmutable::parse($post->created_at)->setTimezone('Asia/Tokyo')->format('n/j H:i') }}
                            </p>
                        </div>
                        @if($isOwner)
                        <details class="relative">
                            <summary class="list-none cursor-pointer text-gray-400 hover:text-gray-700 px-2 py-1">⋯</summary>
                            <div class="absolute right-0 top-8 bg-white border border-gray-200 shadow-md min-w-[9rem] z-10">
                                <button type="button"
                                        onclick="document.getElementById('edit-post-{{ $post->id }}').showModal()"
                                        class="block w-full text-left px-3 py-2 text-xs hover:bg-gray-50">編集</button>
                                <form action="/u/room/posts/{{ $post->id }}" method="POST"
                                      onsubmit="return confirm('この投稿を削除しますか？');">
                                    @csrf
                                    @method('DELETE')
                                    <button type="submit" class="block w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50">削除</button>
                                </form>
                            </div>
                        </details>
                        @endif
                    </header>

                    @if($post->photos->isNotEmpty())
                    @php
                        $cols = min($post->photos->count(), 3);
                        $colClass = $cols === 1 ? 'grid-cols-1' : ($cols === 2 ? 'grid-cols-2' : 'grid-cols-3');
                    @endphp
                    <div class="mt-3 grid {{ $colClass }} gap-0.5 bg-gray-100">
                        @foreach($post->photos as $photo)
                        <a href="/u/room/photos/{{ $photo->id }}" target="_blank" rel="noopener" class="block aspect-square overflow-hidden bg-gray-50">
                            <img src="/u/room/photos/{{ $photo->id }}" alt="" loading="lazy"
                                 class="w-full h-full object-cover">
                        </a>
                        @endforeach
                    </div>
                    @endif

                    @if($post->caption)
                    <p class="px-5 pt-4 text-sm text-gray-800 whitespace-pre-wrap break-words">{{ $post->caption }}</p>
                    @endif

                    {{-- Likes --}}
                    <div class="px-5 pt-3 flex items-center gap-3">
                        @if($likedByMe)
                            <form action="/u/room/posts/{{ $post->id }}/likes" method="POST" class="inline">
                                @csrf
                                @method('DELETE')
                                <button type="submit" class="inline-flex items-center gap-1.5 text-primary-700 text-xs font-semibold" title="いいねを取り消す">
                                    ♥ <span>{{ $likeCount }}</span>
                                </button>
                            </form>
                        @else
                            <form action="/u/room/posts/{{ $post->id }}/likes" method="POST" class="inline">
                                @csrf
                                <input type="hidden" name="author_name" value="{{ $authorName }}">
                                <button type="submit" class="inline-flex items-center gap-1.5 text-gray-400 hover:text-primary-700 text-xs font-semibold">
                                    ♡ <span>{{ $likeCount }}</span>
                                </button>
                            </form>
                        @endif

                        @if(! empty($likeNames))
                        <span class="text-[11px] text-gray-500" title="{{ implode(', ', $likeNames) }}">
                            {{ \Illuminate\Support\Str::limit(implode(', ', $likeNames), 40) }}
                        </span>
                        @endif
                    </div>

                    {{-- Comments --}}
                    <div class="px-5 py-4 mt-2 border-t border-gray-100">
                        @foreach($post->comments as $comment)
                        @php $commentIsMine = $myFingerprint !== null && $comment->isOwnedBy($myFingerprint); @endphp
                        <div class="flex items-start gap-2 py-1.5 text-sm">
                            <span class="font-semibold text-gray-800 shrink-0">{{ $comment->author_name }}</span>
                            <span class="text-gray-700 flex-1 break-words whitespace-pre-wrap">{{ $comment->body }}</span>
                            @if($commentIsMine)
                            <form action="/u/room/comments/{{ $comment->id }}" method="POST" class="shrink-0"
                                  onsubmit="return confirm('このコメントを削除しますか？');">
                                @csrf
                                @method('DELETE')
                                <button type="submit" class="text-[10px] text-gray-300 hover:text-red-600">×</button>
                            </form>
                            @endif
                        </div>
                        @endforeach

                        <form action="/u/room/posts/{{ $post->id }}/comments" method="POST"
                              class="mt-2 flex items-center gap-2">
                            @csrf
                            <input type="hidden" name="author_name" value="{{ $authorName }}">
                            <input type="text" name="body" required maxlength="500"
                                   placeholder="コメント…"
                                   class="flex-1 px-3 py-1.5 border border-gray-200 focus:border-primary-700 focus:ring-1 focus:ring-primary-700 outline-none text-xs">
                            <button type="submit" class="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200">送信</button>
                        </form>
                    </div>

                    {{-- 編集モーダル --}}
                    @if($isOwner)
                    <dialog id="edit-post-{{ $post->id }}" class="p-0 border border-gray-300 shadow-xl backdrop:bg-black/40">
                        <form action="/u/room/posts/{{ $post->id }}" method="POST" class="p-5 w-80 space-y-3">
                            @csrf
                            @method('PATCH')
                            <h3 class="text-sm font-semibold text-gray-800">投稿を編集</h3>
                            <div>
                                <label class="block text-xs font-medium text-gray-600 mb-1">お名前</label>
                                <input type="text" name="author_name" required maxlength="60"
                                       value="{{ $post->author_name }}"
                                       class="w-full px-3 py-1.5 border border-gray-300 text-sm">
                            </div>
                            <div>
                                <label class="block text-xs font-medium text-gray-600 mb-1">ひとこと</label>
                                <textarea name="caption" rows="3" maxlength="500"
                                          class="w-full px-3 py-1.5 border border-gray-300 text-sm">{{ $post->caption }}</textarea>
                            </div>
                            <div class="flex items-center justify-end gap-2 pt-2">
                                <button type="button" class="text-xs text-gray-500" onclick="this.closest('dialog').close()">キャンセル</button>
                                <button type="submit" class="px-3 py-1.5 bg-primary-700 text-white text-xs font-semibold">保存</button>
                            </div>
                        </form>
                    </dialog>
                    @endif
                </article>
            @endforeach
            </div>
        </section>
    @empty
        <div class="text-center py-20 text-gray-400 text-sm">
            まだ投稿はありません。最初の1枚をどうぞ。
        </div>
    @endforelse
</div>
@endsection
