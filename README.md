# usage-bar

Claude 앱 Code 탭의 입력창 위에 상태표시줄을 띄우는 mod입니다.

```text
Sonnet 5.5 | 컨텍스트 42% | 5시간 75% (리셋 19:00) | 7일 93% (리셋 12/21 09:00)
```

- 색상: 70% 미만 초록, 70~89% 노랑, 90% 이상 빨강
- 값을 아직 받지 못했으면 `--`
- 일반 채팅 탭에는 표시되지 않습니다.

## 설치 방법 1: 폴더 받아서 설치.cmd (새 PC 포함)

1. 이 폴더를 통째로 원하는 위치에 복사합니다.
   GitHub에서 받을 때는 저장소 페이지의 **Code → Download ZIP**으로 받아 압축을 풀거나,
   `gh repo clone blitzno9/Claude_usage-bar`로 받습니다.
2. 폴더 안의 **`설치.cmd`** 를 더블클릭합니다.
3. Claude 앱을 완전히 종료한 뒤 다시 실행하고, Code 탭에서 새 세션을 엽니다.

설치는 `~/.claude/settings.json`에 이 폴더 경로를 등록합니다. 기존 설정은 유지됩니다.
처음 설치할 때의 설정을 `settings.json.usage-bar.bak`으로 백업하며, 여러 번 설치해도 이 백업은 덮어쓰지 않습니다.

폴더를 다른 위치로 옮겼다면 `설치.cmd`를 한 번 더 누르면 됩니다.

## 설치 방법 2: 플러그인으로 설치

비공개 저장소라서, 이 방법을 쓰는 PC에는 git이 설치돼 있고 GitHub 인증이 되어 있어야 합니다
(`gh auth login` 후 `gh auth setup-git`). 설치 중에는 인증을 묻지 않습니다.

터미널의 Claude Code 프롬프트에서:

```
/plugin install usage-bar --marketplace blitzno9/Claude_usage-bar
```

셸에서:

```
claude plugin install usage-bar --marketplace blitzno9/Claude_usage-bar
```

데스크톱 앱의 + 메뉴에는 marketplace를 추가하는 항목이 없으므로, 위 셸 명령을 쓰세요.
(Claude Code CLI가 설치돼 있어야 합니다. CLI 없이 쓰려면 방법 1을 쓰세요.)

방법 2로 설치했다면 방법 1의 `설치.cmd`는 실행하지 마세요. 같은 mod가 두 번 로드됩니다.

## 복구 (설치 전으로 되돌리기)

**`복구.cmd`** 를 더블클릭한 뒤 Claude 앱을 다시 실행합니다.

- 설치 전 `settings.json`으로 되돌립니다. 설치 전에 파일이 없었다면 파일을 지웁니다.
- 되돌리기 직전의 설정은 `settings.json.before-restore`로 남겨 둡니다.
  설치 후에 다른 설정을 바꿨다면 이 파일에서 다시 가져올 수 있습니다.
