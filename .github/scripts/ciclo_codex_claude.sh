#!/usr/bin/env bash
# Ciclo automático Codex (implementa) ↔ Claude (revisa) para una tarea de codex/tareas/.
# Lo ejecuta .github/workflows/ciclo-codex-claude.yml. Uso: ciclo_codex_claude.sh codex/tareas/NNN-nombre.md
#
# Reglas de seguridad:
#  - Codex corre sin la clave de Anthropic ni el token de GitHub en su entorno.
#  - Claude corre sin Bash: solo lee y escribe; las pruebas las corre este script.
#  - Si Codex toca .github/ o codex/revisiones/, o Claude toca algo fuera de su revisión, se revierte.
set -euo pipefail

TAREA="$1"
MAX_RONDAS="${MAX_RONDAS:-5}"
[ -f "$TAREA" ] || { echo "No existe la tarea $TAREA"; exit 1; }
NUM="$(basename "$TAREA" | cut -d- -f1)"
REVISION="codex/revisiones/${NUM}.md"
PRUEBAS="codex/tareas/${NUM}.pruebas.sh"
CICLO=".ciclo"
mkdir -p "$CICLO" codex/revisiones
BASE_SHA="$(git merge-base HEAD "origin/${BASE:-cl_lfg/exciting-allen-0yl9w5}")"
# Si la rama ya trae trabajo de Codex sin revisión, la ronda 1 empieza directo por la revisión.
SALTAR_CODEX=0
if [ -n "$(git log --format=%s "$BASE_SHA..HEAD" | grep "^codex: tarea $NUM")" ] && [ ! -f "$REVISION" ]; then
  SALTAR_CODEX=1; echo "La rama ya tiene trabajo de Codex: la ronda 1 empieza por la revisión de Claude."
  git log -1 --grep "^codex: tarea $NUM" --format=%B > "$CICLO/codex_ronda_1.md"
fi

