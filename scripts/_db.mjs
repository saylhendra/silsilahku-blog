// Shared helper for the operator scripts. Reads NUXT_DATABASE_URL (from the
// environment, or from .env in development). Never print the URL.
import { existsSync, readFileSync } from 'node:fs'
import pg from 'pg'

export function loadEnv() {
  if (existsSync('.env')) {
    for (const line of readFileSync('.env', 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
  if (!process.env.NUXT_DATABASE_URL) {
    console.error('NUXT_DATABASE_URL is not set.')
    process.exit(1)
  }
}

export function connect() {
  loadEnv()
  return new pg.Pool({ connectionString: process.env.NUXT_DATABASE_URL, max: 2 })
}

export function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
