-- Run this instead of the full schema.sql — it just updates the
-- admin email on the two policies that need it. Safe to run even
-- if you're not sure whether it worked before; DROP POLICY IF EXISTS
-- won't error if the policy isn't there.

drop policy if exists "admin reads everything" on commissions;
drop policy if exists "admin updates everything" on commissions;

create policy "admin reads everything"
on commissions for select
using (
  auth.jwt() ->> 'email' = 'PASTE_YOUR_ADMIN_EMAIL_HERE'
);

create policy "admin updates everything"
on commissions for update
using (
  auth.jwt() ->> 'email' = 'PASTE_YOUR_ADMIN_EMAIL_HERE'
);
