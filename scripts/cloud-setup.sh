# 클라우드 환경의 설정 스크립트(Setup script)에 넣는 내용. 세션이 시작될 때 GitHub에서 mod를 받아 등록한다.
# V 에 적은 릴리스 버전만 받는다. 더 새 버전이 나오면 표시줄의 업데이트 버튼으로 올릴 수 있고, 폴더 감시(CLAUDE_CODE_PLUGIN_DIR_WATCH)로
# 지금 세션에 바로 적용된다. 다음 세션부터도 그 버전을 쓰려면 V 를 바꾼다. 받기에 실패해도 세션은 시작되도록 마지막 줄은 true.
V=v0.1.3
D="$HOME/.claude/usagebar-cc-ljm"
rm -rf "$D"
if GIT_TERMINAL_PROMPT=0 git -c advice.detachedHead=false clone -q --depth 1 --branch "$V" \
    https://github.com/blitzno9/Claude_usage-bar.git "$D"; then
  node - "$HOME/.claude/settings.json" "$D" <<'JS'
const fs = require("fs"), [f, d] = process.argv.slice(2);
let s = {};
try { s = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
s.env = s.env || {};
const list = (s.env.CLAUDE_CODE_PLUGIN_DIRS || "").split(":").filter(x => x && x !== d);
s.env.CLAUDE_CODE_PLUGIN_DIRS = [...list, d].join(":");
// 업데이트 버튼이 mod 파일을 바꾸면 이 세션이 바로 다시 불러오도록 폴더를 감시하게 한다.
s.env.CLAUDE_CODE_PLUGIN_DIR_WATCH = "1";
fs.writeFileSync(f, JSON.stringify(s, null, 2));
JS
fi
true
