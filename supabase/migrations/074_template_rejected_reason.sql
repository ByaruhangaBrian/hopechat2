-- Why Meta rejected a WhatsApp template, shown to the owner next to the
-- "Rejected" badge so they can fix it without asking for help. Filled by
-- template sync (Meta's `rejected_reason`) and by in-app template creation.
alter table message_templates add column if not exists rejected_reason text;
