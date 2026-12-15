// Applies supabase/migrations/0001_init.sql and seeds the plants table from data/plants.json.
// Usage: node scripts/seed.mjs
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const root = process.cwd();
const env = {};
for (const line of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split('\n')) {
  const idx = line.indexOf('=');
  if (idx > 0 && !line.startsWith('#')) env[line.slice(0, idx)] = line.slice(idx + 1);
}

const connectionString = env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL;
if (!connectionString) {
  console.error('No POSTGRES_URL found in .env.local');
  process.exit(1);
}

const sql = fs.readFileSync(path.join(root, 'supabase/migrations/0001_init.sql'), 'utf8');
const plants = JSON.parse(fs.readFileSync(path.join(root, 'data/plants.json'), 'utf8'));

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(sql);
  console.log('✓ schema applied');

  for (const p of plants) {
    await client.query(
      `insert into public.plants
        (slug, name, effects, weight, value, description, uesp_url, icon_path,
         real_common_name, real_scientific_name, wikipedia_url, real_image_path)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (slug) do update set
         name = excluded.name,
         effects = excluded.effects,
         weight = excluded.weight,
         value = excluded.value,
         description = excluded.description,
         uesp_url = excluded.uesp_url,
         icon_path = excluded.icon_path,
         real_common_name = excluded.real_common_name,
         real_scientific_name = excluded.real_scientific_name,
         wikipedia_url = excluded.wikipedia_url,
         real_image_path = excluded.real_image_path`,
      [
        p.slug, p.name, p.effects, p.weight, p.value, p.description, p.page, p.icon,
        p.real.commonName, p.real.scientificName, p.real.wikipediaUrl, p.real.image,
      ],
    );
  }
  const { rows } = await client.query('select count(*)::int as count from public.plants');
  console.log(`✓ seeded ${rows[0].count} plants`);
} finally {
  await client.end();
}
