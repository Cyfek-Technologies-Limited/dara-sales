// Offline regression checks: never touch live accounts, AI providers or mailboxes.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript')
function compile(file,imports,extras={}) {
  const mod={exports:{}}
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText
  vm.runInNewContext(code,{module:mod,exports:mod.exports,require:imports,Response,URL,AbortSignal,Buffer,console:{error(){},warn(){},info(){}},crypto:require('node:crypto').webcrypto,process:{env:{NODE_ENV:'test',NEXT_PUBLIC_APP_URL:'https://dara.test',OPENAI_API_KEY:'offline-fixture'}},...extras})
  return mod.exports
}
const next={NextResponse:{json:(body,options)=>new Response(JSON.stringify(body),options)}}
let paused=false,queries=[],callbacks=[],resumed=[]
const workspace=()=>({organization:{id:'org',role:'STAFF',automationPaused:paused},user:{id:'member'}})
const query=async(sql,args=[])=>{
  queries.push({sql,args})
  if(sql.startsWith('SELECT "automationPaused"'))return {rows:[{automationPaused:paused}]}
  if(sql.startsWith('UPDATE "OrganizationMember"')) {if(paused===args[2])return {rows:[]};paused=args[2];return {rows:[{id:'membership'}]}}
  return {rows:[]}
}
const pool={query,connect:async()=>({query,release(){}})}
const policy=compile('lib/account-automation.ts',name=>({pool}))
const route=compile('app/api/account/automation/route.ts',name=>{
  if(name==='next/server')return {...next,after:fn=>callbacks.push(fn)}
  if(name==='@/lib/db')return {pool}
  if(name==='@/lib/admin-session')return {getWorkspaceSession:async()=>workspace()}
  if(name==='@/lib/automatic-prospecting')return {processProspectDiscovery:async scope=>resumed.push(scope)}
  throw Error(name)
})
const request=(body,origin='https://dara.test')=>new Request('https://dara.test/api/account/automation',{method:'POST',headers:{origin},body:JSON.stringify(body)})

async function emailScenario(pauseAt) {
  let eligibilityChecks=0,sends=0,connections=0;const statements=[]
  const config={organizationId:'org',campaignId:'smtp:test',enabled:true,email:'sender@example.com',message:'Hello {{company_name}}',subject:'Hello',companyAddress:'Office',organizationName:'Example',attachments:[]}
  const job={id:'job',organizationId:'org',leadId:'lead',campaignId:'smtp:test',email:'buyer@example.com',unsubscribeToken:'token'}
  const dbQuery=async(sql,args=[])=>{
    statements.push({sql,args})
    if(sql.startsWith('SELECT a.*, s.'))return {rows:[config]}
    if(sql.startsWith('SELECT a."organizationId"'))return {rows:[{organizationId:'org'}]}
    if(sql.startsWith('SELECT "organizationId" FROM "EmailAutomation"'))return {rows:[{organizationId:'org'}]}
    if(sql.startsWith('SELECT COUNT(*) FILTER'))return {rows:[{total:0,recent:0}]}
    if(sql.startsWith('UPDATE "EmailSyncJob" SET "status" = \'SENDING\''))return {rows:[job]}
    if(sql.startsWith('SELECT l.*, c.'))return {rows:[{id:'lead',businessName:'Buyer',email:job.email,ownerId:'member',stage:'LEAD',contactStatus:'PROSPECT'}]}
    if(sql.startsWith('SELECT l."id" FROM "SalesLead"')) {eligibilityChecks++;return {rows:pauseAt && eligibilityChecks>=pauseAt?[]:[{id:'lead'}]}}
    return {rows:[]}
  }
  const email=compile('lib/email-outreach.ts',name=>{
    if(name==='@/lib/db')return {pool:{query:dbQuery,connect:async()=>({query:dbQuery,release(){}})}}
    if(name==='@/lib/account-automation')return policy
    if(name==='@/lib/email-attachments')return {optionalSendingAttachments:()=>({files:[],skipped:0})}
    if(name==='@/lib/smtp-mailbox')return {smtpReady:()=>true,smtpTransport:async()=>{connections++;return {sendMail:async()=>{sends++;return {accepted:[job.email],messageId:'test'}}}}}
    throw Error(name)
  })
  const count=await email.processEmailQueue('org','member')
  return {sends,connections,statements,count}
}

