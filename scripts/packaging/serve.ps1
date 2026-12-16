# Serve the directory containing this script as static files.
# Uses python3/python/php when available; otherwise a built-in HttpListener server.
$port = 8000
if ($env:PORT) {
    $parsedPort = 0
    if ([int]::TryParse($env:PORT, [ref]$parsedPort) -and $parsedPort -gt 0 -and $parsedPort -lt 65536) {
        $port = $parsedPort
    }
}

if ($PSScriptRoot) {
    Set-Location -LiteralPath $PSScriptRoot
}

function Show-ServingBanner {
    Write-Host "Serving $($PWD.Path) at http://localhost:$port/ (Press Ctrl+C to stop)"
}

$python3 = Get-Command python3 -ErrorAction SilentlyContinue
if ($python3) {
    Show-ServingBanner
    & $python3.Source -m http.server $port
    return
}

$python = Get-Command python -ErrorAction SilentlyContinue
if ($python) {
    Show-ServingBanner
    & $python.Source -m http.server $port
    return
}

$py = Get-Command py -ErrorAction SilentlyContinue
if ($py) {
    Show-ServingBanner
    & $py.Source -3 -m http.server $port
    return
}

$php = Get-Command php -ErrorAction SilentlyContinue
if ($php) {
    Show-ServingBanner
    & $php.Source -S "localhost:$port" -t .
    return
}

# Pure PowerShell fallback: minimal static file server over HttpListener.
$root = (Get-Location).Path
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://localhost:$port/")
try {
    $listener.Start()
} catch {
    Write-Error "Could not start the built-in PowerShell HTTP server on http://localhost:$port/: $($_.Exception.Message)"
    exit 1
}

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm" = "text/html; charset=utf-8"
    ".js" = "text/javascript; charset=utf-8"
    ".mjs" = "text/javascript; charset=utf-8"
    ".css" = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".webmanifest" = "application/manifest+json; charset=utf-8"
    ".wasm" = "application/wasm"
    ".svg" = "image/svg+xml"
    ".png" = "image/png"
    ".jpg" = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif" = "image/gif"
    ".webp" = "image/webp"
    ".ico" = "image/x-icon"
    ".avif" = "image/avif"
    ".jxl" = "image/jxl"
    ".txt" = "text/plain; charset=utf-8"
    ".xml" = "application/xml"
    ".woff" = "font/woff"
    ".woff2" = "font/woff2"
    ".ttf" = "font/ttf"
    ".map" = "application/json"
}

Write-Host "Serving $root at http://localhost:$port/ (Press Ctrl+C to stop)"
$sep = [System.IO.Path]::DirectorySeparatorChar
$altSep = [System.IO.Path]::AltDirectorySeparatorChar
$rootWithSeparator = $root.TrimEnd([char[]]@($sep, $altSep)) + $sep
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try {
            $relPath = $context.Request.Url.LocalPath.TrimStart('/')
            $relPath = [System.Uri]::UnescapeDataString($relPath)
            if ([string]::IsNullOrEmpty($relPath) -or $relPath.EndsWith('/')) {
                $relPath += "index.html"
            }
            $filePath = [System.IO.Path]::GetFullPath((Join-Path $root $relPath))
            if (Test-Path -LiteralPath $filePath -PathType Container) {
                $filePath = Join-Path $filePath "index.html"
            }
            $inRoot = $filePath.Equals($root, [System.StringComparison]::OrdinalIgnoreCase) -or $filePath.StartsWith($rootWithSeparator, [System.StringComparison]::OrdinalIgnoreCase)
            if (-not $inRoot) {
                $context.Response.StatusCode = 403
            } elseif ($context.Request.HttpMethod -ne "GET" -and $context.Request.HttpMethod -ne "HEAD") {
                $context.Response.StatusCode = 405
            } elseif (Test-Path -LiteralPath $filePath -PathType Leaf) {
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
                if ($mimeTypes.ContainsKey($ext)) {
                    $context.Response.ContentType = $mimeTypes[$ext]
                } else {
                    $context.Response.ContentType = "application/octet-stream"
                }
                $context.Response.ContentLength64 = $bytes.Length
                if ($context.Request.HttpMethod -eq "GET") {
                    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
                }
            } else {
                $context.Response.StatusCode = 404
            }
        } catch {
            try {
                $context.Response.StatusCode = 500
            } catch {
            }
        } finally {
            $context.Response.Close()
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
