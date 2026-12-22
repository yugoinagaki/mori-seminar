<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SecretPost extends Model
{
    protected $fillable = ['author_name', 'caption', 'session_fingerprint', 'representative_taken_at'];

    protected $casts = [
        'representative_taken_at' => 'datetime',
    ];

    public function photos(): HasMany
    {
        return $this->hasMany(SecretPhoto::class)->orderBy('sort_order')->orderBy('id');
    }

    public function likes(): HasMany
    {
        return $this->hasMany(SecretLike::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(SecretComment::class)->orderBy('created_at');
    }

    public function isOwnedBy(string $fingerprint): bool
    {
        return hash_equals((string) $this->session_fingerprint, $fingerprint);
    }
}
