import { timingSafeEqual } from 'node:crypto'
import { after, NextResponse } from 'next/server'
import { processEmailQueue } from '@/lib/email-outreach'
import { processProspectDiscovery } from '@/lib/automatic-prospecting'
import { pool } from '@/lib/db'
import { emailLeadAccountEligible } from '@/lib/account-automation'

export const maxDuration = 180
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const actual = Buffer.from(request.headers.get('authorization') || '')
  const expected = Buffer.from(`Bearer ${secret || ''}`)
  const headers = { 'Cache-Control': 'no-store' }
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
  // Check scheduler authentication without sending or changing queue records.
  if (new URL(request.url).searchParams.get('check') === '1') return NextResponse.json({ ok: true, mode: 'connection-check' }, { headers })
  try {
    const work=(await pool.query(`SELECT
      EXISTS (SELECT 1 FROM "ProspectDiscovery" d JOIN "OrganizationMember" m
        ON m."organizationId"=d."organizationId" AND m."authUserId"=d."authUserId"
        WHERE d."enabled" AND m."status"='ACTIVE' AND m."role" IN ('ADMIN','STAFF') AND NOT m."automationPaused"
        AND d."nextRunAt"<=now() AND (d."lockedUntil" IS NULL OR d."lockedUntil"<now())
        AND (d."day"<>CURRENT_DATE OR (d."runsToday"<30 AND d."addedToday"<d."dailyTarget"))) AS discovery,
      EXISTS (SELECT 1 FROM "EmailAutomation" a JOIN "SalesLead" l ON l."organizationId"=a."organizationId"
        LEFT JOIN "EmailSyncJob" j ON j."organizationId"=l."organizationId" AND j."email"=lower(trim(l."email"))
        WHERE a."enabled" AND a."status"='READY' AND a."campaignId" LIKE 'smtp:%'
        AND l."stage"='LEAD' AND l."contactStatus" IN ('PROSPECT','CONTACTED') AND NULLIF(trim(l."email"),'') IS NOT NULL
        AND ${emailLeadAccountEligible('l')}
        AND (j."id" IS NULL OR (j."status"='QUEUED' AND j."availableAt"<=now())
          OR (j."status"='SENDING' AND j."lockedUntil"<now()) OR (j."status"='CANCELLED' AND j."attempts"=0))) AS email`)).rows[0]
    if(!work?.email && !work?.discovery) return NextResponse.json({ok:true,idle:true,message:'No active accounts have automation due.'},{headers})
    // Acknowledge the scheduler promptly. Each worker reports its own outcome;
    // an SMTP failure must not prevent subsequent discovery scheduler ticks.
    after(async () => {
      const outcomes=await Promise.allSettled([
        Promise.resolve().then(()=>work.email?processEmailQueue():0),
        Promise.resolve().then(()=>work.discovery?processProspectDiscovery():{state:'idle'}),
      ])
      outcomes.forEach((outcome,index)=>{
        if(outcome.status==='rejected') console.error(index===0?'[email] Scheduled queue processing failed':'[prospecting] Scheduled discovery failed', {code:outcome.reason?.code || 'UNEXPECTED_ERROR'})
      })
    })
    return NextResponse.json({ ok: true, email: work.email?'scheduled':'idle', discovery: work.discovery?'scheduled':'idle' }, { status:202,headers })
  }
  catch (error) {
    console.error('[email] Scheduled queue processing failed', { code: (error as { code?: string })?.code || 'UNEXPECTED_ERROR' })
    return NextResponse.json({ error: 'Queue processing failed.' }, { status: 500, headers })
  }
}
