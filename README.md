# usagebar-cc-ljm

Claude 앱 Code 탭의 입력창 위에 상태표시줄을 띄우는 mod입니다.

```text
Sonnet 5.5 | 컨텍스트 42% | 5시간 75% (리셋 19:00) | 7일 93% (리셋 12/21 09:00)
```

- 색상: 70% 미만 초록, 70~89% 노랑, 90% 이상 빨강
- 값을 아직 받지 못했으면 `--`
- 일반 채팅 탭에는 표시되지 않습니다.

## 설치 방법 1: 폴더 받아서 설치 및 제거.cmd (새 PC 포함)

1. 이 폴더를 통째로 원하는 위치에 복사합니다.
   GitHub에서 받을 때는 저장소 페이지의 **Code → Download ZIP**으로 받아 압축을 풀거나,
   `gh repo clone blitzno9/Claude_usage-bar`로 받습니다.
2. 폴더 안의 **`설치 및 제거.cmd`** 를 더블클릭합니다.
3. Claude 앱을 완전히 종료한 뒤 다시 실행하고, Code 탭에서 새 세션을 엽니다.

설치는 `~/.claude/settings.json`에 이 폴더 경로를 등록합니다. 기존 설정은 유지됩니다.
처음 설치할 때의 설정을 `settings.json.usage-bar.bak`으로 백업하며, 여러 번 설치해도 이 백업은 덮어쓰지 않습니다.

폴더를 다른 위치로 옮겼다면 옮긴 폴더의 `설치 및 제거.cmd`를 누르면 등록 경로가 새 위치로 바뀝니다.
`CLAUDE_CODE_PLUGIN_DIRS`에 다른 mod 폴더가 함께 등록돼 있으면 그 폴더들은 그대로 둡니다.

## 제거

이미 설치된 상태에서 **`설치 및 제거.cmd`** 를 다시 누르면 `제거할까요? [Y/N]`을 묻습니다.
`Y`를 누르면 제거하고, 그 밖의 키를 누르면 아무것도 바꾸지 않습니다. 제거한 뒤에는 Claude 앱을 다시 실행합니다.

- `settings.json`에서 이 mod 항목만 빼고, 나머지 설정은 그대로 둡니다.
  설치 전에 `settings.json`이 없었고 남은 설정도 없으면 파일을 지웁니다.
- 제거 직전 설정은 `settings.json.before-uninstall`로 남겨 둡니다.
- 설치 기록(`settings.json.usage-bar.bak`)도 지우므로, 다음에 설치할 때 그때의 설정을 새로 백업합니다.

## 설치 방법 2: 플러그인으로 설치

이 방법을 쓰는 PC에는 git이 설치돼 있어야 합니다. 공개 저장소라서 GitHub 로그인은 필요 없습니다.

터미널의 Claude Code 프롬프트에서:

```
/plugin install usagebar-cc-ljm --marketplace blitzno9/Claude_usage-bar
```

셸에서:

```
claude plugin install usagebar-cc-ljm --marketplace blitzno9/Claude_usage-bar
```

데스크톱 앱의 + 메뉴에는 marketplace를 추가하는 항목이 없으므로, 위 셸 명령을 쓰세요.
(Claude Code CLI가 설치돼 있어야 합니다. CLI 없이 쓰려면 방법 1을 쓰세요.)

방법 2로 설치했다면 방법 1의 `설치 및 제거.cmd`는 실행하지 마세요. 같은 mod가 두 번 로드됩니다.

## 클라우드 세션에서 쓰기 (claude.ai/code)

클라우드 세션은 새 컨테이너에서 시작하므로 PC의 설정이 없습니다. 클라우드 환경의 설정 스크립트로 등록합니다.

1. 클라우드 세션 제목 줄의 환경 메뉴에서 쓰는 환경(예: **Default**)을 골라 **Edit**합니다.
2. **Setup script**에 [`scripts/cloud-setup.sh`](scripts/cloud-setup.sh) 내용을 넣고 저장합니다.
3. 그 환경으로 새 세션을 엽니다. 어떤 저장소로 열어도 입력창 위에 표시줄이 뜹니다.

- 스크립트는 세션이 시작될 때마다 GitHub의 `main`을 받아 `~/.claude/usagebar-cc-ljm`에 두고,
  `~/.claude/settings.json`의 `CLAUDE_CODE_PLUGIN_DIRS`에 등록합니다. `main`에 올린 수정은 다음 세션부터 반영됩니다.
- 받기에 실패해도 세션은 그대로 시작됩니다(표시줄만 안 뜹니다).
- mod를 고치며 시험할 때는 이 저장소를 받은 세션에서 저장소 폴더 자체를 등록하는 환경을 따로 두면 편합니다.

## 복구 (설치 전으로 되돌리기)

**`복구.cmd`** 를 더블클릭한 뒤 Claude 앱을 다시 실행합니다.
제거는 이 mod 항목만 빼지만, 복구는 `settings.json` 전체를 설치 전 상태로 되돌립니다.

- 설치 전 `settings.json`으로 되돌립니다. 설치 전에 파일이 없었다면 파일을 지웁니다.
- 되돌리기 직전의 설정은 `settings.json.before-restore`로 남겨 둡니다.
- 설치한 이력이 없으면(설치한 적이 없거나 이미 제거한 경우) 안내 메시지만 보여 주고 아무것도 바꾸지 않습니다.

## 다른 mod와 함께 쓰기

- 이 mod는 값을 **읽어서 보여 주기만** 합니다. 다른 mod나 Claude Code가 받는 이벤트를 바꾸거나 막지 않습니다.
- 입력창 위 줄은 mod마다 따로 그려지므로, 다른 mod의 줄을 가리거나 지우지 않습니다. 설문 같은 안내가 그 자리를 쓸 때는 비켜 줍니다.
- 저장하는 값은 `usagebar-cc-ljm` 이름 아래에만 둡니다.
- 값을 읽다가 실패해도 마지막 값을 그대로 보여 줄 뿐, 다른 mod나 세션에 오류가 번지지 않습니다.
- 설치·제거 때 `CLAUDE_CODE_PLUGIN_DIRS`에 등록된 다른 mod 폴더는 건드리지 않습니다.
- 같은 이름(`usagebar-cc-ljm`)의 다른 mod를 함께 설치하면 충돌할 수 있습니다.
  설치 후에 다른 설정을 바꿨다면 이 파일에서 다시 가져올 수 있습니다.
