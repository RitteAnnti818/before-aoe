#!/usr/bin/env bash
# JCloud 배포: 로컬에서 빌드한 dist/ 를 서버의 nginx 문서 폴더로 올린다.
#   사용법 (Git Bash): bash deploy/deploy-jcloud.sh
#   필요: .env.local (Firebase 웹 설정), ~/.ssh/conftrack-key.pem
#   주소·키는 환경변수로 바꿀 수 있다: JCLOUD_HOST, JCLOUD_SSH_PORT, JCLOUD_USER, JCLOUD_KEY
set -euo pipefail

HOST="${JCLOUD_HOST:-s.jedutools.io}"
PORT="${JCLOUD_SSH_PORT:-12121}"          # 서버 내부 SSH 7777 → 외부 12121
USER_NAME="${JCLOUD_USER:-ubuntu}"
KEY="${JCLOUD_KEY:-$HOME/.ssh/conftrack-key.pem}"
SSH_OPTS=(-i "$KEY" -p "$PORT" -o BatchMode=yes)

cd "$(dirname "$0")/.."

# 1) 빌드 (JCloud 는 루트 경로 / 에서 서비스하므로 BASE_PATH 를 비운다)
unset BASE_PATH
npm run build

# 2) 업로드: 임시 폴더로 올린 뒤 한 번에 교체해서 반쯤 바뀐 상태를 보이지 않게 한다
tar -czf /tmp/conftrack-dist.tgz -C dist .
scp -i "$KEY" -P "$PORT" -o BatchMode=yes /tmp/conftrack-dist.tgz deploy/nginx/conftrack.conf "$USER_NAME@$HOST:/tmp/"
rm -f /tmp/conftrack-dist.tgz

ssh "${SSH_OPTS[@]}" "$USER_NAME@$HOST" 'set -e
  sudo rm -rf /var/www/conftrack.new
  sudo mkdir -p /var/www/conftrack.new
  sudo tar -xzf /tmp/conftrack-dist.tgz -C /var/www/conftrack.new
  sudo rm -rf /var/www/conftrack.old
  if [ -d /var/www/conftrack ]; then sudo mv /var/www/conftrack /var/www/conftrack.old; fi
  sudo mv /var/www/conftrack.new /var/www/conftrack
  sudo install -m 644 /tmp/conftrack.conf /etc/nginx/sites-available/conftrack
  sudo ln -sf /etc/nginx/sites-available/conftrack /etc/nginx/sites-enabled/conftrack
  sudo rm -f /etc/nginx/sites-enabled/default
  sudo nginx -t
  sudo systemctl reload nginx
  rm -f /tmp/conftrack-dist.tgz /tmp/conftrack.conf'

echo "배포 완료: http://$HOST:22121/"
