#!/bin/sh
set -eu

cd "$(dirname "$0")"

git pull

cd backend

# 依存関係を最新化（本番は dev を含めない）
composer install --no-dev --optimize-autoloader
npm ci

# アセットビルド
npm run build

# マイグレーションとキャッシュ
php artisan migrate --force
php artisan view:clear
php artisan config:clear
php artisan route:clear

echo "deploy done."
