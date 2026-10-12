# Private hosting for two students

Use a dedicated Oracle Cloud Always Free VM for access while your computer is off. If you prefer to avoid card verification, use your existing PC and keep Docker Desktop, the computer and the internet connection running. Both routes use Tailscale Personal for non-commercial study. Both students need Tailscale on their devices. No domain purchase or public web port is required.

## Option 1 — Cloud server

1. Review [Oracle Free Tier terms](https://www.oracle.com/cloud/free/faq/) and [current Always Free limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm). Oracle requires identity and payment verification. Stay on the free account. Do not upgrade or count trial credits as permanent free capacity.
2. In your home region, choose an Always Free eligible Ubuntu 24.04 ARM image and VM.Standard.A1.Flex with 2 OCPUs, 6 GB RAM and a 50 GB boot disk. Check existing usage and confirm the instance, networking and storage are covered by Always Free before creating anything. Stop if charges appear. Capacity can be unavailable and Oracle can reclaim idle servers.
3. Use SSH keys, restrict inbound SSH to your own IP, and allow outbound internet access. Leave inbound web, database and Redis ports closed. Install [Docker Engine with Compose](https://docs.docker.com/engine/install/ubuntu/) and [Tailscale](https://tailscale.com/download/linux) on the VM. Run `sudo tailscale up` and sign in with your personal account.
4. From PowerShell in the project folder, transfer committed files only. Replace the host and SSH key path with your values. Do not upload your local .env, database, private keys or dependency folders.

```powershell
git archive --format=tar.gz -o "$env:TEMP\hub-source.tar.gz" HEAD
scp -i "$HOME\.ssh\hub" "$env:TEMP\hub-source.tar.gz" ubuntu@YOUR_VM_IP:hub-source.tar.gz
ssh -i "$HOME\.ssh\hub" ubuntu@YOUR_VM_IP
```

5. On the VM, create a fresh deployment. Keep the generated .env private and backed up. The database starts empty. To migrate existing data, use the [backup and restore guide](deployment.md) before creating accounts.

```sh
mkdir -p ~/hub
cd ~/hub
tar -xzf ~/hub-source.tar.gz
umask 077
test -f .env || printf 'POSTGRES_PASSWORD=%s\nSECURE_COOKIE=true\n' "$(openssl rand -hex 24)" > .env
sudo docker compose -f docker-compose.yml -f compose.private.yml up -d --build --wait
curl -fsS http://127.0.0.1:5180/api/v1/health
sudo docker compose exec backend python -m app.cli admin you@example.org
sudo tailscale serve --bg http://127.0.0.1:5180
sudo tailscale serve status
```

Use your own email. Complete any HTTPS approval prompt. Keep encrypted backups off the VM. No free VM uptime guarantee applies.

## Option 2 — Existing Windows computer

Install [Tailscale for Windows](https://tailscale.com/download/windows) and sign in with a personal account. Keep Docker Desktop running. In PowerShell, from the existing project folder with its .env, run these commands. Skip administrator creation if you already have one.

```powershell
docker compose -f docker-compose.yml -f compose.private.yml up -d --build --wait
docker compose exec backend python -m app.cli admin you@example.org
tailscale serve --bg http://127.0.0.1:5180
tailscale serve status
```

Adjust the port if you changed PORT. Do not use Funnel. This option uses your existing electricity and internet. When the machine sleeps the app and reminders stop.

## Invite your collaborator

Open the HTTPS address printed by [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) and sign in there. Secure cookies require HTTPS. Use the private override on every deployment. The default local configuration alone can revert the cookie setting. HTTPS certificate issuance can publish your machine hostname in certificate transparency logs. Choose a neutral hostname.

Give the collaborator Tailscale access only to this host on TCP 443. Review [access controls](https://tailscale.com/docs/features/access-control) before inviting anyone, since a default allow-all policy can grant access to other devices and ports. Preserve your own SSH access. Test that the collaborator can open the HTTPS site and cannot access administrative services.

From the HTTPS site, switch to Team workspace, then Members and Invite collaborator. Deliver the invitation privately. A localhost invitation would open the recipient's own computer. Tailscale access and a Hub account are both required.
