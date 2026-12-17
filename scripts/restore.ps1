# usagebar-cc-ljm 설치 전의 ~/.claude/settings.json 으로 되돌립니다.
# 되돌리기 직전의 설정은 settings.json.before-restore 로 남겨 둡니다.

$ErrorActionPreference = 'Stop'
$settings = Join-Path $env:USERPROFILE '.claude\settings.json'
$backup = "$settings.usage-bar.bak"
$noneMark = "$settings.usage-bar.none"
$current = "$settings.before-restore"

if (-not (Test-Path $backup) -and -not (Test-Path $noneMark)) {
    Write-Host "[안내] 이 PC에는 usagebar-cc-ljm 을(를) 설치한 이력이 없습니다."
    Write-Host ""
    Write-Host "  - 아직 설치하지 않았거나, '설치 및 제거.cmd'로 이미 제거했다면 되돌릴 것이 없습니다."
    Write-Host "  - 설정은 아무것도 바꾸지 않았습니다."
    exit 0
}

if (Test-Path $settings) {
    Copy-Item $settings $current -Force
    Write-Host "지금 설정을 남겨 두었습니다: $current"
}

if (Test-Path $backup) {
    Copy-Item $backup $settings -Force
    Remove-Item $backup
} else {
    # 설치 전에는 settings.json 이 없었습니다.
    if (Test-Path $settings) { Remove-Item $settings }
    Remove-Item $noneMark
}

Write-Host ""
Write-Host "설치 전 상태로 되돌렸습니다."
Write-Host "Claude 앱을 완전히 종료한 뒤 다시 실행하면 적용됩니다."
