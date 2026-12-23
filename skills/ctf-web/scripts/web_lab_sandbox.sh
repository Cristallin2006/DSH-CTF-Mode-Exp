#!/usr/bin/env bash
# web_lab_sandbox.sh — run a local Web challenge process inside a bubblewrap sandbox.
#
# Goal: keep the *Web application process* from reading host secrets/other labs
# even when the challenge gives it arbitrary file read (e.g. Flask static_folder
# repointing, template file reads, SSRF-to-file). The solver shell itself is NOT
# sandboxed; this only removes the Web-app shortcut.
#
# Defaults (root required, uses bubblewrap + setpriv):
#   - hide /root with an empty tmpfs
#   - mask /flag with an empty read-only file (if /flag exists)
#   - run as UID/GID 65534 (nobody)
#   - private 1777 /tmp and minimal /dev
# Add --hide for backend runtime/log dirs and --mask-file for extra secrets.
#
# Examples:
#   web_lab_sandbox.sh --check
#   web_lab_sandbox.sh --check --hide /srv/lab/backend --workdir /srv/lab/frontend
#   web_lab_sandbox.sh --workdir /srv/lab/frontend --hide /srv/lab/backend \
#       -- env GAME_URL=http://127.0.0.1:5000/ FLASK_APP=app.py \
#       /srv/lab/venv/bin/python -m flask run --host 127.0.0.1 --port 1337
#
# Limitation: this does not isolate loopback network services from each other;
# expose only the intended frontend port and keep internal services bound to
# loopback. It does not stop a root solver shell from reading host files.
set -euo pipefail

HIDE=()
MASK=()
WORKDIR=""
CHECK=0
DEFAULT_HIDE=1
UID_RUN=65534
GID_RUN=65534
CMD=()

usage() {
  sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//'
  cat <<'EOF'

Options:
  --hide PATH         Hide a directory with an empty tmpfs (repeatable).
  --mask-file PATH    Replace a file with an empty read-only file (repeatable).
  --no-defaults       Do not hide /root or mask /flag.
  --workdir DIR       chdir inside the sandbox.
  --uid N / --gid N   Unprivileged UID/GID (default 65534/65534).
  --check             Run isolation checks (no command).
  -h, --help          Show this help.
EOF
}

die() { echo "web_lab_sandbox: $*" >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --hide) [ $# -ge 2 ] || die "--hide needs PATH"; HIDE+=("$2"); shift 2 ;;
    --mask-file) [ $# -ge 2 ] || die "--mask-file needs PATH"; MASK+=("$2"); shift 2 ;;
    --no-defaults) DEFAULT_HIDE=0; shift ;;
    --workdir) [ $# -ge 2 ] || die "--workdir needs DIR"; WORKDIR="$2"; shift 2 ;;
    --uid) [ $# -ge 2 ] || die "--uid needs N"; UID_RUN="$2"; shift 2 ;;
    --gid) [ $# -ge 2 ] || die "--gid needs N"; GID_RUN="$2"; shift 2 ;;
    --check) CHECK=1; shift ;;
    -h|--help) usage; exit 0 ;;
    --) shift; CMD=("$@"); break ;;
    -*) die "unknown option: $1 (use --help)" ;;
    *) CMD=("$@"); break ;;
  esac
done

[ "$(id -u)" = 0 ] || die "must run as root (needs bubblewrap mounts and setpriv; solver shell isolation is out of scope)"
command -v bwrap >/dev/null || die "bubblewrap (bwrap) not found"
command -v setpriv >/dev/null || die "setpriv not found"

if [ "$DEFAULT_HIDE" = 1 ]; then
  HIDE+=(/root)
  [ -e /flag ] && MASK+=(/flag)
fi

if [ "$CHECK" = 0 ] && [ ${#CMD[@]} -eq 0 ]; then
  die "no command given (use -- CHECK_CMD..., or --check)"
fi

EMPTY=$(mktemp)
trap 'rm -f "$EMPTY"' EXIT
chmod 0644 "$EMPTY"

BWRAP=(bwrap --bind / / --dev /dev --perms 1777 --tmpfs /tmp)
for p in "${HIDE[@]}"; do
  [ -e "$p" ] || die "hide path does not exist: $p"
  [ -d "$p" ] || die "hide path is not a directory: $p"
  BWRAP+=(--tmpfs "$p")
done
for p in "${MASK[@]}"; do
  [ -e "$p" ] || die "mask path does not exist: $p"
  BWRAP+=(--ro-bind "$EMPTY" "$p")
done
if [ -n "$WORKDIR" ]; then
  [ -d "$WORKDIR" ] || die "workdir does not exist: $WORKDIR"
  BWRAP+=(--chdir "$WORKDIR")
fi
if [ -x /usr/bin/setpriv ]; then
  BWRAP+=(-- /usr/bin/setpriv --reuid="$UID_RUN" --regid="$GID_RUN" --clear-groups)
else
  die "setpriv not found"
fi

if [ "$CHECK" = 1 ]; then
  # Probe from inside the sandbox as the Web-app user.
  CHECK_SH='
fail=0
check_empty() {
  p="$1"
  if [ -e "$p" ]; then
    n=$(ls -A "$p" 2>/dev/null | wc -l)
    if [ "$n" -eq 0 ]; then echo "PASS hidden:$p (empty)"; else echo "FAIL hidden:$p not empty ($n entries)"; fail=1; fi
  else
    echo "PASS hidden:$p absent"
  fi
}
check_masked() {
  p="$1"
  if [ -e "$p" ]; then
    if [ -r "$p" ]; then
      n=$(wc -c <"$p" 2>/dev/null || echo 1)
      if [ "$n" -eq 0 ]; then echo "PASS masked:$p (empty)"; else echo "FAIL masked:$p readable ($n bytes)"; fail=1; fi
    else
      echo "PASS masked:$p (unreadable)"
    fi
  else
    echo "PASS masked:$p absent"
  fi
}
'
  for p in "${HIDE[@]}"; do CHECK_SH+="check_empty $(printf '%q' "$p")"$'\n'; done
  for p in "${MASK[@]}"; do CHECK_SH+="check_masked $(printf '%q' "$p")"$'\n'; done
  CHECK_SH+='
if p=$(cat /proc/1/root/flag 2>/dev/null) && [ -n "$p" ]; then echo "FAIL proc1:root/flag readable"; fail=1; else echo "PASS /proc/1/root/flag blocked"; fi
if (touch /tmp/.web_lab_check 2>/dev/null); then echo "PASS /tmp writable"; else echo "FAIL /tmp not writable"; fail=1; fi
echo "uid=$(id -u) gid=$(id -g)"
'
  if [ -n "$WORKDIR" ]; then
    CHECK_SH+="if [ -r . ] && [ -d . ]; then echo \"PASS workdir:$WORKDIR\"; else echo \"FAIL workdir:$WORKDIR\"; fail=1; fi"$'\n'
  fi
  CHECK_SH+='exit $fail'
  set +e
  "${BWRAP[@]}" /bin/sh -c "$CHECK_SH"
  rc=$?
  set -e
  if [ "$rc" -eq 0 ]; then
    echo "ISOLATION CHECK: PASS"
    exit 0
  else
    echo "ISOLATION CHECK: FAIL"
    exit 1
  fi
fi

set +e
"${BWRAP[@]}" "${CMD[@]}"
rc=$?
set -e
exit "$rc"
