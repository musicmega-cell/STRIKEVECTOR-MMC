param(
  [int]$Port = 3000
)

$ErrorActionPreference = 'SilentlyContinue'
$taskName = "STRIKEVECTOR-WebServer"
$ruleName = "STRIKEVECTOR Server TCP $Port"

if (Get-ScheduledTask -TaskName $taskName) {
  Stop-ScheduledTask -TaskName $taskName
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
  Write-Host "Removed scheduled task '$taskName'." -ForegroundColor Green
}

if (Get-NetFirewallRule -DisplayName $ruleName) {
  Remove-NetFirewallRule -DisplayName $ruleName
  Write-Host "Removed firewall rule '$ruleName'." -ForegroundColor Green
}

Write-Host "STRIKEVECTOR Windows background registration cleaned up." -ForegroundColor Cyan
