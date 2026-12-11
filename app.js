'use strict';
const $ = id => document.getElementById(id);
let generation = 0;
let expiryTimer;
function reset(message = 'Sign in with your authorised Google account.') {
  generation++; clearTimeout(expiryTimer);
  $('heading').textContent = 'Welcome back'; $('message').textContent = message;
  $('account').hidden = true; $('role').textContent = ''; $('googleButton').hidden = false;
  $('retry').hidden = true;
}
async function credential(response) {
  const current = ++generation;
  $('googleButton').hidden = true; $('retry').hidden = true;
  $('message').textContent = 'Checking committee access…';
  try {
    const endpoint = new URL(CONFIG.endpoint);
    if (endpoint.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(endpoint.pathname) || endpoint.search || endpoint.hash) throw new Error('configuration');
    const res = await fetch(endpoint.href, {method:'POST', credentials:'omit', cache:'no-store', redirect:'follow', headers:{'Content-Type':'text/plain;charset=UTF-8'}, body:JSON.stringify({action:'checkAccess',credential:response.credential}), signal:AbortSignal.timeout(20000)});
    if (!res.ok) throw new Error('network');
    const result = await res.json();
    if (current !== generation) return;
    if (result.ok !== true || !['Owner','Admin'].includes(result.role) || !Number.isFinite(result.expiresAt) || result.expiresAt <= Date.now()) {
      reset('Access denied or unavailable. Contact the club owner if needed.'); return;
    }
    $('heading').textContent = 'Access granted'; $('message').textContent = 'Google identity and test access verified.';
    $('role').textContent = 'Access level: ' + result.role; $('account').hidden = false;
    expiryTimer = setTimeout(() => reset('Test session expired. Please sign in again.'), Math.min(result.expiresAt-Date.now(), 15*60*1000));
  } catch (_) {
    if (current !== generation) return;
    reset('Unable to verify access. Check the UAT endpoint and browser connection.');
  } finally { response = null; }
}
function init() {
  reset();
  if (!CONFIG.endpoint) { $('message').textContent = 'Setup required: configure the UAT endpoint in config.js.'; return; }
  if (!window.google?.accounts?.id) { $('message').textContent = 'Google Sign-In unavailable. Try again online.'; $('retry').hidden=false; return; }
  google.accounts.id.initialize({client_id:CONFIG.clientId,callback:credential,auto_select:false,ux_mode:'popup'});
  google.accounts.id.renderButton($('googleButton'),{theme:'outline',size:'large',text:'signin_with',shape:'rectangular'});
}
$('logout').addEventListener('click',()=>{window.google?.accounts?.id?.disableAutoSelect();reset('Signed out of Shuttle Up.');});
$('retry').addEventListener('click',()=>location.reload());
const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=init;script.onerror=()=>{$('message').textContent='Google Sign-In could not load.';$('retry').hidden=false;};document.head.append(script);
// Remove old V0.1 service worker if this origin/path previously hosted it.
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.filter(r=>r.scope===new URL('./',location.href).href).map(r=>r.unregister()))).catch(()=>{});
