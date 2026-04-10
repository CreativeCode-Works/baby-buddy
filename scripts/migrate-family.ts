import { neon } from '@neondatabase/serverless'
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

async function migrateFamily() {
  console.log('Starting family system migration...')

  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required')
    throw new Error('DATABASE_URL environment variable is required')
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log('Creating families table...')
    await sql`
      CREATE TABLE IF NOT EXISTS families (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        invite_code VARCHAR(50) UNIQUE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Adding family_id to users table...')
    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS family_id INTEGER REFERENCES families(id),
      ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255),
      ADD COLUMN IF NOT EXISTS reset_token_expiry TIMESTAMP
    `

    console.log('Adding family_id to children table...')
    await sql`
      ALTER TABLE children
      ADD COLUMN IF NOT EXISTS family_id INTEGER REFERENCES families(id)
    `

    console.log('✅ Family system migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  }
}

migrateFamily()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
