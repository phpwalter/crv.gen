# Keeps the original site running: crv.api on port 8081 and the site server on port 8080.
# Every 15 seconds it starts whichever of the two is not listening, so a server also comes back
# after a crash, or after the nightly job (daily-pages.ps1) stops an API that it started itself.
# Run at sign-in by the scheduled task "CRV site servers". Log: crv.assets\_reports\servers.log
$root = 'L:\var\www\crv'
$log  = "$root\crv.assets\_reports\servers.log"
$servers = @(
    @{ Name = 'API';  Port = 8081; Exe = 'L:\etc\php\php-8.3.1\php.exe'; Arguments = '-S localhost:8081 -t public public/index.php'; Folder = "$root\crv.api" }
    @{ Name = 'Site'; Port = 8080; Exe = 'L:\etc\node.js\node.exe';      Arguments = 'src\cli.js serve';                              Folder = "$root\crv.gen" }
)

while ($true) {
    foreach ($s in $servers) {
        if (-not (Get-NetTCPConnection -LocalPort $s.Port -State Listen -ErrorAction SilentlyContinue)) {
            Start-Process $s.Exe -ArgumentList $s.Arguments -WorkingDirectory $s.Folder -WindowStyle Hidden
            Add-Content $log ("{0}  {1} was not running on port {2}, starting it" -f (Get-Date -Format s), $s.Name, $s.Port)
        }
    }
    Start-Sleep 15
}
