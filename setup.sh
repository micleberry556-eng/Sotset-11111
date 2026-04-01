#!/usr/bin/env bash
# SotSet — automated setup script.
# Generates .env with secure random passwords and starts all services.
#
# Usage:
#   ./setup.sh [domain]
#
# Examples:
#   ./setup.sh                    # uses default domain "sotset.local"
#   ./setup.sh sotset.example.com # uses the provided domain
set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()   { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

DOMAIN="${1:-sotset.local}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/.env"

# ---------------------------------------------------------------------------
# Pre-flight checks
# ---------------------------------------------------------------------------
command -v docker  &>/dev/null || error "Docker not found. Install: https://docs.docker.com/engine/install/"
docker compose version &>/dev/null || error "Docker Compose v2 not found."

# ---------------------------------------------------------------------------
# Generate .env (skip if already exists)
# ---------------------------------------------------------------------------
if [[ -f "$ENV_FILE" ]]; then
    warn ".env already exists — skipping generation. Delete it to regenerate."
else
    log "Generating .env with secure random passwords..."

    SECRET_KEY=$(openssl rand -hex 32)
    JWT_SECRET=$(openssl rand -hex 32)
    PG_PASS=$(openssl rand -hex 16)
    REDIS_PASS=$(openssl rand -hex 16)
    RMQ_PASS=$(openssl rand -hex 16)
    MEILI_KEY=$(openssl rand -hex 16)
    GRAFANA_PASS=$(openssl rand -hex 12)
    ADMIN_PASS=$(openssl rand -base64 12)

    cat > "$ENV_FILE" <<EOF
# =============================================================================
# SotSet — auto-generated configuration ($(date -u +"%Y-%m-%dT%H:%M:%SZ"))
# =============================================================================

# --- General ---
APP_NAME=SotSet
APP_ENV=production
APP_DEBUG=false
APP_URL=https://${DOMAIN}
SECRET_KEY=${SECRET_KEY}

# --- Database (PostgreSQL) ---
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=sotset
POSTGRES_USER=sotset
POSTGRES_PASSWORD=${PG_PASS}

# --- Redis ---
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=${REDIS_PASS}

# --- RabbitMQ ---
RABBITMQ_HOST=rabbitmq
RABBITMQ_PORT=5672
RABBITMQ_USER=sotset
RABBITMQ_PASSWORD=${RMQ_PASS}
RABBITMQ_VHOST=sotset

# --- Search ---
SEARCH_ENGINE=meilisearch
MEILISEARCH_HOST=http://meilisearch:7700
MEILISEARCH_KEY=${MEILI_KEY}

# --- JWT ---
JWT_SECRET=${JWT_SECRET}
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
JWT_REFRESH_TOKEN_EXPIRE_DAYS=30

# --- Media ---
MEDIA_ROOT=/data/media
MEDIA_MAX_UPLOAD_SIZE_MB=100

# --- Monitoring ---
PROMETHEUS_ENABLED=true
GRAFANA_ADMIN_PASSWORD=${GRAFANA_PASS}

# --- Admin ---
ADMIN_EMAIL=admin@${DOMAIN}
ADMIN_PASSWORD=${ADMIN_PASS}

# --- Backup ---
BACKUP_ENABLED=true
BACKUP_SCHEDULE=0 3 * * *
BACKUP_RETENTION_DAYS=30
BACKUP_PATH=/data/backups
EOF

    chmod 600 "$ENV_FILE"
    log "Configuration saved to .env"
    log "Admin credentials: admin@${DOMAIN} / ${ADMIN_PASS}"
fi

# ---------------------------------------------------------------------------
# Generate self-signed SSL certificate (if missing)
# ---------------------------------------------------------------------------
SSL_DIR="$SCRIPT_DIR/infrastructure/ssl/certs"
mkdir -p "$SSL_DIR"
if [[ ! -f "$SSL_DIR/sotset.crt" ]]; then
    log "Generating self-signed SSL certificate for ${DOMAIN}..."
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout "$SSL_DIR/sotset.key" \
        -out "$SSL_DIR/sotset.crt" \
        -subj "/CN=${DOMAIN}" 2>/dev/null
fi

# ---------------------------------------------------------------------------
# Build and start services
# ---------------------------------------------------------------------------
log "Building and starting services (this may take a few minutes)..."
cd "$SCRIPT_DIR"
docker compose up -d --build

# ---------------------------------------------------------------------------
# Wait for PostgreSQL and run migrations
# ---------------------------------------------------------------------------
log "Waiting for PostgreSQL to become ready..."
RETRIES=30
until docker compose exec -T postgres pg_isready -U sotset &>/dev/null || [[ $RETRIES -eq 0 ]]; do
    sleep 2
    ((RETRIES--))
done
[[ $RETRIES -eq 0 ]] && error "PostgreSQL did not start in time."

log "Running database migrations..."
docker compose run --rm backend alembic upgrade head

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
echo ""
log "SotSet is running!"
echo -e "  Site:     https://${DOMAIN}"
echo -e "  API docs: http://localhost:8000/api/docs"
echo -e "  Grafana:  http://localhost:3001"
echo ""
