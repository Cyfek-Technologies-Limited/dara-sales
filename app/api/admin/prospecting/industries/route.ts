import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { industryKey, saveIndustrySuggestions, type IndustryInput } from '@/lib/industry-suggestions'

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Sign in as an active workspace member.' }, { status: 401 })
  const organization = (await pool.query(
    `SELECT o."id" FROM "Organization" o JOIN "OrganizationMember" m ON m."organizationId" = o."id"
     WHERE m."authUserId" = $1 AND m."role" IN ('ADMIN','STAFF') AND m."status" = 'ACTIVE' ORDER BY o."createdAt" DESC LIMIT 1`, [session.user.id],
  )).rows[0]
  if (!organization) return NextResponse.json({ error: 'Active workspace not found.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const bulk = Array.isArray(body.industries)
  const inputs: unknown[] = bulk ? body.industries : [body]
  if (!inputs.length || inputs.length > 5) return NextResponse.json({ error: 'Choose between one and five industries.' }, { status: 400 })
  const suggestions: IndustryInput[] = []
  for (const input of inputs) {
    const item = input && typeof input === 'object' ? input as Record<string, unknown> : {}
    const name = typeof item.name === 'string' ? item.name.trim().replace(/\s+/g,' ') : ''
    const subcategories = Array.isArray(item.subcategories) ? item.subcategories.filter((value): value is string => typeof value === 'string').map(value=>value.trim()) : []
    if (!name || name.length > 100 || !industryKey(name) || subcategories.length !== 6
      || subcategories.some(value=>!industryKey(value) || value.length>80) || new Set(subcategories.map(industryKey)).size !== 6) {
      return NextResponse.json({ error: 'Each industry needs a name and six different subcategories.' }, { status: 400 })
    }
    suggestions.push({name,subcategories})
  }
  try {
    const industries = await saveIndustrySuggestions(organization.id, suggestions)
    return NextResponse.json(bulk ? { industries } : industries[0])
  } catch {
    console.error('[prospecting] Could not save suggested industries')
    return NextResponse.json({ error: 'Could not add industries to your workspace. Please retry.' }, { status: 500 })
  }
}
