@if(($show_toc ?? false) && ! empty($toc))
<nav aria-label="目次"
     class="mb-14 py-10 px-8 md:py-12 md:px-12 bg-white border border-gray-200/80">
    <div class="flex items-baseline justify-between mb-10 pb-5 border-b border-gray-100">
        <span class="text-[10px] font-bold tracking-[0.5em] uppercase text-gray-400">Contents</span>
        <span class="text-[10px] font-mono text-gray-300 tabular-nums tracking-wider">
            {{ str_pad((string) count($toc), 2, '0', STR_PAD_LEFT) }}&nbsp;items
        </span>
    </div>

    @php $h2Index = 0; $h3Index = 0; @endphp
    <ol class="list-none m-0 p-0 border-l border-gray-200">
        @foreach($toc as $item)
            @if($item['level'] === 2)
                @php $h2Index++; $h3Index = 0; @endphp
                <li class="m-0 p-0 relative group/toc">
                    <span aria-hidden="true"
                          class="absolute left-[-1px] top-0 bottom-0 w-px bg-primary-700 origin-top scale-y-0 group-hover/toc:scale-y-100 transition-transform duration-300 ease-out"></span>
                    <a href="#{{ $item['id'] }}"
                       class="flex items-baseline gap-6 pl-8 pr-2 py-3 text-gray-800 hover:text-primary-700 no-underline transition-colors">
                        <span class="shrink-0 w-8 text-[11px] font-mono tabular-nums text-gray-400 group-hover/toc:text-primary-700 transition-colors">
                            {{ str_pad((string) $h2Index, 2, '0', STR_PAD_LEFT) }}
                        </span>
                        <span class="text-[15px] font-medium leading-snug tracking-tight">
                            {{ $item['text'] }}
                        </span>
                    </a>
                </li>
            @else
                @php $h3Index++; @endphp
                <li class="m-0 p-0 relative group/toc">
                    <span aria-hidden="true"
                          class="absolute left-[-1px] top-0 bottom-0 w-px bg-primary-700/60 origin-top scale-y-0 group-hover/toc:scale-y-100 transition-transform duration-300 ease-out"></span>
                    <a href="#{{ $item['id'] }}"
                       class="flex items-baseline gap-6 pl-16 pr-2 py-2 text-gray-500 hover:text-primary-700 no-underline transition-colors">
                        <span class="shrink-0 w-10 text-[10px] font-mono tabular-nums text-gray-300 group-hover/toc:text-primary-700/70 transition-colors">
                            {{ str_pad((string) $h2Index, 2, '0', STR_PAD_LEFT) }}.{{ $h3Index }}
                        </span>
                        <span class="text-[13px] font-normal leading-snug">
                            {{ $item['text'] }}
                        </span>
                    </a>
                </li>
            @endif
        @endforeach
    </ol>
</nav>
@endif
