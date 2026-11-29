@extends('layouts.app')

@section('title', $post->title)
@section('description', $post->excerpt ?? '')

@section('content')
@php
    $typeLabel = ['news'=>'NEWS','blog'=>'Blog','activity'=>'活動報告','admission'=>'入ゼミ'];
    $typeStyle = ['news'=>'bg-primary-700 text-white','blog'=>'bg-emerald-700 text-white','activity'=>'bg-amber-600 text-white','admission'=>'bg-rose-700 text-white'];
    ['content' => $renderedContent, 'toc' => $toc] = \App\Support\PostContent::process($post->content);
@endphp
<div>
    {{-- Hero --}}
    <div class="pt-32 pb-16 relative" style="background: linear-gradient(155deg, #041c33 0%, #0d5189 100%)">
        <div class="absolute inset-0 opacity-[0.05]"
             style="background-image: radial-gradient(circle, #fff 1px, transparent 1px); background-size: 36px 36px;"></div>
        <div class="relative max-w-4xl mx-auto px-6 md:px-14">
            <a href="/news" class="inline-flex items-center gap-2 text-white/40 hover:text-white text-xs tracking-widest uppercase mb-6 transition-colors" data-wipe-link>
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                </svg>
                ニュース一覧
            </a>
            <div class="flex items-center gap-3 mb-5">
                <span class="text-[10px] font-bold tracking-[0.15em] px-2.5 py-1 {{ $typeStyle[$post->type] ?? 'bg-gray-600 text-white' }}">
                    {{ $typeLabel[$post->type] ?? $post->type }}
                </span>
                <time class="text-white/40 text-sm font-mono">{{ $post->published_at?->format('Y.m.d') }}</time>
            </div>
            <h1 class="text-white text-2xl md:text-4xl font-bold leading-tight"
                data-editable data-model="post" data-id="{{ $post->id }}" data-field="title">
                {{ $post->title }}
            </h1>
        </div>
    </div>

    {{-- Content --}}
    <div class="max-w-4xl mx-auto px-6 md:px-14 py-16">
        @if($post->show_toc && ! empty($toc))
        <nav aria-label="目次" class="mb-10 p-5 md:p-6 bg-gray-50 border border-gray-200">
            <h2 class="text-[11px] font-bold tracking-[0.25em] uppercase text-gray-500 mb-3">目次</h2>
            <ol class="space-y-1.5 list-none">
                @foreach($toc as $item)
                <li class="{{ $item['level'] === 3 ? 'pl-5' : '' }}">
                    <a href="#{{ $item['id'] }}" class="text-primary-700 hover:underline text-sm">
                        {{ $item['text'] }}
                    </a>
                </li>
                @endforeach
            </ol>
        </nav>
        @endif

        @if($post->content)
        <div class="prose prose-lg prose-gray max-w-none
                    prose-headings:font-bold prose-headings:text-gray-900
                    prose-headings:scroll-mt-24
                    prose-a:text-primary-700 prose-a:no-underline hover:prose-a:underline
                    prose-img:rounded prose-img:w-full
                    [&_p]:whitespace-pre-wrap [&_li]:whitespace-pre-wrap"
             data-editable data-model="post" data-id="{{ $post->id }}" data-field="content">
            {!! $renderedContent !!}
        </div>
        @else
        <p class="text-gray-400">本文がありません。</p>
        @endif

        @if(! empty($post->attachments))
        <div class="mt-12 pt-8 border-t border-gray-100">
            <h3 class="text-xs font-bold tracking-[0.25em] uppercase text-gray-500 mb-4">Attachments</h3>
            <ul class="divide-y divide-gray-100 border-y border-gray-100">
                @foreach($post->attachments as $path)
                    @php $name = ($post->attachment_names[$path] ?? null) ?: basename($path); @endphp
                    <li>
                        <a href="{{ \Illuminate\Support\Facades\Storage::url($path) }}"
                           download="{{ $name }}"
                           class="flex items-center gap-3 py-3 text-primary-700 hover:bg-gray-50 px-2 -mx-2 transition-colors">
                            <svg class="w-4 h-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/>
                            </svg>
                            <span class="text-sm font-medium flex-1">{{ $name }}</span>
                            <svg class="w-4 h-4 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 12V4m0 8l-4-4m4 4l4-4"/>
                            </svg>
                        </a>
                    </li>
                @endforeach
            </ul>
        </div>
        @endif

        @if($post->tags->isNotEmpty())
        <div class="flex flex-wrap gap-2 mt-12 pt-8 border-t border-gray-100">
            @foreach($post->tags as $tag)
            <span class="text-xs px-3 py-1.5 bg-primary-50 text-primary-700 font-medium">{{ $tag->name }}</span>
            @endforeach
        </div>
        @endif

        <div class="mt-12 pt-8 border-t border-gray-100">
            <a href="/news" class="inline-flex items-center gap-2 text-primary-700 text-sm font-medium hover:gap-3 transition-all" data-wipe-link>
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 19l-7-7 7-7"/>
                </svg>
                ニュース一覧に戻る
            </a>
        </div>
    </div>
</div>
@endsection
