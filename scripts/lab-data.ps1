#Requires -Version 7
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$state = Join-Path $root '.runtime'
New-Item -ItemType Directory -Force $state | Out-Null
$bin = if ($env:MYSQL_BIN) { $env:MYSQL_BIN } else { "$env:ProgramFiles\MySQL\MySQL Server 8.4\bin" }
$server = Join-Path $bin 'mysqld.exe'
$mysql = Join-Path $bin 'mysql.exe'
if (!(Test-Path $server)) { throw "请设置 MYSQL_BIN 指向 MySQL 8.4 bin 目录" }

function Wait-LabPort([int]$Port, [System.Diagnostics.Process]$Process) {
    for ($i=0; $i -lt 120; $i++) {
        if ($Process.HasExited) { throw "服务 $Port 启动失败，请检查 .runtime 目录下的日志" }
        if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) { return }
        Start-Sleep -Milliseconds 400
    }
    throw "端口 $Port 启动超时"
}

function Test-LabService([string]$Name, [int]$Port) {
    $listener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
    if (!$listener) { return $false }
    $file = Join-Path $state "$Name.pid"
    $owner = Get-Process -Id $listener.OwningProcess
    if (!(Test-Path $file) -or [int](Get-Content $file) -notin @($owner.Id,$owner.Parent.Id)) { throw "端口 $Port 已被其他服务占用" }
    return $true
}

function New-LabPassword {
    return [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
}

$credentials = "$state\local.json"
if (!(Test-Path $credentials)) {
    if (Test-Path "$state\data") { throw "已有数据库，缺少原始 local.json" }
    @{mysql=New-LabPassword;app=New-LabPassword;redis=New-LabPassword} | ConvertTo-Json | Set-Content $credentials
}
$secret = Get-Content $credentials -Raw | ConvertFrom-Json
$db = 'teaching_lab'
if (!(Test-LabService 'mysql' 33307)) {
    $init = @()
    if (!(Test-Path "$state\data\mysql")) {
        & $server --no-defaults "--datadir=$state\data" --initialize-insecure --console 2> "$state\mysql-init.log"
        if ($LASTEXITCODE) { throw '初始化失败，请检查 mysql-init.log' }
    }
    if (!(Test-Path "$state\db.ready")) {
        @(
            "ALTER USER 'root'@'localhost' IDENTIFIED BY '$($secret.mysql)';"
            "CREATE DATABASE IF NOT EXISTS $db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
            "CREATE USER IF NOT EXISTS 'lab'@'127.0.0.1' IDENTIFIED BY '$($secret.app)';"
            "GRANT SELECT, INSERT, UPDATE, DELETE ON $db.* TO 'lab'@'127.0.0.1';"
        ) | Set-Content "$state\init.sql" -Encoding ascii
        $init = @('--init-file=../init.sql')
    }
    $arguments = @('--no-defaults','--datadir=./data','--bind-address=127.0.0.1','--port=33307','--mysqlx=OFF','--console','--innodb-buffer-pool-size=64M','--max-connections=50') + $init
    $proc = Start-Process -FilePath $server -ArgumentList $arguments -WorkingDirectory $state -WindowStyle Hidden -RedirectStandardError "$state\mysql.log" -PassThru
    $proc.Id | Set-Content "$state\mysql.pid"
    Wait-LabPort 33307 $proc
}
$client = "$state\client.cnf"
@('[client]', 'host=127.0.0.1', 'port=33307', 'user=root', "password=$($secret.mysql)", 'default-character-set=utf8mb4') | Set-Content $client -Encoding ascii
foreach ($name in 'ry_vue','ry_workflow','ry_job','ry_ai','teaching','teaching_slice','teaching_topics') {
    $source = "$root\backend\script\sql\$name.sql"
    $stamp = "$state\$name.ok"
    $version = 'ok'
    if ($name -eq 'teaching_topics') {
        $version = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
    }
    $import = !(Test-Path -LiteralPath $stamp)
    if (!$import -and $name -eq 'teaching_topics') {
        $import = ([string](Get-Content -LiteralPath $stamp -Raw)).Trim() -ne $version
    }
    if ($import) {
        if (!(Test-Path $source)) { throw "找不到 $source" }
        $proc = Start-Process -FilePath $mysql -WorkingDirectory $state -ArgumentList @("--defaults-file=./client.cnf",$db) -WindowStyle Hidden -RedirectStandardInput $source -RedirectStandardError "$state\$name.err" -Wait -PassThru
        if ($proc.ExitCode) { throw "导入失败，请检查 .runtime/$name.err" }
        Set-Content -LiteralPath $stamp -Value $version
    }
}
Set-Content "$state\db.ready" 'ok'
if (Test-Path "$state\init.sql") { Remove-Item -LiteralPath "$state\init.sql" }
if (!(Test-LabService 'redis' 16379)) {
    $redis = "$state\redis\Redis-8.6.7-Windows-x64-msys2\redis-server.exe"
    if (!(Test-Path $redis)) {
        $url = 'https://github.com/redis-windows/redis-windows/releases/download/8.6.7/Redis-8.6.7-Windows-x64-msys2.zip'
        Invoke-WebRequest $url -OutFile "$state\redis.zip"
        if ((Get-FileHash "$state\redis.zip").Hash -ne '08286eb017217fb18af0e70454099133ae24e3a90d9d837f67d93286f7f441d0') { throw 'Redis 安装包校验失败' }
        Expand-Archive "$state\redis.zip" "$state\redis" -Force
    }
    @('bind 127.0.0.1','port 16379',"requirepass $($secret.redis)",'save ""') | Set-Content "$state\lab.conf" -Encoding ascii
    $proc = Start-Process -FilePath $redis -ArgumentList 'lab.conf' -WorkingDirectory $state -WindowStyle Hidden -RedirectStandardOutput "$state\redis.log" -RedirectStandardError "$state\redis.err" -PassThru
    $proc.Id | Set-Content "$state\redis.pid"
    Wait-LabPort 16379 $proc
}
Write-Host '本地数据库已就绪，MySQL 33307 / Redis 16379'
