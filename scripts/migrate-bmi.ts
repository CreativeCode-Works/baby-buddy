import { neon } from '@neondatabase/serverless'
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

async function migrateBMI() {
  console.log('Starting BMI table migration...')

  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required')
    throw new Error('DATABASE_URL environment variable is required')
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log('Creating BMI table...')
    await sql`
      CREATE TABLE IF NOT EXISTS bmi (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TIMESTAMP NOT NULL,
        bmi DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('✅ BMI table migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  }
}

migrateBMI()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
