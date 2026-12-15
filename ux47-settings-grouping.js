/* UX47: group existing settings panels without removing functions or data.
   Keep security, photo-free patient backup (PTB01/PTB02), and drug backup (RX047) visible.
   Move old .mswdb full/photo backup, legacy checks, and dangerous maintenance
   controls into a collapsed section without changing any action handler.
   Run AFTER the existing renderSettings wrappers have built and bound the UI.
   Existing panel elements and event handlers are moved, never cloned or rewritten. */
(function () {
  'use strict';
  if (typeof renderSettings !== 'function') return;
  const originalRenderSettings = renderSettings;
  const legacyHeadings = new Set([
    'データ移行',
    '全件入れ替え（危険：現在の記録を全消去）',
    '退院患者の保存',
    '必要時のみ：手動バックアップ',
    '配信・端末の診断（導入候補）',
    'ソフト本体の復旧（患者データとは別）',
    '初期化'
  ]);
  const headingOf = panel => panel.querySelector(':scope > h3')?.textContent?.trim() || '';
  function organizeSettings() {
    const main = document.getElementById('main');
    if (!main || document.getElementById('ux47SettingsPrimary')) return;
    const panels = Array.from(main.children).filter(el => el.classList.contains('panel'));
    if (panels.length < 8 || !document.getElementById('backup') || !document.getElementById('autolock')) return;
    const security = panels.find(p => headingOf(p) === 'セキュリティ');
    const manualBackup = panels.find(p => headingOf(p) === '必要時のみ：手動バックアップ');
    if (!security || !manualBackup) return;
    const maintenancePanels = panels.filter(p => legacyHeadings.has(headingOf(p)));
    if (maintenancePanels.length !== legacyHeadings.size) return;
    const versionPanel = panels.find(p => !headingOf(p) && /MSW-DB/.test(p.textContent || ''));
    const primary = document.createElement('section');
    primary.id = 'ux47SettingsPrimary';
    primary.className = 'ux47-settings-primary';
    const title = document.createElement('h2');
    title.className = 'ux47-settings-title';
    title.textContent = '日常設定・バックアップ';
    primary.append(title);
    const maintenance = document.createElement('details');
    maintenance.id = 'ux47SettingsMaintenance';
    maintenance.className = 'ux47-settings-maintenance';
    const summary = document.createElement('summary');
    summary.textContent = '詳細・保守（写真付きバックアップ・CSV・診断・初期化）';
    maintenance.append(summary);
    for (const p of maintenancePanels) maintenance.append(p);
    // Photo-free patient and drug backup remain visible. Existing handlers stay attached.
    const visible = panels.filter(p => !maintenancePanels.includes(p) && p !== versionPanel);
    const rank = panel => {
      if (panel === security) return 0;
      if (panel.id === 'ptb01Panel') return 1;
      if (panel.id === 'ptb02Panel') return 2;
      if (panel.id === 'rx047Panel') return 3;
      if (headingOf(panel) === '端末保存') return 4;
      return 5;
    };
    visible.sort((a, b) => rank(a) - rank(b));
    visible.forEach(p => primary.append(p));
    main.append(primary, maintenance);
    if (versionPanel) main.append(versionPanel);
  }
  renderSettings = async function (...args) {
    const result = await originalRenderSettings.apply(this, args);
    if (screen !== 'settings') return result;
    try { organizeSettings(); } catch (err) {
      // Presentation only. Fail open to the original, fully functional UI.
      console.warn('UX47 settings grouping skipped:', err);
    }
    return result;
  };
})();
