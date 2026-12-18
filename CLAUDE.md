# usagebar-cc-ljm

Claude 데스크톱 앱 **Code 탭**의 입력창 위에 상태표시줄을 띄우는 Claude Code mod(함수 훅 플러그인).
사용자와는 한국어로 대화한다.

```text
Sonnet 5.5 | 컨텍스트 42% | 5시간 75% (리셋 19:00) | 7일 93% (리셋 12/21 09:00)
```

## 요구사항 (사용자가 정한 것)

- 표시 항목: 모델명 | 컨텍스트 사용량 % | 5시간 한도 % (리셋 시각) | 7일 한도 % (리셋 시각)
- 색상: 70% 미만 초록(`success`), 70~89% 노랑(`warning`), 90% 이상 빨강(`error`)
- 값을 아직 못 받았으면 `--` (회색)
- 일반 채팅 탭과 웹·모바일 채팅에는 표시할 수 없다 (mod는 Claude Code 세션에서만 실행된다). 클라우드 Code 세션에서는 뜬다(아래 "클라우드 세션").

## 구조

| 경로 | 내용 |
| --- | --- |
| `.claude-plugin/plugin.json` | mod 매니페스트 (`name: usagebar-cc-ljm`) |
| `.claude-plugin/marketplace.json` | 이 저장소를 marketplace로 만든다 (`claude plugin install usagebar-cc-ljm --marketplace blitzno9/Claude_usage-bar`) |
| `hooks/hooks.json` | 훅 모듈 지정 |
| `hooks/register.tsx` | 본체. `session.start`·`session.measure`에서 `$.session.model()`·`$.session.usage()`를 읽어 `$.state`에 저장하고, `ui.render` `AbovePrompt`에서 그린다. 모델 변경은 `session.measure`가 안 떠서 3초마다 다시 읽는다 |
| `hooks/register.test.tsx` | `claude plugin test`용 테스트 |
| `types/index.d.ts` | `$.state` 계약 (`usagebar-cc-ljm.snapshot`) |
| `scripts/cloud-setup.sh` | 클라우드 환경 설정 스크립트의 원본 (아래 "클라우드 세션") |
| `설치 및 제거.cmd` / `복구.cmd` | 더블클릭 실행 파일. 실제 동작은 `scripts/install.ps1`, `scripts/restore.ps1` |
| `scripts/update.ps1` / `scripts/update.sh` | 최신 릴리스 확인과 업데이트(Windows / 리눅스·클라우드). 표시줄의 업데이트 버튼이 부른다. `.sh`는 `.gitattributes`로 LF 고정 |

API 타입은 엔진이 `.claude-plugin/types/`에 자동으로 쓴다(git 제외). 바꿀 때는 `plugin-authoring` 스킬을 먼저 불러 읽는다.

## 설치 방식

- `설치 및 제거.cmd`: 이 폴더 경로를 `~/.claude/settings.json`의 `env.CLAUDE_CODE_PLUGIN_DIRS`에 넣는다.
  첫 설치 때만 `settings.json.usage-bar.bak`(또는 파일이 없었으면 `settings.json.usage-bar.none` 표시)을 남긴다.
  `CLAUDE_CODE_PLUGIN_DIRS`는 경로 목록(`;` 구분)으로 다룬다: 다른 mod 폴더는 유지하고, 다른 위치에 등록된 같은 mod 항목(예전 이름 `usage-bar`, `LJM-UsageBar-CC` 포함)은 이 폴더로 바꾼다.
- 이미 이 폴더가 등록된 상태에서 `설치 및 제거.cmd`를 누르면 `제거할까요? [Y/N]`을 묻는다. `Y`면 이 mod 항목만 빼고,
  직전 설정을 `settings.json.before-uninstall`로 남기고, 설치 기록(`.bak`/`.none`)을 지운다.
  설치 전에 파일이 없었고 남은 설정도 없으면 `settings.json`을 지운다.
- `복구.cmd`: 그 백업으로 `settings.json` 전체를 되돌리고, 직전 설정은 `settings.json.before-restore`로 남긴다.
  설치 이력(`.bak`/`.none`)이 없으면 `[안내]` 메시지만 보여 주고 아무것도 바꾸지 않는다(종료 코드 0).
- 설치·복구 후에는 Claude 앱을 완전히 종료했다 다시 켜야 적용된다.
- 두 설치 방식(설치 및 제거.cmd, 플러그인 설치)을 같이 쓰면 mod가 두 번 로드된다. 한 PC에는 하나만.

## 클라우드 세션

`CLAUDE_CODE_PLUGIN_DIRS`는 프로세스 환경이나 `~/.claude/settings.json`에서만 읽는다(프로젝트 설정은 안 읽음).
클라우드 컨테이너에는 이 파일이 없으므로 클라우드 환경의 설정 스크립트로 등록한다.

