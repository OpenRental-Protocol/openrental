let n=0;for(const pk of PK){providerKey=pk;for(let i=0;i<CASES.length;i++){caseIdx=i;rebuild();for(idx=0;idx<steps.length;idx++){const st=steps[idx];if(!st.t||!st.chip||st.explain===undefined||!st.m)throw new Error(CASES[i].id+" "+pk+" "+idx);render();n++}}}
let eo=0;for(const pk of PK){epProv=pk;for(const e of EP){epKey=e.k;const made=e.make(epFor(pk).b,PROVIDERS[pk]);if(!made.req||!made.req.line)throw new Error("req "+e.k);for(let o=0;o<made.outs.length;o++){epOut=o;const out=made.outs[o];if(!out.label||!out.res||!out.res.line)throw new Error("out "+e.k+" "+o);renderEp();eo++}}}
const codes=MSGS.map(r=>r[0]).concat(ERRS.map(r=>r[1]));const miss=codes.filter(c=>!errExample(c));if(miss.length)throw new Error("no example: "+miss);
for(const f of FAQ)for(const s of f[3]){if(s[0]==="case"&&!CASES.find(c=>c.id===s[1]))throw new Error("faq case "+s[1]);if(s[0]==="ep"){const e=EP.find(x=>x.k===s[1]);if(!e)throw new Error("faq ep "+s[1]);if(s[2]){const outs=e.make(epFor("example").b,PROVIDERS.example).outs;if(!outs.find(o=>o.code===s[2]))throw new Error("faq code "+s.join(","))}}}
faqQ="webhook";renderFaq();
if(globalThis.VERBOSE)console.log("cases",CASES.length,"steps",n,"endpoints",EP.length,"outcomes",eo,"faq",FAQ.length,"error codes",codes.length);



const actR=negotiate(PROVIDERS.siteB.caps,AG_ALL.concat([ZX,NX]));const ib=inquiryBody(PROVIDERS.siteB,actR);if(!ib.move||ib.site_a_lead||ib.example_renter_profile)throw new Error("siteB inquiry extensions "+JSON.stringify(ib));if(!sessionBody(PROVIDERS.siteB,actR).move)throw new Error("listings session move");
const actZ=negotiate(PROVIDERS.siteA.caps,AG_ALL.concat([ZX,NX]));const tz=tourBody(PROVIDERS.siteA,actZ);if(tz.financials||!tz.move||!tz.site_a_lead||!tz.site_a_lead.income||tz.example_renter_profile)throw new Error("siteA tour");
if(onRes(actR,EXT.conversation,CAP.inq))throw new Error("siteB conv");
providerKey="siteB";caseIdx=CASES.findIndex(c=>c.id==="h-answer");rebuild();if(!JSON.stringify(steps[2].res.json).includes("cve_01"))throw new Error("fallback");
providerKey="example";caseIdx=CASES.findIndex(c=>c.id==="h-tour-apply");rebuild();if(!steps[3].res.json.tour_request_id)throw new Error("tour prefill");
const rp=profileOf(PROVIDERS.siteB);if(JSON.stringify(rp.ucp.capabilities[EXT.move][0].extends)!==JSON.stringify(EXTENDS[EXT.move]))throw new Error("siteB move extends");


const sb=sessionBody(PROVIDERS.example,negotiate(PROVIDERS.example.caps,AG_ALL.concat([ZX])));if(sb.financials.credit_score_range.band!=="good"||"min" in sb.financials.credit_score_range)throw new Error("band");
function collectExamples(){
  const out=[];
  const add=(where,st)=>{if(!st||!st.req)return;out.push({where,req:st.req.line,reqJson:st.req.json===undefined?null:JSON.parse(JSON.stringify(st.req.json)),res:st.res&&st.res.line,resJson:st.res&&st.res.json!=null?JSON.parse(JSON.stringify(st.res.json)):null})};
  for(const pk of PK){providerKey=pk;for(let i=0;i<CASES.length;i++){caseIdx=i;rebuild();steps.forEach((st,j)=>add(pk+" case "+CASES[i].id+" step "+(j+1)+" ("+st.t+")",st))}}
  for(const pk of PK){for(const e of EP){const made=e.make(epFor(pk).b,PROVIDERS[pk]);made.outs.forEach(o=>add(pk+" endpoint "+e.k+" → "+o.label,{req:made.req,res:o.res}))}}
  return out;
}
