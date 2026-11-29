<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Post extends Model
{
    protected $fillable = [
        'wp_id', 'title', 'slug', 'content', 'excerpt', 'type',
        'author_id', 'cohort_id', 'thumbnail_url', 'status', 'published_at', 'pinned_at',
        'attachments', 'attachment_names', 'show_toc',
    ];

    protected $casts = [
        'published_at'     => 'datetime',
        'pinned_at'        => 'datetime',
        'attachments'      => 'array',
        'attachment_names' => 'array',
        'show_toc'         => 'boolean',
    ];

    protected static function booted(): void
    {
        static::creating(function (Post $post) {
            if (empty($post->slug)) {
                $post->slug = Str::slug($post->title);
            }
        });
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function cohort()
    {
        return $this->belongsTo(Cohort::class);
    }

    public function categories()
    {
        return $this->belongsToMany(Category::class, 'post_category');
    }

    public function tags()
    {
        return $this->belongsToMany(Tag::class, 'post_tag');
    }

    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }
}