- **Default 환경**: `scripts/cloud-setup.sh`와 같은 스크립트가 들어 있다. 맨 위 `V`에 적은 **릴리스 태그**만 `~/.claude/usagebar-cc-ljm`에 받아 등록하므로
  어떤 저장소의 세션에도 뜨고, `main`에 올린 것은 클라우드에 바로 퍼지지 않는다. 더 높은 릴리스가 있으면 표시줄에 업데이트 버튼이 뜨고,
  누르면 `scripts/update.sh`가 그 세션의 폴더를 그 태그로 바꾸고, 설정 스크립트가 켠 `CLAUDE_CODE_PLUGIN_DIR_WATCH=1`(헤드리스 세션의 폴더 감시) 덕분에
  mod가 그 세션에서 바로 다시 불러와진다. 표시줄은 `target`이 `latest`이고 `latest`가 `current`보다 높을 때만 업데이트 상태를 보이므로, 다시 불러온 뒤에는 새 버전만 보인다.
  2026-12-18 클라우드에서 확인함: 버튼을 누르고 조금 지나면 같은 세션에서 새 버전으로 바뀐다. mod는 시작할 때 `$.env.get('CLAUDE_CODE_PLUGIN_DIR_WATCH')`를 읽어
  켜져 있으면 `vX 받음 · 곧 적용됩니다`, 아니면 `vX 받음 · 다시 시작하면 적용`을 보인다(`reloadsInSession`).
  컨테이너는 세션마다 새로 만들어지므로 다음 세션에도 쓰려면 사용자가 `V`를 바꾼다.
- **Claude_usage-bar 환경**: 세션에 받은 저장소 폴더(`$PWD/Claude_usage-bar`)를 등록한다. 브랜치에서 고친 mod를 시험할 때 쓴다.
- 스크립트를 바꾸면 이 파일과 환경 설정을 같이 고친다. 설정 스크립트 한 줄은 200자까지다.
- 저장소 프로젝트 설정(`.claude/settings.json`)에 플러그인을 켜는 방식은 쓰지 않는다. PC에서 이 폴더를 열면 두 번 로드된다.

## 수정하고 확인하기

```powershell
claude plugin validate .
claude plugin test .
```

`claude`가 PATH에 없으면 Claude 앱이 내려받은 `claude.exe`를 찾아서 쓴다
(`%LOCALAPPDATA%\Claude-Data\**\claude-code\<버전>\**\claude.exe`).

설치·복구 스크립트를 시험할 때는 실제 설정을 건드리지 않도록 `USERPROFILE`을 임시 폴더로 바꾼 별도 PowerShell에서 실행한다.
플러그인 설치 명령은 `CLAUDE_CONFIG_DIR`를 임시 폴더로 두고 `CLAUDE_CODE_PLUGIN_DIRS`를 지운 PowerShell에서 시험한다.

## 버전과 업데이트 (사용자 요구사항)

- 표시줄 오른쪽에 `plugin.json`의 버전을 `vX.Y.Z`로 보이고, GitHub 최신 릴리스가 더 높으면 `업데이트 vX.Y.Z` 버튼을 보인다.
- 확인·업데이트는 `scripts/update.ps1`(Windows)·`scripts/update.sh`(리눅스, `git ls-remote`로 태그 확인)가 한다. mod의 `updaterArgv`가 루트 경로 모양으로 고른다.
  - `-Check` → `LATEST vX.Y.Z` 한 줄, `-Apply vX.Y.Z` → `OK <안내>` 한 줄, 실패는 `ERR <이유>`(종료 코드 1).
  - 확인은 `api.github.com`의 `releases/latest`를 로그인 없이 읽는다(gh 불필요, PS 5.1이라 TLS 1.2를 켠다). 앱이 git 설치 전에 켜졌을 수 있어 PATH를 레지스트리에서 다시 읽는다. 출력은 UTF-8.
  - 설치 방식별: `plugins\cache` 경로면 `claude plugin update`, `.git`이 있으면 fetch 후 태그로 `merge --ff-only`(수정 중이면 거부),
    그 밖(ZIP)은 `github.com/<repo>/archive/refs/tags/<tag>.zip`을 받아 robocopy로 덮어쓰기(사용자 파일은 지우지 않음).
- mod 쪽: 확인은 `$.clock.after(0)`로 시작 경로 밖에서, 그 뒤 6시간마다. 버튼은 `$.clock.after(0)`로 누르기 처리 밖에서 업데이트한다.
  상태는 `$.state`의 `usagebar-cc-ljm.update`(`current`, `latest`, `status`, `message`). 업데이트 뒤에는 앱 재시작이 필요하다.
- 이 PC의 개발 폴더는 git 저장소라 `main`이 최신 태그보다 앞서 있으면 버튼으로 업데이트되지 않는다(정상).

