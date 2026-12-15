#!/usr/bin/env bash
# Factory quality gates. Run locally before opening a PR; CI runs the same
# script as the required `factory-gates` check on every PR to main.
#
#   BASE_REF        branch to diff against (default: origin/main)
#   ALLOW_PROTECTED 1 = protected paths may change (CI sets this when the PR
#                   carries the `factory:protected` label)
#   ALLOW_LARGE     1 = skip the diff-size limit (label `factory:large`)
set -euo pipefail
cd "$(dirname "$0")/.."

BASE_REF="${BASE_REF:-origin/main}"
MAX_LINES="${MAX_LINES:-400}"
MAX_FILES="${MAX_FILES:-15}"
fail=0
step() { printf '\n== %s\n' "$*"; }

step "lint"
npm run --silent lint || fail=1

step "unit tests"
npm test --silent || fail=1

if git rev-parse --verify -q "$BASE_REF" >/dev/null; then
  base="$(git merge-base "$BASE_REF" HEAD)"
  changed="$(git diff --name-only "$base"...HEAD)"

  step "diff size (limit ${MAX_LINES} lines / ${MAX_FILES} files, lockfile excluded)"
  read -r files lines < <(git diff --numstat "$base"...HEAD -- . ':(exclude)package-lock.json' \
    | awk '{f++; l+=$1+$2} END {print f+0, l+0}')
  echo "changed: ${files} files, ${lines} lines"
  if [[ "${ALLOW_LARGE:-0}" != 1 ]] && { (( lines > MAX_LINES )) || (( files > MAX_FILES )); }; then
    echo "FAIL: diff too large; split the card (or label the PR factory:large)"; fail=1
  fi

  step "protected paths"
  protected="$(printf '%s\n' "$changed" | grep -E '^(\.github/|scripts/gates\.sh$|package\.json$|package-lock\.json$|main\.js$|factory/gates)' || true)"
  if [[ -n "$protected" ]]; then
    echo "$protected"
    if [[ "${ALLOW_PROTECTED:-0}" != 1 ]]; then
      echo "FAIL: protected paths changed without the factory:protected label"; fail=1
    else
      echo "allowed (factory:protected)"
    fi
  else
    echo "none touched"
  fi
else
  echo "note: $BASE_REF not found; skipping diff checks"
fi

step "secrets"
if command -v gitleaks >/dev/null; then
  gitleaks detect --no-banner --redact -v || fail=1
else
  pattern='(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
  if git grep -nIE "$pattern" -- . ':(exclude)package-lock.json' ':(exclude)scripts/gates.sh'; then
    echo "FAIL: possible secret committed"; fail=1
  else
    echo "no secrets found (pattern scan; install gitleaks for full scan)"
  fi
fi

echo
if (( fail )); then echo "GATES: FAIL"; exit 1; fi
echo "GATES: PASS"
