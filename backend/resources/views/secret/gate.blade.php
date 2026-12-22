@extends('layouts.app')

@section('title', '')

@section('content')
<div class="min-h-[80vh] flex items-center justify-center px-6 py-24">
    <div class="w-full max-w-sm">
        <form method="POST" action="{{ '/u/' . $token . '/gate' }}" autocomplete="off">
            @csrf
            <label for="secret-password" class="block text-sm font-medium text-gray-700 mb-3">パスワード</label>
            <input
                id="secret-password"
                name="password"
                type="password"
                inputmode="numeric"
                pattern="[0-9]*"
                required
                autofocus
                class="w-full px-4 py-3 border border-gray-300 focus:border-primary-700 focus:ring-1 focus:ring-primary-700 outline-none text-base tracking-widest"
            >

            @if($error)
            <p class="mt-3 text-sm text-red-600">{{ $error }}</p>
            @endif

            <button type="submit"
                    class="mt-5 w-full px-4 py-3 bg-primary-700 text-white text-sm font-semibold hover:bg-primary-800 transition-colors">
                送信
            </button>
        </form>
    </div>
</div>
@endsection
