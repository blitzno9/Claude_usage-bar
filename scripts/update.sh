#!/bin/sh
# usagebar-cc-ljm 업데이트 도우미 (리눅스·macOS, 클라우드 세션용). update.ps1 과 같은 약속을 지킵니다.
#   -Check         가장 높은 릴리스 태그를 찾아 "LATEST v0.2.0" 한 줄을 출력합니다.
#   -Apply <tag>   그 태그로 이 폴더를 바꾸고 "OK <안내>" 한 줄을 출력합니다.
# 실패하면 "ERR <이유>" 한 줄을 출력하고 종료 코드 1로 끝납니다.
# 클라우드 컨테이너에서는 api.github.com 이 막혀 있을 수 있어, git 으로 태그 목록을 읽습니다.

REPO_URL=https://github.com/blitzno9/Claude_usage-bar.git
DIR=$(cd "$(dirname "$0")/.." && pwd)

ok() { echo "OK $1"; exit 0; }
err() { echo "ERR $1"; exit 1; }

command -v git >/dev/null 2>&1 || err "git 이 없습니다."

case "$1" in
  -Check)
    tag=$(GIT_TERMINAL_PROMPT=0 git ls-remote --tags --refs "$REPO_URL" 2>/dev/null \
      | sed -n 's#.*refs/tags/\(v[0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\)$#\1#p' \
      | sort -t. -k1.2,1n -k2,2n -k3,3n | tail -n 1)
    [ -n "$tag" ] || err "최신 버전을 확인하지 못했습니다."
    echo "LATEST $tag"
    exit 0
    ;;
  -Apply)
    tag=$2
    echo "$tag" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+$' || err "버전 형식이 아닙니다: $tag"
    ;;
  *)
    err "사용법: update.sh -Check 또는 -Apply <tag>"
    ;;
esac

case "$DIR" in
  */plugins/cache/*)
    command -v claude >/dev/null 2>&1 || err "claude 명령을 찾지 못했습니다."
    claude plugin marketplace update claude-usage-bar >/dev/null 2>&1 || err "marketplace 갱신 실패"
    claude plugin update usagebar-cc-ljm@claude-usage-bar >/dev/null 2>&1 || err "플러그인 업데이트 실패"
    ok "$tag 로 업데이트했습니다. 새 세션부터 적용됩니다."
    ;;
esac

[ -d "$DIR/.git" ] || err "git 으로 받은 폴더가 아니라 업데이트할 수 없습니다."
[ -z "$(git -C "$DIR" status --porcelain)" ] || err "이 폴더에 수정 중인 파일이 있어 업데이트를 멈췄습니다."
# 클라우드 설정 스크립트가 얕게(태그 하나만) 받은 폴더는 얕게, 전체 기록이 있는 저장소는 그대로 가져옵니다.
depth=
[ "$(git -C "$DIR" rev-parse --is-shallow-repository)" = true ] && depth="--depth 1"
# shellcheck disable=SC2086
GIT_TERMINAL_PROMPT=0 git -C "$DIR" fetch -q $depth "$REPO_URL" "refs/tags/$tag:refs/tags/$tag" 2>/dev/null \
  || err "GitHub에서 $tag 를 받지 못했습니다."

if git -C "$DIR" symbolic-ref -q HEAD >/dev/null; then
  # 브랜치에서 작업 중인 저장소: 기록을 건너뛰지 않고 앞으로만 옮깁니다.
  git -C "$DIR" merge -q --ff-only "refs/tags/$tag" 2>/dev/null \
    || err "이 폴더의 기록이 $tag 와 달라 자동으로 합칠 수 없습니다."
else
  # 클라우드 설정 스크립트가 받은 폴더(태그 하나만 받은 상태): 그 태그로 바꿉니다.
  git -C "$DIR" checkout -q "refs/tags/$tag" 2>/dev/null || err "$tag 로 바꾸지 못했습니다."
fi
if [ "$CLAUDE_CODE_PLUGIN_DIR_WATCH" = 1 ]; then
  when="이 세션에 곧 적용됩니다"
else
  when="새 세션부터 적용됩니다"
fi
ok "$tag 로 업데이트했습니다. $when. 다음 클라우드 세션에서도 쓰려면 설정 스크립트의 V 를 $tag 로 바꾸세요."
