# Deploying Artes Studio

The production stack runs on a single Linux VPS with Docker. Traefik terminates TLS with
Let's Encrypt and routes `https://<DOMAIN>` to the frontend and `https://<DOMAIN>/api/*` to the
backend. MongoDB is only reachable on an internal Docker network.

| File | Purpose |
|---|---|
| `Traefik/traefik.prod.yml` | Traefik with Let's Encrypt, HTTP→HTTPS, no dashboard |
| `docker-compose.prod.yml` | frontend, backend, database (no mongo-express, no Mailpit) |
| `mongo/init-mongo.js` | creates the least-privilege app user on first start |
| `scripts/backup-mongo.sh` | daily backup of the database and uploads |

## 1. Server

- Ubuntu 24.04 LTS (or similar), 2 GB RAM, 20 GB disk is enough to start.
- Install Docker Engine and the compose plugin: https://docs.docker.com/engine/install/
- Create a non-root user in the `docker` group and log in over SSH with a key only
  (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).
- Firewall: allow only SSH, HTTP and HTTPS.

  ```bash
  sudo ufw default deny incoming
  sudo ufw allow OpenSSH
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  sudo ufw enable
  ```

  Docker-published ports bypass ufw, so publish nothing except Traefik's 80/443 (the compose
  files already do this).

## 2. DNS

Create an `A` record (and `AAAA` for IPv6) for the domain pointing to the VPS. Let's Encrypt
can only issue the certificate once this resolves to the server and port 443 is open.

### E-mail (Resend)

The backend sends its own mails over SMTP; [Resend](https://resend.com) only delivers them.

1. Create a Resend account and add the domain under *Domains*.
2. Add the DNS records Resend shows: DKIM (`TXT` on `resend._domainkey`) and SPF (`MX` and
   `TXT` on the `send` subdomain). Optionally add DMARC: `TXT` on `_dmarc` with
   `v=DMARC1; p=none;`.
3. Wait until the domain shows *Verified*.
4. Create an API key with *Sending access* only, restricted to this domain. It is the SMTP
   password in the next step.

## 3. Configuration

```bash
sudo mkdir -p /opt/artes && sudo chown "$USER" /opt/artes
git clone https://github.com/RichardStepanajtjs/Artes-Studio.git /opt/artes
cd /opt/artes
cp .env.example .env
chmod 600 .env
```

Fill in `.env`. Production-specific values:

| Variable | Value |
|---|---|
| `DOMAIN` | e.g. `artesstudio.com` |
| `ACME_EMAIL` | address for Let's Encrypt expiry notices |
| `APP_URL` | `https://<DOMAIN>` (used in e-mail links) |
| `MONGO_INITDB_ROOT_USERNAME` / `_PASSWORD` | root user, only used for backups/maintenance |
| `MONGO_APP_DB` / `MONGO_APP_USER` / `MONGO_APP_PASSWORD` | the backend's database user |
| `MONGODB_URI` | `mongodb://<MONGO_APP_USER>:<MONGO_APP_PASSWORD>@database:27017/<MONGO_APP_DB>?authSource=<MONGO_APP_DB>` |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | first admin account (created on first start) |
| `SMTP_HOST` | `smtp.resend.com` |
| `SMTP_PORT` / `SMTP_SECURE` | `587` / `false` (STARTTLS; Hetzner Cloud blocks outgoing 25 and 465) |
| `SMTP_USER` | `resend` |
| `SMTP_PASS` | the Resend API key |
| `MAIL_FROM` | an address on the verified domain, e.g. `Artes Studio <noreply@<DOMAIN>>` |
| `MAIL_REPLY_TO` | contact inbox that receives replies, e.g. `info@<DOMAIN>` |
| `ADMIN_NOTIFY_EMAIL` | inbox that receives new-commission notices, e.g. `info@<DOMAIN>` |

Generate every password with `openssl rand -base64 32`. URL-encode the app password in
`MONGODB_URI` if it contains `/`, `+` or `=` (or generate it with `openssl rand -hex 32`).

## 4. First start

```bash
cd /opt/artes
docker compose --env-file .env -f Traefik/traefik.prod.yml up -d
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps        # all services healthy
docker compose -f docker-compose.prod.yml logs backend
curl -fsS https://<DOMAIN>/api/health               # {"status":"ok"}
```

The init script creates the app user only when the `mongo-data` volume is empty. If you change
`MONGO_APP_*` later, update the user by hand in `mongosh` (or start from an empty volume).

The admin account is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` when it does not exist yet.
Changing these values later does not change an existing account; use the password reset instead.

## 5. Updates

```bash
cd /opt/artes
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f
```

Update Traefik the same way with `Traefik/traefik.prod.yml` after changing its image tag.

## 6. Backups

`scripts/backup-mongo.sh` writes `mongo-<timestamp>.archive.gz` (a `mongodump` of all databases)
and `uploads-<timestamp>.tar.gz` (the reference files) to `/var/backups/artes` and deletes files
older than 14 days. `BACKUP_DIR` and `RETENTION_DAYS` override the defaults.

```bash
sudo mkdir -p /var/backups/artes && sudo chown "$USER" /var/backups/artes
crontab -e
# 0 3 * * * /opt/artes/scripts/backup-mongo.sh >> /var/backups/artes/backup.log 2>&1
```

Backups on the same server do not survive losing the server. Copy them off-site regularly,
for example with `rclone sync /var/backups/artes remote:artes-backups` in the same cron line,
or download them with `scp`.

### Restore

```bash
# Database (replaces existing documents in the dumped collections)
docker exec -i database sh -c 'mongorestore --archive --gzip --drop \
  --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin' < /var/backups/artes/mongo-<timestamp>.archive.gz

# Uploads
docker exec -i backend tar -xzf - -C /data < /var/backups/artes/uploads-<timestamp>.tar.gz
```

Test a restore on a scratch server now and then; an untested backup is not a backup.

## 7. Checklist after deploying

- `https://<DOMAIN>` loads with a valid certificate; `http://` redirects to `https://`.
- Response headers include `Strict-Transport-Security` and `Content-Security-Policy`.
- Port 8080 and the Traefik dashboard are not reachable; MongoDB is not reachable from outside.
- Log in as admin, create a commission as a client, upload a file, change its status, and
  check that both e-mails arrive.
- Request a password reset; the mail arrives and is not in spam. The Resend dashboard
  (*Emails*) shows all mails as delivered.
