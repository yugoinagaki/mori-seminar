<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;

class PhotoExif
{
    /**
     * アップロードされた画像から EXIF 撮影日時を読み取る。
     * 失敗したら null。
     */
    public static function takenAt(UploadedFile $file): ?CarbonImmutable
    {
        if (! function_exists('exif_read_data')) {
            return null;
        }

        $path = $file->getRealPath();
        if ($path === false) {
            return null;
        }

        $mime = (string) $file->getMimeType();
        if (! in_array($mime, ['image/jpeg', 'image/tiff'], true)) {
            // PNG/WebP は EXIF を持たないことが多く、exif_read_data は警告を出す
            return null;
        }

        $exif = @exif_read_data($path);
        if ($exif === false || ! is_array($exif)) {
            return null;
        }

        $candidates = ['DateTimeOriginal', 'DateTimeDigitized', 'DateTime'];
        foreach ($candidates as $key) {
            if (! empty($exif[$key])) {
                $raw = trim((string) $exif[$key]);
                // EXIF format: "2026:12:22 10:15:30"
                $normalized = preg_replace('/^(\d{4}):(\d{2}):(\d{2})/', '$1-$2-$3', $raw);
                try {
                    return CarbonImmutable::parse($normalized, 'Asia/Tokyo');
                } catch (\Throwable) {
                    continue;
                }
            }
        }

        return null;
    }
}
