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

## 0. Hosting at Hetzner

Everything runs at Hetzner, split over two products:

| Product | Console | Used for |
|---|---|---|
| Hetzner Cloud server | [console.hetzner.cloud](https://console.hetzner.cloud) | the whole app (Docker) |
| Webhosting S + domain | [konsoleH](https://konsoleh.hetzner.com) | domain, DNS and the mailboxes `info@` and `noreply@` |

The web space and PHP of the webhosting plan are not used; it only provides the domain, DNS
and mail. Registering the domain together with the webhosting plan avoids the extra fee for an
external domain.

## 1. Server

Create the server in the Cloud Console:

- Type: shared vCPU with 4 GB RAM (the frontend is built on the server; 2 GB is tight).
- Location: Falkenstein or Nuremberg. Image: Ubuntu 24.04.
- Add your SSH public key, enable *Backups*, and attach a **Firewall** that allows inbound
  TCP 22, 80 and 443 only (outbound stays open).

Hetzner Cloud blocks outgoing ports 25 and 465; mail therefore uses port 587 (section 3).

On the server:

- Install Docker Engine and the compose plugin: https://docs.docker.com/engine/install/
- Create a non-root user in the `docker` group and log in over SSH with a key only
  (`PasswordAuthentication no` in `/etc/ssh/sshd_config`).
- Enable automatic security updates: `sudo apt install unattended-upgrades` and
  `sudo dpkg-reconfigure -plow unattended-upgrades`.
- Host firewall as a second layer:

  ```bash
  sudo ufw default deny incoming
  sudo ufw allow OpenSSH
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  sudo ufw enable
  ```

  Docker-published ports bypass ufw, so publish nothing except Traefik's 80/443 (the compose
  files already do this). The Cloud Firewall above does apply to them.

## 2. Domain, DNS and mail

### DNS

konsoleH creates the DNS zone for the domain and points it at the webhosting plan. Change only
the web records to the Cloud server and keep the mail records:

| Record | Value |
|---|---|
| `A` for `@` (and `www` if present) | IPv4 of the Cloud server |
| `AAAA` for `@` | IPv6 of the Cloud server (or delete the record) |
| `MX` | unchanged (Hetzner mail) |
| SPF (`TXT` on `@`) | unchanged; if missing, use the value konsoleH suggests |
| DKIM | enable DKIM for the domain in konsoleH; it adds the `TXT` record |
| DMARC (`TXT` on `_dmarc`) | `v=DMARC1; p=none; rua=mailto:info@<DOMAIN>` |

Let's Encrypt can only issue the certificate once `A`/`AAAA` resolve to the server and port 443
is open. Check with `nslookup <DOMAIN>`. After a few weeks without delivery problems, raise
DMARC to `p=quarantine`.

### Mailboxes

Create two mailboxes in konsoleH:

- `info@<DOMAIN>`: the contact inbox; receives replies and new-commission notices.
- `noreply@<DOMAIN>`: only used by the backend to log in to SMTP. Give it a long random
  password (`openssl rand -base64 32`).

The SMTP host for these mailboxes is shown in konsoleH (usually `mail.your-server.de`).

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
| `ACME_EMAIL` | address for Let's Encrypt expiry notices, e.g. `info@<DOMAIN>` |
| `APP_URL` | `https://<DOMAIN>` (used in e-mail links) |
| `MONGO_INITDB_ROOT_USERNAME` / `_PASSWORD` | root user, only used for backups/maintenance |
| `MONGO_APP_DB` / `MONGO_APP_USER` / `MONGO_APP_PASSWORD` | the backend's database user |
| `MONGODB_URI` | `mongodb://<MONGO_APP_USER>:<MONGO_APP_PASSWORD>@database:27017/<MONGO_APP_DB>?authSource=<MONGO_APP_DB>` |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | first admin account (created on first start) |
| `SMTP_HOST` | SMTP host from konsoleH, usually `mail.your-server.de` |
| `SMTP_PORT` / `SMTP_SECURE` | `587` / `false` (STARTTLS; Hetzner Cloud blocks outgoing 25 and 465) |
| `SMTP_USER` | `noreply@<DOMAIN>` |
| `SMTP_PASS` | password of the `noreply@` mailbox |
| `MAIL_FROM` | `Artes Studio <noreply@<DOMAIN>>` (must match `SMTP_USER`) |
| `MAIL_REPLY_TO` | `info@<DOMAIN>` |
| `ADMIN_NOTIFY_EMAIL` | `info@<DOMAIN>` |

Generate every password with `openssl rand -base64 32`. URL-encode the app password in
`MONGODB_URI` if it contains `/`, `+` or `=` (or generate it with `openssl rand -hex 32`).

### Alternative: a transactional mail provider

If mails from the Hetzner mailbox land in spam, switch only the `SMTP_*` values to a provider
such as [Resend](https://resend.com) (`smtp.resend.com`, port `587`, user `resend`, an API key
as password) after verifying the domain and adding its DKIM/SPF records. No code change is
needed.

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

Hetzner Cloud *Backups* (section 1) keep daily snapshots of the whole server. On top of that,
`scripts/backup-mongo.sh` writes `mongo-<timestamp>.archive.gz` (a `mongodump` of all databases)
and `uploads-<timestamp>.tar.gz` (the reference files) to `/var/backups/artes` and deletes files
older than 14 days. `BACKUP_DIR` and `RETENTION_DAYS` override the defaults.

```bash
sudo mkdir -p /var/backups/artes && sudo chown "$USER" /var/backups/artes
crontab -e
# 0 3 * * * /opt/artes/scripts/backup-mongo.sh >> /var/backups/artes/backup.log 2>&1
```

Backups on the same server do not survive losing the server. Copy them off-site regularly,
for example with `rclone sync /var/backups/artes remote:artes-backups` in the same cron line
(a Hetzner Storage Box works as remote), or download them with `scp`.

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
  check that both e-mails arrive (the new-commission notice in `info@`).
- Request a password reset to the address shown on [mail-tester.com](https://www.mail-tester.com);
  aim for 9/10 or higher (SPF, DKIM and DMARC pass).
- Reply to a mail from `noreply@`; the reply arrives in `info@`. A mail sent to `info@` from
  outside arrives too.
