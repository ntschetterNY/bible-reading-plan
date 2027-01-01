-- How each reader opens a passage, and which Bible Logos should open.
alter table public.profiles
  add column reading_app text not null default 'gateway'
    check (reading_app in ('gateway', 'logos')),
  add column bible_version text not null default 'esv'
    check (bible_version in ('esv', 'niv', 'nasb', 'nkjv', 'kjv', 'csb', 'nlt', 'net'));
