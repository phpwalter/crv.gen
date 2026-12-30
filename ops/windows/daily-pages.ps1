# Nightly page updates for the original site: featured show pages, home page and genre pages.
# Starts crv.api on port 8081 if it is not already running, and stops it again afterwards.
# Run by the scheduled task "CRV daily featured pages". Log: crv.assets\_reports\today.log
$root = 'L:\var\www\crv'
$node = 'L:\etc\node.js\node.exe'
$php  = 'L:\etc\php\php-8.3.1\php.exe'
$log  = "$root\crv.assets\_reports\today.log"

function Write-Log($text) { Add-Content $log ("{0}  {1}" -f (Get-Date -Format s), $text) }
function Test-Api {
    try { (Invoke-WebRequest 'http://localhost:8081/v1/health' -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch { $false }
}

$api = $null
$failed = $false
try {
    if (-not (Test-Api)) {
        $api = Start-Process $php -ArgumentList '-S localhost:8081 -t public public/index.php' -WorkingDirectory "$root\crv.api" -WindowStyle Hidden -PassThru
        $tries = 0
        while (-not (Test-Api)) {
            $tries++
            if ($api.HasExited -or $tries -ge 15) { throw 'the API did not start on port 8081' }
            Start-Sleep 1
        }
        Write-Log 'API started for this run'
    }
    Set-Location "$root\crv.gen"
    foreach ($command in 'today', 'home') {
        cmd.exe /c "$node src\cli.js $command >> $log 2>&1"
        if ($LASTEXITCODE -eq 0) { Write-Log "OK      $command" } else { Write-Log "FAILED  $command (exit $LASTEXITCODE)"; $failed = $true }
    }
} catch {
    Write-Log "FAILED  $($_.Exception.Message)"
    $failed = $true
} finally {
    if ($api -and -not $api.HasExited) { Stop-Process -Id $api.Id -Force; Write-Log 'API stopped' }
}
if ($failed) { exit 1 }
