require("dotenv/config");
const { Client } = require("pg");

const client = new Client({ connectionString: process.env.DATABASE_URL });

(async () => {
  await client.connect();
  await client.query("BEGIN");
  try {
    await client.query(`
      DO $$
      BEGIN
        CREATE TYPE pointage_statut AS ENUM ('en_cours', 'termine', 'a_verifier');
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END $$
    `);
    await client.query("ALTER TABLE pointages ADD COLUMN IF NOT EXISTS jour date");
    await client.query(`ALTER TABLE pointages
      ADD COLUMN IF NOT EXISTS statut pointage_statut DEFAULT 'en_cours' NOT NULL,
      ADD COLUMN IF NOT EXISTS depart_auto boolean DEFAULT false NOT NULL,
      ADD COLUMN IF NOT EXISTS a_verifier boolean DEFAULT false NOT NULL,
      ADD COLUMN IF NOT EXISTS doublon boolean DEFAULT false NOT NULL,
      ADD COLUMN IF NOT EXISTS auto_vu boolean DEFAULT false NOT NULL`);
    await client.query("UPDATE pointages SET jour = date WHERE jour IS NULL");
    await client.query(`
      WITH ranked AS (
        SELECT id,
          row_number() OVER (
            PARTITION BY user_id, jour
            ORDER BY (depart IS NULL) DESC, arrivee, id
          ) AS duplicate_rank
        FROM pointages
      )
      UPDATE pointages AS p
      SET doublon = true,
          a_verifier = true,
          statut = 'a_verifier'::pointage_statut
      FROM ranked
      WHERE p.id = ranked.id AND ranked.duplicate_rank > 1
    `);
    await client.query("ALTER TABLE pointages ALTER COLUMN jour SET NOT NULL");
    await client.query("COMMIT");
    console.log("pointages.jour migré avec succès");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
