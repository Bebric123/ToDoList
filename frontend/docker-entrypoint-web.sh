#!/bin/sh
set -eu
# Проверяем API через проброс порта на хост (тот же путь, что и nginx → upstream).
# Имя `api` в DNS из контейнера web на части установок Docker Desktop не работает.
BACKEND="${NGINX_API_BACKEND:-http://host.docker.internal:3000}"
i=0
while [ "$i" -lt 90 ]; do
  if wget -q -O /dev/null --timeout=2 "${BACKEND}/health" 2>/dev/null; then
    exec nginx -g "daemon off;"
  fi
  i=$((i + 1))
  sleep 1
done
echo "web: за 90 с нет ответа ${BACKEND}/health — nginx не запускаю (иначе цикл перезапусков и reset на :8080)." >&2
exit 1
