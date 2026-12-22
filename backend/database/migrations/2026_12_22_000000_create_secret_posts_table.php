<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('secret_posts', function (Blueprint $table) {
            $table->id();
            $table->string('author_name', 60);
            $table->text('caption')->nullable();
            $table->string('session_fingerprint', 64)->index();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('secret_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('secret_post_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('secret_likes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('secret_post_id')->constrained()->cascadeOnDelete();
            $table->string('session_fingerprint', 64);
            $table->string('author_name', 60);
            $table->timestamps();
            $table->unique(['secret_post_id', 'session_fingerprint']);
        });

        Schema::create('secret_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('secret_post_id')->constrained()->cascadeOnDelete();
            $table->string('author_name', 60);
            $table->text('body');
            $table->string('session_fingerprint', 64)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('secret_comments');
        Schema::dropIfExists('secret_likes');
        Schema::dropIfExists('secret_photos');
        Schema::dropIfExists('secret_posts');
    }
};
