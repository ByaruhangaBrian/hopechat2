-- Safer Google Sheets lookups.
-- match_type: 'exact' (IDs, phone numbers; the new default) or 'contains'
--   (catalogues such as product names). Existing sheets keep 'contains' so
--   current businesses behave exactly as before; the UI nudges them to switch.
-- phone_column: when set, a lookup only returns rows whose phone in this
--   column matches the WhatsApp number asking.
-- last_checked_at / last_check_ok: result of the settings "Check sheet" button.

alter table business_spreadsheets
  add column if not exists match_type text,
  add column if not exists phone_column text,
  add column if not exists last_checked_at timestamptz,
  add column if not exists last_check_ok boolean;

update business_spreadsheets set match_type = 'contains' where match_type is null;

alter table business_spreadsheets
  alter column match_type set default 'exact',
  alter column match_type set not null;

alter table business_spreadsheets drop constraint if exists business_spreadsheets_match_type_check;
alter table business_spreadsheets
  add constraint business_spreadsheets_match_type_check check (match_type in ('exact', 'contains'));
