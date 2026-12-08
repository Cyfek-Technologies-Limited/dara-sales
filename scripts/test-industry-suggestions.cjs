// Offline regression: no real provider requests or database writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript')
const industries=[{id:'saved',name:'Manufacturing'}],history=[],categories=[],calls=[]
const query=async(sql,args=[])=>{
  calls.push({sql,args})
  if(sql.startsWith('SELECT "automationPaused"'))return {rows:[{automationPaused:false}]}
  if(sql.includes('SELECT o."id"'))return {rows:[{id:'org'}]}
  if(sql.includes('UNION SELECT "name" FROM "IndustrySuggestionHistory"'))return {rows:[...industries,...history]}
  if(sql.startsWith('SELECT "id","name" FROM "Industry"'))return {rows:[...industries]}
  if(sql.startsWith('INSERT INTO "IndustrySuggestionHistory"'))history.push({name:args[2]})
  if(sql.startsWith('INSERT INTO "Industry"'))industries.push({id:args[0],name:args[2]})
  if(sql.startsWith('INSERT INTO "IndustryCategory"'))categories.push({id:args[0],industryId:args[1],name:args[2]})
  if(sql.startsWith('SELECT "id","name" FROM "IndustryCategory"'))return {rows:categories.filter(c=>c.industryId===args[0])}
  return {rows:[]}
}
const pool={query,connect:async()=>({query,release(){}})}
const cache={}
let providerNames=[],providerRequests=[]
function load(file){
  if(cache[file])return cache[file]
  const mod={exports:{}}
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  const imports=name=>{
    if(name==='@/lib/db')return {pool}
    if(name==='@/lib/auth')return {auth:{api:{getSession:async()=>({user:{id:'user'}})}}}
    if(name==='next/headers')return {headers:async()=>({})}
    if(name==='next/server')return {NextResponse:{json:(body,options)=>new Response(JSON.stringify(body),options)}}
    if(name.startsWith('@/'))return load(name.replace('@/','')+'.ts')
    throw Error(name)
  }
  vm.runInNewContext(source,{module:mod,exports:mod.exports,require:imports,Response,URL,crypto:require('node:crypto').webcrypto,AbortSignal,console,process:{env:{OPENAI_API_KEY:'offline-test'}},fetch:async(url,options)=>{
    providerRequests.push(JSON.parse(options.body))
    return {ok:true,headers:new Headers(),json:async()=>({status:'completed',output_text:JSON.stringify({industries:providerNames.map(name=>({name,reason:'Relevant customer sector.',subcategories:['One','Two','Three','Four','Five','Six']}))})})}
  }})
  return cache[file]=mod.exports
}
;(async()=>{
  const route=load('app/api/admin/prospecting/suggest/route.ts')
  const request=()=>new Request('https://dara.test/api/admin/prospecting/suggest',{method:'POST',body:JSON.stringify({offering:'Air compressors',location:'Lagos'})})
  providerNames=['Manufacturing','Healthcare & Pharma','Healthcare and Pharma']
  let response=await route.POST(request());assert.equal(response.status,200)
  assert.deepEqual((await response.json()).industries.map(i=>i.name),['Healthcare & Pharma'])
  providerNames=['Healthcare and Pharma','Construction']
  response=await route.POST(request());assert.equal(response.status,200)
  assert.deepEqual((await response.json()).industries.map(i=>i.name),['Construction'])
  assert.ok(providerRequests[1].input.some(i=>i.content.includes('Healthcare & Pharma')))
  providerNames=['Manufacturing','Construction']
  response=await route.POST(request());assert.equal(response.status,200)
  assert.deepEqual((await response.json()).industries,[])
  const service=load('lib/industry-suggestions.ts')
  const saved=await service.saveIndustrySuggestions('org',[
    {name:' manufacturing ',subcategories:['A','B','C','D','E','F']},
    {name:'Oil & Gas',subcategories:['A','B','C','D','E','F']},
    {name:'Oil and gas',subcategories:['G','H','I','J','K','L']},
  ])
  assert.deepEqual(Array.from(saved,i=>i.alreadySaved),[true,false,true])
  assert.equal(industries.length,2)
  assert.equal(categories.length,6)
  assert.ok(calls.some(c=>c.sql.includes('FROM "Organization"')&&c.sql.includes('FOR UPDATE')&&c.args[0]==='org'))
  console.log('Passed: new suggestions, persistent history, repeated-result filtering, empty fresh results, normalized bulk deduplication and category preservation.')
})().catch(error=>{console.error(error);process.exitCode=1})
