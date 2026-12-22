@extends('layouts.app')

@section('title', '')

@section('content')
@php
    use Carbon\CarbonImmutable;
    $myFingerprint = $fingerprint;
@endphp

<div class="mx-auto px-4 md:px-8 pt-32 pb-24" style="max-width: 72rem;">
    <header class="mb-10 max-w-xl">
        <h1 class="text-2xl md:text-3xl font-bold text-gray-900">ゼミ生専用シークレットページ</h1>
        <p class="mt-2 text-sm text-gray-500">写真は撮影日で週ごとにまとまります。</p>
    </header>

    {{-- 投稿フォーム --}}
    <section class="mb-14 bg-white border border-gray-200 max-w-xl">
        <details class="group" @if($errors->isNotEmpty()) open @endif>
            <summary class="list-none flex items-center justify-between px-5 py-4 cursor-pointer select-none">
                <span class="text-sm font-semibold text-gray-800">新しく投稿する</span>
                <span class="text-xs text-gray-400 group-open:hidden">+ 開く</span>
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
                    <p class="mt-1 text-[11px] text-gray-400">※ 写真1枚ごとに1投稿になります。複数選ぶとまとめて投稿され、撮影日で週に振り分けられます（jpeg の EXIF）。</p>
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
        <section class="mb-16">
            <div class="mb-6 pb-2 border-b border-gray-300 max-w-xl">
                <h2 class="text-sm font-bold text-gray-700">
                    {{ $start->format('Y年n月j日') }} 〜 {{ $end->format('n月j日') }}
                    <span class="ml-2 text-[11px] font-normal text-gray-400">{{ $postsInWeek->count() }}件</span>
                </h2>
            </div>

            <div class="flex gap-6 md:gap-8 overflow-x-auto pb-4 -mx-4 md:-mx-8 px-4 md:px-8" style="scroll-snap-type: x mandatory; scroll-behavior: smooth;">
            @foreach($postsInWeek as $post)
                @php
                    $isOwner    = $myFingerprint !== null && $post->isOwnedBy($myFingerprint);
                    $likeCount  = $post->likes->count();
                    $likedByMe  = $myFingerprint !== null
                        && $post->likes->firstWhere('session_fingerprint', $myFingerprint) !== null;
                    $likeNames  = $post->likes->pluck('author_name')->all();
                    $tilt       = ['-rotate-1', 'rotate-0', 'rotate-1'][$post->id % 3];
                    $displayDate = $post->representative_taken_at
                        ? CarbonImmutable::parse($post->representative_taken_at)->setTimezone('Asia/Tokyo')
                        : CarbonImmutable::parse($post->created_at)->setTimezone('Asia/Tokyo');
                @endphp
                <article id="post-{{ $post->id }}" class="relative shrink-0" style="width: 18rem; scroll-snap-align: start;">
                    {{-- Polaroid card --}}
                    <div class="bg-white p-3 md:p-4 pb-5 shadow-[0_6px_18px_-6px_rgba(0,0,0,0.25)] border border-gray-100 transform {{ $tilt }}">
                        @php $photo = $post->photos->first(); @endphp
                        @if($photo)
                        <a href="/u/room/photos/{{ $photo->id }}" target="_blank" rel="noopener"
                           class="block aspect-square overflow-hidden bg-gray-100">
                            <img src="/u/room/photos/{{ $photo->id }}" alt="" loading="lazy"
                                 class="w-full h-full object-cover">
                        </a>
                        @endif

                        <div class="mt-4 px-1 flex items-baseline justify-between">
                            <p class="text-sm font-bold text-gray-900">{{ $post->author_name }}</p>
                            <p class="text-[11px] text-gray-400">{{ $displayDate->format('n/j') }}</p>
                        </div>

                        @if($post->caption)
                        <p class="mt-2 px-1 text-sm text-gray-700 whitespace-pre-wrap break-words leading-relaxed">{{ $post->caption }}</p>
                        @endif
                    </div>

                    {{-- Below-card actions --}}
                    <div class="mt-3 px-1 flex items-center justify-between">
                        <div class="flex items-center gap-3">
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
                                {{ \Illuminate\Support\Str::limit(implode(', ', $likeNames), 30) }}
                            </span>
                            @endif
                        </div>

                        @if($isOwner)
                        <details class="relative">
                            <summary class="list-none cursor-pointer text-gray-400 hover:text-gray-700 text-sm px-2">⋯</summary>
                            <div class="absolute right-0 top-7 flex items-stretch bg-white border border-gray-200 z-10"
                                 style="box-shadow: 0 4px 10px -2px rgba(0,0,0,0.12); min-width: 10rem;">
                                <button type="button"
                                        onclick="document.getElementById('edit-post-{{ $post->id }}').showModal()"
                                        class="flex-1 text-center px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 border-r border-gray-200">編集</button>
                                <form action="/u/room/posts/{{ $post->id }}" method="POST" class="flex-1"
                                      onsubmit="return confirm('この投稿を削除しますか？');">
                                    @csrf
                                    @method('DELETE')
                                    <button type="submit" class="w-full px-3 py-2 text-xs text-red-600 hover:bg-red-50">削除</button>
                                </form>
                            </div>
                        </details>
                        @endif
                    </div>

                    {{-- Comments --}}
                    <div class="mt-3 px-1">
                        @foreach($post->comments as $comment)
                        @php $commentIsMine = $myFingerprint !== null && $comment->isOwnedBy($myFingerprint); @endphp
                        <div class="flex items-start gap-2 py-1 text-sm">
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

                    @if($isOwner)
                    <dialog id="edit-post-{{ $post->id }}" class="border border-gray-300 backdrop:bg-black/40"
                            style="padding: 0; margin: auto; max-width: 90vw; width: 20rem; box-shadow: 0 20px 50px -10px rgba(0,0,0,0.3);">
                        <form action="/u/room/posts/{{ $post->id }}" method="POST" class="p-5 space-y-3">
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
        <div class="text-center py-20 text-gray-400 text-sm max-w-xl">
            まだ投稿はありません。最初の1枚をどうぞ。
        </div>
    @endforelse
</div>
@endsection
