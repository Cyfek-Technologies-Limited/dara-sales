import { pool } from '@/lib/db'

import { industryKey } from '@/lib/industry-name'
export { industryKey } from '@/lib/industry-name'

export type IndustryInput = { name: string; subcategories: string[] }

export async function saveIndustrySuggestions(organizationId: string, suggestions: IndustryInput[]) {
  const client=await pool.connect()
  try {
    await client.query('BEGIN')
    // All catalog creation paths use the same lock, including manual additions.
    await client.query('SELECT "id" FROM "Organization" WHERE "id"=$1 FOR UPDATE',[organizationId])
    const rows=(await client.query('SELECT "id","name" FROM "Industry" WHERE "organizationId"=$1',[organizationId])).rows as {id:string;name:string}[]
    const existing=new Map(rows.map(row=>[industryKey(row.name),row]))
    const saved=[]
    for(const suggestion of suggestions) {
      const key=industryKey(suggestion.name)
      let industry=existing.get(key)
      const alreadySaved=Boolean(industry)
      if(!industry) {
        industry={id:crypto.randomUUID(),name:suggestion.name}
        await client.query('INSERT INTO "Industry" ("id","organizationId","name") VALUES ($1,$2,$3)',[industry.id,organizationId,industry.name])
        for(const category of suggestion.subcategories) await client.query('INSERT INTO "IndustryCategory" ("id","industryId","name") VALUES ($1,$2,$3)',[crypto.randomUUID(),industry.id,category])
        existing.set(key,industry)
      }
      const categories=(await client.query('SELECT "id","name" FROM "IndustryCategory" WHERE "industryId"=$1 ORDER BY "name"',[industry.id])).rows
      saved.push({...industry,categories,alreadySaved})
    }
    await client.query('COMMIT')
    return saved
  } catch(error) { await client.query('ROLLBACK');throw error } finally {client.release()}
}
