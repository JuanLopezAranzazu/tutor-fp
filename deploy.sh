#!/usr/bin/env bash
set -Eeuo pipefail

# Despliegue del Tutor Socrático de Programación Funcional con AWS CDK.
# Ejecutar desde cualquier directorio: ./deploy.sh
# Requiere DATABASE_URL y JWT_SECRET persistente en el entorno.

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="${SCRIPT_DIR}/frontend"
INFRA_DIR="${SCRIPT_DIR}/infra"

trap 'echo "ERROR: Error en la línea ${LINENO}. Despliegue interrumpido." >&2' ERR

log()  { printf '\n\033[1;34m%s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1 || die "No se encontró '$1'. Instálalo antes de continuar."; }

# --- Validar herramientas ---
log "Validando herramientas requeridas"
have aws
have node
have pnpm
have python3

# CDK CLI puede instalarse globalmente o invocarse mediante npx.
if command -v cdk >/dev/null 2>&1; then
  CDK=(cdk)
elif command -v npx >/dev/null 2>&1; then
  CDK=(npx --yes aws-cdk)
else
  die "No se encontró CDK CLI ni npx. Instala Node.js y AWS CDK."
fi

[[ -d "$FRONTEND_DIR" ]] || die "No existe el directorio frontend: $FRONTEND_DIR"
[[ -d "$INFRA_DIR" ]] || die "No existe el directorio infra: $INFRA_DIR"
[[ -f "$FRONTEND_DIR/package.json" ]] || die "No se encontró frontend/package.json"
[[ -f "$INFRA_DIR/requirements.txt" ]] || die "No se encontró infra/requirements.txt"

# No generar un JWT_SECRET nuevo automáticamente: debe permanecer estable
# entre despliegues para no invalidar las sesiones de los usuarios.
[[ -n "${DATABASE_URL:-}" ]] || die "Define DATABASE_URL (cadena pooled de Neon con sslmode=require)."
[[ -n "${JWT_SECRET:-}" ]] || die "Define JWT_SECRET persistente antes de desplegar."

# --- Validar identidad y región AWS ---
log "Verificando credenciales AWS"
aws sts get-caller-identity >/dev/null || die "AWS no tiene credenciales válidas. Ejecuta aws configure o aws sso login."

AWS_REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:-$(aws configure get region 2>/dev/null || true)}}"
AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_REGION AWS_DEFAULT_REGION="$AWS_REGION"

ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
export CDK_DEFAULT_ACCOUNT="$ACCOUNT_ID"
export CDK_DEFAULT_REGION="$AWS_REGION"

echo "Cuenta AWS: ${ACCOUNT_ID}"
echo "Región:     ${AWS_REGION}"

# --- Construir frontend ---
log "Instalando dependencias y construyendo frontend"
cd "$FRONTEND_DIR"

if [[ -f pnpm-lock.yaml ]]; then
  pnpm install --frozen-lockfile
else
  echo "AVISO: No existe pnpm-lock.yaml; se ejecutará pnpm install sin --frozen-lockfile."
  pnpm install
fi

pnpm build

[[ -d "${FRONTEND_DIR}/dist" ]] || die "El build no generó frontend/dist."

# --- Preparar CDK Python ---
log "Preparando entorno Python de CDK"
cd "$INFRA_DIR"

if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi

# Activación compatible con bash en Linux, WSL y Git Bash.
# shellcheck disable=SC1091
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt

# Variables disponibles para la aplicación CDK.
export DATABASE_URL JWT_SECRET

# Contexto opcional para exigir código durante el registro.
CDK_ARGS=()
if [[ -n "${REGISTRATION_CODE:-}" ]]; then
  CDK_ARGS+=(-c "registration_code=${REGISTRATION_CODE}")
fi

# --- Bootstrap y despliegue ---
if [[ "${BOOTSTRAP:-1}" == "1" ]]; then
  log "Verificando/ejecutando CDK bootstrap (idempotente)"
  "${CDK[@]}" bootstrap "aws://${ACCOUNT_ID}/${AWS_REGION}"
else
  echo "INFO: BOOTSTRAP=0: se omite cdk bootstrap."
fi

log "Desplegando stack CDK"
"${CDK[@]}" deploy --require-approval never "${CDK_ARGS[@]}"

log "Despliegue finalizado"
echo "Consulta la salida SiteUrl del CDK para abrir la aplicación."
