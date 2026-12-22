<?php

namespace App\Http\Controllers;

use App\Support\SecretGate;
use Illuminate\Http\Request;

class SecretController extends Controller
{
    public function today()
    {
        return response()->json([
            'url' => SecretGate::fake404Url(),
        ]);
    }

    public function fake404(string $token)
    {
        if (! SecretGate::verifyToken($token)) {
            abort(404);
        }

        return response()
            ->view('secret.fake-404', ['token' => $token], 404);
    }

    public function gateShow(string $token)
    {
        if (! SecretGate::verifyToken($token)) {
            abort(404);
        }

        return response()->view('secret.gate', [
            'token' => $token,
            'error' => session('error'),
        ]);
    }

    public function gateSubmit(Request $request, string $token)
    {
        if (! SecretGate::verifyToken($token)) {
            abort(404);
        }

        $password = (string) $request->input('password', '');

        if (! SecretGate::verifyPassword($password)) {
            return redirect(SecretGate::gateUrl($token))
                ->with('error', 'パスワードが違います');
        }

        $request->session()->regenerate();
        $request->session()->put(SecretGate::SESSION_KEY, true);

        return redirect(SecretGate::roomUrl());
    }

    public function room()
    {
        return response()->view('secret.room');
    }
}
