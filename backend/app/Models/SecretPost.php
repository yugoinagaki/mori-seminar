<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SecretPost extends Model
{
    protected $fillable = ['author_name', 'caption', 'session_fingerprint'];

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
