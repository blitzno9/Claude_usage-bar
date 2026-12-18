# usagebar-cc-ljm 업데이트 도우미. mod 가 상태표시줄의 버튼으로 부릅니다.
#   -Check         GitHub 최신 릴리스 태그를 확인해 "LATEST v0.2.0" 한 줄을 출력합니다.
#   -Apply <tag>   그 태그로 이 폴더를 업데이트하고 "OK <안내>" 한 줄을 출력합니다.
# 실패하면 "ERR <이유>" 한 줄을 출력하고 종료 코드 1로 끝납니다.
# 설치 방식에 따라 업데이트 방법이 다릅니다.
#   git 저장소(git clone 등)      : fetch 후 그 태그로 fast-forward. 수정 중인 파일이 있으면 멈춥니다.
#   플러그인 설치(plugins\cache)    : claude plugin update
#   ZIP 으로 받은 폴더              : 릴리스 ZIP 을 받아 이 폴더에 덮어씁니다.

param(
    [switch]$Check,
    [string]$Apply
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$repo = 'blitzno9/Claude_usage-bar'
$pluginId = 'usagebar-cc-ljm@claude-usage-bar'
$marketplace = 'claude-usage-bar'
$modDir = Split-Path $PSScriptRoot -Parent

# 공개 저장소라 로그인 없이 웹 주소로 확인하고 받습니다. Windows PowerShell 5.1 은 TLS 1.2 를 직접 켜야 합니다.
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
$headers = @{ 'User-Agent' = 'usagebar-cc-ljm-updater' }

# 앱이 프로그램 설치 전에 켜졌어도 git, claude 를 찾을 수 있게 PATH 를 다시 읽습니다.
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

function Exit-With([string]$kind, [string]$message, [int]$code) {
    Write-Output "$kind $message"
    exit $code
}

function Invoke-Native([string]$exe, [string[]]$arguments) {
    $out = & $exe @arguments 2>&1 | Out-String
    return @{ Code = $LASTEXITCODE; Text = $out.Trim() }
}

try {
    if ($Check) {
        try {
            $release = Invoke-RestMethod -UseBasicParsing -TimeoutSec 30 -Headers $headers -Uri "https://api.github.com/repos/$repo/releases/latest"
        } catch {
            Exit-With 'ERR' "최신 버전을 확인하지 못했습니다: $($_.Exception.Message)" 1
        }
        if (-not $release.tag_name) { Exit-With 'ERR' '최신 릴리스가 없습니다.' 1 }
        Exit-With 'LATEST' $release.tag_name 0
    }

    if (-not $Apply) { Exit-With 'ERR' '사용법: update.ps1 -Check 또는 -Apply <tag>' 1 }
    if ($Apply -notmatch '^v\d+\.\d+\.\d+$') { Exit-With 'ERR' "버전 형식이 아닙니다: $Apply" 1 }

    # ---------- 플러그인으로 설치한 경우 ----------
    if ($modDir -match '\\plugins\\cache\\') {
        $claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
        if (-not $claude) {
            $claude = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Claude-Data') -Recurse -Filter claude.exe -ErrorAction SilentlyContinue |
                Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
        }
        if (-not $claude) { Exit-With 'ERR' "claude 명령을 찾지 못했습니다. 셸에서 claude plugin update $pluginId 를 실행하세요." 1 }
        $r = Invoke-Native $claude @('plugin', 'marketplace', 'update', $marketplace)
        if ($r.Code -ne 0) { Exit-With 'ERR' "marketplace 갱신 실패: $($r.Text)" 1 }
        $r = Invoke-Native $claude @('plugin', 'update', $pluginId)
        if ($r.Code -ne 0) { Exit-With 'ERR' "플러그인 업데이트 실패: $($r.Text)" 1 }
        Exit-With 'OK' "$Apply 로 업데이트했습니다. Claude 앱을 다시 시작하면 적용됩니다." 0
    }

    # ---------- git 저장소인 경우 ----------
    if (Test-Path (Join-Path $modDir '.git')) {
        if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Exit-With 'ERR' 'git 이 설치되어 있지 않습니다.' 1 }
        $r = Invoke-Native 'git' @('-C', $modDir, 'status', '--porcelain')
        if ($r.Code -ne 0) { Exit-With 'ERR' "git 상태를 읽지 못했습니다: $($r.Text)" 1 }
        if ($r.Text) { Exit-With 'ERR' '이 폴더에 수정 중인 파일이 있어 업데이트를 멈췄습니다. 수정 내용을 정리한 뒤 다시 누르세요.' 1 }
        $r = Invoke-Native 'git' @('-C', $modDir, 'fetch', '--tags', '--quiet', 'origin')
        if ($r.Code -ne 0) { Exit-With 'ERR' "GitHub에서 받아 오지 못했습니다: $($r.Text)" 1 }
        $r = Invoke-Native 'git' @('-C', $modDir, 'merge', '--ff-only', '--quiet', "refs/tags/$Apply")
        if ($r.Code -ne 0) { Exit-With 'ERR' "이 폴더의 기록이 $Apply 와 달라 자동으로 합칠 수 없습니다. git 으로 직접 정리하세요." 1 }
        Exit-With 'OK' "$Apply 로 업데이트했습니다. Claude 앱을 다시 시작하면 적용됩니다." 0
    }

    # ---------- ZIP 으로 받은 폴더인 경우 ----------
    $work = Join-Path ([IO.Path]::GetTempPath()) ("usagebar-update-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force $work | Out-Null
    try {
        $zip = Join-Path $work 'release.zip'
        try {
            Invoke-WebRequest -UseBasicParsing -TimeoutSec 300 -Headers $headers -OutFile $zip -Uri "https://github.com/$repo/archive/refs/tags/$Apply.zip"
        } catch {
            Exit-With 'ERR' "릴리스를 받지 못했습니다: $($_.Exception.Message)" 1
        }
        $unzipped = Join-Path $work 'x'
        Expand-Archive -Path $zip -DestinationPath $unzipped -Force
        $top = Get-ChildItem $unzipped -Directory | Select-Object -First 1
        if (-not $top -or -not (Test-Path (Join-Path $top.FullName '.claude-plugin\plugin.json'))) { Exit-With 'ERR' '받은 파일에 mod 가 없습니다.' 1 }
        # 새 파일로 덮어쓰고, 사용자가 이 폴더에 둔 다른 파일은 지우지 않습니다.
        $null = robocopy $top.FullName $modDir /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP
        if ($LASTEXITCODE -ge 8) { Exit-With 'ERR' "파일을 복사하지 못했습니다 (robocopy $LASTEXITCODE)." 1 }
    } finally {
        Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
    }
    Exit-With 'OK' "$Apply 로 업데이트했습니다. Claude 앱을 다시 시작하면 적용됩니다." 0
} catch {
    Exit-With 'ERR' $_.Exception.Message 1
}
