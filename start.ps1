# Build and start Fun Quiz in Docker on Windows, then print where to go.
# Run from PowerShell:   powershell -ExecutionPolicy Bypass -File .\start.ps1
# Stop it with:          docker compose stop
# Optional overrides:    $env:PORT = "8010"; $env:HOST_IP = "192.168.1.20"

Set-Location -Path $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "Docker isn't installed. Install Docker Desktop, open it, then try again." -ForegroundColor Red
    exit 1
}
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker isn't running. Open Docker Desktop, wait until it says it's running, then try again." -ForegroundColor Red
    exit 1
}

# This computer's Wi-Fi/LAN address, for the QR code that phones scan.
if (-not $env:HOST_IP) {
    $env:HOST_IP = ""
    try {
        $config = Get-NetIPConfiguration -ErrorAction Stop |
            Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq "Up" } |
            Select-Object -First 1
        if ($config) { $env:HOST_IP = @($config.IPv4Address)[0].IPAddress }
    } catch { }
}
if (-not $env:PORT) { $env:PORT = "8000" }

Write-Host "Building and starting Fun Quiz (the first run takes a few minutes)..."
docker compose up -d --build --wait app
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Fun Quiz didn't start. If port $($env:PORT) is already in use by another app," -ForegroundColor Red
    Write-Host "pick another one, for example:  `$env:PORT = `"8010`"; .\start.ps1" -ForegroundColor Red
    exit 1
}

$address = if ($env:HOST_IP) { $env:HOST_IP } else { "localhost" }
$base = "http://$($address):$($env:PORT)"
$passcode = (docker compose exec -T app python -m app.auth | Out-String).Trim()

Write-Host ""
Write-Host "Fun Quiz is running." -ForegroundColor Green
Write-Host ""
Write-Host "  Admin:    $base/admin"
Write-Host "  Players:  $base"
Write-Host "  Passcode: $passcode"
Write-Host ""
Write-Host "Stop it with: docker compose stop"
if (-not $env:HOST_IP) {
    Write-Host ""
    Write-Host "Couldn't find this computer's network address, so phones can't join yet." -ForegroundColor Yellow
    Write-Host "Find it with ipconfig (IPv4 Address), then run:  `$env:HOST_IP = `"192.168.1.20`"; .\start.ps1" -ForegroundColor Yellow
} else {
    Write-Host "Phones can't connect? Allow port $($env:PORT) through Windows Firewall when asked."
}
