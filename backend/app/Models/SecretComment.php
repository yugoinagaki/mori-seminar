<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SecretComment extends Model
{
    protected $fillable = ['secret_post_id', 'author_name', 'body', 'session_fingerprint'];

    public function post(): BelongsTo
    {
        return $this->belongsTo(SecretPost::class, 'secret_post_id');
    }

    public function isOwnedBy(string $fingerprint): bool
    {
        return hash_equals((string) $this->session_fingerprint, $fingerprint);
    }
}
