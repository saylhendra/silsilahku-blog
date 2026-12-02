# Deploy Silsilahku to a VPS

> Draft. Requires human review before production use.

Target: one Linux VPS, Docker + Compose, Nginx on the host, HTTPS from Let's Encrypt, domain `silsilahku.blog`.

## 0. Prerequisites

1. DNS: point the `A` record (and `AAAA` if any) for `silsilahku.blog` and `www.silsilahku.blog` to the VPS IP.
2. Install on the VPS: Docker Engine with the Compose plugin, Nginx, Certbot.
3. Firewall: allow only 22, 80 and 443 from the internet. **Do not expose 5432.**

## 1. Database

Use a dedicated database and a least-privilege role. Do not use a superuser and do not share a database with another app.

1. As a database admin, run `deploy/create-db-role.sql` (it creates `silsilahku_app` and gives it ownership of `silsilahku_db`).
2. Make the database reachable only privately:
   - DB on the same VPS: listen on `127.0.0.1` / the Docker network only, and connect via that address.
   - DB on another host: enable SSL on PostgreSQL and add `?sslmode=require` to the URL, and allow-list only the app VPS IP in `pg_hba.conf` and the firewall.
3. Alternative: run the bundled PostgreSQL container (`--profile bundled-db`, see `docker-compose.prod.yml`).

## 2. Secrets

```sh
sudo mkdir -p /etc/silsilahku
sudo install -m 600 -o root -g root deploy/app.env.example /etc/silsilahku/app.env
sudo nano /etc/silsilahku/app.env   # fill in NUXT_DATABASE_URL and NUXT_APP_SECRET on the VPS only
```

`NUXT_APP_SECRET` seals the session cookie. Generate it with `openssl rand -base64 48`. Changing it logs everybody out.

## 3. Build and start

```sh
sudo mkdir -p /opt/silsilahku && cd /opt/silsilahku
git clone https://github.com/saylhendra/silsilahku-blog.git .
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm app node scripts/migrate.mjs
docker compose -f docker-compose.prod.yml up -d
curl -s http://127.0.0.1:3000/api/health   # {"status":"ok"}
```

## 4. HTTPS (Nginx + Certbot)

```sh
sudo mkdir -p /var/www/certbot
sudo certbot certonly --webroot -w /var/www/certbot -d silsilahku.blog -d www.silsilahku.blog
# (first time, if Nginx is not serving port 80 yet: sudo certbot certonly --standalone -d ...)
sudo cp deploy/nginx-silsilahku.conf /etc/nginx/sites-available/silsilahku.blog
sudo ln -s /etc/nginx/sites-available/silsilahku.blog /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 5. First family and first admin

```sh
# Create the family with its root ancestor (use the real full name).
docker compose -f docker-compose.prod.yml run --rm app node scripts/create-family.mjs \
  --slug mbah-priyo --name "Keluarga Besar Mbah Priyo" --root "<nama lengkap>" --gender L --nickname "Mbah Priyo"

# Create a one-time admin invite. Open the printed link yourself and register.
docker compose -f docker-compose.prod.yml run --rm -e APP_BASE_URL=https://silsilahku.blog app \
  node scripts/create-invite.mjs --role admin --note "Pengelola utama"
```

After that, invite family members from the **Admin** page.

## 6. Backups

```sh
sudo crontab -e
# 15 2 * * * /opt/silsilahku/deploy/backup.sh >> /var/log/silsilahku-backup.log 2>&1
```

The script handles the bundled database (`docker compose exec db pg_dump`). For an external database, run `pg_dump` against it with the same schedule. Copy backups off the VPS. Test a restore once before go-live.

## 7. Update

```sh
cd /opt/silsilahku && git pull
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm app node scripts/migrate.mjs
docker compose -f docker-compose.prod.yml up -d
```

Rollback: check out the previous tag, rebuild, `up -d`. Migrations are forward-only; restore the latest backup if a migration must be undone.
