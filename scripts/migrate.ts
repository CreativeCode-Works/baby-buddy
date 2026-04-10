import { neon } from '@neondatabase/serverless'
import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') })

async function migrate() {
  console.log('Starting database migration...')

  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable is required')
    console.error('Make sure you ran: vercel env pull .env.local')
    throw new Error('DATABASE_URL environment variable is required')
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log('Creating users table...')
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating children table...')
    await sql`
      CREATE TABLE IF NOT EXISTS children (
        id SERIAL PRIMARY KEY,
        first_name VARCHAR(255) NOT NULL,
        last_name VARCHAR(255) NOT NULL,
        birth_date TIMESTAMP NOT NULL,
        picture TEXT,
        created_by INTEGER NOT NULL REFERENCES users(id),
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating timers table...')
    await sql`
      CREATE TABLE IF NOT EXISTS timers (
        id SERIAL PRIMARY KEY,
        child_id INTEGER REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        start_time TIMESTAMP NOT NULL,
        name VARCHAR(255),
        timer_type VARCHAR(50),
        active BOOLEAN NOT NULL DEFAULT true
      )
    `

    console.log('Creating feedings table...')
    await sql`
      CREATE TABLE IF NOT EXISTS feedings (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        duration INTEGER,
        type VARCHAR(50) NOT NULL,
        method VARCHAR(50),
        amount DOUBLE PRECISION,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating sleep table...')
    await sql`
      CREATE TABLE IF NOT EXISTS sleep (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        duration INTEGER,
        is_nap BOOLEAN,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating diaper_changes table...')
    await sql`
      CREATE TABLE IF NOT EXISTS diaper_changes (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        time TIMESTAMP NOT NULL,
        wet BOOLEAN NOT NULL DEFAULT false,
        solid BOOLEAN NOT NULL DEFAULT false,
        color VARCHAR(20),
        amount VARCHAR(20),
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating tummy_time table...')
    await sql`
      CREATE TABLE IF NOT EXISTS tummy_time (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        duration INTEGER,
        milestone TEXT,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating pumping table...')
    await sql`
      CREATE TABLE IF NOT EXISTS pumping (
        id SERIAL PRIMARY KEY,
        child_id INTEGER REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP,
        duration INTEGER,
        amount DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating weights table...')
    await sql`
      CREATE TABLE IF NOT EXISTS weights (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TIMESTAMP NOT NULL,
        weight DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating heights table...')
    await sql`
      CREATE TABLE IF NOT EXISTS heights (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TIMESTAMP NOT NULL,
        height DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating head_circumferences table...')
    await sql`
      CREATE TABLE IF NOT EXISTS head_circumferences (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TIMESTAMP NOT NULL,
        circumference DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating temperatures table...')
    await sql`
      CREATE TABLE IF NOT EXISTS temperatures (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TIMESTAMP NOT NULL,
        temperature DOUBLE PRECISION NOT NULL,
        notes TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating notes table...')
    await sql`
      CREATE TABLE IF NOT EXISTS notes (
        id SERIAL PRIMARY KEY,
        child_id INTEGER NOT NULL REFERENCES children(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        time TIMESTAMP NOT NULL,
        content TEXT NOT NULL,
        image TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `

    console.log('Creating tags table...')
    await sql`
      CREATE TABLE IF NOT EXISTS tags (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        color VARCHAR(50) NOT NULL,
        last_used TIMESTAMP
      )
    `

    console.log('Creating activity_tags table...')
    await sql`
      CREATE TABLE IF NOT EXISTS activity_tags (
        id SERIAL PRIMARY KEY,
        tag_id INTEGER NOT NULL REFERENCES tags(id),
        activity_type VARCHAR(50) NOT NULL,
        activity_id INTEGER NOT NULL
      )
    `

    console.log('✅ Migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error)
    throw error
  }
}

migrate()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
