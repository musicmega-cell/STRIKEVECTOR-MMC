param(
  [int]$Port = 3000,
  [switch]$RegisterAutoStart,
  [switch]$OpenFirewall
)

$ErrorActionPreference = 'Stop'
$AppRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $AppRoot

Write-Host "=== STRIKEVECTOR Windows Server Setup ===" -ForegroundColor Cyan

# 1. Verify or install Node.js LTS
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host "Node.js not found. Attempting installation via winget (OpenJS.NodeJS.LTS)..." -ForegroundColor Yellow
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if (-not $winget) {
    throw "Node.js 20+ is required. Install it from https://nodejs.org/ and re-run this script."
  }
  winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCmd) {
    throw "Node.js installed, please restart PowerShell and re-run install-windows.ps1."
  }
}

Write-Host ("Using Node.js " + (& node -v)) -ForegroundColor Green

# 2. Install production Node dependencies
Write-Host "Installing server runtime dependencies (npm install --omit=dev)..." -ForegroundColor Cyan
& npm install --omit=dev --no-audit --no-fund
if ($LASTEXITCODE -ne 0) {
  throw "npm install failed with exit code $LASTEXITCODE"
}

# 3. Create .env if missing
$envPath = Join-Path $AppRoot ".env"
if (-not (Test-Path $envPath)) {
  @"
NODE_ENV=production
PORT=$Port

# Optional PostgreSQL Leaderboard Configuration (leave blank for standalone gameplay & online multiplayer)
# SQL_HOST=127.0.0.1
# SQL_PORT=5432
# SQL_USER=postgres
# SQL_PASSWORD=your_password
# SQL_DB_NAME=strikevector
"@ | Set-Content -Path $envPath -Encoding UTF8
  Write-Host "Created default .env file on port $Port." -ForegroundColor Green
}

# 4. Optional Windows Firewall rule
if ($OpenFirewall) {
  $ruleName = "STRIKEVECTOR Server TCP $Port"
  $existingRule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
  if (-not $existingRule) {
    Write-Host "Adding Windows Firewall inbound rule for TCP port $Port..." -ForegroundColor Cyan
    New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow | Out-Null
  }
}

# 5. Optional Scheduled Task for background auto-start on boot
if ($RegisterAutoStart) {
  $taskName = "STRIKEVECTOR-WebServer"
  $nodeExe = (Get-Command node).Source
  $action = New-ScheduledTaskAction -Execute $nodeExe -Argument "dist-server/server.mjs" -WorkingDirectory $AppRoot
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
  Start-ScheduledTask -TaskName $taskName
  Write-Host "Registered and started Windows background task '$taskName'." -ForegroundColor Green
} else {
  Write-Host ""
  Write-Host "Installation complete!" -ForegroundColor Green
  Write-Host "Run start-server.bat to launch STRIKEVECTOR on http://localhost:$Port" -ForegroundColor White
  Write-Host "Tip: Re-run with -OpenFirewall -RegisterAutoStart in an elevated PowerShell to auto-start on Windows boot." -ForegroundColor Gray
}
