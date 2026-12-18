# 클라우드 환경의 설정 스크립트(Setup script)에 넣는 내용. 세션이 시작될 때 GitHub에서 mod를 받아 등록한다.
# 받기에 실패해도 세션은 시작되도록 마지막 줄은 true.
D="$HOME/.claude/usagebar-cc-ljm"
rm -rf "$D"
if GIT_TERMINAL_PROMPT=0 git clone -q --depth 1 \
    https://github.com/blitzno9/Claude_usage-bar.git "$D"; then
  node - "$HOME/.claude/settings.json" "$D" <<'JS'
const fs = require("fs"), [f, d] = process.argv.slice(2);
let s = {};
try { s = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
s.env = s.env || {};
const list = (s.env.CLAUDE_CODE_PLUGIN_DIRS || "").split(":").filter(x => x && x !== d);
s.env.CLAUDE_CODE_PLUGIN_DIRS = [...list, d].join(":");
fs.writeFileSync(f, JSON.stringify(s, null, 2));
JS
fi
true
