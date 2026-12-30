# Nightly backup of the crv database. Keeps 14 days of daily dumps,
# here and in a second copy that OneDrive uploads.
$env:PGPASSFILE = 'L:\etc\postgresql\pgpass.conf'
$bin = 'L:\etc\postgresql\bin'
$dir = 'L:\var\backup\crv'
$copyDir = 'E:\OneDrive\crv\db.backup'
$log = Join-Path $dir 'backup.log'

$file = Join-Path $dir ("crv_{0}.dump" -f (Get-Date -Format 'yyyyMMdd_HHmmss'))
$out = & "$bin\pg_dump.exe" -h localhost -U root -w -d crv -Fc -f $file 2>&1 | Out-String
if ($LASTEXITCODE -eq 0) {
    $mb = [math]::Round((Get-Item $file).Length / 1MB, 2)
    Get-ChildItem $dir -Filter 'crv_2*.dump' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-14) } | Remove-Item
    Add-Content $log ("{0}  OK     {1} ({2} MB)" -f (Get-Date -Format s), (Split-Path $file -Leaf), $mb)

    try {
        $copy = Join-Path $copyDir (Split-Path $file -Leaf)
        Copy-Item $file $copy -ErrorAction Stop
        if ((Get-FileHash $copy -ErrorAction Stop).Hash -ne (Get-FileHash $file -ErrorAction Stop).Hash) { throw 'the copy does not match the original' }
        Get-ChildItem $copyDir -Filter 'crv_2*.dump' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-14) } | Remove-Item
        Add-Content $log ("{0}  COPIED {1}" -f (Get-Date -Format s), $copy)
    } catch {
        Add-Content $log ("{0}  COPY FAILED {1}" -f (Get-Date -Format s), $_.Exception.Message)
        exit 1
    }
} else {
    Add-Content $log ("{0}  FAILED exit {1}: {2}" -f (Get-Date -Format s), $LASTEXITCODE, $out.Trim())
    exit 1
}


