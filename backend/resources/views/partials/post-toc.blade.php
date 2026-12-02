@if(($show_toc ?? false) && ! empty($toc))
<nav aria-label="目次"
     class="not-prose my-10 md:my-12 max-w-md py-6 px-7 md:py-7 md:px-8 bg-gray-50/70 border border-gray-200">
    <div class="text-[10px] font-bold tracking-[0.4em] uppercase text-gray-400 mb-5">
        Contents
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
                       class="flex items-baseline gap-4 pl-5 pr-2 py-1.5 text-gray-800 hover:text-primary-700 no-underline transition-colors">
                        <span class="shrink-0 w-6 text-[10px] font-mono tabular-nums text-gray-400 group-hover/toc:text-primary-700 transition-colors">
                            {{ str_pad((string) $h2Index, 2, '0', STR_PAD_LEFT) }}
                        </span>
                        <span class="text-[13px] font-medium leading-snug">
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
                       class="flex items-baseline gap-4 pl-10 pr-2 py-1 text-gray-500 hover:text-primary-700 no-underline transition-colors">
                        <span class="shrink-0 w-7 text-[9px] font-mono tabular-nums text-gray-300 group-hover/toc:text-primary-700/70 transition-colors">
                            {{ str_pad((string) $h2Index, 2, '0', STR_PAD_LEFT) }}.{{ $h3Index }}
                        </span>
                        <span class="text-[12px] font-normal leading-snug">
                            {{ $item['text'] }}
                        </span>
                    </a>
                </li>
            @endif
        @endforeach
    </ol>
</nav>
@endif
