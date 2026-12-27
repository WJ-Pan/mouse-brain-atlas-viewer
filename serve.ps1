$ErrorActionPreference = 'Stop'
$siteRoot = $PSScriptRoot
$contentTypes = @{
    '/index.html' = @{ File = 'index.html'; Type = 'text/html; charset=utf-8' }
    '/' = @{ File = 'index.html'; Type = 'text/html; charset=utf-8' }
    '/app.js' = @{ File = 'app.js'; Type = 'text/javascript; charset=utf-8' }
    '/brain-mesh-worker.js' = @{ File = 'brain-mesh-worker.js'; Type = 'text/javascript; charset=utf-8' }
    '/styles.css' = @{ File = 'styles.css'; Type = 'text/css; charset=utf-8' }
    '/assets/TB_mouse.nii' = @{ File = 'assets/TB_mouse.nii'; Type = 'application/octet-stream' }
    '/assets/P56_Annotation_downsample2.nii.gz' = @{ File = 'assets/P56_Annotation_downsample2.nii.gz'; Type = 'application/octet-stream' }
    '/assets/allen-mouse-structure-graph.json' = @{ File = 'assets/allen-mouse-structure-graph.json'; Type = 'application/json; charset=utf-8' }
    '/assets/defaults.js' = @{ File = 'assets/defaults.js'; Type = 'text/javascript; charset=utf-8' }
}
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 8000)
$listener.Start()
Write-Host 'Fieldnote is available at http://localhost:8000. Press Ctrl+C to stop.'
try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            while (($header = $reader.ReadLine()) -and $header.Length -gt 0) { }
            $path = if ($requestLine) { $requestLine.Split(' ')[1].Split('?')[0] } else { '' }
            if ($contentTypes.ContainsKey($path)) {
                $entry = $contentTypes[$path]
                $payload = [System.IO.File]::ReadAllBytes([System.IO.Path]::Combine($siteRoot, $entry.File))
                $status = '200 OK'
                $mime = $entry.Type
            } else {
                $payload = [System.Text.Encoding]::UTF8.GetBytes('Not found')
                $status = '404 Not Found'
                $mime = 'text/plain; charset=utf-8'
            }
            $responseHeaders = "HTTP/1.1 $status`r`nContent-Type: $mime`r`nContent-Length: $($payload.Length)`r`nCache-Control: no-store`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`n`r`n"
            $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($responseHeaders)
            $stream.Write($headerBytes, 0, $headerBytes.Length)
            $stream.Write($payload, 0, $payload.Length)
            $reader.Dispose()
            $stream.Dispose()
        } finally {
            $client.Dispose()
        }
    }
} finally {
    $listener.Stop()
}
