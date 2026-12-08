import { after, NextResponse } from 'next/server'
import { getWorkspaceSession } from '@/lib/admin-session'
import { pool } from '@/lib/db'
import { processProspectDiscovery } from '@/lib/automatic-prospecting'
import { accountPausedMessage } from '@/lib/account-automation'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 180

function startDiscovery(organizationId: string, authUserId: string) {
  after(async()=>{
    try { await processProspectDiscovery({organizationId,authUserId}) }
    catch(error) {
      console.error('[prospecting] Could not start discovery', {code:(error as {code?:string})?.code || 'UNEXPECTED_ERROR'})
      await pool.query(`UPDATE "ProspectDiscovery" SET "lastMessage"='The discovery worker could not start. Please retry or check server logs.'
        WHERE "organizationId"=$1 AND "authUserId"=$2 AND "enabled" AND ("lockedUntil" IS NULL OR "lockedUntil"<now())`,[organizationId,authUserId]).catch(()=>{})
    }
  })
}
export async function GET() {
  const workspace = await getWorkspaceSession()
  if (!workspace) return NextResponse.json({ error: 'Sign in to your workspace.' }, { status: 401 })
  const { organization, user } = workspace
  const row = (await pool.query(`SELECT "enabled","location","locations","targetContact","dailyTarget",
    CASE WHEN "day"=CURRENT_DATE THEN "addedToday" ELSE 0 END AS "addedToday",
    CASE WHEN "day"=CURRENT_DATE THEN "runsToday" ELSE 0 END AS "runsToday",
    "totalAdded","lastRunAt","nextRunAt","lastMessage","progress",COALESCE("lockedUntil">now(),false) AS "running",
    ("enabled" AND "nextRunAt"<now()-interval '5 minutes' AND ("lockedUntil" IS NULL OR "lockedUntil"<now())
      AND ("day"<>CURRENT_DATE OR ("runsToday"<30 AND "addedToday"<"dailyTarget"))) AS "schedulerDelayed"
    FROM "ProspectDiscovery" WHERE "organizationId"=$1 AND "authUserId"=$2`, [organization.id,user.id])).rows[0]
  const form = (await pool.query(`SELECT "form" FROM "ProspectingPreference" WHERE "organizationId"=$1 AND "authUserId"=$2`, [organization.id,user.id])).rows[0]?.form
  const discovery = row ? { ...row, locations: row.locations?.length ? row.locations : row.location ? [row.location] : [] } : { enabled: false, location: form?.location || '', locations: form?.location ? [form.location] : [], targetContact: form?.targetContact || '', dailyTarget: 50, addedToday: 0, totalAdded: 0 }
  return NextResponse.json({ discovery, accountPaused:Boolean(organization.automationPaused), configured: Boolean(process.env.OPENAI_API_KEY), staff: organization.role === 'STAFF' }, { headers: { 'Cache-Control': 'no-store' } })
}
export async function POST(request: Request) {
  const workspace = await getWorkspaceSession()
  if (!workspace) return NextResponse.json({ error: 'Sign in to your workspace.' }, { status: 401 })
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  const body = await request.json().catch(() => ({}))
  if(workspace.organization.automationPaused && body.action!=='pause' && body.enabled!==false) return NextResponse.json({error:accountPausedMessage,code:'ACCOUNT_PAUSED'},{status:409})
  if (body.action === 'run') {
    if (!process.env.OPENAI_API_KEY) return NextResponse.json({error:'Web research is not configured.'},{status:503})
    // Respect saved schedules, leases, pause state and daily limits. This is not
    // a forced retry: repeated clicks cannot bypass the worker's due check.
    const row=(await pool.query(`SELECT "enabled","nextRunAt"<=now() AS due,
      COALESCE("lockedUntil">now(),false) AS running,
      ("day"=CURRENT_DATE AND ("runsToday">=30 OR "addedToday">="dailyTarget")) AS limited
      FROM "ProspectDiscovery" WHERE "organizationId"=$1 AND "authUserId"=$2`,[workspace.organization.id,workspace.user.id])).rows[0]
    if(!row?.enabled) return NextResponse.json({error:'Enable automatic discovery before starting a search.'},{status:409})
    if(row.running) return NextResponse.json({ok:true,message:'A search is already running.'})
    if(row.limited || !row.due) return NextResponse.json({error:row.limited?'Today’s discovery limit has been reached.':'The next search is not due yet. See the scheduled time below.'},{status:409})
    startDiscovery(workspace.organization.id,workspace.user.id)
    return NextResponse.json({ok:true,message:'Starting discovery. Activity will update shortly.'},{status:202})
  }
  if (body.action === 'pause') {
    await pool.query(`UPDATE "ProspectDiscovery" SET "enabled"=false,"leaseId"=NULL,"lockedUntil"=NULL,
      "progress"='{}'::jsonb,"lastMessage"='Automatic prospecting paused.'
      WHERE "organizationId"=$1 AND "authUserId"=$2`, [workspace.organization.id,workspace.user.id])
    return NextResponse.json({ ok: true })
  }
  const inputLocations = body.locations === undefined ? [body.location || ''] : body.locations
  if (!Array.isArray(inputLocations) || inputLocations.length > 20 || inputLocations.some((value: unknown) => typeof value !== 'string' || value.length > 160)) return NextResponse.json({ error: 'Add up to 20 locations, each no longer than 160 characters.' }, { status: 400 })
  const seen = new Set<string>()
  const locations = inputLocations.map((value: string) => value.trim()).filter((value: string) => {
    const key=value.toLowerCase()
    if (!key || seen.has(key)) return false
    seen.add(key); return true
  })
  const location = locations[0] || ''
  const targetContact = typeof body.targetContact === 'string' ? body.targetContact.trim().slice(0,120) : ''
  if (typeof body.enabled !== 'boolean' || ![50,100].includes(body.dailyTarget) || (body.enabled && !location)) return NextResponse.json({ error: 'Enter a location and select 50 or 100 prospects per day.' }, { status: 400 })
  if (body.enabled && !process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'Web research is not configured.' }, { status: 503 })
  const { organization, user } = workspace
  const assigned = organization.industryIds?.length ? organization.industryIds : organization.industryId ? [organization.industryId] : []
  const count = (await pool.query(`SELECT c."id" FROM "IndustryCategory" c JOIN "Industry" i ON i."id"=c."industryId"
    WHERE i."organizationId"=$1 AND ($2::text[] IS NULL OR i."id"=ANY($2::text[])) LIMIT 1`, [organization.id,organization.role === 'STAFF' ? assigned : null])).rows.length
  if (body.enabled && !count) return NextResponse.json({ error: 'Add industry categories or ask an administrator to assign industries first.' }, { status: 400 })
  await pool.query(`INSERT INTO "ProspectDiscovery" ("organizationId","authUserId","enabled","location","targetContact","dailyTarget","locations")
    VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT ("organizationId","authUserId") DO UPDATE SET
    "enabled"=$3,"location"=$4,"targetContact"=$5,"dailyTarget"=$6,"leaseId"=NULL,"lockedUntil"=NULL,"progress"='{}'::jsonb,
    "locations"=$7,"nextRunAt"=now(),"lastMessage"=CASE WHEN $3 THEN 'Waiting for the scheduler.' ELSE 'Automatic discovery paused.' END`,
  [organization.id,user.id,body.enabled,location,targetContact,body.dailyTarget,locations])
  if(body.enabled) startDiscovery(organization.id,user.id)
  return NextResponse.json({ ok: true, message:body.enabled?'Settings saved. Starting discovery.':'Automatic discovery paused.' })
}
