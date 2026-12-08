/**
 * Smart Khata Pro - Main Application Controller
 * Coordinates Boot, Navigation, PIN Lock, Home, Transactions, Budgets, Reports, and Modals.
 */
(function (root) {
  'use strict';

  const Engine = root.KhataEngine;
  const DB = root.KhataDB;
  const I18n = root.KhataI18n;
  const Security = root.KhataSecurity;
  const Charts = root.KhataCharts;
  const Backup = root.KhataBackup;
  const More = root.KhataMore;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const app = {
    state: {
      transactions: [],
      accounts: [],
      categories: [],
      budgets: [],
      savings: [],
      debts: [],
      recurring: [],
      settings: Object.assign({}, Engine.DEFAULT_SETTINGS),
      pinSecurity: null,
      autoBackups: [],
      activeTab: 'home',
      activeMoreSub: null,
      selectedMonth: Engine.localIsoDate().slice(0, 7),
      txFilter: { search: '', type: 'all', categoryId: 'all', accountId: 'all', sortBy: 'newest', dateScope: 'month', dateFrom: '', dateTo: '', limit: 100 },
      reportState: { range: 'monthly', refDate: Engine.localIsoDate(), customFrom: Engine.localIsoDate().slice(0, 7) + '-01', customTo: Engine.localIsoDate() }
    },
    pinBuffer: '',
    lastPausedAt: null,
    lastActivityAt: Date.now()
  };

  /* ==================== THEME, LANGUAGE & TOAST ==================== */
  function applyThemeAndLang() {
    const s = app.state.settings;
    const rootEl = document.documentElement;
    rootEl.lang = s.language === 'en' ? 'en' : 'bn';
    if (s.theme === 'light' || s.theme === 'dark') {
      rootEl.setAttribute('data-theme', s.theme);
    } else {
      rootEl.removeAttribute('data-theme');
    }
    document.getElementById('hdrTitle').textContent = I18n.t('appTitle', s.language);
    document.getElementById('hdrSub').textContent = I18n.t('appSubtitle', s.language);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = I18n.t(el.dataset.i18n, s.language);
    });
    const lockBtn = document.getElementById('hdrLockBtn');
    lockBtn.style.display = app.state.pinSecurity ? 'grid' : 'none';
  }

  app.toast = function (msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(app.toastTimer);
    app.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2600);
  };

  app.openModal = function (title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalOverlay').classList.add('open');
  };

  app.closeModal = function () {
    document.getElementById('modalOverlay').classList.remove('open');
  };

  app.confirmAction = function (message, onYes) {
    const lang = app.state.settings.language;
    app.openModal(I18n.t('confirm', lang), `
      <p style="margin:8px 0 16px">${esc(message)}</p>
      <div class="btn-row">
        <button class="btn sec" id="cfNo">${esc(I18n.t('cancel', lang))}</button>
        <button class="btn danger" id="cfYes">${esc(I18n.t('yesProceed', lang))}</button>
      </div>
    `);
    document.getElementById('cfNo').onclick = () => app.closeModal();
    document.getElementById('cfYes').onclick = async () => {
      app.closeModal();
      await onYes();
    };
  };

  app.updateSettings = async function (patch) {
    app.state.settings = Object.assign({}, app.state.settings, patch);
    await DB.setMeta('settings', app.state.settings);
    DB.saveLightweightPrefs(app.state.settings);
    applyThemeAndLang();
    app.renderAll();
  };

  /* ==================== LOCK SCREEN & SECURITY ==================== */
  function renderLockDots() {
    const targetLen = (app.state.pinSecurity && app.state.pinSecurity.length) || 4;
    const dots = [];
    for (let i = 0; i < Math.max(4, targetLen); i++) {
      dots.push(`<i class="${i < app.pinBuffer.length ? 'filled' : ''}"></i>`);
    }
    document.getElementById('lockDots').innerHTML = dots.join('');
    const subBtn = document.getElementById('lockSubmitBtn');
    subBtn.style.display = targetLen > 4 ? 'inline-flex' : 'none';
  }

  function buildLockPad() {
    const nf = app.state.settings.numberFormat;
    const delLbl = app.state.settings.language === 'en' ? 'Del' : 'মুছুন';
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, delLbl, 0, 'OK'];
    document.getElementById('lockPad').innerHTML = keys.map((k) => {
      if (k === 'OK') return `<button class="small-lbl" data-pk="ok">✓</button>`;
      if (k === delLbl) return `<button class="small-lbl" data-pk="del">${delLbl}</button>`;
      return `<button data-pk="${k}">${I18n.formatDigits(k, nf)}</button>`;
    }).join('');

    document.querySelectorAll('#lockPad button').forEach((btn) => {
      btn.onclick = () => handlePinKey(btn.dataset.pk);
    });
  }

  async function tryUnlockWithBuffer() {
    const res = await Security.verifyPin(app.pinBuffer, app.state.pinSecurity);
    if (res.ok) {
      if (res.upgrade) {
        // Silently upgrade legacy khata_v1 Base64 PIN to PBKDF2-SHA256
        const upgraded = await Security.hashPin(app.pinBuffer);
        await DB.setMeta('pinSecurity', upgraded);
        app.state.pinSecurity = upgraded;
      }
      document.getElementById('lockScreen').classList.remove('open');
      app.pinBuffer = '';
      app.lastActivityAt = Date.now();
    } else {
      document.getElementById('lockErr').textContent = I18n.t('pinWrong', app.state.settings.language);
      app.pinBuffer = '';
      setTimeout(renderLockDots, 200);
    }
  }

  function handlePinKey(key) {
    document.getElementById('lockErr').textContent = '';
    const targetLen = (app.state.pinSecurity && app.state.pinSecurity.length) || 4;
    if (key === 'del') {
      app.pinBuffer = app.pinBuffer.slice(0, -1);
      renderLockDots();
      return;
    }
    if (key === 'ok') {
      if (app.pinBuffer.length >= 4) tryUnlockWithBuffer();
      return;
    }
    if (app.pinBuffer.length < 6) {
      app.pinBuffer += key;
      renderLockDots();
      if (app.pinBuffer.length === targetLen) {
        tryUnlockWithBuffer();
      }
    }
  }

  app.showLockScreen = function () {
    if (!app.state.pinSecurity) return;
    const lang = app.state.settings.language;
    app.pinBuffer = '';
    document.getElementById('lockTitle').textContent = I18n.t('lockTitle', lang);
    document.getElementById('lockSub').textContent = I18n.t('lockSub', lang);
    document.getElementById('lockErr').textContent = '';
    buildLockPad();
    renderLockDots();
    const bioBtn = document.getElementById('lockBioBtn');
    const bioReady = app.state.settings.biometricEnabled && Security.isBiometricAvailable();
    bioBtn.style.display = bioReady ? 'inline-flex' : 'none';
    bioBtn.textContent = '🧬 ' + I18n.t('unlockBiometric', lang);
    document.getElementById('lockScreen').classList.add('open');

    if (bioReady) {
      Security.requestBiometricUnlock(I18n.t('appTitle', lang), I18n.t('lockSub', lang)).then((ok) => {
        if (ok) {
          document.getElementById('lockScreen').classList.remove('open');
          app.lastActivityAt = Date.now();
        }
      });
    }
  };

  /* ==================== NAVIGATION ==================== */
  app.switchTab = function (tabId) {
    app.state.activeTab = tabId;
    if (tabId !== 'more') app.state.activeMoreSub = null;
    document.querySelectorAll('.view-pane').forEach((v) => v.classList.toggle('active', v.id === `view-${tabId}`));
    document.querySelectorAll('#bottomNav button').forEach((b) => b.classList.toggle('active', b.dataset.nav === tabId));
    document.getElementById('more-hub').style.display = (tabId === 'more' && !app.state.activeMoreSub) ? 'block' : 'none';
    document.getElementById('more-subview').style.display = (tabId === 'more' && app.state.activeMoreSub) ? 'block' : 'none';
    window.scrollTo(0, 0);
    app.renderAll();
  };

  app.openMoreSub = function (subId) {
    app.state.activeTab = 'more';
    app.state.activeMoreSub = subId;
    document.querySelectorAll('.view-pane').forEach((v) => v.classList.toggle('active', v.id === 'view-more'));
    document.querySelectorAll('#bottomNav button').forEach((b) => b.classList.toggle('active', b.dataset.nav === 'more'));
    document.getElementById('more-hub').style.display = 'none';
    document.getElementById('more-subview').style.display = 'block';
    window.scrollTo(0, 0);
    More.renderSubView(app, subId);
  };

  function shiftMonth(delta) {
    const [y, m] = app.state.selectedMonth.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    app.state.selectedMonth = Engine.localIsoDate(dt).slice(0, 7);
    app.renderAll();
  }

  /* ==================== REMINDERS & RECURRING ==================== */
  app.runRecurringScheduler = async function () {
    const today = Engine.localIsoDate();
    const { newTransactions, updatedRules } = Engine.processDueRecurring(app.state.recurring, app.state.transactions, today);
    if (newTransactions.length) {
      await DB.putMany('transactions', newTransactions);
      app.state.transactions.push(...newTransactions);
    }
    await DB.putMany('recurring', updatedRules);
    app.state.recurring = updatedRules;
    return newTransactions.length;
  };

  app.getUpcomingRemindersList = function () {
    const lang = app.state.settings.language;
    const today = Engine.localIsoDate();
    const horizon = Engine.addDaysIso(today, 14);
    const items = [];

    app.state.recurring.forEach((r) => {
      if (r.enabled && r.nextDueDate && r.nextDueDate <= horizon) {
        items.push({
          icon: '🔁',
          title: r.title,
          subtitle: lang === 'en' ? 'Recurring bill/income' : 'পুনরাবৃত্ত লেনদেন',
          amount: r.amount,
          dueDate: r.nextDueDate,
          urgent: r.nextDueDate <= today,
          kind: r.type
        });
      }
    });

    const debtSum = Engine.computeDebtSummary(app.state.debts, today);
    debtSum.debts.forEach((d) => {
      if (!d.isSettled && d.dueDate && d.dueDate <= horizon) {
        items.push({
          icon: d.type === 'lent' ? '📤' : '📥',
          title: `${d.personName} (${d.type === 'lent' ? (lang === 'en' ? 'Receivable' : 'পাওনা') : (lang === 'en' ? 'Payable' : 'দেনা')})`,
          subtitle: d.isOverdue ? I18n.t('overdue', lang) : (lang === 'en' ? 'Due date approaching' : 'পরিশোধের তারিখ আসন্ন'),
          amount: d.remainingAmount,
          dueDate: d.dueDate,
          urgent: d.isOverdue || d.dueDate <= today,
          kind: d.type === 'lent' ? 'debt_lent' : 'debt_borrowed'
        });
      }
    });

    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  };

  /* ==================== RENDER HOME ==================== */
  function renderHome() {
    const s = app.state.settings;
    const lang = s.language;
    const ym = app.state.selectedMonth;
    const today = Engine.localIsoDate();

    document.getElementById('homeMonthLbl').textContent = I18n.formatMonthLabel(ym, s);
    document.getElementById('lblTotalBalance').textContent = I18n.t('totalBalance', lang);
    document.getElementById('lblMonthInc').textContent = I18n.t('monthlyIncome', lang);
    document.getElementById('lblMonthExp').textContent = I18n.t('monthlyExpense', lang);
    document.getElementById('lblNetSav').textContent = I18n.t('netSavings', lang);
    document.getElementById('qaIncLbl').textContent = I18n.t('qaAddIncome', lang);
    document.getElementById('qaExpLbl').textContent = I18n.t('qaAddExpense', lang);
    document.getElementById('qaTrfLbl').textContent = I18n.t('qaTransfer', lang);
    document.getElementById('qaDebtLbl').textContent = I18n.t('qaAddDebt', lang);
    document.getElementById('lblTodaySum').textContent = I18n.t('todaySummary', lang);
    document.getElementById('lblTodayInc').textContent = I18n.t('todayIncome', lang);
    document.getElementById('lblTodayExp').textContent = I18n.t('todayExpense', lang);
    document.getElementById('lblHomeBudget').textContent = I18n.t('monthlyBudgetProgress', lang);
    document.getElementById('lblHomeCat').textContent = I18n.t('spendingByCategory', lang);
    document.getElementById('lblHomeWeek').textContent = I18n.t('last7Days', lang);
    document.getElementById('lblHomeReminders').textContent = I18n.t('upcomingReminders', lang);
    document.getElementById('lblHomeRecent').textContent = I18n.t('recentTx', lang);
    document.getElementById('homeTodayDate').textContent = I18n.formatDate(today, s);

    const accBals = Engine.computeAccountBalances(app.state.accounts, app.state.transactions);
    const totalAccBal = Object.values(accBals).reduce((a, b) => a + b, 0);
    const totalSavings = app.state.savings.reduce((a, g) => a + (Number(g.currentAmount) || 0), 0);
    document.getElementById('homeTotalBalance').textContent = I18n.formatMoney(totalAccBal, s);
    document.getElementById('homeSavingsPill').textContent = `${lang === 'en' ? 'Savings' : 'সঞ্চয়'}: ${I18n.formatMoney(totalSavings, s)}`;

    const monthTx = Engine.filterTransactions(app.state.transactions, { month: ym, includeInternal: false, sortBy: 'newest' });
    const monthSum = Engine.summarizeTransactions(monthTx);
    document.getElementById('homeMonthInc').textContent = I18n.formatMoney(monthSum.income, s);
    document.getElementById('homeMonthExp').textContent = I18n.formatMoney(monthSum.expense, s);
    document.getElementById('homeMonthNet').textContent = I18n.formatMoney(monthSum.net, s);

    const todayTx = Engine.filterTransactions(app.state.transactions, { dateFrom: today, dateTo: today, includeInternal: false });
    const todaySum = Engine.summarizeTransactions(todayTx);
    document.getElementById('homeTodayInc').textContent = I18n.formatMoney(todaySum.income, s);
    document.getElementById('homeTodayExp').textContent = I18n.formatMoney(todaySum.expense, s);

    // Budget progress
    const budEval = Engine.computeMonthlyBudgets(ym, app.state.budgets, app.state.transactions, app.state.categories);
    const ov = budEval.overall;
    const budBody = document.getElementById('homeBudgetBody');
    if (ov.limit <= 0) {
      budBody.innerHTML = `<p class="muted-text">${lang === 'en' ? 'No budget set for this month.' : 'এই মাসের জন্য এখনো বাজেট নির্ধারণ করা হয়নি।'}</p>`;
    } else {
      const pct = Math.min(100, Math.round(ov.percent));
      const barCol = ov.status === 'exceeded' || ov.status === 'limit100' ? 'var(--exp)' : ov.status === 'warning80' ? 'var(--warn)' : 'var(--pri)';
      const msg = ov.status === 'exceeded' ? I18n.t('budgetExceeded', lang)
        : ov.status === 'limit100' ? I18n.t('budgetWarning100', lang)
        : ov.status === 'warning80' ? I18n.t('budgetWarning80', lang)
        : I18n.t('budgetSafe', lang);
      budBody.innerHTML = `
        <div class="card-head" style="margin-bottom:4px">
          <small class="${ov.status === 'exceeded' ? 'text-exp' : ov.status === 'warning80' ? 'text-warn' : 'muted-text'}">${esc(msg)}</small>
          <b>${I18n.formatDigits(Math.round(ov.percent), s.numberFormat)}%</b>
        </div>
        <div class="prog-track lg"><div class="prog-fill" style="width:${pct}%;background:${barCol}"></div></div>
        <div class="card-head" style="margin-bottom:0">
          <small>${I18n.t('spent', lang)}: <b>${esc(I18n.formatMoney(ov.spent, s))}</b></small>
          <small>${ov.remaining >= 0 ? I18n.t('remaining', lang) : I18n.t('overBy', lang)}: <b class="${ov.remaining < 0 ? 'text-exp' : ''}">${esc(I18n.formatMoney(Math.abs(ov.remaining), s))}</b></small>
        </div>`;
    }

    // Spending by category (top 5)
    const range = Engine.getReportDateRange('monthly', `${ym}-01`);
    const rep = Engine.buildReport(app.state.transactions, app.state.categories, range);
    Charts.renderCategoryBars(document.getElementById('homeCatChart'), rep.expenseCategories.slice(0, 5), s);

    // Last 7 days chart
    const days7 = [];
    for (let k = 6; k >= 0; k--) {
      const d = Engine.addDaysIso(today, -k);
      const amt = app.state.transactions
        .filter((t) => t.type === 'expense' && t.date === d)
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      days7.push({ date: d, amount: amt, isToday: k === 0 });
    }
    const weekTot = days7.reduce((sum, d) => sum + d.amount, 0);
    document.getElementById('homeWeekTotal').textContent = I18n.formatMoney(weekTot, s);
    Charts.renderDailyBars(document.getElementById('homeWeekChart'), days7, s);

    // Reminders
    const rems = app.getUpcomingRemindersList().slice(0, 4);
    document.getElementById('homeRemindersList').innerHTML = rems.length
      ? rems.map((r) => `<div class="setting-row"><div><b>${r.icon} ${esc(r.title)}</b><small class="muted-text" style="display:block">${esc(I18n.formatDate(r.dueDate, s))}</small></div><b class="${r.urgent ? 'text-exp' : ''}">${esc(I18n.formatMoney(r.amount, s))}</b></div>`).join('')
      : `<p class="muted-text">${esc(I18n.t('noUpcoming', lang))}</p>`;

    // Recent transactions
    renderTxItemsInto(document.getElementById('homeRecentList'), monthTx.slice(0, 5));
  }

  function renderTxItemsInto(container, txList) {
    const s = app.state.settings;
    const lang = s.language;
    if (!txList.length) {
      container.innerHTML = `<div class="empty-state"><div>🪙</div><p>${esc(I18n.t('noTransactions', lang))}</p></div>`;
      return;
    }
    const catMap = {};
    app.state.categories.forEach((c) => { catMap[c.id] = c; });
    const accMap = {};
    app.state.accounts.forEach((a) => { accMap[a.id] = a; });

    container.innerHTML = txList.map((tx) => {
      const isTrf = tx.type === 'transfer';
      const isInc = tx.type === 'income';
      const cat = catMap[tx.categoryId];
      const acc = accMap[tx.accountId];
      const toAcc = accMap[tx.toAccountId];
      const title = isTrf
        ? `${acc ? I18n.catName(acc, lang) : ''} → ${toAcc ? I18n.catName(toAcc, lang) : ''}`
        : (tx.description || (cat ? I18n.catName(cat, lang) : I18n.t('typeExpense', lang)));
      const icon = isTrf ? '⇄' : (cat ? cat.icon : (isInc ? '💰' : '📦'));
      const bg = isTrf ? 'var(--info-soft)' : (cat ? cat.color + '22' : (isInc ? 'var(--inc-soft)' : 'var(--exp-soft)'));
      const sign = isTrf ? '' : (isInc ? '+' : '−');
      const amtCls = isTrf ? 'text-info' : (isInc ? 'text-inc' : 'text-exp');
      const subParts = [
        I18n.formatDate(tx.date, s),
        cat && tx.description ? I18n.catName(cat, lang) : '',
        acc && !isTrf ? I18n.catName(acc, lang) : ''
      ].filter(Boolean);

      return `<div class="tx-item" data-tx-id="${esc(tx.id)}" tabindex="0" role="button">
        <div class="tx-icon" style="background:${bg}">${icon}</div>
        <div class="tx-main">
          <b>${esc(title)}</b>
          <small>${esc(subParts.join(' • '))}</small>
        </div>
        <div class="tx-right">
          <div class="tx-amt ${amtCls}">${sign}${esc(I18n.formatMoney(tx.amount, s))}</div>
          ${tx.time ? `<small class="muted-text">${esc(I18n.formatDigits(tx.time, s.numberFormat))}</small>` : ''}
        </div>
      </div>`;
    }).join('');

    container.querySelectorAll('.tx-item').forEach((el) => {
      const open = () => openTxDetailModal(el.dataset.txId);
      el.onclick = open;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });
  }

  /* ==================== RENDER TRANSACTIONS TAB ==================== */
  function renderTransactionsTab() {
    const s = app.state.settings;
    const lang = s.language;
    const f = app.state.txFilter;
    document.getElementById('txMonthLbl').textContent = I18n.formatMonthLabel(app.state.selectedMonth, s);
    document.getElementById('txSearch').placeholder = I18n.t('searchPlaceholder', lang);

    // Populate filter dropdowns
    const catSel = document.getElementById('txFilterCat');
    const prevCat = f.categoryId;
    catSel.innerHTML = `<option value="all">${I18n.t('allCategories', lang)}</option>` +
      app.state.categories.map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(I18n.catName(c, lang))}</option>`).join('');
    catSel.value = prevCat;

    const accSel = document.getElementById('txFilterAcc');
    const prevAcc = f.accountId;
    accSel.innerHTML = `<option value="all">${I18n.t('allAccounts', lang)}</option>` +
      app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');
    accSel.value = prevAcc;

    document.querySelectorAll('#txTypeChips .chip').forEach((c) => c.classList.toggle('active', c.dataset.type === f.type));
    document.getElementById('txCustomDateBox').style.display = f.dateScope === 'custom' ? 'grid' : 'none';

    const catNames = {};
    app.state.categories.forEach((c) => { catNames[c.id] = `${c.nameBn} ${c.nameEn}`; });
    const accNames = {};
    app.state.accounts.forEach((a) => { accNames[a.id] = `${a.nameBn} ${a.nameEn}`; });

    const filtered = Engine.filterTransactions(app.state.transactions, {
      search: f.search,
      type: f.type,
      categoryId: f.categoryId,
      accountId: f.accountId,
      sortBy: f.sortBy,
      month: f.dateScope === 'month' ? app.state.selectedMonth : null,
      dateFrom: f.dateScope === 'custom' ? f.dateFrom : null,
      dateTo: f.dateScope === 'custom' ? f.dateTo : null,
      includeInternal: false,
      categoryNames: catNames,
      accountNames: accNames
    });

    const sum = Engine.summarizeTransactions(filtered);
    document.getElementById('txSummaryBar').innerHTML = `
      <div class="kpi-box"><small>${I18n.t('typeIncome', lang)}</small><b class="text-inc">${esc(I18n.formatMoney(sum.income, s))}</b></div>
      <div class="kpi-box"><small>${I18n.t('typeExpense', lang)}</small><b class="text-exp">${esc(I18n.formatMoney(sum.expense, s))}</b></div>
    `;

    const container = document.getElementById('txListContainer');
    const slice = filtered.slice(0, f.limit);
    renderTxItemsInto(container, slice);
    if (filtered.length > f.limit) {
      const moreBtn = document.createElement('button');
      moreBtn.className = 'btn sec';
      moreBtn.style.width = '100%';
      moreBtn.textContent = lang === 'en' ? `Load More (${filtered.length - f.limit} left)` : `আরও দেখুন (${I18n.formatDigits(filtered.length - f.limit, s.numberFormat)} টি বাকি)`;
      moreBtn.onclick = () => { f.limit += 100; renderTransactionsTab(); };
      container.appendChild(moreBtn);
    }
  }

  /* ==================== TRANSACTION MODAL & DETAILS ==================== */
  app.openTxModal = function (type, existing, prefill) {
    const s = app.state.settings;
    const lang = s.language;
    let curType = existing ? existing.type : (type || 'expense');
    let selCat = existing ? existing.categoryId : null;
    const today = Engine.localIsoDate();
    const nowTime = Engine.localTimeHHMM();

    const title = existing ? I18n.t('editTransaction', lang) : I18n.t('addTransaction', lang);
    const accOpts = app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');

    app.openModal(title, `
      <div class="seg-control" id="txTypeSeg">
        <button type="button" data-ty="expense" class="${curType === 'expense' ? 'active exp' : ''}">${I18n.t('typeExpense', lang)}</button>
        <button type="button" data-ty="income" class="${curType === 'income' ? 'active inc' : ''}">${I18n.t('typeIncome', lang)}</button>
        <button type="button" data-ty="transfer" class="${curType === 'transfer' ? 'active trf' : ''}">${I18n.t('typeTransfer', lang)}</button>
      </div>
      <label class="fld-lbl">${I18n.t('amount', lang)} *</label>
      <input id="txAmtIn" type="number" inputmode="decimal" step="any" value="${existing ? existing.amount : ''}" placeholder="0">
      <div class="quick-amt-row">
        <button type="button" data-qa="50">+${I18n.formatDigits(50, s.numberFormat)}</button>
        <button type="button" data-qa="100">+${I18n.formatDigits(100, s.numberFormat)}</button>
        <button type="button" data-qa="500">+${I18n.formatDigits(500, s.numberFormat)}</button>
        <button type="button" data-qa="1000">+${I18n.formatDigits(1000, s.numberFormat)}</button>
      </div>
      <div id="txCatWrap">
        <label class="fld-lbl">${I18n.t('category', lang)} *</label>
        <div class="cat-picker" id="txCatGrid"></div>
      </div>
      <label class="fld-lbl" id="txAccLbl">${I18n.t('account', lang)} *</label>
      <select id="txAccSel">${accOpts}</select>
      <div id="txToAccWrap" style="display:none">
        <label class="fld-lbl">${I18n.t('toAccount', lang)} *</label>
        <select id="txToAccSel">${accOpts}</select>
      </div>
      <div class="filter-grid" style="grid-template-columns:1fr 1fr">
        <div><label class="fld-lbl">${I18n.t('date', lang)} *</label><input id="txDateIn" type="date" value="${existing ? existing.date : today}"></div>
        <div><label class="fld-lbl">${I18n.t('time', lang)}</label><input id="txTimeIn" type="time" value="${existing ? (existing.time || nowTime) : nowTime}"></div>
      </div>
      <label class="fld-lbl">${I18n.t('description', lang)}</label>
      <input id="txDescIn" type="text" value="${esc(existing ? existing.description || '' : '')}" placeholder="${lang === 'en' ? 'e.g. Lunch / Rickshaw fare' : 'যেমন: দুপুরের খাবার / রিকশা ভাড়া'}">
      <label class="fld-lbl">${I18n.t('paymentMethod', lang)}</label>
      <select id="txPmIn">
        <option value="cash" ${existing && existing.paymentMethod === 'cash' ? 'selected' : ''}>${I18n.t('pmCash', lang)}</option>
        <option value="mobile_banking" ${existing && existing.paymentMethod === 'mobile_banking' ? 'selected' : ''}>${I18n.t('pmMobile', lang)}</option>
        <option value="bank" ${existing && existing.paymentMethod === 'bank' ? 'selected' : ''}>${I18n.t('pmBank', lang)}</option>
        <option value="other" ${existing && existing.paymentMethod === 'other' ? 'selected' : ''}>${I18n.t('pmOther', lang)}</option>
      </select>
      <label class="fld-lbl">${I18n.t('note', lang)}</label>
      <input id="txNoteIn" type="text" value="${esc(existing ? existing.note || '' : '')}">
      <div class="filter-grid" style="grid-template-columns:1fr 1fr">
        <div><label class="fld-lbl">${I18n.t('tags', lang)}</label><input id="txTagsIn" type="text" value="${esc(existing ? (existing.tags || []).join(', ') : '')}" placeholder="food, work"></div>
        <div><label class="fld-lbl">${I18n.t('attachmentRef', lang)}</label><input id="txAttIn" type="text" value="${esc(existing ? existing.attachmentRef || '' : '')}" placeholder="Receipt #104"></div>
      </div>
      <div class="btn-row">
        <button class="btn sec" id="txCancelBtn">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="txSaveBtn">${I18n.t('save', lang)}</button>
      </div>
    `);

    if (existing && existing.accountId) document.getElementById('txAccSel').value = existing.accountId;
    else if (prefill && prefill.accountId) document.getElementById('txAccSel').value = prefill.accountId;
    if (existing && existing.toAccountId) document.getElementById('txToAccSel').value = existing.toAccountId;
    else if (app.state.accounts[1]) document.getElementById('txToAccSel').value = app.state.accounts[1].id;

    function syncFormType() {
      document.querySelectorAll('#txTypeSeg button').forEach((b) => {
        const ty = b.dataset.ty;
        b.className = ty === curType ? `active ${ty === 'expense' ? 'exp' : ty === 'income' ? 'inc' : 'trf'}` : '';
      });
      const isTrf = curType === 'transfer';
      document.getElementById('txCatWrap').style.display = isTrf ? 'none' : 'block';
      document.getElementById('txToAccWrap').style.display = isTrf ? 'block' : 'none';
      document.getElementById('txAccLbl').textContent = (isTrf ? I18n.t('fromAccount', lang) : I18n.t('account', lang)) + ' *';

      if (!isTrf) {
        const cats = app.state.categories.filter((c) => c.type === curType);
        if (!cats.find((c) => c.id === selCat)) selCat = cats[0] ? cats[0].id : null;
        document.getElementById('txCatGrid').innerHTML = cats.map((c) => `
          <button type="button" class="cat-pick-btn ${c.id === selCat ? 'active' : ''}" data-cid="${esc(c.id)}">
            <span>${c.icon}</span>${esc(I18n.catName(c, lang))}
          </button>
        `).join('');
        document.querySelectorAll('#txCatGrid button').forEach((b) => {
          b.onclick = () => {
            selCat = b.dataset.cid;
            document.querySelectorAll('#txCatGrid button').forEach((x) => x.classList.toggle('active', x.dataset.cid === selCat));
          };
        });
      }
    }

    syncFormType();
    document.querySelectorAll('#txTypeSeg button').forEach((b) => {
      b.onclick = () => { curType = b.dataset.ty; selCat = null; syncFormType(); };
    });
    document.querySelectorAll('.quick-amt-row button').forEach((b) => {
      b.onclick = () => {
        const inp = document.getElementById('txAmtIn');
        inp.value = (Number(inp.value) || 0) + Number(b.dataset.qa);
      };
    });
    document.getElementById('txCancelBtn').onclick = () => app.closeModal();
    document.getElementById('txSaveBtn').onclick = async () => {
      const txObj = {
        id: existing ? existing.id : Engine.generateId('tx'),
        type: curType,
        amount: Number(document.getElementById('txAmtIn').value),
        categoryId: curType === 'transfer' ? null : selCat,
        accountId: document.getElementById('txAccSel').value,
        toAccountId: curType === 'transfer' ? document.getElementById('txToAccSel').value : null,
        date: document.getElementById('txDateIn').value,
        time: document.getElementById('txTimeIn').value || nowTime,
        description: document.getElementById('txDescIn').value.trim(),
        note: document.getElementById('txNoteIn').value.trim(),
        paymentMethod: document.getElementById('txPmIn').value,
        tags: document.getElementById('txTagsIn').value.split(',').map((t) => t.trim()).filter(Boolean),
        attachmentRef: document.getElementById('txAttIn').value.trim(),
        createdAt: existing ? existing.createdAt : Date.now()
      };

      const v = Engine.validateTransaction(txObj);
      if (!v.valid) {
        const errMsgs = {
          invalid_amount: lang === 'en' ? 'Please enter a valid positive amount' : 'সঠিক ও ধনাত্মক টাকার পরিমাণ লিখুন',
          same_account_transfer: lang === 'en' ? 'Source and destination accounts cannot be the same' : 'একই অ্যাকাউন্টের মধ্যে ট্রান্সফার করা যাবে না',
          invalid_date: lang === 'en' ? 'Please select a valid date' : 'সঠিক তারিখ নির্বাচন করুন',
          missing_category: lang === 'en' ? 'Please select a category' : 'অনুগ্রহ করে ক্যাটাগরি নির্বাচন করুন'
        };
        return app.toast(errMsgs[v.errorKey] || (lang === 'en' ? 'Invalid input' : 'সঠিক তথ্য দিন'));
      }

      await DB.putItem('transactions', txObj);
      if (existing) app.state.transactions = app.state.transactions.map((t) => (t.id === txObj.id ? txObj : t));
      else app.state.transactions.push(txObj);

      app.state.selectedMonth = txObj.date.slice(0, 7);
      app.closeModal();

      // Check budget alerts after expense
      if (txObj.type === 'expense') {
        const bEval = Engine.computeMonthlyBudgets(app.state.selectedMonth, app.state.budgets, app.state.transactions, app.state.categories);
        if (bEval.overall.status === 'exceeded') app.toast('⚠️ ' + I18n.t('budgetExceeded', lang));
        else if (bEval.overall.status === 'warning80') app.toast('⚠️ ' + I18n.t('budgetWarning80', lang));
        else app.toast(lang === 'en' ? 'Saved successfully' : 'লেনদেন সংরক্ষিত হয়েছে');
      } else {
        app.toast(lang === 'en' ? 'Saved successfully' : 'লেনদেন সংরক্ষিত হয়েছে');
      }
      app.renderAll();
    };
  };

  function openTxDetailModal(txId) {
    const s = app.state.settings;
    const lang = s.language;
    const tx = app.state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    const cat = app.state.categories.find((c) => c.id === tx.categoryId);
    const acc = app.state.accounts.find((a) => a.id === tx.accountId);
    const toAcc = app.state.accounts.find((a) => a.id === tx.toAccountId);

    app.openModal(I18n.t('txDetails', lang), `
      <div class="kpi-box" style="margin-bottom:12px;text-align:center">
        <small>${esc(I18n.t(tx.type === 'income' ? 'typeIncome' : tx.type === 'transfer' ? 'typeTransfer' : 'typeExpense', lang))}</small>
        <b class="${tx.type === 'income' ? 'text-inc' : tx.type === 'transfer' ? 'text-info' : 'text-exp'}" style="font-size:26px">${esc(I18n.formatMoney(tx.amount, s))}</b>
      </div>
      <div class="setting-row"><b>${I18n.t('date', lang)}</b><span>${esc(I18n.formatDate(tx.date, s))} ${tx.time ? esc(I18n.formatDigits(tx.time, s.numberFormat)) : ''}</span></div>
      ${cat ? `<div class="setting-row"><b>${I18n.t('category', lang)}</b><span>${cat.icon} ${esc(I18n.catName(cat, lang))}</span></div>` : ''}
      ${acc ? `<div class="setting-row"><b>${I18n.t('account', lang)}</b><span>${acc.icon} ${esc(I18n.catName(acc, lang))}</span></div>` : ''}
      ${toAcc ? `<div class="setting-row"><b>${I18n.t('toAccount', lang)}</b><span>${toAcc.icon} ${esc(I18n.catName(toAcc, lang))}</span></div>` : ''}
      ${tx.description ? `<div class="setting-row"><b>${I18n.t('description', lang)}</b><span>${esc(tx.description)}</span></div>` : ''}
      ${tx.note ? `<div class="setting-row"><b>${I18n.t('note', lang)}</b><span>${esc(tx.note)}</span></div>` : ''}
      ${tx.attachmentRef ? `<div class="setting-row"><b>${I18n.t('attachmentRef', lang)}</b><span>${esc(tx.attachmentRef)}</span></div>` : ''}
      ${(tx.tags && tx.tags.length) ? `<div class="setting-row"><b>${I18n.t('tags', lang)}</b><span>${esc(tx.tags.join(', '))}</span></div>` : ''}
      <div class="btn-row">
        <button class="btn pri" id="txDetEdit">✏️ ${I18n.t('edit', lang)}</button>
        <button class="btn sec" id="txDetDup">📋 ${I18n.t('duplicate', lang)}</button>
        <button class="btn danger" id="txDetDel">🗑️</button>
      </div>
    `);
    document.getElementById('txDetEdit').onclick = () => app.openTxModal(tx.type, tx);
    document.getElementById('txDetDup').onclick = async () => {
      const copy = { ...tx, id: Engine.generateId('tx'), date: Engine.localIsoDate(), createdAt: Date.now() };
      await DB.putItem('transactions', copy);
      app.state.transactions.push(copy);
      app.closeModal();
      app.toast(lang === 'en' ? 'Transaction duplicated' : 'লেনদেন কপি করা হয়েছে');
      app.renderAll();
    };
    document.getElementById('txDetDel').onclick = () => {
      app.confirmAction(lang === 'en' ? 'Delete this transaction?' : 'আপনি কি এই লেনদেনটি মুছে ফেলতে চান?', async () => {
        await DB.deleteItem('transactions', tx.id);
        app.state.transactions = app.state.transactions.filter((t) => t.id !== tx.id);
        app.toast(lang === 'en' ? 'Transaction deleted' : 'লেনদেন মুছে ফেলা হয়েছে');
        app.renderAll();
      });
    };
  }

  /* ==================== DEBT CREATION MODAL ==================== */
  app.openDebtModal = function () {
    const lang = app.state.settings.language;
    const today = Engine.localIsoDate();
    const accOpts = `<option value="">${lang === 'en' ? 'Track only (do not change account)' : 'শুধু খাতায় রাখুন (অ্যাকাউন্ট অপরিবর্তিত)'}</option>` +
      app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');

    app.openModal(lang === 'en' ? 'Add Debt / Lending' : 'নতুন ঋণ বা ধার যোগ করুন', `
      <div class="seg-control" id="dbtSeg">
        <button type="button" data-dt="lent" class="active inc">${I18n.t('lentLabel', lang)}</button>
        <button type="button" data-dt="borrowed">${I18n.t('borrowedLabel', lang)}</button>
      </div>
      <label class="fld-lbl">${lang === 'en' ? 'Person Name' : 'ব্যক্তির নাম'} *</label>
      <input id="dbPerson" type="text" placeholder="${lang === 'en' ? 'e.g. Rahim Uddin' : 'যেমন: করিম ভাই'}">
      <label class="fld-lbl">${lang === 'en' ? 'Phone (Optional)' : 'ফোন নম্বর (ঐচ্ছিক)'}</label>
      <input id="dbPhone" type="tel" placeholder="017...">
      <label class="fld-lbl">${I18n.t('amount', lang)} *</label>
      <input id="dbAmt" type="number" inputmode="decimal" placeholder="2000">
      <div class="filter-grid" style="grid-template-columns:1fr 1fr">
        <div><label class="fld-lbl">${I18n.t('date', lang)}</label><input id="dbDate" type="date" value="${today}"></div>
        <div><label class="fld-lbl">${lang === 'en' ? 'Due Date' : 'পরিশোধের তারিখ'}</label><input id="dbDue" type="date"></div>
      </div>
      <label class="fld-lbl">${I18n.t('account', lang)}</label>
      <select id="dbAcc">${accOpts}</select>
      <label class="fld-lbl">${I18n.t('note', lang)}</label>
      <input id="dbNote" type="text">
      <div class="btn-row">
        <button class="btn sec" id="dbCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="dbSave">${I18n.t('save', lang)}</button>
      </div>
    `);

    let dType = 'lent';
    document.querySelectorAll('#dbtSeg button').forEach((b) => {
      b.onclick = () => {
        dType = b.dataset.dt;
        document.querySelectorAll('#dbtSeg button').forEach((x) => {
          x.className = x.dataset.dt === dType ? `active ${dType === 'lent' ? 'inc' : 'exp'}` : '';
        });
      };
    });
    document.getElementById('dbCancel').onclick = () => app.closeModal();
    document.getElementById('dbSave').onclick = async () => {
      const personName = document.getElementById('dbPerson').value.trim();
      const amount = Number(document.getElementById('dbAmt').value);
      const date = document.getElementById('dbDate').value || today;
      const dueDate = document.getElementById('dbDue').value || '';
      const accountId = document.getElementById('dbAcc').value;
      const phone = document.getElementById('dbPhone').value.trim();
      const note = document.getElementById('dbNote').value.trim();
      if (!personName) return app.toast(lang === 'en' ? 'Enter person name' : 'ব্যক্তির নাম লিখুন');
      if (!(amount > 0)) return app.toast(lang === 'en' ? 'Enter valid amount' : 'সঠিক পরিমাণ লিখুন');

      const debt = {
        id: Engine.generateId('dbt'),
        type: dType,
        personName,
        phone,
        amount,
        date,
        dueDate: dueDate || null,
        accountId: accountId || null,
        note,
        payments: [],
        createdAt: Date.now()
      };
      await DB.putItem('debts', debt);
      app.state.debts.push(debt);

      if (accountId) {
        const flowTx = {
          id: Engine.generateId('dbttx'),
          type: dType === 'lent' ? 'debt_out' : 'debt_in',
          amount,
          accountId,
          debtId: debt.id,
          date,
          time: Engine.localTimeHHMM(),
          description: `${dType === 'lent' ? I18n.t('lentLabel', lang) : I18n.t('borrowedLabel', lang)}: ${personName}`,
          note,
          paymentMethod: 'cash',
          tags: ['debt'],
          createdAt: Date.now()
        };
        await DB.putItem('transactions', flowTx);
        app.state.transactions.push(flowTx);
      }

      app.closeModal();
      app.toast(lang === 'en' ? 'Debt saved' : 'ঋণের হিসাব সংরক্ষিত হয়েছে');
      app.renderAll();
    };
  };

  /* ==================== BUDGETS TAB ==================== */
  function renderBudgetsTab() {
    const s = app.state.settings;
    const lang = s.language;
    const ym = app.state.selectedMonth;

    document.getElementById('budMonthLbl').textContent = I18n.formatMonthLabel(ym, s);
    document.getElementById('lblOverallBud').textContent = I18n.t('overallBudget', lang);
    document.getElementById('lblCatBud').textContent = I18n.t('categoryBudgets', lang);
    document.getElementById('lblBudHistory').textContent = I18n.t('budgetHistory', lang);

    const evalRes = Engine.computeMonthlyBudgets(ym, app.state.budgets, app.state.transactions, app.state.categories);
    const ov = evalRes.overall;
    const ovEl = document.getElementById('budOverallBox');

    if (ov.limit <= 0) {
      ovEl.innerHTML = `<p class="muted-text">${lang === 'en' ? 'Tap Set to configure your monthly limit for this month.' : 'এই মাসের বাজেট সীমা নির্ধারণ করতে "সেট করুন" চাপুন।'}</p>`;
    } else {
      const pct = Math.min(100, Math.round(ov.percent));
      const barCol = ov.status === 'exceeded' || ov.status === 'limit100' ? 'var(--exp)' : ov.status === 'warning80' ? 'var(--warn)' : 'var(--pri)';
      ovEl.innerHTML = `
        <div class="kpi-strip">
          <div class="kpi-box"><small>${I18n.t('limit', lang)}</small><b>${esc(I18n.formatMoney(ov.limit, s))}</b></div>
          <div class="kpi-box"><small>${I18n.t('spent', lang)} (${I18n.formatDigits(Math.round(ov.percent), s.numberFormat)}%)</small><b class="${ov.status === 'exceeded' ? 'text-exp' : ''}">${esc(I18n.formatMoney(ov.spent, s))}</b></div>
        </div>
        <div class="prog-track lg"><div class="prog-fill" style="width:${pct}%;background:${barCol}"></div></div>
        <p class="${ov.status === 'exceeded' ? 'text-exp' : ov.status === 'warning80' ? 'text-warn' : 'muted-text'}" style="margin:6px 0 0;font-weight:600">
          ${ov.status === 'exceeded' ? '⚠️ ' + I18n.t('budgetExceeded', lang) : ov.status === 'limit100' ? '⚠️ ' + I18n.t('budgetWarning100', lang) : ov.status === 'warning80' ? '⚠️ ' + I18n.t('budgetWarning80', lang) : `${I18n.t('remaining', lang)}: ${I18n.formatMoney(ov.remaining, s)}`}
        </p>`;
    }

    const catEl = document.getElementById('budCatList');
    if (!evalRes.categoryBudgets.length) {
      catEl.innerHTML = `<p class="muted-text">${lang === 'en' ? 'No category budgets set for this month.' : 'এই মাসে কোনো খাতভিত্তিক বাজেট সেট করা হয়নি।'}</p>`;
    } else {
      catEl.innerHTML = evalRes.categoryBudgets.map((cb) => {
        const pct = Math.min(100, Math.round(cb.percent));
        const col = cb.status === 'exceeded' || cb.status === 'limit100' ? 'var(--exp)' : cb.status === 'warning80' ? 'var(--warn)' : (cb.category ? cb.category.color : 'var(--pri)');
        return `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
          <div class="card-head" style="margin-bottom:4px">
            <b>${cb.category ? cb.category.icon : '📦'} ${esc(I18n.catName(cb.category, lang))}</b>
            <div style="display:flex;align-items:center;gap:8px">
              <small>${esc(I18n.formatMoney(cb.spent, s))} / <b>${esc(I18n.formatMoney(cb.limit, s))}</b></small>
              <button class="link-btn text-exp" data-del-cb="${esc(cb.id)}" style="padding:2px 6px;min-height:36px">✕</button>
            </div>
          </div>
          <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:${col}"></div></div>
        </div>`;
      }).join('');
      catEl.querySelectorAll('[data-del-cb]').forEach((b) => {
        b.onclick = async () => {
          await DB.deleteItem('budgets', b.dataset.delCb);
          app.state.budgets = app.state.budgets.filter((x) => x.id !== b.dataset.delCb);
          renderBudgetsTab();
        };
      });
    }

    // Budget history & comparison across recent months
    const monthsSet = new Set([ym]);
    app.state.budgets.forEach((b) => monthsSet.add(b.month));
    const histMonths = [...monthsSet].sort().reverse().slice(0, 6);
    document.getElementById('budHistoryList').innerHTML = histMonths.map((hm) => {
      const res = Engine.computeMonthlyBudgets(hm, app.state.budgets, app.state.transactions, app.state.categories);
      return `<div class="setting-row">
        <div><b>${esc(I18n.formatMonthLabel(hm, s))}</b><small class="muted-text" style="display:block">${I18n.t('limit', lang)}: ${esc(I18n.formatMoney(res.overall.limit, s))}</small></div>
        <div style="text-align:right">
          <b class="${res.overall.status === 'exceeded' ? 'text-exp' : ''}">${esc(I18n.formatMoney(res.overall.spent, s))}</b>
          <small class="muted-text" style="display:block">${I18n.formatDigits(Math.round(res.overall.percent), s.numberFormat)}%</small>
        </div>
      </div>`;
    }).join('');
  }

  function openBudgetModal(isCategory) {
    const s = app.state.settings;
    const lang = s.language;
    const ym = app.state.selectedMonth;
    const expCats = app.state.categories.filter((c) => c.type === 'expense');
    const existingOverall = app.state.budgets.find((b) => b.month === ym && !b.categoryId);

    app.openModal(isCategory ? I18n.t('categoryBudgets', lang) : `${I18n.t('overallBudget', lang)} (${I18n.formatMonthLabel(ym, s)})`, `
      ${isCategory ? `<label class="fld-lbl">${I18n.t('category', lang)}</label><select id="bmCat">${expCats.map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(I18n.catName(c, lang))}</option>`).join('')}</select>` : ''}
      <label class="fld-lbl">${I18n.t('limit', lang)}</label>
      <input id="bmAmt" type="number" inputmode="numeric" value="${!isCategory && existingOverall ? existingOverall.amount : ''}" placeholder="15000">
      <div class="btn-row">
        <button class="btn sec" id="bmCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="bmSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.getElementById('bmCancel').onclick = () => app.closeModal();
    document.getElementById('bmSave').onclick = async () => {
      const amount = Number(document.getElementById('bmAmt').value);
      if (!(amount >= 0)) return app.toast(lang === 'en' ? 'Enter valid amount' : 'সঠিক পরিমাণ দিন');
      const catId = isCategory ? document.getElementById('bmCat').value : null;
      const id = isCategory ? `cat_${ym}_${catId}` : `overall_${ym}`;
      const record = { id, month: ym, categoryId: catId, amount };
      await DB.putItem('budgets', record);
      app.state.budgets = app.state.budgets.filter((b) => b.id !== id).concat([record]);
      app.closeModal();
      app.toast(lang === 'en' ? 'Budget saved' : 'বাজেট সংরক্ষিত হয়েছে');
      app.renderAll();
    };
  }

  /* ==================== REPORTS TAB ==================== */
  function renderReportsTab() {
    const s = app.state.settings;
    const lang = s.language;
    const rs = app.state.reportState;
    document.querySelectorAll('#repRangeChips .chip').forEach((c) => c.classList.toggle('active', c.dataset.range === rs.range));
    document.getElementById('repCustomDates').style.display = rs.range === 'custom' ? 'grid' : 'none';

    const range = Engine.getReportDateRange(rs.range, rs.refDate, rs.customFrom, rs.customTo, s.firstDayOfWeek);
    const rep = Engine.buildReport(app.state.transactions, app.state.categories, range);

    document.getElementById('repKpis').innerHTML = `
      <div class="kpi-box"><small>${I18n.t('typeIncome', lang)}</small><b class="text-inc">${esc(I18n.formatMoney(rep.summary.income, s))}</b></div>
      <div class="kpi-box"><small>${I18n.t('typeExpense', lang)}</small><b class="text-exp">${esc(I18n.formatMoney(rep.summary.expense, s))}</b></div>
      <div class="kpi-box"><small>${I18n.t('netSavings', lang)}</small><b class="${rep.summary.net < 0 ? 'text-exp' : 'text-inc'}">${esc(I18n.formatMoney(rep.summary.net, s))}</b></div>
      <div class="kpi-box"><small>${lang === 'en' ? 'Savings Rate' : 'সঞ্চয়ের হার'}</small><b>${I18n.formatDigits(rep.summary.savingsRate, s.numberFormat)}%</b></div>
    `;

    Charts.renderIncomeVsExpense(document.getElementById('repIveChart'), rep.summary.income, rep.summary.expense, s);
    Charts.renderDonut(document.getElementById('repDonutChart'), rep.expenseCategories, rep.summary.expense, s);

    const trendDays = Object.keys(rep.dailyMap).sort().slice(-14).map((d) => ({
      date: d,
      amount: rep.dailyMap[d],
      isToday: d === Engine.localIsoDate()
    }));
    Charts.renderDailyBars(document.getElementById('repDailyChart'), trendDays, s);

    // Overall monthly comparison across all stored transactions
    const allRep = Engine.buildReport(app.state.transactions, app.state.categories, { from: '1970-01-01', to: '2999-12-31' });
    Charts.renderMonthlyComparison(document.getElementById('repMonthlyChart'), allRep.monthlyComparison, s);

    Charts.renderCategoryBars(document.getElementById('repTopCatsList'), rep.expenseCategories, s);
    document.getElementById('repTxCount').textContent = `${I18n.formatDigits(rep.transactions.length, s.numberFormat)} ${lang === 'en' ? 'items' : 'টি'}`;
    renderTxItemsInto(document.getElementById('repTxList'), rep.transactions.slice(0, 100));

    document.getElementById('repExportCsvBtn').onclick = () => {
      const csv = Backup.exportTransactionsToCsv(rep.transactions, app.state.categories, app.state.accounts);
      Backup.downloadTextFile(`khata-report-${range.from}_to_${range.to}.csv`, csv, 'text/csv;charset=utf-8');
      app.toast(lang === 'en' ? 'Report CSV exported' : 'রিপোর্ট CSV ডাউনলোড হচ্ছে');
    };
    document.getElementById('repPrintPdfBtn').onclick = () => {
      Backup.printReport(`Smart Khata Pro Report (${range.from} - ${range.to})`);
    };
  }

  /* ==================== BACKUP IMPORT PREVIEW & SNAPSHOTS ==================== */
  app.saveAutoSnapshot = async function (force) {
    try {
      const today = Engine.localIsoDate();
      const existing = app.state.autoBackups || [];
      if (!force && existing[0] && existing[0].date === today && existing[0].count === app.state.transactions.length) return;
      const payload = JSON.stringify(Backup.buildJsonBackupObject(app.state));
      const next = [{ date: today, count: app.state.transactions.length, payload }, ...existing.filter((x) => !force ? x.date !== today : true)].slice(0, 5);
      await DB.setMeta('autoBackups', next);
      app.state.autoBackups = next;
    } catch (e) {}
  };

  app.triggerFileImport = function () {
    if (window.KhataBridge && typeof window.KhataBridge.openFilePicker === 'function') {
      try {
        window.KhataBridge.openFilePicker();
        return;
      } catch (e) {}
    }
    document.getElementById('hiddenFileInput').click();
  };

  app.handleBackupImportText = function (rawText, hintType) {
    const lang = app.state.settings.language;
    const s = app.state.settings;
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return app.toast(lang === 'en' ? 'Paste backup text or pick a file first' : 'ব্যাকআপ কোড পেস্ট করুন বা ফাইল বাছাই করুন');

    const isJson = hintType === 'json' || trimmed.startsWith('{') || trimmed.startsWith('[');
    if (isJson) {
      const analysis = Backup.validateAndAnalyzeBackup(trimmed, app.state);
      if (!analysis.valid) return app.toast(analysis.error);
      const st = analysis.stats;
      app.openModal(lang === 'en' ? 'Backup Import Preview' : 'ব্যাকআপ ইমপোর্ট প্রিভিউ', `
        <div class="kpi-strip">
          <div class="kpi-box"><small>${lang === 'en' ? 'Transactions' : 'মোট লেনদেন'}</small><b>${I18n.formatDigits(st.totalTx, s.numberFormat)}</b></div>
          <div class="kpi-box"><small>${lang === 'en' ? 'New / Duplicates' : 'নতুন / ডুপ্লিকেট'}</small><b>${I18n.formatDigits(st.newTx, s.numberFormat)} / ${I18n.formatDigits(st.duplicateTx, s.numberFormat)}</b></div>
        </div>
        <p class="muted-text">${lang === 'en' ? 'Format:' : 'ফরম্যাট:'} <b>${esc(analysis.format)}</b> • ${lang === 'en' ? 'Accounts:' : 'অ্যাকাউন্ট:'} ${st.accounts} • ${lang === 'en' ? 'Savings:' : 'সঞ্চয়:'} ${st.savings} • ${lang === 'en' ? 'Debts:' : 'ঋণ:'} ${st.debts}</p>
        <div class="notice-box">${lang === 'en' ? 'Choose Replace to restore full backup, or Merge to add only non-duplicate transactions.' : 'সম্পূর্ণ রিস্টোর করতে "প্রতিস্থাপন" চাপুন, অথবা শুধু নতুন লেনদেন যোগ করতে "মার্জ" চাপুন।'}</div>
        <div class="btn-row">
          <button class="btn sec" id="impMerge">${lang === 'en' ? 'Merge New' : 'নতুন মার্জ'}</button>
          <button class="btn danger" id="impReplace">${lang === 'en' ? 'Replace All' : 'সম্পূর্ণ রিস্টোর'}</button>
        </div>
      `);
      document.getElementById('impMerge').onclick = async () => {
        const existingIds = new Set(app.state.transactions.map((t) => t.id));
        const toAdd = analysis.normalizedData.transactions.filter((t) => !existingIds.has(t.id));
        await DB.putMany('transactions', toAdd);
        app.state.transactions.push(...toAdd);
        app.closeModal();
        app.toast(`${I18n.formatDigits(toAdd.length, s.numberFormat)} ${lang === 'en' ? 'new transactions merged' : 'টি নতুন লেনদেন মার্জ হয়েছে'}`);
        app.renderAll();
      };
      document.getElementById('impReplace').onclick = async () => {
        await app.saveAutoSnapshot(true);
        await DB.replaceAllData(analysis.normalizedData);
        Object.assign(app.state, analysis.normalizedData);
        applyThemeAndLang();
        app.closeModal();
        app.toast(lang === 'en' ? 'Backup restored successfully' : 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে');
        app.renderAll();
      };
    } else {
      const csvRes = Backup.analyzeCsvImport(trimmed, app.state);
      if (!csvRes.valid) return app.toast(csvRes.error);
      const st = csvRes.stats;
      app.openModal(lang === 'en' ? 'CSV Import Preview' : 'CSV ইমপোর্ট প্রিভিউ', `
        <div class="kpi-strip">
          <div class="kpi-box"><small>${lang === 'en' ? 'Valid Rows' : 'বৈধ সারি'}</small><b>${I18n.formatDigits(st.totalParsed, s.numberFormat)}</b></div>
          <div class="kpi-box"><small>${lang === 'en' ? 'New / Duplicates' : 'নতুন / ডুপ্লিকেট'}</small><b>${I18n.formatDigits(st.newCount, s.numberFormat)} / ${I18n.formatDigits(st.duplicateCount, s.numberFormat)}</b></div>
        </div>
        <p class="muted-text">${lang === 'en' ? 'Duplicates will be skipped automatically.' : 'ডুপ্লিকেট লেনদেন স্বয়ংক্রিয়ভাবে বাদ দেওয়া হবে।'}</p>
        <div class="btn-row">
          <button class="btn sec" id="csvCancel">${I18n.t('cancel', lang)}</button>
          <button class="btn pri" id="csvConfirm">${lang === 'en' ? 'Import New' : 'নতুনগুলো ইমপোর্ট'}</button>
        </div>
      `);
      document.getElementById('csvCancel').onclick = () => app.closeModal();
      document.getElementById('csvConfirm').onclick = async () => {
        const fresh = csvRes.transactions.filter((t) => !t._isDuplicate).map(({ _isDuplicate, ...rest }) => rest);
        await DB.putMany('transactions', fresh);
        app.state.transactions.push(...fresh);
        app.closeModal();
        app.toast(`${I18n.formatDigits(fresh.length, s.numberFormat)} ${lang === 'en' ? 'CSV entries imported' : 'টি CSV লেনদেন ইমপোর্ট হয়েছে'}`);
        app.renderAll();
      };
    }
  };

  /* ==================== SAMPLE TEST DATA & RESET ==================== */
  app.loadSampleTestData = async function () {
    const today = Engine.localIsoDate();
    const ym = today.slice(0, 7);
    const sampleTx = [
      { id: Engine.generateId('tx'), type: 'income', amount: 45000, categoryId: 'inc_salary', accountId: 'acc_bank', date: `${ym}-01`, time: '10:00', description: 'মাসিক বেতন', paymentMethod: 'bank', tags: ['salary'], createdAt: Date.now() - 50000 },
      { id: Engine.generateId('tx'), type: 'transfer', amount: 10000, categoryId: null, accountId: 'acc_bank', toAccountId: 'acc_bkash', date: `${ym}-02`, time: '11:30', description: 'বিকাশে টাকা আনা', paymentMethod: 'mobile_banking', tags: ['transfer'], createdAt: Date.now() - 40000 },
      { id: Engine.generateId('tx'), type: 'expense', amount: 12000, categoryId: 'exp_rent', accountId: 'acc_bank', date: `${ym}-03`, time: '12:00', description: 'বাসা ভাড়া', paymentMethod: 'bank', tags: ['rent'], createdAt: Date.now() - 30000 },
      { id: Engine.generateId('tx'), type: 'expense', amount: 2450, categoryId: 'exp_grocery', accountId: 'acc_cash', date: today, time: '09:15', description: 'সাপ্তাহিক কাঁচাবাজার', paymentMethod: 'cash', tags: ['bazar'], createdAt: Date.now() - 20000 },
      { id: Engine.generateId('tx'), type: 'expense', amount: 650, categoryId: 'exp_internet', accountId: 'acc_bkash', date: Engine.addDaysIso(today, -1), time: '18:45', description: 'ওয়াইফাই ও মোবাইল বিল', paymentMethod: 'mobile_banking', tags: ['bill'], createdAt: Date.now() - 10000 }
    ];
    const sampleBud = { id: `overall_${ym}`, month: ym, categoryId: null, amount: 25000 };
    const sampleGoal = { id: Engine.generateId('sav'), name: 'জরুরি সঞ্চয় তহবিল', targetAmount: 50000, currentAmount: 15000, targetDate: Engine.addMonthsIso(today, 6), createdAt: Date.now() };
    const sampleDebt = { id: Engine.generateId('dbt'), type: 'lent', personName: 'রাশেদ আহমেদ', phone: '01711000000', amount: 3000, date: Engine.addDaysIso(today, -5), dueDate: Engine.addDaysIso(today, 5), note: 'জরুরি ধার', payments: [{ id: Engine.generateId('pay'), amount: 1000, date: Engine.addDaysIso(today, -1), note: 'আংশিক ফেরত' }], createdAt: Date.now() };

    await Promise.all([
      DB.putMany('transactions', sampleTx),
      DB.putItem('budgets', sampleBud),
      DB.putItem('savings', sampleGoal),
      DB.putItem('debts', sampleDebt)
    ]);
    app.state.transactions.push(...sampleTx);
    app.state.budgets = app.state.budgets.filter((b) => b.id !== sampleBud.id).concat([sampleBud]);
    app.state.savings.push(sampleGoal);
    app.state.debts.push(sampleDebt);
    app.toast(app.state.settings.language === 'en' ? 'Sample test data added' : 'নমুনা টেস্ট ডেটা যোগ করা হয়েছে');
    app.renderAll();
  };

  app.resetApplication = async function () {
    await app.saveAutoSnapshot(true);
    const { accounts, categories } = await DB.resetAllLedgerData();
    app.state.transactions = [];
    app.state.budgets = [];
    app.state.savings = [];
    app.state.debts = [];
    app.state.recurring = [];
    app.state.accounts = accounts;
    app.state.categories = categories;
    app.toast(app.state.settings.language === 'en' ? 'All data reset' : 'সব হিসাব রিসেট করা হয়েছে');
    app.renderAll();
  };

  /* ==================== RENDER ALL & EVENTS ==================== */
  app.renderAll = function () {
    const tab = app.state.activeTab;
    if (tab === 'home') renderHome();
    else if (tab === 'transactions') renderTransactionsTab();
    else if (tab === 'budgets') renderBudgetsTab();
    else if (tab === 'reports') renderReportsTab();
    else if (tab === 'more') {
      if (app.state.activeMoreSub) More.renderSubView(app, app.state.activeMoreSub);
      else More.renderMoreHub(app);
    }
  };

  function bindGlobalEvents() {
    document.querySelectorAll('#bottomNav button').forEach((b) => {
      b.onclick = () => app.switchTab(b.dataset.nav);
    });
    document.querySelectorAll('.prev-month').forEach((b) => { b.onclick = () => shiftMonth(-1); });
    document.querySelectorAll('.next-month').forEach((b) => { b.onclick = () => shiftMonth(1); });

    document.getElementById('hdrSettingsBtn').onclick = () => app.openMoreSub('settings');
    document.getElementById('hdrLockBtn').onclick = () => app.showLockScreen();
    document.getElementById('fabAddBtn').onclick = () => app.openTxModal('expense');
    document.getElementById('subBackBtn').onclick = () => {
      app.state.activeMoreSub = null;
      app.switchTab('more');
    };

    document.querySelectorAll('#quickActionsBar button').forEach((b) => {
      b.onclick = () => {
        const qa = b.dataset.qa;
        if (qa === 'debt') app.openDebtModal();
        else app.openTxModal(qa);
      };
    });

    document.getElementById('homeBudgetSetBtn').onclick = () => openBudgetModal(false);
    document.getElementById('homeViewReportsBtn').onclick = () => app.switchTab('reports');
    document.getElementById('homeViewRemBtn').onclick = () => app.openMoreSub('reminders');
    document.getElementById('homeSeeAllTxBtn').onclick = () => app.switchTab('transactions');

    // Transaction filters
    document.getElementById('txSearch').oninput = (e) => { app.state.txFilter.search = e.target.value; renderTransactionsTab(); };
    document.querySelectorAll('#txTypeChips .chip').forEach((c) => {
      c.onclick = () => { app.state.txFilter.type = c.dataset.type; renderTransactionsTab(); };
    });
    document.getElementById('txFilterCat').onchange = (e) => { app.state.txFilter.categoryId = e.target.value; renderTransactionsTab(); };
    document.getElementById('txFilterAcc').onchange = (e) => { app.state.txFilter.accountId = e.target.value; renderTransactionsTab(); };
    document.getElementById('txSortBy').onchange = (e) => { app.state.txFilter.sortBy = e.target.value; renderTransactionsTab(); };
    document.getElementById('txDateScope').onchange = (e) => { app.state.txFilter.dateScope = e.target.value; renderTransactionsTab(); };
    document.getElementById('txDateFrom').onchange = (e) => { app.state.txFilter.dateFrom = e.target.value; renderTransactionsTab(); };
    document.getElementById('txDateTo').onchange = (e) => { app.state.txFilter.dateTo = e.target.value; renderTransactionsTab(); };

    // Budgets
    document.getElementById('budEditOverallBtn').onclick = () => openBudgetModal(false);
    document.getElementById('budAddCatBtn').onclick = () => openBudgetModal(true);

    // Reports
    document.getElementById('repRefDate').value = app.state.reportState.refDate;
    document.getElementById('repFromDate').value = app.state.reportState.customFrom;
    document.getElementById('repToDate').value = app.state.reportState.customTo;
    document.querySelectorAll('#repRangeChips .chip').forEach((c) => {
      c.onclick = () => { app.state.reportState.range = c.dataset.range; renderReportsTab(); };
    });
    document.getElementById('repRefDate').onchange = (e) => { app.state.reportState.refDate = e.target.value || Engine.localIsoDate(); renderReportsTab(); };
    document.getElementById('repFromDate').onchange = (e) => { app.state.reportState.customFrom = e.target.value; renderReportsTab(); };
    document.getElementById('repToDate').onchange = (e) => { app.state.reportState.customTo = e.target.value; renderReportsTab(); };

    // Modal close & keyboard escape
    document.getElementById('modalCloseBtn').onclick = () => app.closeModal();
    document.getElementById('modalOverlay').onclick = (e) => { if (e.target.id === 'modalOverlay') app.closeModal(); };
    document.getElementById('lockSubmitBtn').onclick = () => handlePinKey('ok');
    document.getElementById('lockBioBtn').onclick = () => {
      const lang = app.state.settings.language;
      Security.requestBiometricUnlock(I18n.t('appTitle', lang), I18n.t('lockSub', lang)).then((ok) => {
        if (ok) {
          document.getElementById('lockScreen').classList.remove('open');
          app.lastActivityAt = Date.now();
        }
      });
    };

    // File input handler
    document.getElementById('hiddenFileInput').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const hint = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json';
        app.handleBackupImportText(reader.result, hint);
      };
      reader.readAsText(file);
      e.target.value = '';
    };

    // Inactivity tracker
    ['click', 'keydown', 'touchstart'].forEach((ev) => {
      document.addEventListener(ev, () => { app.lastActivityAt = Date.now(); }, { passive: true });
    });
    setInterval(() => {
      const mins = Number(app.state.settings.autoLockMinutes) || 0;
      if (mins > 0 && app.state.pinSecurity && !document.getElementById('lockScreen').classList.contains('open')) {
        if (Date.now() - app.lastActivityAt > mins * 60000) {
          app.showLockScreen();
        }
      }
    }, 15000);
  }

  /* ==================== ANDROID WEBVIEW LIFECYCLE & BRIDGE HOOKS ==================== */
  window.khataAndroidBack = function () {
    if (document.getElementById('lockScreen').classList.contains('open')) {
      return false; // Let Android minimize/exit when locked
    }
    if (document.getElementById('modalOverlay').classList.contains('open')) {
      app.closeModal();
      return true;
    }
    if (app.state.activeTab === 'more' && app.state.activeMoreSub) {
      app.state.activeMoreSub = null;
      app.switchTab('more');
      return true;
    }
    if (app.state.activeTab !== 'home') {
      app.switchTab('home');
      return true;
    }
    return false;
  };

  window.khataAppPaused = function () {
    app.lastPausedAt = Date.now();
  };

  window.khataAppResumed = function () {
    const mins = Number(app.state.settings.autoLockMinutes) || 0;
    if (mins > 0 && app.state.pinSecurity && app.lastPausedAt) {
      if (Date.now() - app.lastPausedAt >= mins * 60000) {
        app.showLockScreen();
      }
    }
    app.lastPausedAt = null;
  };

  window.khataSetSafeArea = function (topPx, bottomPx) {
    document.documentElement.style.setProperty('--safe-top', `${Math.max(0, Number(topPx) || 0)}px`);
    document.documentElement.style.setProperty('--safe-bottom', `${Math.max(0, Number(bottomPx) || 0)}px`);
  };

  window.khataImportFileContent = function (filename, content) {
    const hint = String(filename || '').toLowerCase().endsWith('.csv') ? 'csv' : 'json';
    app.handleBackupImportText(content, hint);
  };

  /* ==================== BOOT ==================== */
  async function boot() {
    // Apply lightweight prefs synchronously first
    const prefs = DB.loadLightweightPrefs();
    app.state.settings = prefs;
    applyThemeAndLang();
    bindGlobalEvents();

    try {
      const loaded = await DB.initializeAndLoadAll();
      Object.assign(app.state, loaded);
      applyThemeAndLang();
      await app.runRecurringScheduler();
      await app.saveAutoSnapshot(false);
      app.renderAll();

      if (loaded.migrationResult && loaded.migrationResult.count > 0) {
        app.toast(app.state.settings.language === 'en'
          ? `Migrated ${loaded.migrationResult.count} records from khata_v1`
          : `পুরনো খাতা থেকে ${I18n.formatDigits(loaded.migrationResult.count, app.state.settings.numberFormat)}টি লেনদেন নিরাপদে যুক্ত হয়েছে`);
      }

      if (app.state.pinSecurity) {
        app.showLockScreen();
      }
    } catch (err) {
      console.error('Boot error:', err);
      app.toast('ডেটাবেস লোড করতে সমস্যা হয়েছে');
    }
  }

  root.SmartKhataApp = app;
  document.addEventListener('DOMContentLoaded', boot);
})(window);
