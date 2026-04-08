$ErrorActionPreference = "Stop"

$root = (Split-Path -Parent $MyInvocation.MyCommand.Path)
if ($root.StartsWith("\\?\")) {
  $root = $root.Substring(4)
}
$url = "http://127.0.0.1:4317"

$listener = Get-NetTCPConnection -LocalPort 4317 -State Listen -ErrorAction SilentlyContinue

if (-not $listener) {
  $process = Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory $root -PassThru -WindowStyle Hidden
  Start-Sleep -Seconds 2
  Write-Host "JARVIS desktop bridge started with PID $($process.Id)."
} else {
  Write-Host "JARVIS desktop bridge already listening on port 4317."
}

Start-Process $url
Write-Host "Opening $url"
