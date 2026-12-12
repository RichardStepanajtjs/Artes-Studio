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

Hardening that is already in the compose files: each container only gets the variables it
needs (no shared `env_file`), Traefik reads Docker through a read-only socket proxy instead of
the Docker socket, all containers run with `no-new-privileges` and rotated logs, and the
backend runs with a read-only filesystem, no capabilities and memory/process limits.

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

Check the IPv4 address in the Cloud Console before connecting; a wrong address shows up as
`Connection timed out`, not as a refused login. On Windows, generate the key in PowerShell
with `ssh-keygen -t ed25519` (no extra arguments) and use `$env:USERPROFILE\.ssh\...` paths.

On the server, as root:

- Create the deploy user first, then give it your key and test the login **before** locking
  root out:

  ```bash
  adduser artes-studio
  usermod -aG sudo artes-studio
  rsync --archive --chown=artes-studio:artes-studio ~/.ssh /home/artes-studio
  ```

  Log in as `artes-studio` in a second terminal. Only when that works, create
  `/etc/ssh/sshd_config.d/00-hardening.conf` (files in this directory win over the main
  config, and the first value read wins, hence the `00-`):

  ```
  PermitRootLogin no
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  ```

  Then `sudo sshd -t && sudo systemctl restart ssh`, and check with
  `sudo sshd -T | grep -Ei 'permitroot|passwordauth'`.
