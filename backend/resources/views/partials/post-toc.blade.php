@if(($show_toc ?? false) && ! empty($toc))
<nav aria-label="目次"
     class="not-prose mt-8 mb-16 md:mt-10 md:mb-20 max-w-md border border-primary-700 rounded-md overflow-hidden">
    <div class="bg-primary-700 px-5 py-2.5 flex items-center justify-center gap-2 text-white text-sm font-semibold">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 17.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
        </svg>
        目次
    </div>
    <div class="px-6 py-5 bg-white">
        @php $h2Index = 0; $h3Index = 0; @endphp
        <ol class="list-none m-0 p-0 space-y-2.5">
            @foreach($toc as $item)
                @if($item['level'] === 2)
                    @php $h2Index++; $h3Index = 0; @endphp
                    <li class="m-0 p-0">
                        <a href="#{{ $item['id'] }}"
                           class="text-gray-800 hover:text-primary-700 text-sm font-semibold no-underline transition-colors">
                            {{ $h2Index }}. {{ $item['text'] }}
                        </a>
                    </li>
                @else
                    @php $h3Index++; @endphp
                    <li class="m-0 p-0 pl-6">
                        <a href="#{{ $item['id'] }}"
                           class="text-gray-600 hover:text-primary-700 text-[13px] no-underline transition-colors">
                            {{ $h3Index }}. {{ $item['text'] }}
                        </a>
                    </li>
                @endif
            @endforeach
        </ol>
    </div>
</nav>
@endif
