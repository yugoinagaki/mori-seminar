@php
    $x = random_int(5, 90);
    $y = random_int(10, 85);
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="robots" content="noindex, nofollow">
<title>404 Not Found</title>
<style>
html, body { background: #fff; color: #000; margin: 0; padding: 0; min-height: 100vh; }
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 2rem; color-scheme: light; position: relative; }
p { margin: 0; font-size: 14px; }
a.secret-anchor,
a.secret-anchor:link,
a.secret-anchor:visited,
a.secret-anchor:hover,
a.secret-anchor:active,
a.secret-anchor:focus {
    position: absolute;
    color: #fff;
    font-size: 12px;
    text-decoration: none;
    cursor: auto;
    outline: none;
    background: transparent;
    line-height: 1;
}
</style>
</head>
<body>
<p>404 Not Found</p>
<a class="secret-anchor"
   style="left: {{ $x }}vw; top: {{ $y }}vh;"
   href="{{ '/u/' . $token . '/gate' }}"
   tabindex="-1">森</a>
</body>
</html>
