<?php

namespace App\Http\Middleware;

use App\Support\SecretGate;
use Closure;
use Illuminate\Http\Request;

class EnsureSecretAuthenticated
{
    public function handle(Request $request, Closure $next)
    {
        if (! $request->session()->get(SecretGate::SESSION_KEY)) {
            abort(404);
        }

        return $next($request);
    }
}
