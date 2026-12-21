#Requires -Version 7
param([switch]$Rebuild, [switch]$BackendOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$state = "$root\.runtime"
. "$PSScriptRoot\lab-data.ps1"

if (!(Test-LabService 'backend' 8080)) {
    $jar = 'ruoyi-admin/target/ruoyi-admin.jar'
    if ($Rebuild -or !(Test-Path "$root\backend\$jar")) {
        Push-Location "$root\backend"
        try {
            $env:MAVEN_OPTS = '-Xmx384m -XX:ActiveProcessorCount=2 -XX:+UseSerialGC -XX:TieredStopAtLevel=1'
            & .\mvnw.cmd -ntp -Pdev -pl ruoyi-admin -am '-Dmaven.test.skip=true' package
            if ($LASTEXITCODE) { throw '后端编译失败' }
        } finally { Pop-Location }
    }
    $env:SPRING_DATASOURCE_DYNAMIC_DATASOURCE_MASTER_URL = 'jdbc:mysql://127.0.0.1:33307/teaching_lab?serverTimezone=Asia/Shanghai&characterEncoding=utf8&useSSL=true&rewriteBatchedStatements=true&nullCatalogMeansCurrent=true'
    $env:SPRING_DATASOURCE_DYNAMIC_DATASOURCE_MASTER_USERNAME = 'lab'
    $env:SPRING_DATASOURCE_DYNAMIC_DATASOURCE_MASTER_PASSWORD = $secret.app
    $env:SPRING_DATA_REDIS_HOST = '127.0.0.1'
    $env:SPRING_DATA_REDIS_PORT = '16379'
    $env:SPRING_DATA_REDIS_PASSWORD = $secret.redis
    $env:SATOKEN_JWTSECRETKEY = New-LabPassword
    $jvm = @('-Xms48m','-Xmx288m','-XX:+UseSerialGC','-XX:ActiveProcessorCount=2','-XX:TieredStopAtLevel=1','-Dfile.encoding=UTF-8','-jar',$jar,'--server.address=127.0.0.1','--spring.profiles.active=dev','--warm-flow.enabled=false','--mybatis-plus.sql-log.enabled=false')
    # SSE 连接带有会话参数，开发环境也不输出请求明细。
    $jvm += '--logging.level.org.dromara.common.web.interceptor=warn'
    $proc = Start-Process -FilePath java -ArgumentList $jvm -WorkingDirectory "$root\backend" -WindowStyle Hidden -RedirectStandardOutput "$state\backend.log" -RedirectStandardError "$state\backend.err" -PassThru
    $proc.Id | Set-Content "$state\backend.pid"
    Wait-LabPort 8080 $proc
}
$catalog = Invoke-RestMethod 'http://127.0.0.1:8080/teaching/lesson/published'
if ($catalog.code -ne 200) { throw "课例接口异常 $($catalog.msg)" }
Write-Host "后端就绪，共发布 $($catalog.data.Count) 个课例"
if ($BackendOnly) { return }
if (!(Test-LabService 'frontend' 5666)) {
    if (!(Test-Path "$root\node_modules\.bin\vite.cmd")) {
        Push-Location $root
        try {
            pnpm install --frozen-lockfile
            if ($LASTEXITCODE) { throw '前端依赖安装失败' }
        } finally { Pop-Location }
    }
    $proc = Start-Process -FilePath pnpm.cmd -ArgumentList 'dev --host 127.0.0.1 --strictPort' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput "$state\frontend.log" -RedirectStandardError "$state\frontend.err" -PassThru
    Wait-LabPort 5666 $proc
    (Get-NetTCPConnection -LocalPort 5666 -State Listen).OwningProcess | Set-Content "$state\frontend.pid"
}
Write-Host '实验大厅 http://127.0.0.1:5666/  教学管理 http://127.0.0.1:5666/teaching/lesson'
