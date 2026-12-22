<?php

namespace App\Support;

use Carbon\CarbonImmutable;

class SecretGate
{
    public const SESSION_KEY         = 'secret_authenticated';
    public const SESSION_FINGERPRINT = 'secret_fingerprint';
    public const SESSION_AUTHOR_NAME = 'secret_author_name';

    public static function fingerprint(): ?string
    {
        return session(self::SESSION_FINGERPRINT);
    }

    public static function savedAuthorName(): ?string
    {
        return session(self::SESSION_AUTHOR_NAME);
    }

    public static function currentDate(): string
    {
        return CarbonImmutable::now('Asia/Tokyo')->format('Y-m-d');
    }

    public static function currentToken(): string
    {
        return self::tokenForDate(self::currentDate());
    }

    public static function tokenForDate(string $date): string
    {
        return substr(hash_hmac('sha256', $date, self::secret()), 0, 32);
    }

    public static function verifyToken(?string $token): bool
    {
        if ($token === null || $token === '') {
            return false;
        }
        return hash_equals(self::currentToken(), $token);
    }

    public static function currentPassword(): string
    {
        return CarbonImmutable::now('Asia/Tokyo')->format('md');
    }

    public static function verifyPassword(?string $input): bool
    {
        if ($input === null) {
            return false;
        }
        return hash_equals(self::currentPassword(), (string) $input);
    }

    public static function fake404Url(): string
    {
        return '/u/' . self::currentToken();
    }

    public static function gateUrl(string $token): string
    {
        return '/u/' . $token . '/gate';
    }

    public static function roomUrl(): string
    {
        return '/u/room';
    }

    private static function secret(): string
    {
        $key = (string) config('app.key');
        if (str_starts_with($key, 'base64:')) {
            $decoded = base64_decode(substr($key, 7), true);
            if ($decoded !== false) {
                return $decoded;
            }
        }
        return $key;
    }
}
