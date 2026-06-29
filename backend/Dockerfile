# Laravel API container — PHP 8.3 CLI with the Postgres driver.
# Uses `php artisan serve` (fine for a dev/take-home stack; README notes the
# prod swap to php-fpm + nginx).
FROM php:8.4-cli-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
        libpq-dev libzip-dev libonig-dev unzip git \
    && docker-php-ext-install pdo_pgsql pgsql bcmath zip mbstring \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Composer from the official image.
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# Install PHP deps first for layer caching.
COPY composer.json composer.lock ./
RUN composer install --no-interaction --no-scripts --prefer-dist

COPY . .
RUN composer dump-autoload --optimize

EXPOSE 8000
# On first boot: materialize .env from the example and generate an APP_KEY if
# absent (so a fresh clone runs with no manual steps), then migrate + seed + serve.
CMD ["sh", "-c", "[ -f .env ] || cp .env.example .env; grep -q '^APP_KEY=base64' .env || php artisan key:generate --force; php artisan migrate --force && php artisan db:seed --force && php artisan serve --host=0.0.0.0 --port=8000"]
