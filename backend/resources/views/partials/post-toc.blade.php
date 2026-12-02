@if(($show_toc ?? false) && ! empty($toc))
@php $h2Index = 0; @endphp
<nav aria-label="目次"
     class="mb-12 px-8 py-9 md:px-12 md:py-11 bg-gradient-to-br from-gray-50 via-white to-gray-50 border border-gray-200 shadow-sm">
    <div class="flex items-center gap-4 mb-8">
        <span class="text-[10px] font-bold tracking-[0.45em] uppercase text-gray-400">Contents</span>
        <span class="flex-1 h-px bg-gradient-to-r from-gray-200 to-transparent"></span>
    </div>
    <ol class="list-none m-0 p-0 space-y-5">
        @foreach($toc as $item)
            @if($item['level'] === 2)
                @php $h2Index++; @endphp
                <li class="m-0 p-0">
                    <a href="#{{ $item['id'] }}"
                       class="group inline-flex items-baseline gap-6 text-gray-800 hover:text-primary-700 no-underline transition-colors">
                        <span class="shrink-0 w-10 text-2xl md:text-[26px] font-mono font-light tabular-nums leading-none text-primary-700/50 group-hover:text-primary-700 transition-colors">
                            {{ str_pad((string) $h2Index, 2, '0', STR_PAD_LEFT) }}
                        </span>
                        <span class="text-[15px] md:text-base font-medium leading-snug group-hover:underline underline-offset-[6px] decoration-primary-700/40">
                            {{ $item['text'] }}
                        </span>
                    </a>
                </li>
            @else
                <li class="m-0 p-0 pl-16">
                    <a href="#{{ $item['id'] }}"
                       class="group inline-flex items-baseline gap-3 text-gray-500 hover:text-primary-700 no-underline transition-colors text-sm">
                        <span class="text-gray-300 group-hover:text-primary-700 transition-colors leading-none">・</span>
                        <span class="leading-snug group-hover:underline underline-offset-[5px] decoration-primary-700/40">
                            {{ $item['text'] }}
                        </span>
                    </a>
                </li>
            @endif
        @endforeach
    </ol>
</nav>
@endif
