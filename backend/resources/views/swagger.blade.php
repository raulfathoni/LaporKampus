<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Dokumentasi API LaporKampus</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.32.0/swagger-ui.css"
          integrity="sha384-3nuX7df3EaAoiqLBeyS1Ola0Gpg9ryJKVtarubwfnA1cOH8AWHUdbPSIvEqPZ9VH" crossorigin="anonymous">
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.32.0/swagger-ui-bundle.js"
            integrity="sha384-7xcoc6ZKDFF7Ek627QTC3Bg/K+5Y36NJ8MWAE43D2m6+3Sh9XO3tdsfHhrS8gNIQ" crossorigin="anonymous"></script>
</head>
<body>
    <main id="swagger-ui"></main>
    <script>
        let csrfToken;
        const authPaths = new Set(['/api/auth/csrf', '/api/auth/login', '/api/auth/me', '/api/auth/password']);

        SwaggerUIBundle({
            url: '/docs/openapi.json',
            dom_id: '#swagger-ui',
            layout: 'BaseLayout',
            deepLinking: true,
            docExpansion: 'list',
            validatorUrl: null,
            showMutatedRequest: false,
            requestInterceptor: async (request) => {
                const url = new URL(request.url, window.location.href);
                if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
                    return request;
                }

                request.credentials = 'same-origin';
                request.headers.Accept = 'application/json';
                if (['POST', 'PATCH'].includes(request.method?.toUpperCase())) {
                    if (!csrfToken) {
                        const response = await fetch('/api/auth/csrf', {
                            credentials: 'same-origin',
                            headers: { Accept: 'application/json' },
                        });
                        if (!response.ok) throw new Error('Token CSRF tidak dapat diambil.');
                        csrfToken = (await response.json()).token;
                    }
                    request.headers['X-CSRF-TOKEN'] = csrfToken;
                }
                return request;
            },
            responseInterceptor: (response) => {
                const url = new URL(response.url, window.location.href);
                if (url.origin !== window.location.origin) return response;

                if (response.status === 419 || (response.ok && url.pathname === '/api/auth/logout')) {
                    csrfToken = undefined;
                } else if (response.ok && authPaths.has(url.pathname)) {
                    const body = response.obj ?? response.body;
                    const data = typeof body === 'string' ? JSON.parse(body) : body;
                    csrfToken = data?.csrf_token ?? data?.token ?? csrfToken;
                }
                return response;
            },
        });
    </script>
</body>
</html>
