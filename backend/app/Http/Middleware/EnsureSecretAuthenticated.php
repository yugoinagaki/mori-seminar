<?php

namespace App\Http\Middleware;

use App\Support\SecretGate;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class EnsureSecretAuthenticated
{
    public function handle(Request $request, Closure $next)
    {
        if (! $request->session()->get(SecretGate::SESSION_KEY)) {
            abort(404);
        }

        if (! $request->session()->has(SecretGate::SESSION_FINGERPRINT)) {
            $request->session()->put(SecretGate::SESSION_FINGERPRINT, (string) Str::uuid());
        }

        return $next($request);
    }
}
