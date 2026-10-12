-- Enable pg_cron and pg_net and add the two secrets in Vault first.
-- hub_origin is the stable production https://...vercel.app URL without a trailing slash.
-- hub_cron_secret is the random HUB_CRON_SECRET set on Vercel.
do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets
    where name = 'hub_origin' and decrypted_secret ~ '^https://[a-z0-9-]+[.]vercel[.]app$'
  ) or not exists (
    select 1 from vault.decrypted_secrets
    where name = 'hub_cron_secret' and length(decrypted_secret) >= 32
  ) then
    raise exception 'Check the Hub production origin and cron secret in Vault';
  end if;
end $$;

select cron.schedule('hub-reminders', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'hub_origin')
           || '/api/v1/internal/reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Hub', '1',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                                    where name = 'hub_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 50000
  );
$job$);
