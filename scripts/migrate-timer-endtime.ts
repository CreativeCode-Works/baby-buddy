import { neon } from '@neondatabase/serverless'
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

async function migrateTimerEndTime() {
  console.log('Starting timer endTime migration...')

  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required')
    throw new Error('DATABASE_URL environment variable is required')
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log('Adding endTime column to timers table...')
    await sql`
      ALTER TABLE timers
      ADD COLUMN IF NOT EXISTS end_time TIMESTAMP
    `

    console.log('✅ Timer endTime migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  }
}

migrateTimerEndTime()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
