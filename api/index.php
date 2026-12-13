<?php

use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$requestPath = $_GET['__laporkampus_path'] ?? null;
unset($_GET['__laporkampus_path']);
if (is_string($requestPath) && preg_match('~^/(?:api(?:/[a-zA-Z0-9_/-]*)?|docs(?:/openapi\.json)?)$~D', $requestPath)) {
    $_SERVER['QUERY_STRING'] = http_build_query($_GET);
    $_SERVER['REQUEST_URI'] = $requestPath.($_SERVER['QUERY_STRING'] === '' ? '' : '?'.$_SERVER['QUERY_STRING']);
}

// Laravel routes already include /api, so the function directory is not the app's base URL.
$_SERVER['SCRIPT_NAME'] = $_SERVER['PHP_SELF'] = '/index.php';

$backend = dirname(__DIR__).'/backend';
$storage = sys_get_temp_dir().'/laporkampus';

foreach (['framework/cache/data', 'framework/views', 'framework/sessions', 'logs', 'app/private', 'bootstrap'] as $directory) {
    $path = "$storage/$directory";
    if (!is_dir($path) && !@mkdir($path, 0700, true) && !is_dir($path)) {
        throw new RuntimeException('Cannot initialize Laravel runtime storage.');
    }
}

$defaults = [
    'APP_ENV' => 'production',
    'APP_DEBUG' => 'false',
    'APP_CONFIG_CACHE' => "$storage/bootstrap/config.php",
    'APP_PACKAGES_CACHE' => "$storage/bootstrap/packages.php",
    'APP_SERVICES_CACHE' => "$storage/bootstrap/services.php",
    'APP_EVENTS_CACHE' => "$storage/bootstrap/events.php",
    'APP_ROUTES_CACHE' => "$storage/bootstrap/routes.php",
    'SESSION_DRIVER' => 'database',
    'SESSION_SECURE_COOKIE' => 'true',
    'CACHE_STORE' => 'database',
    'LOG_CHANNEL' => 'stderr',
    'QUEUE_CONNECTION' => 'sync',
    'MYSQL_ATTR_SSL_CA' => "$backend/certs/isrgrootx1.pem",
    'FOTO_TIKET_DATABASE' => 'true',
];

foreach ($defaults as $key => $value) {
    if (getenv($key) === false && !isset($_ENV[$key]) && !isset($_SERVER[$key])) {
        $_ENV[$key] = $_SERVER[$key] = $value;
    }
}

require "$backend/vendor/autoload.php";
$app = require "$backend/bootstrap/app.php";
if (DIRECTORY_SEPARATOR === '\\') {
    $app->addAbsoluteCachePathPrefix(substr($storage, 0, 3));
}
$app->useStoragePath($storage);
$app->handleRequest(Request::capture());
