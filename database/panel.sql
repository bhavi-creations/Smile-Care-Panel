-- Additional fields used by the local Smile Care UI.
alter table clinics
  add column revision integer not null default 0,
  add column client_since date not null default current_date;
alter table patients add constraint valid_age check (age between 0 and 150);
alter table treatment_steps add constraint step_position unique (patient_id, position);
alter table clinical_notes add column next_visit date;
alter table invoice_items add column position integer not null default 0,
  add constraint positive_qty check (qty > 0 and rate_paise >= 0);
alter table payments add constraint positive_payment check (amount_paise > 0);
alter table claims add column number text not null,
  add column invoice_number text,
  add column approved_paise bigint not null default 0,
  add unique (clinic_id, number),
  add foreign key (clinic_id, invoice_number) references invoices(clinic_id, number);
alter table staff add column pt_paise bigint not null default 0,
  add column tds_paise bigint not null default 0;
alter table lab_orders drop constraint lab_orders_status_check,
  add constraint lab_orders_status_check check (status in ('Sent','In progress','Trial ready','Received','Fitted','Remake')),
  add column attachment_name text;
alter table activity_log add column actor text;
alter table banners add constraint valid_range check (show_until >= show_from);
alter table stock_items add constraint stock_qty check (qty >= 0 and min_qty >= 0);

-- Stable ordering for lists, including multiple records inserted together.
do $$
declare t text;
begin
  foreach t in array array['clinics','patients','appointments','price_list','invoices','payments',
    'labs','lab_orders','staff','vendors','stock_items','banners','instagram_reels','messages','claims']
  loop
    execute format('alter table %I add column seq bigint generated always as identity', t);
  end loop;
end $$;
