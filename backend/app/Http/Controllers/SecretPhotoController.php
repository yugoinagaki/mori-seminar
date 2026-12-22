<?php

namespace App\Http\Controllers;

use App\Models\SecretPhoto;
use Illuminate\Support\Facades\Storage;

class SecretPhotoController extends Controller
{
    public function show(SecretPhoto $photo)
    {
        $disk = Storage::disk('local');

        if (! $disk->exists($photo->path)) {
            abort(404);
        }

        return $disk->response($photo->path, null, [
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