### 새 버전 내는 순서

1. `.claude-plugin/plugin.json`의 `version`을 올린다(예: `0.2.0`). 이게 표시되는 버전이고, 비교 기준이다.
2. 검증·테스트 후 커밋하고 `git push`.
3. `git tag -a v0.2.0 -m "..."` → `git push origin v0.2.0` → `gh release create v0.2.0 --title "Ver 0.2.0" --notes ...`.
   태그와 `plugin.json` 버전이 같아야 한다. 릴리스가 생기면 다른 PC들에 버튼이 나타난다.

## GitHub에 올리기

저장소: `blitzno9/Claude_usage-bar` (**공개**, 2026-12-18 전환), 브랜치 `main`.
쓰기는 소유자만 할 수 있다. `main`에는 규칙 `base branch guard`(삭제·강제 푸시 금지)가 켜져 있다.
공개 저장소이므로 커밋에 개인 정보(실명 이메일, PC 사용자 폴더 경로)가 들어가지 않게 한다.

1. 올리기 전에 `plugin-authoring` 스킬의 `scan_secrets` 도구로 폴더를 검사한다. 걸리는 파일은 열지 말고 사용자에게 묻는다.
2. 이 저장소의 커밋 작성자는 저장소 단위로 설정한다. 새로 받은 PC에서는 다시 설정해야 한다:
   `git config user.name blitzno9`, `git config user.email 370079412+blitzno9@users.noreply.github.com`
3. 커밋하고 `git push`. 강제 푸시는 하지 않는다.

## 다른 mod와 충돌하지 않게 (사용자 요구사항)

- 모든 훅은 `next(e)`를 먼저, 바꾸지 않고 부른다. 이벤트를 고치거나 막지 않는다(읽기 전용).
- `session.measure`는 입력 `e`의 값을 쓰고 `$.session.usage()`를 다시 부르지 않는다. 다른 mod의 훅을 불필요하게 깨우지 않기 위해서다.
  모델 변경은 알려 주는 이벤트가 없어 3초마다 `$.session.model()`만 읽는다.
- 최적화: 모듈 변수 `known`(저장된 값의 사본)과 `lastModelId`로, 값이 그대로면 `$.state`를 읽지도 쓰지도 않는다.
  유휴 상태의 3초 틱은 `$.session.model()` 한 번뿐이다. 테스트 `an idle tick costs one model read and no write`가 지킨다.
  리로드되면 두 변수는 비고, 첫 `save`가 저장소를 다시 읽는다.
- `$.session.*` 읽기와 `$.state` 쓰기는 예외를 삼킨다(`save`, `readModel`). 실패해도 마지막 값을 유지한다.
- `AbovePrompt`는 자기 줄만 그리고, `hasSurvey`면 `next(e)`로 비켜 준다. `AbovePromptList`는 훅하지 않는다.
- `$.state` 키는 `usagebar-cc-ljm` 아래에만 둔다. `*` 같은 와일드카드 훅, `engine.create`, `tool.*`, `prompt.*` 훅은 쓰지 않는다.
- 테스트 `passes events on unchanged, even when its own reads fail`이 이 약속을 지킨다.

## 주의할 점

- mod 이름은 사용자가 정한 `usagebar-cc-ljm`. `claude`로 시작하는 이름은 예약돼 있어 쓸 수 없고, 소문자·숫자·하이픈만 쓴다(kebab-case).
  예전 이름: `usage-bar` → `LJM-UsageBar-CC` → `usagebar-cc-ljm`.
- 예전 이름 인식 코드는 지우지 않는다(사용자 결정). 이름을 또 바꿀 때는 `scripts/install.ps1`의 이름 목록(`Test-UsageBarEntry`)에
  새 이름을 넣고 **지금 이름도 남긴다**. 빼면 예전 이름으로 설치된 PC에서 두 개가 함께 로드된다.
- 백업 파일 이름(`settings.json.usage-bar.bak`/`.none`)은 예전 이름 그대로 둔다. 이미 설치한 PC의 복구가 계속 되게 하기 위해서다.

- Windows PowerShell 5.1은 BOM 없는 UTF-8 `.ps1`의 한글을 깨뜨린다. `scripts/*.ps1`은 **BOM 있는 UTF-8**로 저장한다.
- `.cmd` 파일 내용은 ASCII만 쓴다 (파일 이름은 한글이어도 된다).
- 세션의 작업 폴더로 열려 있는 폴더는 이름을 바꿀 수 없다(잠김). 옮길 때는 복사 → 세션 폴더 이동 → 원래 폴더 삭제 순서로 한다.
- 이 폴더를 옮기면 `설치 및 제거.cmd`를 다시 실행해 등록 경로를 갱신한다.
