$ErrorActionPreference = "SilentlyContinue"

$listener = Get-NetTCPConnection -LocalPort 4317 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1

if ($listener) {
  Stop-Process -Id $listener.OwningProcess -Force
  Write-Host "Stopped JARVIS bridge PID $($listener.OwningProcess)."
  exit 0
}

$targets = Get-CimInstance Win32_Process |
  Where-Object {
    $_.Name -eq "node.exe" -and
    $_.CommandLine -match "server\.js"
  }

if (-not $targets) {
  Write-Host "No local JARVIS bridge process found."
  exit 0
}

$targets | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force
  Write-Host "Stopped JARVIS bridge PID $($_.ProcessId)."
}
