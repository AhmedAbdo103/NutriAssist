const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('correct-source.html','utf8');
function extract(a,b){const s=html.indexOf(a),e=html.indexOf(b,s);assert(s>=0&&e>s,'Missing function '+a);return html.slice(s,e);}
const dailySource=extract('async function scheduleNasaqDailyNotifications(force=false)','async function scheduleNasaqExpiryNotifications');
const expirySource=extract('async function scheduleNasaqExpiryNotifications','function acknowledgeNasaqExpiryReminder');
async function dailyRecovery(){
 const state={scheduled:[],cancelled:[],pending:[],stored:{}};
 const plugin={async checkPermissions(){return{display:'granted'}},async requestPermissions(){return{display:'granted'}},async createChannel(){},async getPending(){return{notifications:state.pending}},async schedule({notifications}){state.scheduled.push(...notifications);const m=new Map(state.pending.map(x=>[x.id,x]));notifications.forEach(x=>m.set(x.id,x));state.pending=[...m.values()]},async cancel({notifications}){state.cancelled.push(...notifications);const ids=new Set(notifications.map(x=>x.id));state.pending=state.pending.filter(x=>!ids.has(x.id))}};
 const ctx={window:{Capacitor:{Plugins:{LocalNotifications:plugin}}},userProfile:{name:'اختبار'},localStorage:{getItem(k){return state.stored[k]||null},setItem(k,v){state.stored[k]=v}},prepareNasaqNotificationChannel:async()=>null,getNasaqLocalDayKey(d){return[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},getHijriReferenceDate(d){return d},console};
 vm.runInNewContext(dailySource+'\nthis.run=scheduleNasaqDailyNotifications',ctx);
 state.stored.nasaq_daily_notifications_scheduled_on=ctx.getNasaqLocalDayKey(new Date());
 await ctx.run();
 assert(state.scheduled.length>0,'Old marker prevented recovery');
 assert(state.scheduled.some(x=>x.title==='صباح الخير من نَسَق'),'Morning reminder missing');
 assert(state.scheduled.some(x=>x.title==='مساء الخير من نَسَق'),'Evening reminder missing');
 const count=state.scheduled.length;ctx.window.__nasaqLastDailyNotificationAuditAt=0;await ctx.run(true);
 assert.strictEqual(state.scheduled.length,count,'Duplicate scheduling');
 const missing=state.pending[0].id;state.pending=state.pending.filter(x=>x.id!==missing);ctx.window.__nasaqLastDailyNotificationAuditAt=0;await ctx.run(true);
 assert.strictEqual(state.scheduled.length,count+1,'Missing reminder not restored');
 assert.strictEqual(state.scheduled.at(-1).id,missing,'Wrong missing reminder restored');
}
async function subscriptionPermissionSafety(){
 let cancels=0,schedules=0,permissionRequests=0;
 const plugin={async checkPermissions(){return{display:'denied'}},async requestPermissions(){permissionRequests++;return{display:'denied'}},async createChannel(){},async getPending(){return{notifications:[]}},async cancel(){cancels++},async schedule(){schedules++}};
 const ctx={window:{Capacitor:{Plugins:{LocalNotifications:plugin}}},Date,Math,console,prepareNasaqNotificationChannel:async()=>null,showToast(){}};
 vm.runInNewContext(expirySource+'\nthis.run=scheduleNasaqExpiryNotifications',ctx);
 await ctx.run({expiresAt:Date.now()+10*86400000},{licenseId:'sub-test'});
 assert.strictEqual(cancels,0,'Existing subscription notifications cancelled before permission');
 assert.strictEqual(schedules,0,'Subscription notification scheduled without permission');
 assert.strictEqual(permissionRequests,1,'Permission should be requested once when reminders are due');
 await ctx.run({expiresAt:Date.now()+86400000},{licenseId:'sub-test'});
 assert.strictEqual(permissionRequests,1,'No permission prompt should occur when no future reminder is due');
}
(async()=>{await dailyRecovery();await subscriptionPermissionSafety();console.log('Nasaq notification tests passed: marker recovery, duplicate prevention, missing-notification repair, subscription permission safety.')})().catch(e=>{console.error(e);process.exitCode=1});
