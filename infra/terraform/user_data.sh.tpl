#!/bin/bash
set -euxo pipefail
exec > >(tee /var/log/kaamsetu-init.log) 2>&1

# 1. Create 2GB swap for smooth Docker builds + FAISS RAG within 1GB RAM Free Tier
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile swap swap defaults 0 0' >> /etc/fstab
fi

# 2. Install Docker, Git, AWS CLI & Docker Compose plugin
dnf update -y
dnf install -y docker git awscli
systemctl enable --now docker
usermod -aG docker ec2-user

mkdir -p /usr/local/lib/docker/cli-plugins
if ! docker compose version >/dev/null 2>&1; then
  curl -fsSL https://github.com/docker/compose/releases/download/v2.32.4/docker-compose-linux-x86_64 \
    -o /usr/local/lib/docker/cli-plugins/docker-compose
  chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
fi

# 3. Clone KaamSetu repository
mkdir -p /opt/kaamsetu
if [ ! -d /opt/kaamsetu/.git ]; then
  git clone "${github_repo_url}" /opt/kaamsetu
else
  cd /opt/kaamsetu && git fetch --all && git reset --hard origin/main
fi
chown -R ec2-user:ec2-user /opt/kaamsetu

# 4. Sync large SQLite/FAISS knowledge DB & artifacts from private S3 bucket
mkdir -p /opt/kaamsetu/login-app-backend/knowledge/artifacts
aws s3 cp "s3://${s3_bucket}/knowledge/" /opt/kaamsetu/login-app-backend/knowledge/ --recursive --region "${aws_region}"

# 5. Detect public IP via IMDSv2 and write runtime .env (kept strictly outside Git)
IMDS_TOKEN=$(curl -sS -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60" || true)
PUB_IP=$(curl -sS -H "X-aws-ec2-metadata-token: $IMDS_TOKEN" "http://169.254.169.254/latest/meta-data/public-ipv4" || true)
TLS_DOMAIN=""
if [ -n "$PUB_IP" ]; then
  TLS_DOMAIN="$(echo "$PUB_IP" | tr '.' '-').sslip.io"
fi

cat <<ENVEOF > /opt/kaamsetu/login-app-backend/.env
PORT=3001
KAAMSETU_DOMAIN=$TLS_DOMAIN
CLIENT_ORIGIN=${client_origins}
GEMINI_API_KEY=${gemini_api_key}
OLLAMA_HOST=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:3b
RAG_ML_URL=http://rag:5055
DB_HOST=${db_host}
DB_PORT=3306
DB_USER=${db_user}
DB_PASSWORD=${db_password}
DB_NAME=${db_name}
DB_SSL=false
RAZORPAY_KEY_ID=${razorpay_key_id}
RAZORPAY_KEY_SECRET=${razorpay_key_secret}
RAZORPAY_WEBHOOK_SECRET=${razorpay_webhook_secret}
KAAMSETU_UPI_VPA=kaamsetu.coop@okaxis
ENVEOF
chown ec2-user:ec2-user /opt/kaamsetu/login-app-backend/.env
chmod 600 /opt/kaamsetu/login-app-backend/.env

# 6. Wait for AWS RDS MySQL 8 to become reachable in private subnet
for i in $(seq 1 40); do
  if timeout 2 bash -c "</dev/tcp/${db_host}/3306" 2>/dev/null; then
    echo "RDS MySQL is reachable."
    break
  fi
  echo "Waiting for RDS MySQL (${db_host}:3306)... attempt $i"
  sleep 10
done

# 7. Launch Docker stack (RAG + Node API + Nginx)
cd /opt/kaamsetu
docker compose up -d --build