git config user.name "ciclo-codex-claude[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Revierte todo cambio (con o sin commit) desde <sha> en rutas que no cumplen el filtro.
# revertir <sha> <quién> permitido|prohibido <regex>
revertir() {
  local pre="$1" quien="$2" modo="$3" re="$4" f coincide
  { git diff --name-only "$pre"; git ls-files -o --exclude-standard; } | sort -u | while read -r f; do
    [ -z "$f" ] && continue
    [[ "$f" == "$CICLO"/* ]] && continue
    if printf '%s\n' "$f" | grep -qE "$re"; then coincide=1; else coincide=0; fi
    if { [ "$modo" = permitido ] && [ $coincide = 0 ]; } || { [ "$modo" = prohibido ] && [ $coincide = 1 ]; }; then
      echo "::warning::$quien tocó $f (fuera de su carril): revertido"
      if git cat-file -e "$pre:$f" 2>/dev/null; then git checkout "$pre" -- "$f"; else git rm -q --cached --ignore-unmatch -- "$f"; rm -f -- "$f"; fi
    fi
  done
  return 0
}

# Autenticación de Codex: cuenta de ChatGPT (auth.json, sin API) si está; si no, clave de API.
mkdir -p "$HOME/.codex"
if [ -n "${CODEX_AUTH_JSON:-}" ]; then
  ( umask 077; printenv CODEX_AUTH_JSON > "$HOME/.codex/auth.json" )
  echo "Codex: cuenta de ChatGPT ($(codex login status 2>&1 | tail -1))"
else
  printenv OPENAI_API_KEY | codex login --with-api-key > /dev/null
  echo "Codex: clave de API"
fi
unset CODEX_AUTH_JSON

veredicto="SIN-REVISION"
for ronda in $(seq 1 "$MAX_RONDAS"); do
  if [ "$SALTAR_CODEX" = 1 ] && [ "$ronda" -eq 1 ]; then echo "Ronda 1: Codex ya entregó (commit previo)"; else
  echo "::group::Ronda $ronda · Codex implementa"
  PRE="$(git rev-parse HEAD)"
  if [ "$ronda" -eq 1 ]; then
    pedido="Ejecuta la tarea $TAREA siguiendo AGENTS.md (sección 'Ciclo automático')."
  else
    pedido="Sigue con la tarea $TAREA (AGENTS.md, sección 'Ciclo automático'). Claude la revisó en $REVISION con veredicto CAMBIOS: corrige todo lo que pide ahí. Si discrepas de un punto, explícalo en tu mensaje final en lugar de ignorarlo."
  fi
  env -u ANTHROPIC_API_KEY -u CLAUDE_CODE_OAUTH_TOKEN -u OPENAI_API_KEY -u GH_TOKEN -u GITHUB_TOKEN \
    codex exec --dangerously-bypass-approvals-and-sandbox --skip-git-repo-check \
      -o "$CICLO/codex_ronda_${ronda}.md" "$pedido" < /dev/null > "$CICLO/codex_log_${ronda}.txt" 2>&1 || {
        # La salida va a un archivo: con mucha salida, Codex se caía al escribir en el pipe no bloqueante del runner
        # ("failed printing to stderr: Resource temporarily unavailable").
        echo "::warning::Codex terminó con error en la ronda $ronda"; tail -n 40 "$CICLO/codex_log_${ronda}.txt"
        if [ ! -s "$CICLO/codex_ronda_${ronda}.md" ] && git diff --quiet "$PRE" && [ -z "$(git ls-files -o --exclude-standard)" ]; then
          echo "::error::Codex no produjo nada (¿clave de OpenAI?). Se corta el ciclo."; veredicto="ERROR-CODEX"
          { echo "veredicto=$veredicto"; echo "rondas=$ronda"; echo "num=$NUM"; } >> "${GITHUB_OUTPUT:-/dev/null}"; exit 1
        fi; }
  tail -n 15 "$CICLO/codex_log_${ronda}.txt" 2>/dev/null || true
  revertir "$PRE" Codex prohibido '^(\.github/|codex/revisiones/|AGENTS\.md$|\.claude/)'
  git add -A   # .ciclo/ está en .git/info/exclude
  git commit -q -m "codex: tarea $NUM, ronda $ronda" || echo "Codex no cambió archivos en la ronda $ronda"
  echo "::endgroup::"
  fi

  echo "::group::Ronda $ronda · pruebas de aceptación"
  : > "$CICLO/pruebas.txt"
  if [ -f "$PRUEBAS" ]; then
    set +e; bash "$PRUEBAS" > "$CICLO/pruebas.txt" 2>&1; codigo=$?; set -e
  else
    echo "(la tarea no tiene $PRUEBAS)" > "$CICLO/pruebas.txt"; codigo=0
  fi
  echo "CODIGO_DE_SALIDA=$codigo" >> "$CICLO/pruebas.txt"
  tail -40 "$CICLO/pruebas.txt"
  git diff "$BASE_SHA" HEAD > "$CICLO/diff.patch"
  echo "::endgroup::"

  echo "::group::Ronda $ronda · Claude revisa"
  PRE_CLAUDE="$(git rev-parse HEAD)"
  PROMPT_CLAUDE="Eres el revisor del ciclo automático Codex ↔ Claude de este repositorio (ronda $ronda de $MAX_RONDAS).
Lee: la tarea $TAREA, AGENTS.md, .claude/skills/colega-civil/references/codex.md, el diff completo en $CICLO/diff.patch,
la salida de las pruebas de aceptación en $CICLO/pruebas.txt (CODIGO_DE_SALIDA al final), el mensaje final de Codex en
$CICLO/codex_ronda_${ronda}.md y, si existen, las imágenes PNG que generaron las pruebas (búscalas con Glob '**/salida/*.png') y míralas.
Revisa el diff contra la tarea: cumplimiento de cada punto, unidades, casos borde, nada fuera de alcance, sin secretos ni datos personales,
pruebas que pasan de verdad (no ajustadas para pasar). Para planos, juzga lo que ves en los PNG.
Escribe SOLO el archivo $REVISION (reemplázalo entero). Primera línea exacta: 'VEREDICTO: ACEPTADA', 'VEREDICTO: CAMBIOS' o 'VEREDICTO: RECHAZADA'.
Después: '## Ronda $ronda', resumen, y para CAMBIOS una lista numerada de correcciones concretas (archivo, qué y por qué) que Codex pueda ejecutar.
ACEPTADA solo si las pruebas pasan (CODIGO_DE_SALIDA=0) y no queda ninguna corrección necesaria. No modifiques ningún otro archivo."
  env -u OPENAI_API_KEY -u GH_TOKEN -u GITHUB_TOKEN \
    claude -p --permission-mode dontAsk --max-turns 60 --allowedTools "Read,Grep,Glob,Write,Edit" \
      -- "$PROMPT_CLAUDE" \
      > "$CICLO/claude_ronda_${ronda}.txt" || {
        echo "::warning::Claude terminó con error en la ronda $ronda"; tail -n 15 "$CICLO/claude_ronda_${ronda}.txt"; }
  revertir "$PRE_CLAUDE" Claude permitido "^${REVISION//./\\.}\$"
  veredicto="$(head -1 "$REVISION" 2>/dev/null | sed -n 's/^VEREDICTO: *\([A-Z]*\).*/\1/p' || true)"
  veredicto="${veredicto:-SIN-REVISION}"
  git add -- "$REVISION" 2>/dev/null || true
  git commit -q -m "claude: revisión de la tarea $NUM, ronda $ronda: $veredicto" || true
  echo "Veredicto ronda $ronda: $veredicto"
  echo "::endgroup::"

  case "$veredicto" in
    ACEPTADA|RECHAZADA) break ;;
    CAMBIOS) continue ;;
    *) echo "::warning::Claude no dejó un veredicto válido"; break ;;
  esac
done

{
  echo "veredicto=$veredicto"
  echo "rondas=$ronda"
  echo "num=$NUM"
} >> "${GITHUB_OUTPUT:-/dev/null}"
echo "Ciclo terminado: $veredicto en $ronda ronda(s)"
