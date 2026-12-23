import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const dryRun = process.argv.includes('--dry-run')
const {
  WORKERS_SUBDOMAIN: subdomain,
  D1_DATABASE_ID: database,
  CLOUDFLARE_ACCOUNT_ID: account,
  CLOUDFLARE_API_TOKEN: token,
  GITHUB_STEP_SUMMARY: summary,
} = process.env
if (!/^[a-z0-9][a-z0-9-]*$/.test(subdomain || '') || !/^[0-9a-f-]{36}$/i.test(database || '')) {
  throw new Error('Set WORKERS_SUBDOMAIN and D1_DATABASE_ID before preparing a release.')
}
if (!dryRun && (!account || !token)) throw new Error('Cloudflare account and API token required.')

function wrangler(config, ...args) {
  execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '-c', config],
    { stdio: 'inherit' })
}

const origin = name => process.env[name === 'tagmoth' ? 'APP_ORIGIN' : 'VIEWER_ORIGIN'] ||
  `https://${name}.${subdomain}.workers.dev`
if (new URL(origin('tagmoth')).origin === new URL(origin('tagmoth-pages')).origin) throw new Error('Separate app and viewer origins required.')
const workers = ['viewer', 'wrangler'].map(file => {
  const settings = JSON.parse(readFileSync(file + '.jsonc', 'utf8'))
  settings.d1_databases[0].database_id = database
  if (settings.vars) settings.vars.VIEWER_ORIGIN = origin('tagmoth-pages')
  if (file === 'viewer') settings.vars.APP_ORIGIN = origin('tagmoth')
  const config = file + '.generated.json'
  writeFileSync(config, JSON.stringify(settings))
  return { name: settings.name, config }
})

async function currentVersion(name) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/${name}/deployments`, {
    headers: { Authorization: 'Bearer ' + token },
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Could not read deployments for ' + name)
  const data = await response.json()
  const active = data.result.deployments[0]
  if (!active) return null
  if (active.versions.length !== 1) throw new Error('Resolve split traffic before deploying ' + name)
  return active.versions[0].version_id
}

async function verify() {
  // The two public origins may take a few seconds to reflect the new release.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      execFileSync(process.execPath, ['scripts/smoke.mjs'], {
        stdio: 'inherit',
        env: { ...process.env, APP_ORIGIN: origin('tagmoth') },
      })
      return
    } catch (error) {
      if (attempt === 3) throw error
      await sleep(5000)
    }
  }
}

async function release() {
  const previous = await Promise.all(workers.map(worker => currentVersion(worker.name)))
  wrangler('wrangler.generated.json', 'd1', 'migrations', 'apply', 'DB', '--remote')
  const attempted = []
  try {
    for (const [index, worker] of workers.entries()) {
      attempted.push({ ...worker, version: previous[index] })
      wrangler(worker.config, 'deploy')
      const id = await currentVersion(worker.name)
      if (!id) throw new Error('Missing deployed version for ' + worker.name)
      const record = `- ${worker.name} · ${id} · ${origin(worker.name)}`
      console.log(record)
      if (summary) appendFileSync(summary, record + '\n')
    }
    await verify()
  } catch (error) {
    let recovered = true
    for (const worker of attempted.reverse()) {
      if (!worker.version) {
        console.error('First deployment has no earlier version for ' + worker.name)
        recovered = false
        continue
      }
      try {
        if (await currentVersion(worker.name) !== worker.version) {
          wrangler(worker.config, 'rollback', worker.version, '--yes', '--message', 'Restore after failed release')
        }
      } catch (rollbackError) {
        recovered = false
        console.error(rollbackError)
      }
    }
    if (recovered) await verify()
    throw error
  }
}

if (dryRun) {
  for (const worker of workers) wrangler(worker.config, 'deploy', '--dry-run')
} else {
  await release()
}
