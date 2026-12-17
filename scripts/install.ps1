# usage-bar mod를 이 PC의 Claude Code에 등록합니다.
# 상위 폴더(mod 폴더)를 ~/.claude/settings.json 의 env.CLAUDE_CODE_PLUGIN_DIRS 에 넣습니다.
# 처음 설치할 때의 설정을 백업해 두고, 복구.cmd 가 그 백업으로 되돌립니다.

$ErrorActionPreference = 'Stop'
$modDir = Split-Path $PSScriptRoot -Parent
$claudeDir = Join-Path $env:USERPROFILE '.claude'
$settings = Join-Path $claudeDir 'settings.json'
$backup = "$settings.usage-bar.bak"      # 설치 전 settings.json
$noneMark = "$settings.usage-bar.none"   # 설치 전 settings.json 이 없었다는 표시

New-Item -ItemType Directory -Force $claudeDir | Out-Null

# 백업은 첫 설치 때만 만듭니다. 다시 설치해도 '설치 전' 상태가 덮어써지지 않습니다.
if (-not (Test-Path $backup) -and -not (Test-Path $noneMark)) {
    if (Test-Path $settings) {
        Copy-Item $settings $backup
        Write-Host "기존 설정을 백업했습니다: $backup"
    } else {
        New-Item -ItemType File $noneMark | Out-Null
    }
}

$s = New-Object PSObject
if (Test-Path $settings) {
    $raw = [IO.File]::ReadAllText($settings, [Text.Encoding]::UTF8)
    if ($raw.Trim()) { $s = $raw | ConvertFrom-Json }
}
if (-not $s.PSObject.Properties['env']) {
    $s | Add-Member -NotePropertyName env -NotePropertyValue (New-Object PSObject)
}
if ($s.env.PSObject.Properties['CLAUDE_CODE_PLUGIN_DIRS']) {
    $s.env.CLAUDE_CODE_PLUGIN_DIRS = $modDir
} else {
    $s.env | Add-Member -NotePropertyName CLAUDE_CODE_PLUGIN_DIRS -NotePropertyValue $modDir
}

[IO.File]::WriteAllText($settings, ($s | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))

Write-Host ""
Write-Host "설치 완료: $modDir"
Write-Host "Claude 앱을 완전히 종료한 뒤 다시 실행하고, Code 탭에서 새 세션을 여세요."
