'use strict';
const $ = id => document.getElementById(id);
let generation = 0;
let expiryTimer;
let token=null; let deadline=0;
function reset(message = 'Sign in with your authorised Google account.') {
  generation++; clearTimeout(expiryTimer); token=null; deadline=0; $('dashboard').hidden=true; $('metrics').replaceChildren(); $('session').textContent=''; $('sessionInfo').textContent=''; $('updated').textContent=''; $('warning').textContent=''; $('refresh').disabled=false;
  $('heading').textContent = 'Welcome back'; $('message').textContent = message;
  $('account').hidden = true; $('role').textContent = ''; $('googleButton').hidden = false;
  $('retry').hidden = true;
}
async function credential(response) {
  const current = ++generation;
  token=null; $('dashboard').hidden=true;
  $('googleButton').hidden = true; $('retry').hidden = true;
  $('message').textContent = 'Checking committee access…';
  try {
    const endpoint = new URL(CONFIG.endpoint);
    if (endpoint.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(endpoint.pathname) || endpoint.search || endpoint.hash) throw new Error('configuration');
    const res = await fetch(endpoint.href, {method:'POST', credentials:'omit', cache:'no-store', redirect:'follow', headers:{'Content-Type':'text/plain;charset=UTF-8'}, body:JSON.stringify({action:'login',code:response.code}), signal:AbortSignal.timeout(20000)});
    if (!res.ok) throw new Error('network');
    const result = await res.json();
    if (current !== generation) return;
    if (result.ok !== true || !['Owner','Admin'].includes(result.role) || !Number.isFinite(result.expiresAt) || result.expiresAt <= Date.now()) {
      reset(result.code==='SETUP_REQUIRED'?'Backend secret not configured.':result.code==='CODE_EXCHANGE_FAILED'?'Google code exchange failed. Check OAuth configuration.':'Access denied or unavailable. Contact the club owner if needed.'); return;
    }
    $('heading').textContent = 'Access granted'; $('message').textContent = 'Google identity and test access verified.';
    $('role').textContent = 'Access level: ' + result.role; $('account').hidden = false;
    if(typeof result.session!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(result.session)){reset('Invalid session.');return;} token=result.session; deadline=result.expiresAt; $('refresh').hidden=result.role!=='Owner';
    expiryTimer = setTimeout(() => reset('Test session expired. Please sign in again.'), Math.min(result.expiresAt-Date.now(), 15*60*1000));
    if(result.role==='Owner') await refreshDashboard();
  } catch (_) {
    if (current !== generation) return;
    reset('Unable to verify access. Check the UAT endpoint and browser connection.');
  } finally { response = null; }
}
function init() {
  reset();
  if (!CONFIG.endpoint) { $('message').textContent = 'Setup required: configure the UAT endpoint in config.js.'; return; }
  if (!window.google?.accounts?.oauth2) { $('message').textContent = 'Google Sign-In unavailable. Try again online.'; $('retry').hidden=false; return; }
  const client=google.accounts.oauth2.initCodeClient({client_id:CONFIG.clientId,scope:'openid email profile',ux_mode:'popup',select_account:true,callback:credential,error_callback:()=>reset('Google sign-in cancelled or unavailable.')});
  const button=document.createElement('button');button.textContent='Continue with Google';button.onclick=()=>client.requestCode();$('googleButton').replaceChildren(button);
}
$('logout').addEventListener('click',async()=>{const session=token;reset('Signed out of Shuttle Up.');if(session)try{await fetch(CONFIG.endpoint,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'logout',session}),signal:AbortSignal.timeout(15000)});}catch(_){$('message').textContent='Signed out locally. Server session expires within 15 minutes.';}});
$('retry').addEventListener('click',()=>location.reload());
const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=init;script.onerror=()=>{$('message').textContent='Google Sign-In could not load.';$('retry').hidden=false;};document.head.append(script);
// Remove old V0.1 service worker if this origin/path previously hosted it.
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.filter(r=>r.scope===new URL('./',location.href).href).map(r=>r.unregister()))).catch(()=>{});

async function refreshDashboard(){
  if(!token||Date.now()>=deadline){reset('Session expired. Please sign in again.');return;}
  const current=generation; $('refresh').disabled=true; $('dashboard').hidden=true; $('metrics').replaceChildren();
  $('message').textContent='Reading UAT dashboard…';
  try{
    const res=await fetch(CONFIG.endpoint,{method:'POST',credentials:'omit',cache:'no-store',redirect:'follow',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'dashboard',session:token}),signal:AbortSignal.timeout(25000)});
    if(!res.ok)throw Error('network'); const r=await res.json();
    if(current!==generation)return;
    if(Date.now()>=deadline){reset('Session expired. Please sign in again.');return;}
    if(r.ok!==true){if(r.code==='UAT_DATA_UNAVAILABLE'){$('message').textContent='UAT data unavailable. Check backend deployment, Sheets permissions and headers.';return;}reset('Access denied or unavailable. Sign in again.');return;}
    if(r.role!=='Owner'||r.dashboard?.version!=='0.4A')throw Error('version');
    const d=r.dashboard,s=d.session,c=d.count;
    $('session').textContent=s.id||'No session loaded'; $('sessionInfo').textContent=[s.status,s.date,[s.start,s.end].filter(Boolean).join(' – '),s.venue].filter(Boolean).join(' · ');
    const money=d.fees===null?'Review needed':new Intl.NumberFormat('en-MY',{style:'currency',currency:'MYR'}).format(d.fees);
    const entries=[['Confirmed',c.confirmed+' / '+(s.playerLimit??'—')],['Waiting',c.waiting+' / '+(s.waitingLimit??'—')],['Removed',c.removed],['Verified eligible fees',money],['Paid (all statuses)',c.paid],['Unpaid',c.unpaid],['Waived',c.waived],['Payment pending',c.paymentPending],['Present',c.present],['No-show',c.noShow],['Attendance pending (confirmed)',c.attendancePending],['Paid cancellations',c.paidRemoved]];
    for(const [label,value] of entries){const el=document.createElement('div');el.className='metric';const l=document.createElement('span');l.textContent=label;const v=document.createElement('strong');v.textContent=String(value);el.append(l,v);$('metrics').append(el);}
    $('updated').textContent='Last read: '+new Date(d.asOf).toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur'})+' MYT';
    $('warning').textContent=(c.review||c.feeIssues)?'Review required: '+c.review+' record issues; '+c.feeIssues+' invalid fee amounts. Totals are provisional.':'Fees include confirmed paid players and paid removed no-shows. Not a final Tracker reconciliation.';
    $('dashboard').hidden=false; $('message').textContent='Google identity and owner access verified.';
  }catch(_){if(current===generation)$('message').textContent='Dashboard unavailable. Confirm the V0.4A backend is deployed, then retry.';}
  finally{if(current===generation)$('refresh').disabled=false;}
}
$('refresh').addEventListener('click',refreshDashboard);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token&&Date.now()>=deadline)reset('Session expired. Please sign in again.');});
