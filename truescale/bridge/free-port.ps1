# Stop an old TrueScale bridge still listening on its port (default 5185).
# Only stops Node.js processes, so an unrelated program on the same port is left alone.
param([int]$Port = 5185)
$ErrorActionPreference = 'SilentlyContinue'
$conns = Get-NetTCPConnection -LocalPort $Port -State Listen
foreach ($c in $conns) {
  if ($c.OwningProcess) {
    $proc = Get-Process -Id $c.OwningProcess
    if ($proc -and $proc.ProcessName -eq 'node') {
      Stop-Process -Id $c.OwningProcess -Force
    }
  }
}
Start-Sleep -Seconds 1
exit 0
