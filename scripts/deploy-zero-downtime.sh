#!/usr/bin/env bash
# Zero-downtime rolling deploy for Docker Compose + Traefik.
# Usage:
#   bash scripts/deploy-zero-downtime.sh
#   bash scripts/deploy-zero-downtime.sh -f docker-compose.prod.yml
#   SERVICE=gambrinus bash scripts/deploy-zero-downtime.sh -f /path/to/docker-compose.prod.yml
#
# 1. Builds the new image while the existing container continues serving live traffic.
# 2. Starts a fresh container alongside the old one (--scale + --no-recreate).
# 3. Waits for the new container's /healthz Docker healthcheck to turn healthy.
#    If it fails or crashes, automatically removes ONLY the broken new container (zero-downtime rollback).
# 4. Waits one Traefik healthcheck window so traffic shifts to the new backend, then gracefully stops & removes the old container(s).

set -euo pipefail

SERVICE="${SERVICE:-app}"
HEALTH_TIMEOUT_SECONDS="${HEALTH_TIMEOUT_SECONDS:-60}"
TRAEFIK_DRAIN_WAIT_SECONDS="${TRAEFIK_DRAIN_WAIT_SECONDS:-7}"
COMPOSE_CMD=(docker compose "$@")

echo "[deploy] Building new image for service '${SERVICE}' while live container continues serving..."
"${COMPOSE_CMD[@]}" build "${SERVICE}"

OLD_IDS="$("${COMPOSE_CMD[@]}" ps -q --status running "${SERVICE}" || true)"
PREV_ALL_IDS="$("${COMPOSE_CMD[@]}" ps -aq "${SERVICE}" || true)"

if [ -z "${OLD_IDS}" ]; then
  echo "[deploy] No running '${SERVICE}' container found; starting fresh..."
  "${COMPOSE_CMD[@]}" up -d --wait "${SERVICE}"
  echo "[deploy] Fresh deploy healthy."
  exit 0
fi

OLD_COUNT="$(printf '%s\n' "${OLD_IDS}" | sed '/^$/d' | wc -l | tr -d ' ')"
TARGET_SCALE=$((OLD_COUNT + 1))

echo "[deploy] Scaling '${SERVICE}' from ${OLD_COUNT} to ${TARGET_SCALE} (keeping old container(s) running)..."
"${COMPOSE_CMD[@]}" up -d --no-deps --scale "${SERVICE}=${TARGET_SCALE}" --no-recreate "${SERVICE}"

ALL_IDS="$("${COMPOSE_CMD[@]}" ps -aq "${SERVICE}")"
NEW_IDS=""
for cid in ${ALL_IDS}; do
  if ! printf '%s\n' "${PREV_ALL_IDS}" | grep -qx "${cid}"; then
    NEW_IDS="${NEW_IDS} ${cid}"
  fi
done
NEW_IDS="$(echo "${NEW_IDS}" | xargs || true)"

if [ -z "${NEW_IDS}" ]; then
  echo "[deploy] ERROR: Failed to detect new container after scale-up." >&2
  exit 1
fi

rollback_new() {
  echo "[deploy] Rolling back: removing unhealthy new container(s) while keeping live container(s) up..." >&2
  for cid in ${NEW_IDS}; do
    echo "[deploy] --- Logs from failed container ${cid} ---" >&2
    docker logs --tail 50 "${cid}" >&2 || true
    docker stop "${cid}" >/dev/null 2>&1 || true
    docker rm -f "${cid}" >/dev/null 2>&1 || true
  done
  exit 1
}

echo "[deploy] Waiting up to ${HEALTH_TIMEOUT_SECONDS}s for new container(s) (${NEW_IDS}) to become healthy..."
deadline=$((SECONDS + HEALTH_TIMEOUT_SECONDS))
while true; do
  all_healthy=1
  for cid in ${NEW_IDS}; do
    state="$(docker inspect --format '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "${cid}" 2>/dev/null || echo 'missing none')"
    status="${state%% *}"
    health="${state#* }"

    if [ "${status}" = "exited" ] || [ "${status}" = "dead" ] || [ "${status}" = "missing" ] || [ "${health}" = "unhealthy" ]; then
      echo "[deploy] ERROR: New container ${cid} failed (status=${status}, health=${health})." >&2
      rollback_new
    fi

    if [ "${status}" != "running" ] || [ "${health}" != "healthy" ]; then
      all_healthy=0
    fi
  done

  if [ "${all_healthy}" -eq 1 ]; then
    echo "[deploy] New container(s) are healthy!"
    break
  fi

  if [ "${SECONDS}" -ge "${deadline}" ]; then
    echo "[deploy] ERROR: Timed out waiting for new container(s) to become healthy." >&2
    rollback_new
  fi

  sleep 2
done

echo "[deploy] Waiting ${TRAEFIK_DRAIN_WAIT_SECONDS}s for Traefik to route traffic to new healthy container(s)..."
sleep "${TRAEFIK_DRAIN_WAIT_SECONDS}"

echo "[deploy] Gracefully stopping and removing old container(s) (${OLD_IDS})..."
for cid in ${OLD_IDS}; do
  docker stop "${cid}" >/dev/null
  docker rm "${cid}" >/dev/null
done

echo "[deploy] Normalizing '${SERVICE}' scale back to 1..."
"${COMPOSE_CMD[@]}" up -d --no-deps --scale "${SERVICE}=1" --no-recreate "${SERVICE}"

echo "[deploy] Zero-downtime deploy complete."
