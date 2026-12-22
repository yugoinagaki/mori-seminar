<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SecretLike extends Model
{
    protected $fillable = ['secret_post_id', 'session_fingerprint', 'author_name'];

    public function post(): BelongsTo
    {
        return $this->belongsTo(SecretPost::class, 'secret_post_id');
    }
}
