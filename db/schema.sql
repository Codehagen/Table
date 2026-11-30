-- Two tables for the open-source site. Run once against the Neon database.

-- One row per fetch of a registry item (npx shadcn add …/r/<item>.json).
create table if not exists registry_installs (
  id bigint generated always as identity primary key,
  item text not null,
  -- Tells the shadcn CLI apart from browsers and bots. No IP is stored.
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists registry_installs_item_created on registry_installs (item, created_at);

-- People who asked for updates on new components.
create table if not exists subscribers (
  email text primary key,
  source text not null default 'showcase',
  created_at timestamptz not null default now()
);
