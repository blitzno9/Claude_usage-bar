# usagebar-cc-ljm mod를 이 PC의 Claude Code에 등록하거나, 이미 등록돼 있으면 제거합니다.
# 등록: 상위 폴더(mod 폴더)를 ~/.claude/settings.json 의 env.CLAUDE_CODE_PLUGIN_DIRS 에 넣습니다.
#       처음 설치할 때의 설정을 백업해 두고, 복구.cmd 가 그 백업으로 되돌립니다.
# 제거: 그 항목만 빼고 나머지 설정은 그대로 둡니다. 제거 직전 설정은 settings.json.before-uninstall 로 남깁니다.
# CLAUDE_CODE_PLUGIN_DIRS 에 다른 폴더가 함께 있으면 그 폴더들은 건드리지 않습니다.

$ErrorActionPreference = 'Stop'
$modDir = Split-Path $PSScriptRoot -Parent
$claudeDir = Join-Path $env:USERPROFILE '.claude'
$settings = Join-Path $claudeDir 'settings.json'
$backup = "$settings.usage-bar.bak"         # 설치 전 settings.json (예전 이름과 호환되도록 파일 이름은 그대로 둠)
$noneMark = "$settings.usage-bar.none"      # 설치 전 settings.json 이 없었다는 표시
$beforeUninstall = "$settings.before-uninstall"
$sep = [IO.Path]::PathSeparator

function Get-NormalPath([string]$p) {
    try { return [IO.Path]::GetFullPath($p.Trim().Trim('"')).TrimEnd('\') } catch { return $p.Trim() }
}

# 이 mod를 가리키는 항목인지: 이 폴더이거나, 다른 위치에 있는 같은 mod 폴더 (예전 이름 LJM-UsageBar-CC, usage-bar 포함)
function Test-UsageBarEntry([string]$entry) {
    if ((Get-NormalPath $entry) -ieq (Get-NormalPath $modDir)) { return $true }
    $manifest = Join-Path $entry '.claude-plugin\plugin.json'
    if (-not (Test-Path $manifest)) { return $false }
    try { return ((Get-Content $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).name -in @('usagebar-cc-ljm', 'LJM-UsageBar-CC', 'usage-bar')) } catch { return $false }
}

function Save-Settings($obj) {
    [IO.File]::WriteAllText($settings, ($obj | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))
}

New-Item -ItemType Directory -Force $claudeDir | Out-Null

$s = New-Object PSObject
if (Test-Path $settings) {
    $raw = [IO.File]::ReadAllText($settings, [Text.Encoding]::UTF8)
    if ($raw.Trim()) { $s = $raw | ConvertFrom-Json }
}

$entries = @()
if ($s.PSObject.Properties['env'] -and $s.env.PSObject.Properties['CLAUDE_CODE_PLUGIN_DIRS']) {
    $entries = @("$($s.env.CLAUDE_CODE_PLUGIN_DIRS)".Split($sep) | Where-Object { $_.Trim() })
}
$isInstalledHere = @($entries | Where-Object { (Get-NormalPath $_) -ieq (Get-NormalPath $modDir) }).Count -gt 0
$others = @($entries | Where-Object { -not (Test-UsageBarEntry $_) })

if ($isInstalledHere) {
    # ---------- 제거 ----------
    Write-Host "usagebar-cc-ljm 이(가) 이미 설치되어 있습니다: $modDir"
    [Console]::Write("제거할까요? [Y/N] ")
    $answer = [Console]::ReadLine()
    if ($answer -notmatch '^\s*[Yy]') {
        Write-Host ""
        Write-Host "아무것도 바꾸지 않았습니다."
        exit 0
    }

    Copy-Item $settings $beforeUninstall -Force

    if ($others.Count -gt 0) {
        $s.env.CLAUDE_CODE_PLUGIN_DIRS = $others -join $sep
    } else {
        $s.env.PSObject.Properties.Remove('CLAUDE_CODE_PLUGIN_DIRS')
        if (@($s.env.PSObject.Properties).Count -eq 0) { $s.PSObject.Properties.Remove('env') }
    }

    if ((Test-Path $noneMark) -and @($s.PSObject.Properties).Count -eq 0) {
        # 설치 전에는 settings.json 이 없었고, 지금도 남은 설정이 없습니다.
        Remove-Item $settings
    } else {
        Save-Settings $s
    }

    # 설치 기록을 지워, 다음 설치 때 그때의 설정을 새로 백업하게 합니다.
    if (Test-Path $backup) { Remove-Item $backup }
    if (Test-Path $noneMark) { Remove-Item $noneMark }

    Write-Host ""
    Write-Host "제거 완료. 제거 직전 설정은 남겨 두었습니다: $beforeUninstall"
    Write-Host "Claude 앱을 완전히 종료한 뒤 다시 실행하면 적용됩니다."
    exit 0
}

# ---------- 설치 ----------
# 백업은 첫 설치 때만 만듭니다. 다시 설치해도 '설치 전' 상태가 덮어써지지 않습니다.
if (-not (Test-Path $backup) -and -not (Test-Path $noneMark)) {
    if (Test-Path $settings) {
        Copy-Item $settings $backup
        Write-Host "기존 설정을 백업했습니다: $backup"
    } else {
        New-Item -ItemType File $noneMark | Out-Null
    }
}

if (-not $s.PSObject.Properties['env']) {
    $s | Add-Member -NotePropertyName env -NotePropertyValue (New-Object PSObject)
}
# 다른 위치에 등록된 같은 mod 는 이 폴더로 바꾸고, 다른 mod 폴더는 그대로 둡니다.
$value = (@($others) + $modDir) -join $sep
if ($s.env.PSObject.Properties['CLAUDE_CODE_PLUGIN_DIRS']) {
    $s.env.CLAUDE_CODE_PLUGIN_DIRS = $value
} else {
    $s.env | Add-Member -NotePropertyName CLAUDE_CODE_PLUGIN_DIRS -NotePropertyValue $value
}
Save-Settings $s

Write-Host ""
Write-Host "설치 완료: $modDir"
Write-Host "Claude 앱을 완전히 종료한 뒤 다시 실행하고, Code 탭에서 새 세션을 여세요."
Write-Host "(다시 실행하면 제거할 수 있습니다.)"
