// scripts/hog-connections.mjs
// Opens N database connections and HOLDS them, to fill Supabase's session-mode pool.
// Usage:  node --env-file=.env.local scripts/hog-connections.mjs 15
//         add --tx to try the same thing against the transaction pooler (port 6543)
import pg from 'pg'

const n = Number(process.argv[2] ?? 15)
const tx = process.argv.includes('--tx')
let url = process.env.DATABASE_URL
if (tx) url = url.replace(':5432/', ':6543/') // swap the port; the password stays out of your shell history

console.log(`Mode: ${tx ? 'TRANSACTION (6543)' : 'SESSION (5432)'}; opening ${n} connections…`)

const clients = []
for (let i = 1; i <= n; i++) {
  const c = new pg.Client({ connectionString: url })
  try {
    await c.connect()
    clients.push(c)
    console.log(`  slot ${i} taken`)
  } catch (e) {
    console.log(`  connection ${i} REFUSED: ${e.message}`)
    break
  }
}

console.log(`Holding ${clients.length} connections. Press Ctrl+C to release them.`)
process.on('SIGINT', async () => {
  await Promise.all(clients.map((c) => c.end()))
  console.log('Released.')
  process.exit(0)
})
setInterval(() => {}, 1 << 30) // keep the process alive