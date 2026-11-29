#!/bin/sh
: "${A2_WEBKIT_DIR:?Set A2_WEBKIT_DIR to the matching minibrowser-wpe directory}"
: "${A2_WEBKIT_LIB_DIR:?Set A2_WEBKIT_LIB_DIR to the matching support-library directory}"
case "$A2_WEBKIT_DIR" in /*) ;; *) printf '%s\n' 'A2_WEBKIT_DIR must be absolute' >&2; exit 64;; esac
case "$A2_WEBKIT_LIB_DIR" in /*) ;; *) printf '%s\n' 'A2_WEBKIT_LIB_DIR must be absolute' >&2; exit 64;; esac
# Linux loader lists also split on semicolons and expand dollar-prefixed tokens.
# The same literal-path contract applies when this shim is invoked directly.
cr=$(printf '\r')
case "$A2_WEBKIT_DIR$A2_WEBKIT_LIB_DIR" in
  *:*|*';'*|*'$'*|*"$cr"*|*'
'*) printf '%s\n' 'WebKit directories must be single literal loader paths without separators, dynamic tokens or newlines' >&2; exit 64;;
esac
if [ ! -x "$A2_WEBKIT_DIR/bin/MiniBrowser" ] || [ ! -f "$A2_WEBKIT_DIR/bin/MiniBrowser" ]; then
  printf '%s\n' 'Matching WebKit MiniBrowser is missing or not executable' >&2
  exit 64
fi
for member in "$A2_WEBKIT_DIR/lib" "$A2_WEBKIT_DIR/sys/lib" "$A2_WEBKIT_DIR/share" "$A2_WEBKIT_LIB_DIR"; do
  if [ ! -d "$member" ]; then
    printf '%s\n' 'A bound WebKit resource or support-library directory is missing' >&2
    exit 64
  fi
done
export WEBKIT_EXEC_PATH="$A2_WEBKIT_DIR/bin"
export WEBKIT_INJECTED_BUNDLE_PATH="$A2_WEBKIT_DIR/lib"
export WEBKIT_INSPECTOR_RESOURCES_PATH="$A2_WEBKIT_DIR/share"
export WEBKIT_FORCE_COMPLEX_TEXT=1
export LD_LIBRARY_PATH="$A2_WEBKIT_DIR/lib:$A2_WEBKIT_DIR/sys/lib:$A2_WEBKIT_LIB_DIR"
exec "$A2_WEBKIT_DIR/bin/MiniBrowser" "$@"