- Install Docker Engine and the compose plugin from Docker's apt repository
  (https://docs.docker.com/engine/install/ubuntu/), not the Ubuntu `docker.io` package, and
  add the user to the `docker` group (`sudo usermod -aG docker artes-studio`, log in again).
  Test with `docker run --rm hello-world`.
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

The DNS zone is edited in the Hetzner Console (*DNS*), which already contains the records for
the webhosting plan. Do not choose custom name servers. Change only the web records to the
Cloud server and keep everything that belongs to mail:

| Record | Value |
|---|---|
| `A` for `@` | IPv4 of the Cloud server |
| `AAAA` for `@` | IPv6 of the Cloud server. The console shows a network such as `2a01:4f8:x:y::/64`; the server's address is that prefix with `1`: `2a01:4f8:x:y::1` (entering the `/64` gives "invalid address") |
| `www` | no record: Traefik only serves the bare domain |
| `MX`, SPF (`TXT` on `@`), `SRV`, `autoconfig`/`autodiscover` | unchanged (Hetzner mail) |
| DKIM (`TXT` on `default<nnnn>._domainkey`) | unchanged; konsoleH creates it when DKIM is enabled |
| DMARC (`TXT` on `_dmarc`) | add: `v=DMARC1; p=none; rua=mailto:info@<DOMAIN>` |

Check with `nslookup <DOMAIN>` and `nslookup -type=AAAA <DOMAIN>`. Let's Encrypt can only issue
the certificate once both resolve to the server and port 443 is reachable from the internet
(see section 5). After a few weeks without delivery problems, raise DMARC to `p=quarantine`.

### Mailboxes

Create two mailboxes in konsoleH:

- `info@<DOMAIN>`: the contact inbox; receives replies and new-commission notices.
- `noreply@<DOMAIN>`: only used by the backend to log in to SMTP. Give it a long random
  password (`openssl rand -base64 32`).

The SMTP host for these mailboxes is shown in konsoleH (*E-mail → mailbox → settings*) and is
usually `mail.your-server.de`; use it as is, it is not a placeholder.

## 3. Configuration

The repository is private, so the server gets its own read-only **deploy key**:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C "artes-server"
cat ~/.ssh/github_deploy.pub     # GitHub → repo → Settings → Deploy keys → Add (no write access)
cat >> ~/.ssh/config <<'CFG'
Host github.com
  IdentityFile ~/.ssh/github_deploy
  IdentitiesOnly yes
CFG
ssh -T git@github.com            # "successfully authenticated"
```

Run `ssh-keygen` on the server, not in PowerShell on your own computer.

```bash
sudo mkdir -p /opt/artes && sudo chown "$USER" /opt/artes
git clone git@github.com:RichardStepanajtjs/Artes-Studio.git /opt/artes
cd /opt/artes
cp .env.example .env
chmod 600 .env
nano .env
```

Pitfalls when filling in `.env`:

- Remove the `#` in front of every production variable you set; a commented-out line is not
  read. Copying from a markdown preview can turn `#` into `\#`; fix that with
  `sed -i 's/^\\#/#/' .env`.
- Keep exactly one `MONGODB_URI` line (the production one, host `database`).
- `NODE_ENV=production` is set in the backend image; the backend then refuses to start without
  an `https://` `APP_URL` and a `MAIL_FROM`.
- `JWT_EXPIRES_IN` may be at most `24h`. A number without unit means seconds.

Check the result without starting anything; this prints nothing when all required variables
are set, and names the missing one otherwise:

```bash
docker compose --env-file .env -f Traefik/traefik.prod.yml config --quiet
docker compose -f docker-compose.prod.yml config --quiet
```

Production-specific values:

| Variable | Value |
|---|---|
| `DOMAIN` | `artesdesign.be` (bare domain, no `https://`) |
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
| `MAX_OPEN_COMMISSIONS_PER_USER` | optional, default `10`: open (not complete) commissions per client |
| `MAX_UPLOAD_MB_PER_USER` | optional, default `500`: total reference files per client |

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

Traefik needs `--env-file .env` for **every** command, `down` included (it reads `ACME_EMAIL`
from the root `.env`). Stopping everything:

```bash
docker compose -f docker-compose.prod.yml down
docker compose --env-file .env -f Traefik/traefik.prod.yml down
```

Never add `-v` to `down`: that deletes the volumes with the database, the uploads and the
certificates.

The init script creates the app user only when the `mongo-data` volume is empty. If you change
`MONGO_APP_*` later, update the user by hand in `mongosh` (or start from an empty volume).

The admin account is created from `ADMIN_EMAIL`/`ADMIN_PASSWORD` when it does not exist yet.
Changing these values later does not change an existing account; use the password reset instead.
Once you have logged in as admin, remove `ADMIN_PASSWORD` from `.env` and run
`docker compose -f docker-compose.prod.yml up -d` so the password is no longer in the container.

A password reset logs the account out everywhere: tokens issued before the reset stop working.

## 5. Private test before going live

Test the running site before the public can reach it, by limiting the web ports to your own
IP address in the Cloud Firewall:

1. Find your public IP (for example `curl -4 ifconfig.me` on your own computer).
2. Cloud Console → *Firewalls* → the server's firewall: change the inbound rules for TCP 80 and
   443 from *Any* to `<your IP>/32`. Leave port 22 as it is.
3. Start the stack (section 4).

Let's Encrypt cannot reach the server during this test, so Traefik serves its own
self-signed certificate and the browser shows a warning; accept it for the test only. Use
`curl -k` for command-line checks. Work through the checklist in section 8.

To go live, set 80 and 443 back to *Any* and restart Traefik so it requests the certificate
at once:

```bash
docker compose --env-file .env -f Traefik/traefik.prod.yml restart traefik
docker logs traefik 2>&1 | grep -i acme
```

After several failed attempts Let's Encrypt rate-limits the domain for about an hour; wait and
restart Traefik again instead of retrying in a loop.

## 6. Updates

```bash
cd /opt/artes
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f
```

Update Traefik the same way with `Traefik/traefik.prod.yml` after changing its image tag.

## 7. Backups

Hetzner Cloud *Backups* (section 1) keep daily snapshots of the whole server. On top of that,
`scripts/backup-mongo.sh` writes `mongo-<timestamp>.archive.gz` (a `mongodump` of all databases)
and `uploads-<timestamp>.tar.gz` (the reference files) to `/var/backups/artes` and deletes files
older than 14 days. `BACKUP_DIR` and `RETENTION_DAYS` override the defaults. The root password
is passed to `mongodump` through a temporary file with mode 600 inside the container, so it
never shows up in `ps`.

```bash
sudo mkdir -p /var/backups/artes && sudo chown "$USER" /var/backups/artes
crontab -e
# 0 3 * * * /opt/artes/scripts/backup-mongo.sh >> /var/backups/artes/backup.log 2>&1
```

Watch the disk: `df -h /` and `docker system df`. The uploads (at most
`MAX_UPLOAD_MB_PER_USER` per client), the database and 14 days of backups share the server's
disk. When it passes about 70 %, attach a Hetzner Volume and move `/var/backups/artes` there.

Backups on the same server do not survive losing the server. Copy them off-site regularly,
for example with `rclone sync /var/backups/artes remote:artes-backups` in the same cron line
(a Hetzner Storage Box works as remote), or download them with `scp`.

### Restore

```bash
# Database (replaces existing documents in the dumped collections)
docker exec -i database sh -c '
  umask 077; cfg="$(mktemp)"; trap "rm -f \"$cfg\"" EXIT
  printf "password: \"%s\"\n" "$MONGO_INITDB_ROOT_PASSWORD" > "$cfg"
  mongorestore --archive --gzip --drop --config "$cfg" \
    --username "$MONGO_INITDB_ROOT_USERNAME" --authenticationDatabase admin
' < /var/backups/artes/mongo-<timestamp>.archive.gz

# Uploads (the backend's filesystem is read-only except the uploads volume)
docker exec -i backend tar -xzf - -C /data/uploads --strip-components=1 \
  < /var/backups/artes/uploads-<timestamp>.tar.gz
```

Test a restore on a scratch server now and then; an untested backup is not a backup.

## 8. Checklist after deploying

- `https://<DOMAIN>` loads with a valid certificate; `http://` redirects to `https://`.
- Response headers include `Strict-Transport-Security` and `Content-Security-Policy`; the page
  makes no requests to other hosts (fonts are served by the site itself).
- Ports 8080, 27017 and 2375 and the Traefik dashboard are not reachable from outside.
- `docker inspect backend --format '{{.HostConfig.ReadonlyRootfs}} {{.HostConfig.CapDrop}}'`
  prints `true [ALL]`; `docker exec database env` shows no `JWT_SECRET` or `SMTP_PASS`.
- Log in as admin, create a commission as a client, upload a file, change its status, and
  check that both e-mails arrive (the new-commission notice in `info@`).
- Request a password reset to the address shown on [mail-tester.com](https://www.mail-tester.com);
  aim for 9/10 or higher (SPF, DKIM and DMARC pass).
- Reply to a mail from `noreply@`; the reply arrives in `info@`. A mail sent to `info@` from
  outside arrives too.
