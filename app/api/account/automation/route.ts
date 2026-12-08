import { after, NextResponse } from 'next/server'
import { getWorkspaceSession } from '@/lib/admin-session'
import { pool } from '@/lib/db'
import { processProspectDiscovery } from '@/lib/automatic-prospecting'

export const dynamic='force-dynamic'
export const maxDuration=180

export async function GET() {
  const workspace=await getWorkspaceSession()
  if(!workspace) return NextResponse.json({error:'Sign in to your workspace.'},{status:401})
  return NextResponse.json({paused:Boolean(workspace.organization.automationPaused)},{headers:{'Cache-Control':'no-store'}})
}

export async function POST(request: Request) {
  const workspace=await getWorkspaceSession()
  if(!workspace) return NextResponse.json({error:'Sign in to your workspace.'},{status:401})
  if(request.headers.get('origin')!==new URL(request.url).origin) return NextResponse.json({error:'Invalid request origin.'},{status:403})
  const body=await request.json().catch(()=>null)
  if(typeof body?.paused!=='boolean') return NextResponse.json({error:'Choose pause or resume.'},{status:400})
  const {organization,user}=workspace
  const client=await pool.connect()
  try {
    await client.query('BEGIN')
    const updated=await client.query(`UPDATE "OrganizationMember" SET "automationPaused"=$3
      WHERE "organizationId"=$1 AND "authUserId"=$2 AND "status"='ACTIVE' AND "role" IN ('ADMIN','STAFF')
      AND "automationPaused" IS DISTINCT FROM $3 RETURNING "id"`,[organization.id,user.id,body.paused])
    if(!updated.rows.length) {
      const current=(await client.query(`SELECT "automationPaused" FROM "OrganizationMember"
        WHERE "organizationId"=$1 AND "authUserId"=$2 AND "status"='ACTIVE' AND "role" IN ('ADMIN','STAFF')`,[organization.id,user.id])).rows[0]
      if(current && current.automationPaused===body.paused) {
        await client.query('COMMIT')
        return NextResponse.json({paused:body.paused,message:body.paused?'Your account automation is already paused.':'Your account automation is already active.'})
      }
      await client.query('ROLLBACK');return NextResponse.json({error:'Active workspace membership not found.'},{status:403})
    }
    // Preserve discovery settings and campaign approval. Fencing the lease
    // prevents in-flight research from saving after an account pause.
    await client.query(`UPDATE "ProspectDiscovery" SET "leaseId"=NULL,"lockedUntil"=NULL,"progress"='{}'::jsonb,
      "lastMessage"=CASE WHEN $3 THEN 'Account automation paused.' ELSE 'Account resumed. Discovery will continue if enabled.' END,
      "nextRunAt"=CASE WHEN $3 THEN "nextRunAt" ELSE LEAST("nextRunAt",now()) END
      WHERE "organizationId"=$1 AND "authUserId"=$2`,[organization.id,user.id,body.paused])
    await client.query('COMMIT')
  } catch {
    await client.query('ROLLBACK')
    return NextResponse.json({error:'Could not update your account automation. Please retry.'},{status:503})
  } finally {client.release()}
  if(!body.paused) after(async()=>{
    try {await processProspectDiscovery({organizationId:organization.id,authUserId:user.id})}
    catch(error) {console.error('[account] Discovery could not resume',{code:(error as {code?:string})?.code || 'UNEXPECTED_ERROR'})}
  })
  return NextResponse.json({paused:body.paused,message:body.paused?'Your account automation is paused. Your data is kept.':'Your account automation has resumed.'})
}
