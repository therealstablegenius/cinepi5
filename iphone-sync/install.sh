#!/usr/bin/env bash
# Install independently of the original CinePi5 camera pipeline.
set -euo pipefail
if [[ $EUID -ne 0 ]]; then echo "Run with sudo"; exit 1; fi
IP="${1:-}"
python3 - "$IP" <<'PY'
import ipaddress, sys
try:
    ip = ipaddress.IPv4Address(sys.argv[1])
    assert ip.is_private and not ip.is_loopback and not ip.is_link_local and not ip.is_unspecified
except (ValueError, AssertionError):
    raise SystemExit("Supply the Pi's private LAN IPv4 address (e.g. 192.168.1.50)")
PY
SRC="$(cd "$(dirname "$0")" && pwd)"
ROOT=/opt/cinepi5/iphone-sync
CONF=/etc/cinepi5/iphone-sync
apt-get update
apt-get install -y python3 openssl qrencode
id cinepisync >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin cinepisync
install -d -m 0755 "$ROOT" "$ROOT/web"
install -m 0644 "$SRC/server.py" "$SRC/phone_feed.py" "$ROOT/"
install -m 0644 "$SRC"/web/* "$ROOT/web/"
install -d -m 0750 -o root -g cinepisync "$CONF"
umask 077
if [[ ! -f "$CONF/operator.key" ]]; then openssl rand -hex 32 > "$CONF/operator.key"; fi
if [[ ! -f "$CONF/ca.key" || ! -f "$CONF/ca.crt" ]]; then
  openssl req -x509 -newkey rsa:3072 -nodes -sha256 -days 3650 -subj "/CN=CinePi5 Local Camera CA" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" -keyout "$CONF/ca.key" -out "$CONF/ca.crt"
fi
openssl req -new -newkey rsa:2048 -nodes -subj "/CN=$IP" -keyout "$CONF/server.key" -out "$CONF/server.csr"
printf 'subjectAltName=IP:%s\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' "$IP" > "$CONF/server.ext"
openssl x509 -req -in "$CONF/server.csr" -CA "$CONF/ca.crt" -CAkey "$CONF/ca.key" -CAcreateserial -days 365 -sha256 -extfile "$CONF/server.ext" -out "$CONF/server.crt"
chown root:cinepisync "$CONF/server.key" "$CONF/server.crt"
chmod 0640 "$CONF/server.key" "$CONF/server.crt"
printf 'CINEPI_PHONE_KEY=%s\nCINEPI_ORIGIN=https://%s:8443\nCINEPI_TLS_CERT=%s/server.crt\nCINEPI_TLS_KEY=%s/server.key\nCINEPI_BIND=0.0.0.0\nCINEPI_PORT=8443\n' "$(cat "$CONF/operator.key")" "$IP" "$CONF" "$CONF" > "$CONF/service.env"
install -m 0644 "$SRC/cinepi5-iphone-sync.service" /etc/systemd/system/cinepi5-iphone-sync.service
systemctl daemon-reload
systemctl enable cinepi5-iphone-sync.service
systemctl restart cinepi5-iphone-sync.service
systemctl is-active --quiet cinepi5-iphone-sync.service
echo "CinePi5 iPhone Sync: https://$IP:8443"
echo "Operator key: sudo cat $CONF/operator.key"
echo "Transfer only $CONF/ca.crt to authorized clients and trust it before connecting."
echo "If the firewall is enabled, allow TCP 8443 from your trusted LAN only."
