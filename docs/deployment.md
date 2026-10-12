# Operations

Use the root README for local startup. Compose exposes only the gateway on loopback. The PostgreSQL data volume survives service restarts. Never remove that volume as part of ordinary maintenance. Run a single Beat instance. Redis transports jobs. A missed tick is handled by subsequent scans while its notification window is still valid. In-app inboxes refresh roughly every 30 seconds while the page is active.

## Production checklist

1. Build and test pinned application dependencies. Pin approved base images by digest in a release pipeline. Provision private PostgreSQL and Redis networks and persistent monitored storage. Replace the local database owner with separate migration and least-privilege runtime roles. Restrict audit updates and deletes at the database level.
2. Supply a high-entropy URL-safe database password from your secret manager. Set SECURE_COOKIE=true. Configure a trusted TLS reverse proxy to forward a single domain to the loopback gateway, enforce HTTPS and HSTS, cap bodies, rate-limit authentication and restrict allowed hosts. Keep internal services unreachable from the public internet. Review proxy trust and logging settings.
3. Back up before upgrades. Run `docker compose run --rm backend alembic upgrade head` once during maintenance before scaling API workers. The local API startup also runs the migration command. Restart the gateway after backend replacement so Nginx resolves its new service IP.
4. Check `docker compose ps`, `docker compose exec backend alembic current`, `docker compose exec worker celery -A app.jobs inspect ping` and /api/v1/health. Monitor job failures and storage growth. Test recovery and access revocation before onboarding real users.

## Backup and restore

Use a fresh backup filename. These commands run pg_dump inside the database container to keep binary data intact in Windows PowerShell.

```sh
docker compose exec db pg_dump -U hub -Fc -f /tmp/hub-backup.dump hub
docker compose cp db:/tmp/hub-backup.dump ./hub-backup.dump
```

Move the resulting archive into encrypted restricted storage. Test restoration into a separate empty database.

```sh
docker compose cp ./hub-backup.dump db:/tmp/restore.dump
docker compose exec db createdb -U hub hub_restored
docker compose exec db pg_restore --exit-on-error -U hub -d hub_restored /tmp/restore.dump
docker compose exec db psql -U hub -d hub_restored -c "SELECT version_num FROM alembic_version"
```

Review the restored records before switching database URLs in maintenance. Revoke restored sessions and outstanding codes after disaster recovery. Remove temporary archive copies after securing them. Do not commit backups or terminal output containing secrets.
