import { pool } from '@/lib/db'

export const accountPausedMessage = 'Your account automation is paused. Resume it from the dashboard before using AI research or automated emailing.'

export async function accountAutomationPaused(organizationId: string, userId: string) {
  const member=(await pool.query(`SELECT "automationPaused" FROM "OrganizationMember"
    WHERE "organizationId"=$1 AND "authUserId"=$2 AND "status"='ACTIVE' AND "role" IN ('ADMIN','STAFF')`,[organizationId,userId])).rows[0]
  return !member || member.automationPaused === true
}

// Only called with constant internal SQL aliases. Pausing an owner must never
// block another teammate's prospects. Unassigned prospects require an active admin.
export function emailLeadAccountEligible(alias: 'l' | 'lead') {
  return `EXISTS (SELECT 1 FROM "OrganizationMember" account
    WHERE account."organizationId"=${alias}."organizationId" AND account."status"='ACTIVE'
    AND account."role" IN ('ADMIN','STAFF') AND NOT account."automationPaused"
    AND (account."authUserId"=${alias}."ownerId" OR (${alias}."ownerId" IS NULL AND account."role"='ADMIN')))`
}
