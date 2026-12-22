<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('secret_photos', function (Blueprint $table) {
            $table->timestamp('taken_at')->nullable()->after('sort_order');
        });

        Schema::table('secret_posts', function (Blueprint $table) {
            $table->timestamp('representative_taken_at')->nullable()->after('caption')->index();
        });
    }

    public function down(): void
    {
        Schema::table('secret_posts', function (Blueprint $table) {
            $table->dropColumn('representative_taken_at');
        });
        Schema::table('secret_photos', function (Blueprint $table) {
            $table->dropColumn('taken_at');
        });
    }
};
