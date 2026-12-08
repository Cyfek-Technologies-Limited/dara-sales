// Offline request regression tests: no real searches, email sends or DB writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript')
let callbacks=[],queries=[],runs=[],state={enabled:true,due:true,running:false,limited:false},cronWork={email:true,discovery:true}
const pool={query:async(sql,args)=>{
  queries.push({sql,args})
  if(sql.includes('AS discovery,'))return {rows:[cronWork]}
  if(sql.includes('SELECT "enabled","nextRunAt"'))return {rows:[state]}
  if(sql.includes('FROM "IndustryCategory"'))return {rows:[{id:'category',industryId:'industry',name:'Manufacturing',industryName:'Manufacturing'}]}
  return {rows:[]}
}}
function compile(file,imports,extras={}){
  const mod={exports:{}}
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  vm.runInNewContext(code,{module:mod,exports:mod.exports,require:imports,Response,URL,AbortSignal,console:{error(){},warn(){},info(){}},process:{env:{OPENAI_API_KEY:'offline'}},...extras})
  return mod.exports
}
const route=compile('app/api/admin/prospecting/automation/route.ts',name=>{
  if(name==='next/server')return {NextResponse:{json:(body,options)=>new Response(JSON.stringify(body),options)},after:callback=>callbacks.push(callback)}
  if(name==='@/lib/db')return {pool}
  if(name==='@/lib/account-automation')return {accountPausedMessage:'Account paused.'}
  if(name==='@/lib/admin-session')return {getWorkspaceSession:async()=>({organization:{id:'org',role:'ADMIN'},user:{id:'user'}})}
  if(name==='@/lib/automatic-prospecting')return {processProspectDiscovery:async scope=>runs.push(scope)}
  throw Error(name)
})
const request=(body,origin='https://dara.test')=>new Request('https://dara.test/api/admin/prospecting/automation',{method:'POST',headers:{origin},body:JSON.stringify(body)})
;(async()=>{
  assert.equal((await route.POST(request({action:'run'},'https://elsewhere.test'))).status,403)
  state={enabled:false};assert.equal((await route.POST(request({action:'run'}))).status,409)
  state={enabled:true,due:false,running:false};assert.equal((await route.POST(request({action:'run'}))).status,409)
  state={enabled:true,due:true,limited:true};assert.equal((await route.POST(request({action:'run'}))).status,409)
  assert.equal(callbacks.length,0)
  state={enabled:true,due:true,running:true};assert.equal((await route.POST(request({action:'run'}))).status,200)
  assert.equal(callbacks.length,0)
  state={enabled:true,due:true,running:false,limited:false}
  assert.equal((await route.POST(request({action:'run'}))).status,202)
  await callbacks.pop()()
  assert.equal(runs[0].organizationId,'org');assert.equal(runs[0].authUserId,'user')
  assert.equal((await route.POST(request({enabled:true,locations:['Nigeria'],dailyTarget:50}))).status,200)
  assert.equal(callbacks.length,1)
  callbacks=[]
  assert.equal((await route.POST(request({action:'pause',locations:[]}))).status,200)
  assert.equal(callbacks.length,0)
  assert.ok(queries.some(q=>q.sql.includes('"enabled"=false')&&q.args[0]==='org'&&q.args[1]==='user'))

  let errorCode='expired_secret_key',httpStatus=401
  const research=compile('lib/prospect-research.ts',name=>{
    if(name==='next/server')return {NextResponse:{json:(body,options)=>new Response(JSON.stringify(body),options)}}
    if(name==='@/lib/db')return {pool}
    if(name==='@/lib/account-automation')return {emailLeadAccountEligible:()=> 'TRUE'}
    if(name==='@/lib/business-search-output')return {BusinessSearchOutputError:class extends Error{}}
    return {}
  },{fetch:async()=>({ok:false,status:httpStatus,headers:new Headers(),json:async()=>({error:{code:errorCode}})})})
  const body={location:'Nigeria',categoryId:'category'},scope={organizationId:'org',role:'STAFF',industryIds:['industry']}
  let response=await research.researchProspects(body,scope)
  assert.equal((await response.json()).code,'SEARCH_API_KEY_EXPIRED')
  errorCode='insufficient_quota';httpStatus=429
  response=await research.researchProspects(body,scope)
  assert.equal((await response.json()).code,'SEARCH_QUOTA_EXCEEDED')
  let cronCallback,discoveryCalls=0,emailCalls=0
  const cron=compile('app/api/cron/email-outreach/route.ts',name=>{
    if(name==='node:crypto')return require(name)
    if(name==='@/lib/db')return {pool}
    if(name==='@/lib/account-automation')return {emailLeadAccountEligible:()=> 'TRUE'}
    if(name==='next/server')return {NextResponse:{json:(body,options)=>new Response(JSON.stringify(body),options)},after:callback=>{cronCallback=callback}}
    if(name==='@/lib/email-outreach')return {processEmailQueue:async()=>{emailCalls++;throw Error('SMTP fixture failure')}}
    if(name==='@/lib/automatic-prospecting')return {processProspectDiscovery:async()=>{discoveryCalls++}}
    throw Error(name)
  },{process:{env:{CRON_SECRET:'offline-cron-test'}},Buffer})
  assert.equal((await cron.GET(new Request('https://dara.test/api/cron/email-outreach'))).status,401)
  assert.equal(cronCallback,undefined)
  const cronRequest=check=>new Request(`https://dara.test/api/cron/email-outreach${check?'?check=1':''}`,{headers:{authorization:'Bearer offline-cron-test'}})
  assert.equal((await cron.GET(cronRequest(true))).status,200)
  assert.equal(cronCallback,undefined)
  assert.equal((await cron.GET(cronRequest(false))).status,202)
  assert.equal(emailCalls,0)
  await cronCallback()
  assert.equal(emailCalls,1);assert.equal(discoveryCalls,1)
  cronCallback=undefined;cronWork={email:false,discovery:false}
  assert.equal((await cron.GET(cronRequest(false))).status,200)
  assert.equal(cronCallback,undefined)
  console.log('Passed: immediate start, user/workspace scope, due/lease/budget checks, pause, origin validation and actionable credential errors.')
})().catch(error=>{console.error(error);process.exitCode=1})
