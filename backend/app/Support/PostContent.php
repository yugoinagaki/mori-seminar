<?php

namespace App\Support;

class PostContent
{
    /**
     * HTML 本文中の h2/h3 に section-N 連番 id を付与し、目次配列を返す。
     *
     * @return array{content: string, toc: array<int, array{level:int,id:string,text:string}>}
     */
    public static function process(?string $html): array
    {
        if ($html === null || trim($html) === '') {
            return ['content' => '', 'toc' => []];
        }

        $counter = 0;
        $toc     = [];

        $processed = preg_replace_callback(
            '/<(h2|h3)(\b[^>]*)>(.*?)<\/\1>/is',
            function (array $m) use (&$counter, &$toc): string {
                $tag   = strtolower($m[1]);
                $attrs = $m[2];
                $inner = $m[3];

                if (preg_match('/\bid\s*=\s*"([^"]*)"|\bid\s*=\s*\'([^\']*)\'/i', $attrs, $idMatch)) {
                    $id = $idMatch[1] !== '' ? $idMatch[1] : ($idMatch[2] ?? '');
                } else {
                    $counter++;
                    $id    = 'section-' . $counter;
                    $attrs = rtrim($attrs) . ' id="' . $id . '"';
                }

                $toc[] = [
                    'level' => (int) substr($tag, 1),
                    'id'    => $id,
                    'text'  => trim(strip_tags($inner)),
                ];

                return "<{$tag}{$attrs}>{$inner}</{$tag}>";
            },
            $html
        );

        return ['content' => $processed ?? $html, 'toc' => $toc];
    }
}
