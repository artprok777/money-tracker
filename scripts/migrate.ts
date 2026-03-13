import { readFileSync } from 'fs'
import { join } from 'path'
import pool from '../lib/db'

async function migrate() {
  const files = ['001_initial_schema.sql', '002_seed_categories.sql']
  for (const file of files) {
    console.log(`Running ${file}...`)
    const sql = readFileSync(join(__dirname, '../migrations', file), 'utf8')
    await pool.query(sql)
    console.log(`✓ ${file}`)
  }
  await pool.end()
}

migrate().catch(console.error)
