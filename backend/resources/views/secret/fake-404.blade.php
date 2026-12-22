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
<title>Not Found</title>
<style>
html, body { background: #fff; color: #0f172a; margin: 0; padding: 0; min-height: 100vh; }
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; position: relative; }
.wrap {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    align-items: center;
    gap: 1rem;
    font-size: 16px;
    line-height: 1;
    white-space: nowrap;
}
.code { font-weight: 600; }
.sep {
    display: inline-block;
    width: 1px;
    height: 1.2em;
    background: #d4d4d8;
}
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
<div class="wrap">
    <span class="code">404</span>
    <span class="sep" aria-hidden="true"></span>
    <span>Not Found</span>
</div>
<a class="secret-anchor"
   style="left: {{ $x }}vw; top: {{ $y }}vh;"
   href="{{ '/u/' . $token . '/gate' }}"
   tabindex="-1">森</a>
</body>
</html>
