/* MVP01 clinical release candidate: offline shell. Patient data is never stored in the service worker cache.
 * This worker caches only the exact immutable list of release assets below.
 * Release only after validation of isolated origin and clinical operations.
 */
'use strict';
const CACHE_PREFIX='msw-mvp01-clinical-rc-';
const CACHE=CACHE_PREFIX+'20261222-ux55-journal-discharge-fix01';
const ASSETS=[
  './ux55-journal-discharge-search.js?v=ux55-20261222-fix01',
  './ux55-journal-discharge-search.css?v=ux55-20261222-fix01',
  './', './index.html',
  './pwa-updater.js?v=mvp01-sec13-20261027-journal-print-jp01',
  './styles.css?v=jp01-rx046-kana01-20261029',
  './ux45-topbar-single-row.css?v=ux45-topbar-hide-version-20261215-v2',
  './ux47-settings-grouping.css?v=ux47-settings-20261215-v1',
  './ux48-doctor-search.css?v=ux48-20261216-v1',
  './ux47-settings-grouping.js?v=ux47-settings-20261215-v1',
  './app.js?v=ux53-master-kana-fix-20261218-v1',
  './rx035-addon.js?v=jp01-rx046-20261028',
  './rx036-master-editor.js?v=ux53-master-kana-fix-20261218-v1',
  './rx037-structured-editor.js?v=jp01-rx046-20261028',
  './rx038-multiple-originals.js?v=jp01-rx046-20261028',
  './rx039-layout.js?v=jp01-rx046-20261028',
  './rx042-five-line-list.js?v=ux53-master-kana-fix-20261218-v1',
  './rx043-compact-editor.js?v=jp01-rx046-20261028',
  './rx048-master-clean-layout.js?v=rx048-compact-20261118-v1',
  './rx049-category-filter.js?v=ux53-master-kana-fix-20261218-v1',
  './rx045-patient-brand-search.js?v=ux53-kana-20261218-v2',
  './rx046-strength-sort.js?v=jp01-rx046-20261028',
  './rx047-drug-master-backup.js?v=rx047-litev01-20261031',
  './ux05-drug-review-progress.js?v=ux53-master-kana-fix-20261218-v1',
  './kana02-core.js?v=kana03-20261031-coverage1',
  './kana02-addon.js?v=kana02-20261031-anon-diagnostic1',
  './kana05-new-patient-ime.js?v=kana05-new-ime-dev-20261102',
  './ptb01-patient-text-backup.js?v=ptb01-dev1-20261102',
  './ptb02-backup-inspector.js?v=ptb02-verify-v1-20261102',
  './ux01-scroll-return.js?v=ux48-20261216-v1',
  './ux02-journal-discharge.js?v=ux02-journal-discharge-20261104-v1',
  './ux03-journal-patient-view.js?v=ux03-journal-patient-view-20261104-v1',
  './ux07-morning-print-fourup.js?v=ux07-fourup-20261105-v1',
  './ux08-bed-search-return.js?v=ux48-20261216-v1',
  './ux10-fixed-tray-drag.js?v=ux11-longpress-20261111-v1',
  './ux18-ux10-move-bridge.js?v=ux18-20261119-v1',
  './ux12-tray-visibility.js?v=ux48-20261216-v1',
  './ux18-patient-search-destination.js?v=ux48-20261216-v1',
  './ux14-journal-scan-hide.js?v=ux14-20261113-v1',
  './ux15-discharge-doctor.js?v=ux15-20261118-v1',
  './ux16-journal-entry-scroll.js?v=ux16-20261118-v1',
  './ux19-dose-schedule.js?v=ux19-doses-20261120-v1',
  './ux17-patient-med-layout.js?v=ux17-20261118-v1',
  './ux17-medication-compact-list.js?v=ux19-quantity-20261120-v1',
  './ux17-existing-medication-edit.js?v=ux19-edit-20261120-v1',
  './ux17-generic-choices.js?v=ux53-kana-20261218-v2',
  './ux17-selection-wizard.js?v=ux53-20261218-v1',
  './ux17-prescription-print.js?v=ux19-print-20261120-v1',
  './ux20-inline-print-return.js?v=ux20-morning-print-cssfix-20261120-v3',
  './ux20-native-share-prescription.js?v=ux20-native-share-20261120-v1',
  './ux20-direct-airprint-primary.js?v=ux20-direct-primary-20261120-v1',
  './ux24-santherese-history.js?v=ux48-20261216-v1',
  './ux24-santherese-history.css?v=ux34-fix01-20261204-v2',
  './ux21-screen-viewport.css?v=ux21-20261121-v1',
  './ux21-orientation-guard.js?v=ux21-20261121-v1',
  './ux17-hide-reference-panel.css?v=ux17-20261118-v1',
  './ux10-fixed-tray-drag.css?v=ux11-longpress-20261111-v1',
  './ux27-integration.css?v=ux39-ux33-layout-fix03-20261209-v1',
  './ux27-host.js?v=ux37-edit-20261207-v1',
  './ux54-round-date.js?v=ux54-20261222-v1',
  './ux27-integration.js?v=ux54-20261222-v1',
  './ux28-bed-arrows.css?v=ux28-arrows-20261128-v2',
  './ux28-bed-arrows.js?v=ux28-arrows-20261128-v2',
  './ux29-rehab.css?v=ux31-memo-pair-20261130-v2',
  './ux49-conference.css?v=ux52-20261217-v1',
  './ux50-patient-header.css?v=ux50-20261216-v1',
  './ux51-docs-visibility.css?v=ux51-fix06-20261216-v7',
  './ux29-rehab.js?v=ux52-fix01-20261217-v1',
  './ux49-conference.js?v=ux52-fix01-20261217-v1',
  './ux50-patient-header.js?v=ux50-20261216-v1',
  './ux51-docs-visibility.js?v=ux51-fix07-20261216-v8',
  './ux30-round.css?v=ux30-right-edge-20261130-v2',
  './ux30-round.js?v=ux30-first-preview-20261130-v3',
  './ux35-reminder-button-colors.js?v=ux35-20261204-v1',
  './ux36-patient-list-controls.css?v=ux36-fix03-20261204-v4',
  './ux36-patient-list-controls.js?v=ux36-fix04-20261204-v5',
  './ux37-round-note-a4.css?v=ux37-fix01-20261207-v3',
  './ux43-round-daily-compact.css?v=ux43-fix02-narrow-name-20261214-v3',
  './ux42-latest-note-edit.css?v=ux42-inline-edit-20261214-v2',
  './ux37-round-note-a4.js?v=ux54-20261222-v1',
  './ux43-round-daily-compact.js?v=ux54-20261222-v1',
  './ux42-latest-note-edit.js?v=ux54-20261222-v1',
  './ux38-patient-completeness.css?v=ux38-20261208-v1',
  './ux41-basic-input-stability.css?v=ux41-fix07-diagnosis-13px-only-20261210-v1',
  './ux41-fix12-lock-diagnosis-row.css?v=ux41-fix12-20261210-v1',
  './ux41-fix13-three-field-font13.css?v=ux41-fix15-combined-20261211-v3',
  './ux41-fix16-diagnosis-row-stability.css?v=ux41-fix16-20261211-v1',
  './ux38-patient-completeness.js?v=ux38-20261208-v1',
  './ux35-reminder-button-colors.css?v=ux35-20261204-v1',
  './ux32-unplaced-tray-display.js?v=ux40-unplaced-purple-20261209-v1',
  './ux32-unplaced-tray-display.css?v=ux40-unplaced-purple-20261209-v1',
  './ux33-round-layout.css?v=ux33-round-layout-20261202-v1',
  './ux33-round-layout.js?v=ux33-round-layout-20261202-v1',
  './ux33-fix01-compact-genogram.css?v=ux33-fix01-20261202-v1',
  './ux33-fix02-full-name.css?v=ux33-fix08-20261202-kana-one-row',
  './ux33-fix03-personal-genogram.css?v=ux33-fix03-20261202-v1',
  './ux33-fix05-toprow-previous-memo.css?v=ux33-fix05-20261202-v1',
  './ux33-fix06-care-beside-genogram.css?v=ux33-fix06-20261202-v1',
  './ux33-fix07-care-one-line-remarks-fill.css?v=ux33-fix07-20261202-v1',
  './ux33-fix01-compact-genogram.js?v=ux33-fix01-20261202-v1',
  './ux33-fix02-full-name.js?v=ux33-fix02-20261202-v1',
  './ux33-fix03-personal-genogram.js?v=ux33-fix03-20261202-v1',
  './ux33-fix04-doctor-diagnosis-top.js?v=ux33-fix04-20261202-v1',
  './ux33-fix05-toprow-previous-memo.js?v=ux33-fix05-20261202-v1',
  './ux33-fix06-care-beside-genogram.js?v=ux33-fix06-20261202-v1',
  './ux33-fix07-care-one-line-remarks-fill.js?v=ux51-fix03-20261216-v4',
  './rx050-master-link.js?v=ux53-master-kana-fix-20261218-v1',
  './ux53-med-search-layout.css?v=ux53-20261218-v1',
  './ux53-med-search-layout.js?v=ux53-20261218-v2',
  './ux54-round-date.css?v=ux54-20261222-v1',
  './manifest.webmanifest', './icon.svg', './icon-apple.svg',
  './icon-192.png', './icon-512.png'
];
const CACHEABLE=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
const INDEX=new URL('./index.html',self.registration.scope).href;
const ROOT=new URL('./',self.registration.scope).href;
self.addEventListener('message',e=>{
  if(e.data?.type==='SKIP_WAITING')self.skipWaiting();
});
self.addEventListener('install',e=>e.waitUntil(
  caches.open(CACHE).then(c=>c.addAll(ASSETS))
));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(
    keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k))
  )).then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  // No routes except app entry points; never handle or cache user files,
  // JSON endpoints, unexpected queries, or other same-origin resources.
  if(!CACHEABLE.has(url.href))return;
  if(e.request.mode==='navigate'&&url.href!==INDEX&&url.href!==ROOT)return;
  e.respondWith(fetch(e.request,{cache:'no-store',redirect:'error'}).then(r=>{
    if(!r.ok||r.type!=='basic'||r.redirected||new URL(r.url).origin!==self.location.origin){
      throw new Error('Unexpected application response');
    }
    const copy=r.clone();
    e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{}));
    return r;
  }).catch(async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(e.request);
    if(cached)return cached;
    if(e.request.mode==='navigate')return (await cache.match(INDEX))||Response.error();
    return Response.error();
  }));
});
