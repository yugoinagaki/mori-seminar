<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SecretPhoto extends Model
{
    protected $fillable = ['secret_post_id', 'path', 'sort_order', 'taken_at'];

    protected $casts = [
        'taken_at' => 'datetime',
    ];

    public function post(): BelongsTo
    {
        return $this->belongsTo(SecretPost::class, 'secret_post_id');
    }
}