;(async()=>{
  assert.equal((await route.POST(request({paused:true},'https://other.test'))).status,403)
  assert.equal((await route.POST(request({paused:'yes'}))).status,400)
  assert.equal((await route.POST(request({paused:true}))).status,200)
  assert.equal(paused,true);assert.equal(callbacks.length,0)
  assert.equal((await route.POST(request({paused:true}))).status,200)
  assert.equal(queries.filter(q=>q.sql.includes('UPDATE "ProspectDiscovery"')).length,1)
  assert.equal((await (await route.GET()).json()).paused,true)
  const fence=queries.find(q=>q.sql.includes('UPDATE "ProspectDiscovery"'))
  assert.equal(fence.args[0],'org');assert.equal(fence.args[1],'member')
  assert.ok(fence.sql.includes('"leaseId"=NULL'))
  assert.ok(!fence.sql.includes('"enabled"=')) // Preserve individual discovery pause settings.
  assert.equal(await policy.accountAutomationPaused('org','member'),true)
  let paidCalls=0
  const sharedImports=name=>{
    if(name==='next/server')return next
    if(name==='next/headers')return {headers:async()=>({})}
    if(name==='@/lib/auth')return {auth:{api:{getSession:async()=>({user:{id:'member'}})}}}
    if(name==='@/lib/admin-session')return {getWorkspaceSession:async()=>workspace()}
    if(name==='@/lib/account-automation')return policy
    if(name==='@/lib/db')return {pool:{query:async(sql,args)=>sql.includes('SELECT o."id"') || sql.includes('SELECT m."role"') ? {rows:[{id:'org',role:'STAFF',industryIds:['industry']}]}:query(sql,args)}}
    return {}
  }
  for(const file of ['app/api/admin/prospecting/suggest/route.ts','app/api/admin/prospecting/search/route.ts','app/api/admin/email-outreach/generate/route.ts']) {
    const endpoint=compile(file,sharedImports,{fetch:async()=>{paidCalls++;throw Error('Unexpected paid request')}})
    const response=await endpoint.POST(request({offering:'Example',location:'Nigeria'}))
    assert.equal(response.status,409,file)
    assert.equal((await response.json()).code,'ACCOUNT_PAUSED')
  }
  assert.equal(paidCalls,0)
  assert.equal((await route.POST(request({paused:false}))).status,200)
  assert.equal(paused,false);assert.equal(callbacks.length,1)
  assert.equal((await route.POST(request({paused:false}))).status,200)
  assert.equal(callbacks.length,1) // Repeated resume cannot spend on a second search.
  await callbacks[0]()
  assert.equal(resumed[0].organizationId,'org');assert.equal(resumed[0].authUserId,'member')
  for(const pauseAt of [1,2]) {
    const result=await emailScenario(pauseAt)
    assert.equal(result.sends,0)
    assert.equal(result.connections,pauseAt===1?0:1)
    assert.ok(result.statements.some(q=>q.sql.includes('"status"=\'QUEUED\'')&&q.sql.includes('"attempts"-1')))
    assert.ok(result.statements.find(q=>q.sql.startsWith('INSERT INTO "EmailSyncJob"')).sql.includes('NOT account."automationPaused"'))
    assert.ok(result.statements.find(q=>q.sql.startsWith('UPDATE "EmailSyncJob" SET "status" = \'SENDING\'')).sql.includes('NOT account."automationPaused"'))
  }
  const active=await emailScenario(0)
  assert.equal(active.sends,1);assert.equal(active.count,1)
  console.log('Passed: persistent scoped account pause/resume, research fencing, zero paid calls while paused, email dispatch rechecks and queued-message preservation.')
})().catch(error=>{console.error(error);process.exitCode=1})
