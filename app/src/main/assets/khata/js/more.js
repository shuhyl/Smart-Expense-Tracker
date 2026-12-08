/**
 * Smart Khata Pro - More Hub & 9 Sub-Modules
 * Savings, Debts, Accounts, Categories, Recurring, Reminders, Backup/Restore, Settings, About.
 */
(function (root) {
  'use strict';

  const ICON_CHOICES = ['🍚', '🛒', '🚌', '🏠', '💡', '💊', '📚', '🛍️', '🎬', '📱', '👨‍👩‍👧‍👦', '📦', '💼', '🏪', '💻', '🎁', '⭐', '💰', '🚗', '✈️', '☕', '🧾', '🏦', '🎓', '🏋️', '🐾'];
  const COLOR_CHOICES = ['#0d9488', '#16a34a', '#0284c7', '#6366f1', '#8b5cf6', '#ec4899', '#e11d48', '#f59e0b', '#eab308', '#64748b'];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMoreHub(app) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const tiles = [
      { id: 'savings', icon: '🏦', title: I18n.t('modSavings', lang), sub: I18n.t('modSavingsSub', lang) },
      { id: 'debts', icon: '🤝', title: I18n.t('modDebts', lang), sub: I18n.t('modDebtsSub', lang) },
      { id: 'accounts', icon: '💳', title: I18n.t('modAccounts', lang), sub: I18n.t('modAccountsSub', lang) },
      { id: 'categories', icon: '🏷️', title: I18n.t('modCategories', lang), sub: I18n.t('modCategoriesSub', lang) },
      { id: 'recurring', icon: '🔁', title: I18n.t('modRecurring', lang), sub: I18n.t('modRecurringSub', lang) },
      { id: 'reminders', icon: '🔔', title: I18n.t('modReminders', lang), sub: I18n.t('modRemindersSub', lang) },
      { id: 'backup', icon: '💾', title: I18n.t('modBackup', lang), sub: I18n.t('modBackupSub', lang) },
      { id: 'settings', icon: '⚙️', title: I18n.t('modSettings', lang), sub: I18n.t('modSettingsSub', lang) },
      { id: 'about', icon: 'ℹ️', title: I18n.t('modAbout', lang), sub: I18n.t('modAboutSub', lang) }
    ];

    document.getElementById('moreHubHeading').textContent = I18n.t('moreHubTitle', lang);
    const grid = document.getElementById('moreGrid');
    grid.innerHTML = tiles.map((item) => `
      <button class="more-tile" data-sub="${item.id}">
        <div class="more-tile-ic" aria-hidden="true">${item.icon}</div>
        <div>
          <b>${esc(item.title)}</b>
          <small>${esc(item.sub)}</small>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('.more-tile').forEach((btn) => {
      btn.onclick = () => app.openMoreSub(btn.dataset.sub);
    });
  }

  function renderSubView(app, subId) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const titleEl = document.getElementById('subviewTitle');
    const actionEl = document.getElementById('subviewAction');
    const bodyEl = document.getElementById('subviewBody');
    actionEl.innerHTML = '';

    const map = {
      savings: () => renderSavings(app, titleEl, actionEl, bodyEl, lang, I18n),
      debts: () => renderDebts(app, titleEl, actionEl, bodyEl, lang, I18n),
      accounts: () => renderAccounts(app, titleEl, actionEl, bodyEl, lang, I18n),
      categories: () => renderCategories(app, titleEl, actionEl, bodyEl, lang, I18n),
      recurring: () => renderRecurring(app, titleEl, actionEl, bodyEl, lang, I18n),
      reminders: () => renderReminders(app, titleEl, actionEl, bodyEl, lang, I18n),
      backup: () => renderBackup(app, titleEl, actionEl, bodyEl, lang, I18n),
      settings: () => renderSettings(app, titleEl, actionEl, bodyEl, lang, I18n),
      about: () => renderAbout(app, titleEl, actionEl, bodyEl, lang, I18n)
    };
    if (map[subId]) map[subId]();
  }

  /* ==================== 1. SAVINGS GOALS ==================== */
  function renderSavings(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('savingsGoals', lang);
    actionEl.innerHTML = `<button class="btn pri" id="addGoalBtn" style="min-height:40px;padding:8px 12px">+ ${lang === 'en' ? 'Goal' : 'নতুন'}</button>`;
    document.getElementById('addGoalBtn').onclick = () => openGoalModal(app);

    const goals = app.state.savings;
    const totalSaved = goals.reduce((s, g) => s + (Number(g.currentAmount) || 0), 0);

    let html = `<div class="kpi-strip"><div class="kpi-box"><small>${lang === 'en' ? 'Total Saved' : 'মোট সঞ্চয়'}</small><b class="text-inc">${esc(I18n.formatMoney(totalSaved, app.state.settings))}</b></div>
      <div class="kpi-box"><small>${lang === 'en' ? 'Active Goals' : 'সক্রিয় লক্ষ্য'}</small><b>${esc(I18n.formatDigits(goals.length, app.state.settings.numberFormat))}</b></div></div>`;

    if (!goals.length) {
      html += `<div class="card empty-state"><div>🏦</div><p>${lang === 'en' ? 'No savings goals yet. Create your first goal!' : 'এখনো কোনো সঞ্চয় লক্ষ্য নেই। নতুন লক্ষ্য তৈরি করুন!'}</p></div>`;
    } else {
      html += goals.map((g) => {
        const cur = Number(g.currentAmount) || 0;
        const tgt = Number(g.targetAmount) || 1;
        const pct = Math.min(100, Math.round((cur / tgt) * 100));
        const done = cur >= tgt;
        return `<div class="card">
          <div class="card-head">
            <div>
              <h3>🎯 ${esc(g.name)}</h3>
              ${g.targetDate ? `<small class="muted-text">${lang === 'en' ? 'Target' : 'লক্ষ্য তারিখ'}: ${esc(I18n.formatDate(g.targetDate, app.state.settings))}</small>` : ''}
            </div>
            <span class="badge ${done ? 'ok' : 'info'}">${done ? (lang === 'en' ? 'Completed!' : 'লক্ষ্য পূর্ণ!') : I18n.formatDigits(pct, app.state.settings.numberFormat) + '%'}</span>
          </div>
          <div class="prog-track lg"><div class="prog-fill" style="width:${pct}%;background:${done ? 'var(--inc)' : 'var(--pri)'}"></div></div>
          <div class="card-head" style="margin-bottom:8px">
            <small>${esc(I18n.formatMoney(cur, app.state.settings))}</small>
            <b>${esc(I18n.formatMoney(tgt, app.state.settings))}</b>
          </div>
          <div class="btn-row" style="margin-top:6px">
            <button class="btn pri" data-sav-dep="${esc(g.id)}">+ ${esc(I18n.t('deposit', lang))}</button>
            <button class="btn sec" data-sav-wit="${esc(g.id)}">− ${esc(I18n.t('withdraw', lang))}</button>
            <button class="btn outline" data-sav-del="${esc(g.id)}" style="flex:0 0 auto;width:48px" aria-label="Delete">🗑️</button>
          </div>
        </div>`;
      }).join('');
    }
    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll('[data-sav-dep]').forEach((b) => { b.onclick = () => openSavingsMoveModal(app, b.dataset.savDep, 'deposit'); });
    bodyEl.querySelectorAll('[data-sav-wit]').forEach((b) => { b.onclick = () => openSavingsMoveModal(app, b.dataset.savWit, 'withdraw'); });
    bodyEl.querySelectorAll('[data-sav-del]').forEach((b) => {
      b.onclick = () => app.confirmAction(lang === 'en' ? 'Delete this savings goal?' : 'এই সঞ্চয় লক্ষ্যটি মুছে ফেলবেন?', async () => {
        await root.KhataDB.deleteItem('savings', b.dataset.savDel);
        app.state.savings = app.state.savings.filter((x) => x.id !== b.dataset.savDel);
        app.toast(lang === 'en' ? 'Goal deleted' : 'লক্ষ্য মুছে ফেলা হয়েছে');
        app.renderAll();
      });
    });
  }

  function openGoalModal(app) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    app.openModal(I18n.t('addGoal', lang), `
      <label class="fld-lbl">${lang === 'en' ? 'Goal Name' : 'লক্ষ্যের নাম'}</label>
      <input id="gName" type="text" placeholder="${lang === 'en' ? 'e.g. Emergency Fund' : 'যেমন: জরুরি তহবিল / ল্যাপটপ'}">
      <label class="fld-lbl">${lang === 'en' ? 'Target Amount' : 'লক্ষ্যমাত্রা (টাকা)'}</label>
      <input id="gTarget" type="number" inputmode="decimal" placeholder="50000">
      <label class="fld-lbl">${lang === 'en' ? 'Initial Saved (Optional)' : 'বর্তমান জমা (ঐচ্ছিক)'}</label>
      <input id="gInitial" type="number" inputmode="decimal" value="0">
      <label class="fld-lbl">${lang === 'en' ? 'Target Date (Optional)' : 'লক্ষ্য তারিখ (ঐচ্ছিক)'}</label>
      <input id="gDate" type="date">
      <div class="btn-row">
        <button class="btn sec" id="gCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="gSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.getElementById('gCancel').onclick = () => app.closeModal();
    document.getElementById('gSave').onclick = async () => {
      const name = document.getElementById('gName').value.trim();
      const targetAmount = Number(document.getElementById('gTarget').value);
      const currentAmount = Math.max(0, Number(document.getElementById('gInitial').value) || 0);
      const targetDate = document.getElementById('gDate').value || '';
      if (!name) return app.toast(lang === 'en' ? 'Enter goal name' : 'লক্ষ্যের নাম লিখুন');
      if (!(targetAmount > 0)) return app.toast(lang === 'en' ? 'Enter valid target amount' : 'সঠিক লক্ষ্যমাত্রা লিখুন');
      const goal = {
        id: root.KhataEngine.generateId('sav'),
        name,
        targetAmount,
        currentAmount,
        targetDate,
        createdAt: Date.now()
      };
      await root.KhataDB.putItem('savings', goal);
      app.state.savings.push(goal);
      app.closeModal();
      app.toast(lang === 'en' ? 'Savings goal created' : 'সঞ্চয় লক্ষ্য তৈরি হয়েছে');
      app.renderAll();
    };
  }

  function openSavingsMoveModal(app, goalId, mode) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const goal = app.state.savings.find((g) => g.id === goalId);
    if (!goal) return;
    const accOpts = app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');
    const title = mode === 'deposit' ? `${I18n.t('deposit', lang)}: ${goal.name}` : `${I18n.t('withdraw', lang)}: ${goal.name}`;

    app.openModal(title, `
      <p class="muted-text">${lang === 'en' ? 'Moves funds between account and goal without inflating income/expense.' : 'অ্যাকাউন্টের সাথে সঞ্চয় সমন্বয় হবে (আয়/ব্যয় হিসেবে গণনা হবে না)।'}</p>
      <label class="fld-lbl">${I18n.t('amount', lang)}</label>
      <input id="smAmt" type="number" inputmode="decimal" placeholder="1000">
      <label class="fld-lbl">${I18n.t('account', lang)}</label>
      <select id="smAcc">${accOpts}</select>
      <label class="fld-lbl">${I18n.t('date', lang)}</label>
      <input id="smDate" type="date" value="${root.KhataEngine.localIsoDate()}">
      <div class="btn-row">
        <button class="btn sec" id="smCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="smSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.getElementById('smCancel').onclick = () => app.closeModal();
    document.getElementById('smSave').onclick = async () => {
      const amt = Number(document.getElementById('smAmt').value);
      const accountId = document.getElementById('smAcc').value;
      const date = document.getElementById('smDate').value || root.KhataEngine.localIsoDate();
      if (!(amt > 0)) return app.toast(lang === 'en' ? 'Invalid amount' : 'সঠিক পরিমাণ লিখুন');
      if (mode === 'withdraw' && amt > (Number(goal.currentAmount) || 0)) {
        return app.toast(lang === 'en' ? 'Insufficient savings balance' : 'সঞ্চয় তহবিলে পর্যাপ্ত টাকা নেই');
      }

      const updatedGoal = {
        ...goal,
        currentAmount: mode === 'deposit' ? (Number(goal.currentAmount) || 0) + amt : (Number(goal.currentAmount) || 0) - amt
      };
      const moveTx = {
        id: root.KhataEngine.generateId('savtx'),
        type: mode === 'deposit' ? 'savings_deposit' : 'savings_withdraw',
        amount: amt,
        accountId,
        savingsGoalId: goal.id,
        date,
        time: root.KhataEngine.localTimeHHMM(),
        description: `${mode === 'deposit' ? (lang === 'en' ? 'Savings Deposit' : 'সঞ্চয়ে জমা') : (lang === 'en' ? 'Savings Withdraw' : 'সঞ্চয় উত্তোলন')}: ${goal.name}`,
        note: '',
        paymentMethod: 'transfer',
        tags: ['savings'],
        createdAt: Date.now()
      };

      await root.KhataDB.putItem('savings', updatedGoal);
      await root.KhataDB.putItem('transactions', moveTx);
      app.state.savings = app.state.savings.map((g) => (g.id === goal.id ? updatedGoal : g));
      app.state.transactions.push(moveTx);
      app.closeModal();
      if (mode === 'deposit' && updatedGoal.currentAmount >= updatedGoal.targetAmount) {
        app.toast('🎉 ' + I18n.t('goalCompleted', lang));
      } else {
        app.toast(lang === 'en' ? 'Savings updated' : 'সঞ্চয় হিসাব হালনাগাদ হয়েছে');
      }
      app.renderAll();
    };
  }

  /* ==================== 2. DEBTS & LENDING ==================== */
  function renderDebts(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('debtsTitle', lang);
    actionEl.innerHTML = `<button class="btn pri" id="addDebtBtn" style="min-height:40px;padding:8px 12px">+ ${lang === 'en' ? 'Debt' : 'নতুন'}</button>`;
    document.getElementById('addDebtBtn').onclick = () => app.openDebtModal();

    const summary = root.KhataEngine.computeDebtSummary(app.state.debts);
    let html = `<div class="kpi-strip">
      <div class="kpi-box"><small>${esc(I18n.t('receivable', lang))}</small><b class="text-inc">${esc(I18n.formatMoney(summary.totalReceivable, app.state.settings))}</b></div>
      <div class="kpi-box"><small>${esc(I18n.t('payable', lang))}</small><b class="text-exp">${esc(I18n.formatMoney(summary.totalPayable, app.state.settings))}</b></div>
    </div>`;

    if (!summary.debts.length) {
      html += `<div class="card empty-state"><div>🤝</div><p>${lang === 'en' ? 'No debt or lending records yet.' : 'এখনো কোনো ধার বা ঋণের হিসাব নেই।'}</p></div>`;
    } else {
      const sorted = [...summary.debts].sort((a, b) => Number(a.isSettled) - Number(b.isSettled) || (b.createdAt || 0) - (a.createdAt || 0));
      html += sorted.map((d) => {
        const isLent = d.type === 'lent';
        const statusBadge = d.isSettled
          ? `<span class="badge ok">${esc(I18n.t('settled', lang))}</span>`
          : d.isOverdue
            ? `<span class="badge danger">${esc(I18n.t('overdue', lang))}</span>`
            : d.paidAmount > 0
              ? `<span class="badge warn">${esc(I18n.t('partialPaid', lang))}</span>`
              : `<span class="badge info">${isLent ? esc(I18n.t('lentLabel', lang)) : esc(I18n.t('borrowedLabel', lang))}</span>`;

        const payHist = (d.payments || []).length
          ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:12px">
              <b>${lang === 'en' ? 'Payment History:' : 'পরিশোধের ইতিহাস:'}</b>
              ${d.payments.map((p) => `<div class="muted-text">• ${esc(I18n.formatDate(p.date, app.state.settings))} — ${esc(I18n.formatMoney(p.amount, app.state.settings))} ${p.note ? '(' + esc(p.note) + ')' : ''}</div>`).join('')}
            </div>`
          : '';

        return `<div class="card">
          <div class="card-head">
            <div>
              <h3>${isLent ? '📤' : '📥'} ${esc(d.personName)}</h3>
              <small class="muted-text">${d.phone ? esc(d.phone) + ' • ' : ''}${esc(I18n.formatDate(d.date, app.state.settings))}${d.dueDate ? ' → ' + esc(I18n.formatDate(d.dueDate, app.state.settings)) : ''}</small>
            </div>
            ${statusBadge}
          </div>
          <div class="kpi-strip" style="margin-bottom:6px">
            <div class="kpi-box"><small>${lang === 'en' ? 'Total / Paid' : 'মোট / পরিশোধ'}</small><b>${esc(I18n.formatMoney(d.amount, app.state.settings))} <small class="muted-text">/ ${esc(I18n.formatMoney(d.paidAmount, app.state.settings))}</small></b></div>
            <div class="kpi-box"><small>${I18n.t('remaining', lang)}</small><b class="${isLent ? 'text-inc' : 'text-exp'}">${esc(I18n.formatMoney(d.remainingAmount, app.state.settings))}</b></div>
          </div>
          ${d.note ? `<p class="muted-text">${esc(d.note)}</p>` : ''}
          ${payHist}
          <div class="btn-row" style="margin-top:10px">
            ${!d.isSettled ? `<button class="btn pri" data-dbt-pay="${esc(d.id)}">${esc(I18n.t('recordPayment', lang))}</button>
            <button class="btn sec" data-dbt-settle="${esc(d.id)}">${esc(I18n.t('fullSettle', lang))}</button>` : ''}
            <button class="btn outline" data-dbt-del="${esc(d.id)}" style="flex:0 0 auto;width:48px" aria-label="Delete">🗑️</button>
          </div>
        </div>`;
      }).join('');
    }
    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll('[data-dbt-pay]').forEach((b) => { b.onclick = () => openDebtPayModal(app, b.dataset.dbtPay, false); });
    bodyEl.querySelectorAll('[data-dbt-settle]').forEach((b) => { b.onclick = () => openDebtPayModal(app, b.dataset.dbtSettle, true); });
    bodyEl.querySelectorAll('[data-dbt-del]').forEach((b) => {
      b.onclick = () => app.confirmAction(lang === 'en' ? 'Delete this debt record?' : 'এই ঋণের রেকর্ড মুছে ফেলবেন?', async () => {
        await root.KhataDB.deleteItem('debts', b.dataset.dbtDel);
        app.state.debts = app.state.debts.filter((x) => x.id !== b.dataset.dbtDel);
        app.toast(lang === 'en' ? 'Debt deleted' : 'মুছে ফেলা হয়েছে');
        app.renderAll();
      });
    });
  }

  function openDebtPayModal(app, debtId, isFullSettle) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const summary = root.KhataEngine.computeDebtSummary(app.state.debts);
    const debt = summary.debts.find((d) => d.id === debtId);
    if (!debt) return;
    const accOpts = `<option value="">${lang === 'en' ? 'Do not adjust account balance' : 'অ্যাকাউন্ট ব্যালেন্স পরিবর্তন নয়'}</option>` +
      app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');

    app.openModal(`${isFullSettle ? I18n.t('fullSettle', lang) : I18n.t('recordPayment', lang)}: ${debt.personName}`, `
      <label class="fld-lbl">${I18n.t('amount', lang)} (${I18n.t('remaining', lang)}: ${esc(I18n.formatMoney(debt.remainingAmount, app.state.settings))})</label>
      <input id="dpAmt" type="number" inputmode="decimal" value="${debt.remainingAmount}">
      <label class="fld-lbl">${I18n.t('account', lang)}</label>
      <select id="dpAcc">${accOpts}</select>
      <label class="fld-lbl">${I18n.t('date', lang)}</label>
      <input id="dpDate" type="date" value="${root.KhataEngine.localIsoDate()}">
      <label class="fld-lbl">${I18n.t('note', lang)}</label>
      <input id="dpNote" type="text" placeholder="${lang === 'en' ? 'e.g. Partial installment' : 'যেমন: ১ম কিস্তি'}">
      <div class="btn-row">
        <button class="btn sec" id="dpCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="dpSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.getElementById('dpCancel').onclick = () => app.closeModal();
    document.getElementById('dpSave').onclick = async () => {
      const amt = Number(document.getElementById('dpAmt').value);
      const accountId = document.getElementById('dpAcc').value;
      const date = document.getElementById('dpDate').value || root.KhataEngine.localIsoDate();
      const note = document.getElementById('dpNote').value.trim();
      if (!(amt > 0) || amt > debt.remainingAmount + 0.01) {
        return app.toast(lang === 'en' ? 'Amount exceeds remaining debt' : 'বাকি টাকার চেয়ে বেশি হতে পারবে না');
      }
      const rawDebt = app.state.debts.find((x) => x.id === debtId);
      const payment = { id: root.KhataEngine.generateId('pay'), amount: amt, date, accountId: accountId || null, note };
      const updated = { ...rawDebt, payments: [...(rawDebt.payments || []), payment] };
      await root.KhataDB.putItem('debts', updated);
      app.state.debts = app.state.debts.map((x) => (x.id === debtId ? updated : x));

      if (accountId) {
        // lent repaid -> money comes into account (debt_in); borrowed repaid -> money goes out (debt_out)
        const flowTx = {
          id: root.KhataEngine.generateId('dbttx'),
          type: rawDebt.type === 'lent' ? 'debt_in' : 'debt_out',
          amount: amt,
          accountId,
          debtId: rawDebt.id,
          date,
          time: root.KhataEngine.localTimeHHMM(),
          description: `${rawDebt.type === 'lent' ? (lang === 'en' ? 'Debt Collected' : 'পাওনা আদায়') : (lang === 'en' ? 'Debt Repaid' : 'দেনা পরিশোধ')}: ${rawDebt.personName}`,
          note,
          paymentMethod: 'cash',
          tags: ['debt'],
          createdAt: Date.now()
        };
        await root.KhataDB.putItem('transactions', flowTx);
        app.state.transactions.push(flowTx);
      }

      app.closeModal();
      app.toast(lang === 'en' ? 'Payment recorded' : 'পরিশোধ সংরক্ষণ করা হয়েছে');
      app.renderAll();
    };
  }

  /* ==================== 3. ACCOUNTS ==================== */
  function renderAccounts(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modAccounts', lang);
    actionEl.innerHTML = `<button class="btn pri" id="addAccBtn" style="min-height:40px;padding:8px 12px">+ ${lang === 'en' ? 'Account' : 'নতুন'}</button>`;
    document.getElementById('addAccBtn').onclick = () => openAccountModal(app, null);

    const balances = root.KhataEngine.computeAccountBalances(app.state.accounts, app.state.transactions);
    const total = Object.values(balances).reduce((s, v) => s + v, 0);

    let html = `<div class="kpi-strip"><div class="kpi-box"><small>${esc(I18n.t('totalBalance', lang))}</small><b>${esc(I18n.formatMoney(total, app.state.settings))}</b></div>
      <div class="kpi-box"><small>${lang === 'en' ? 'Total Accounts' : 'মোট অ্যাকাউন্ট'}</small><b>${esc(I18n.formatDigits(app.state.accounts.length, app.state.settings.numberFormat))}</b></div></div>`;

    html += app.state.accounts.map((a) => {
      const bal = balances[a.id] || 0;
      return `<div class="card">
        <div class="card-head">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 160px">
            <div class="tx-icon" style="background:${a.color}22">${a.icon}</div>
            <div style="min-width:0">
              <b style="display:block;overflow-wrap:anywhere">${esc(I18n.catName(a, lang))}</b>
              <small class="muted-text" style="display:block;overflow-wrap:anywhere">${esc(a.type.toUpperCase())}${a.description ? ' • ' + esc(a.description) : ''}</small>
            </div>
          </div>
          <div style="text-align:right;max-width:100%">
            <b style="font-size:17px" class="${bal < 0 ? 'text-exp' : 'text-inc'}">${esc(I18n.formatMoney(bal, app.state.settings))}</b>
            <small class="muted-text" style="display:block">${lang === 'en' ? 'Open:' : 'শুরু:'} ${esc(I18n.formatMoney(a.openingBalance || 0, app.state.settings))}</small>
          </div>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn sec" data-acc-trf="${esc(a.id)}">⇄ ${esc(I18n.t('typeTransfer', lang))}</button>
          <button class="btn outline" data-acc-edit="${esc(a.id)}">${esc(I18n.t('edit', lang))}</button>
        </div>
      </div>`;
    }).join('');
    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll('[data-acc-trf]').forEach((b) => {
      b.onclick = () => app.openTxModal('transfer', null, { accountId: b.dataset.accTrf });
    });
    bodyEl.querySelectorAll('[data-acc-edit]').forEach((b) => {
      const acc = app.state.accounts.find((x) => x.id === b.dataset.accEdit);
      b.onclick = () => openAccountModal(app, acc);
    });
  }

  function openAccountModal(app, existing) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const accTypes = [
      { v: 'cash', l: lang === 'en' ? 'Cash' : 'ক্যাশ', ic: '💵', c: '#16a34a' },
      { v: 'bank', l: lang === 'en' ? 'Bank' : 'ব্যাংক', ic: '🏦', c: '#0284c7' },
      { v: 'bkash', l: 'bKash / বিকাশ', ic: '📲', c: '#e2136e' },
      { v: 'nagad', l: 'Nagad / নগদ', ic: '📱', c: '#f97316' },
      { v: 'rocket', l: 'Rocket / রকেট', ic: '🚀', c: '#8b5cf6' },
      { v: 'mobile_banking', l: lang === 'en' ? 'Mobile Banking' : 'মোবাইল ব্যাংকিং', ic: '💳', c: '#0d9488' },
      { v: 'other', l: lang === 'en' ? 'Other' : 'অন্যান্য', ic: '🪙', c: '#64748b' }
    ];
    app.openModal(existing ? (lang === 'en' ? 'Edit Account' : 'অ্যাকাউন্ট সম্পাদনা') : (lang === 'en' ? 'New Account' : 'নতুন অ্যাকাউন্ট'), `
      <label class="fld-lbl">${lang === 'en' ? 'Account Name (Bengali)' : 'অ্যাকাউন্টের নাম'}</label>
      <input id="acNameBn" type="text" value="${esc(existing ? existing.nameBn : '')}" placeholder="যেমন: নগদ / ডাচ-বাংলা ব্যাংক">
      <label class="fld-lbl">${lang === 'en' ? 'Account Name (English, Optional)' : 'ইংরেজি নাম (ঐচ্ছিক)'}</label>
      <input id="acNameEn" type="text" value="${esc(existing ? existing.nameEn : '')}" placeholder="e.g. Nagad Wallet">
      <label class="fld-lbl">${lang === 'en' ? 'Account Type' : 'অ্যাকাউন্টের ধরন'}</label>
      <select id="acType">${accTypes.map((t) => `<option value="${t.v}" ${existing && existing.type === t.v ? 'selected' : ''}>${t.ic} ${t.l}</option>`).join('')}</select>
      <label class="fld-lbl">${lang === 'en' ? 'Opening Balance' : 'প্রারম্ভিক ব্যালেন্স (৳)'}</label>
      <input id="acOpen" type="number" inputmode="decimal" value="${existing ? (existing.openingBalance || 0) : 0}">
      <label class="fld-lbl">${lang === 'en' ? 'Description (Optional)' : 'বিবরণ (ঐচ্ছিক)'}</label>
      <input id="acDesc" type="text" value="${esc(existing ? existing.description || '' : '')}">
      <div class="btn-row">
        <button class="btn sec" id="acCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="acSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.getElementById('acCancel').onclick = () => app.closeModal();
    document.getElementById('acSave').onclick = async () => {
      const nameBn = document.getElementById('acNameBn').value.trim();
      const nameEn = document.getElementById('acNameEn').value.trim() || nameBn;
      const type = document.getElementById('acType').value;
      const openingBalance = Number(document.getElementById('acOpen').value) || 0;
      const description = document.getElementById('acDesc').value.trim();
      if (!nameBn) return app.toast(lang === 'en' ? 'Enter account name' : 'অ্যাকাউন্টের নাম লিখুন');
      const meta = accTypes.find((t) => t.v === type) || accTypes[0];
      const item = existing
        ? { ...existing, nameBn, nameEn, type, openingBalance, description, icon: meta.ic, color: meta.c }
        : { id: root.KhataEngine.generateId('acc'), nameBn, nameEn, type, openingBalance, description, icon: meta.ic, color: meta.c };
      await root.KhataDB.putItem('accounts', item);
      if (existing) app.state.accounts = app.state.accounts.map((x) => (x.id === item.id ? item : x));
      else app.state.accounts.push(item);
      app.closeModal();
      app.toast(lang === 'en' ? 'Account saved' : 'অ্যাকাউন্ট সংরক্ষিত হয়েছে');
      app.renderAll();
    };
  }

  /* ==================== 4. CATEGORIES ==================== */
  function renderCategories(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modCategories', lang);
    actionEl.innerHTML = `<button class="btn pri" id="addCatBtn" style="min-height:40px;padding:8px 12px">+ ${lang === 'en' ? 'Category' : 'নতুন'}</button>`;
    document.getElementById('addCatBtn').onclick = () => openCategoryModal(app, null);

    const txCounts = {};
    const txTotals = {};
    app.state.transactions.forEach((tx) => {
      if (tx.categoryId) {
        txCounts[tx.categoryId] = (txCounts[tx.categoryId] || 0) + 1;
        txTotals[tx.categoryId] = (txTotals[tx.categoryId] || 0) + (Number(tx.amount) || 0);
      }
    });

    const renderGroup = (type, title) => {
      const list = app.state.categories.filter((c) => c.type === type);
      return `<div class="card"><div class="card-head"><h3>${esc(title)}</h3><span class="badge neutral">${I18n.formatDigits(list.length, app.state.settings.numberFormat)}</span></div>` +
        list.map((c) => {
          const used = txCounts[c.id] || 0;
          const tot = txTotals[c.id] || 0;
          return `<div class="setting-row">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 160px">
              <div class="tx-icon" style="background:${c.color}22;width:38px;height:38px">${c.icon}</div>
              <div style="min-width:0">
                <b style="display:block;overflow-wrap:anywhere">${esc(I18n.catName(c, lang))}</b>
                <small class="muted-text" style="display:block">${esc(I18n.formatMoney(tot, app.state.settings))} • ${I18n.formatDigits(used, app.state.settings.numberFormat)} ${lang === 'en' ? 'tx' : 'টি'}</small>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex:none">
              <button class="link-btn" data-cat-edit="${esc(c.id)}">${esc(I18n.t('edit', lang))}</button>
              ${used === 0 ? `<button class="link-btn text-exp" data-cat-del="${esc(c.id)}">✕</button>` : ''}
            </div>
          </div>`;
        }).join('') + `</div>`;
    };

    bodyEl.innerHTML = renderGroup('expense', I18n.t('typeExpense', lang)) + renderGroup('income', I18n.t('typeIncome', lang));
    bodyEl.querySelectorAll('[data-cat-edit]').forEach((b) => {
      const cat = app.state.categories.find((c) => c.id === b.dataset.catEdit);
      b.onclick = () => openCategoryModal(app, cat);
    });
    bodyEl.querySelectorAll('[data-cat-del]').forEach((b) => {
      b.onclick = () => app.confirmAction(lang === 'en' ? 'Delete unused category?' : 'অব্যবহৃত ক্যাটাগরিটি মুছে ফেলবেন?', async () => {
        await root.KhataDB.deleteItem('categories', b.dataset.catDel);
        app.state.categories = app.state.categories.filter((c) => c.id !== b.dataset.catDel);
        app.toast(lang === 'en' ? 'Category deleted' : 'ক্যাটাগরি মুছে ফেলা হয়েছে');
        app.renderAll();
      });
    });
  }

  function openCategoryModal(app, existing) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    let selIcon = existing ? existing.icon : '🏷️';
    let selColor = existing ? existing.color : COLOR_CHOICES[0];

    app.openModal(existing ? (lang === 'en' ? 'Edit Category' : 'ক্যাটাগরি সম্পাদনা') : (lang === 'en' ? 'New Category' : 'নতুন ক্যাটাগরি'), `
      <label class="fld-lbl">${lang === 'en' ? 'Type' : 'ধরন'}</label>
      <select id="catType" ${existing ? 'disabled' : ''}>
        <option value="expense" ${!existing || existing.type === 'expense' ? 'selected' : ''}>${I18n.t('typeExpense', lang)}</option>
        <option value="income" ${existing && existing.type === 'income' ? 'selected' : ''}>${I18n.t('typeIncome', lang)}</option>
      </select>
      <label class="fld-lbl">${lang === 'en' ? 'Name (Bengali)' : 'নাম (বাংলা)'}</label>
      <input id="catBn" type="text" value="${esc(existing ? existing.nameBn : '')}" placeholder="যেমন: ইন্টারনেট">
      <label class="fld-lbl">${lang === 'en' ? 'Name (English)' : 'নাম (ইংরেজি)'}</label>
      <input id="catEn" type="text" value="${esc(existing ? existing.nameEn : '')}" placeholder="e.g. Internet">
      <label class="fld-lbl">${lang === 'en' ? 'Icon' : 'আইকন'}</label>
      <div class="chips-row" id="catIconGrid">${ICON_CHOICES.map((ic) => `<button type="button" class="chip ${ic === selIcon ? 'active' : ''}" data-ic="${ic}">${ic}</button>`).join('')}</div>
      <label class="fld-lbl">${lang === 'en' ? 'Color' : 'রঙ'}</label>
      <div class="chips-row" id="catColGrid">${COLOR_CHOICES.map((cl) => `<button type="button" class="chip ${cl === selColor ? 'active' : ''}" data-cl="${cl}" style="background:${cl};color:#fff;min-width:42px">${cl === selColor ? '✓' : ''}</button>`).join('')}</div>
      <div class="btn-row">
        <button class="btn sec" id="catCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="catSave">${I18n.t('save', lang)}</button>
      </div>
    `);
    document.querySelectorAll('#catIconGrid button').forEach((b) => {
      b.onclick = () => {
        selIcon = b.dataset.ic;
        document.querySelectorAll('#catIconGrid button').forEach((x) => x.classList.toggle('active', x.dataset.ic === selIcon));
      };
    });
    document.querySelectorAll('#catColGrid button').forEach((b) => {
      b.onclick = () => {
        selColor = b.dataset.cl;
        document.querySelectorAll('#catColGrid button').forEach((x) => {
          x.classList.toggle('active', x.dataset.cl === selColor);
          x.textContent = x.dataset.cl === selColor ? '✓' : '';
        });
      };
    });
    document.getElementById('catCancel').onclick = () => app.closeModal();
    document.getElementById('catSave').onclick = async () => {
      const type = existing ? existing.type : document.getElementById('catType').value;
      const nameBn = document.getElementById('catBn').value.trim();
      const nameEn = document.getElementById('catEn').value.trim() || nameBn;
      if (!nameBn) return app.toast(lang === 'en' ? 'Enter category name' : 'ক্যাটাগরির নাম লিখুন');
      const item = existing
        ? { ...existing, nameBn, nameEn, icon: selIcon, color: selColor }
        : { id: root.KhataEngine.generateId('cat'), type, nameBn, nameEn, icon: selIcon, color: selColor, isDefault: false };
      await root.KhataDB.putItem('categories', item);
      if (existing) app.state.categories = app.state.categories.map((c) => (c.id === item.id ? item : c));
      else app.state.categories.push(item);
      app.closeModal();
      app.toast(lang === 'en' ? 'Category saved' : 'ক্যাটাগরি সংরক্ষিত হয়েছে');
      app.renderAll();
    };
  }

  /* ==================== 5. RECURRING TRANSACTIONS ==================== */
  function renderRecurring(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modRecurring', lang);
    actionEl.innerHTML = `<button class="btn pri" id="addRecBtn" style="min-height:40px;padding:8px 12px">+ ${lang === 'en' ? 'Rule' : 'নতুন'}</button>`;
    document.getElementById('addRecBtn').onclick = () => openRecurringModal(app);

    const freqLbl = {
      daily: lang === 'en' ? 'Daily' : 'দৈনিক',
      weekly: lang === 'en' ? 'Weekly' : 'সাপ্তাহিক',
      monthly: lang === 'en' ? 'Monthly' : 'মাসিক',
      yearly: lang === 'en' ? 'Yearly' : 'বার্ষিক'
    };

    let html = `<div class="card"><div class="card-head"><span>${lang === 'en' ? 'Automatic scheduler checks on launch' : 'অ্যাপ চালু হলে প্রাপ্য লেনদেন স্বয়ংক্রিয়ভাবে যোগ হয়'}</span>
      <button class="link-btn" id="runRecNowBtn">${lang === 'en' ? 'Run Due' : 'এখনই চালান'}</button></div></div>`;

    if (!app.state.recurring.length) {
      html += `<div class="card empty-state"><div>🔁</div><p>${lang === 'en' ? 'No recurring transactions configured.' : 'কোনো পুনরাবৃত্ত লেনদেন যোগ করা হয়নি।'}</p></div>`;
    } else {
      html += app.state.recurring.map((r) => {
        const cat = app.state.categories.find((c) => c.id === r.categoryId);
        return `<div class="card">
          <div class="card-head">
            <div>
              <h3>${cat ? cat.icon : '🔁'} ${esc(r.title)}</h3>
              <small class="muted-text">${freqLbl[r.frequency] || r.frequency} • ${lang === 'en' ? 'Next:' : 'পরবর্তী:'} ${esc(I18n.formatDate(r.nextDueDate, app.state.settings))}</small>
            </div>
            <b class="${r.type === 'income' ? 'text-inc' : 'text-exp'}">${esc(I18n.formatMoney(r.amount, app.state.settings))}</b>
          </div>
          <div class="btn-row" style="margin-top:8px">
            <button class="btn ${r.enabled ? 'pri' : 'sec'}" data-rec-tog="${esc(r.id)}">${r.enabled ? (lang === 'en' ? 'Enabled' : 'সক্রিয়') : (lang === 'en' ? 'Paused' : 'বিরতি')}</button>
            <button class="btn outline" data-rec-del="${esc(r.id)}" style="flex:0 0 auto;width:48px" aria-label="Delete">🗑️</button>
          </div>
        </div>`;
      }).join('');
    }
    bodyEl.innerHTML = html;

    document.getElementById('runRecNowBtn').onclick = async () => {
      const added = await app.runRecurringScheduler();
      app.toast(added > 0 ? `${added} ${lang === 'en' ? 'recurring entries posted' : 'টি নির্ধারিত লেনদেন যোগ হয়েছে'}` : (lang === 'en' ? 'No due entries today' : 'আজ কোনো বাকি লেনদেন নেই'));
      app.renderAll();
    };
    bodyEl.querySelectorAll('[data-rec-tog]').forEach((b) => {
      b.onclick = async () => {
        const rule = app.state.recurring.find((x) => x.id === b.dataset.recTog);
        if (!rule) return;
        const updated = { ...rule, enabled: !rule.enabled };
        await root.KhataDB.putItem('recurring', updated);
        app.state.recurring = app.state.recurring.map((x) => (x.id === updated.id ? updated : x));
        app.renderAll();
      };
    });
    bodyEl.querySelectorAll('[data-rec-del]').forEach((b) => {
      b.onclick = () => app.confirmAction(lang === 'en' ? 'Delete recurring rule?' : 'পুনরাবৃত্ত নিয়মটি মুছে ফেলবেন?', async () => {
        await root.KhataDB.deleteItem('recurring', b.dataset.recDel);
        app.state.recurring = app.state.recurring.filter((x) => x.id !== b.dataset.recDel);
        app.renderAll();
      });
    });
  }

  function openRecurringModal(app) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const today = root.KhataEngine.localIsoDate();
    const renderCatOpts = (ty) => app.state.categories.filter((c) => c.type === ty).map((c) => `<option value="${esc(c.id)}">${c.icon} ${esc(I18n.catName(c, lang))}</option>`).join('');
    const accOpts = app.state.accounts.map((a) => `<option value="${esc(a.id)}">${a.icon} ${esc(I18n.catName(a, lang))}</option>`).join('');

    app.openModal(lang === 'en' ? 'New Recurring Rule' : 'নতুন পুনরাবৃত্ত লেনদেন', `
      <label class="fld-lbl">${lang === 'en' ? 'Title' : 'শিরোনাম'}</label>
      <input id="rcTitle" type="text" placeholder="${lang === 'en' ? 'e.g. Monthly Salary / House Rent' : 'যেমন: বাসা ভাড়া / মাসিক বেতন'}">
      <label class="fld-lbl">${lang === 'en' ? 'Type' : 'ধরন'}</label>
      <select id="rcType">
        <option value="expense">${I18n.t('typeExpense', lang)}</option>
        <option value="income">${I18n.t('typeIncome', lang)}</option>
      </select>
      <label class="fld-lbl">${I18n.t('amount', lang)}</label>
      <input id="rcAmt" type="number" inputmode="decimal" placeholder="10000">
      <label class="fld-lbl">${I18n.t('category', lang)}</label>
      <select id="rcCat">${renderCatOpts('expense')}</select>
      <label class="fld-lbl">${I18n.t('account', lang)}</label>
      <select id="rcAcc">${accOpts}</select>
      <label class="fld-lbl">${lang === 'en' ? 'Frequency' : 'পুনরাবৃত্তির সময়কাল'}</label>
      <select id="rcFreq">
        <option value="daily">${lang === 'en' ? 'Daily' : 'দৈনিক'}</option>
        <option value="weekly">${lang === 'en' ? 'Weekly' : 'সাপ্তাহিক'}</option>
        <option value="monthly" selected>${lang === 'en' ? 'Monthly' : 'মাসিক'}</option>
        <option value="yearly">${lang === 'en' ? 'Yearly' : 'বার্ষিক'}</option>
      </select>
      <div class="filter-grid two-col">
        <div><label class="fld-lbl">${lang === 'en' ? 'Start Date' : 'শুরুর তারিখ'}</label><input id="rcStart" type="date" value="${today}"></div>
        <div><label class="fld-lbl">${lang === 'en' ? 'End Date (Opt)' : 'শেষ তারিখ (ঐচ্ছিক)'}</label><input id="rcEnd" type="date"></div>
      </div>
      <div class="btn-row">
        <button class="btn sec" id="rcCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="rcSave">${I18n.t('save', lang)}</button>
      </div>
    `);

    document.getElementById('rcType').onchange = (e) => {
      document.getElementById('rcCat').innerHTML = renderCatOpts(e.target.value);
    };
    document.getElementById('rcCancel').onclick = () => app.closeModal();
    document.getElementById('rcSave').onclick = async () => {
      const title = document.getElementById('rcTitle').value.trim();
      const amount = Number(document.getElementById('rcAmt').value);
      const startDate = document.getElementById('rcStart').value || today;
      const endDate = document.getElementById('rcEnd').value || '';
      if (!title) return app.toast(lang === 'en' ? 'Enter title' : 'শিরোনাম লিখুন');
      if (!(amount > 0)) return app.toast(lang === 'en' ? 'Enter valid amount' : 'সঠিক টাকা লিখুন');
      const rule = {
        id: root.KhataEngine.generateId('rec'),
        title,
        type: document.getElementById('rcType').value,
        amount,
        categoryId: document.getElementById('rcCat').value,
        accountId: document.getElementById('rcAcc').value,
        frequency: document.getElementById('rcFreq').value,
        startDate,
        endDate: endDate || null,
        nextDueDate: startDate,
        enabled: true,
        createdAt: Date.now()
      };
      await root.KhataDB.putItem('recurring', rule);
      app.state.recurring.push(rule);
      await app.runRecurringScheduler();
      app.closeModal();
      app.toast(lang === 'en' ? 'Recurring rule saved' : 'পুনরাবৃত্ত লেনদেন সংরক্ষিত হয়েছে');
      app.renderAll();
    };
  }

  /* ==================== 6. REMINDERS ==================== */
  function renderReminders(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modReminders', lang);
    const items = app.getUpcomingRemindersList();
    if (!items.length) {
      bodyEl.innerHTML = `<div class="card empty-state"><div>🔔</div><p>${esc(I18n.t('noUpcoming', lang))}</p></div>`;
      return;
    }
    bodyEl.innerHTML = items.map((it) => `
      <div class="card">
        <div class="card-head">
          <div>
            <b>${it.icon} ${esc(it.title)}</b>
            <small class="muted-text" style="display:block">${esc(it.subtitle)}</small>
          </div>
          <div style="text-align:right">
            <b class="${it.kind === 'debt_lent' ? 'text-inc' : 'text-exp'}">${esc(I18n.formatMoney(it.amount, app.state.settings))}</b>
            <span class="badge ${it.urgent ? 'danger' : 'info'}" style="display:block;margin-top:4px">${esc(I18n.formatDate(it.dueDate, app.state.settings))}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  /* ==================== 7. BACKUP & RESTORE ==================== */
  function renderBackup(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modBackup', lang);
    const snapshots = app.state.autoBackups || [];

    bodyEl.innerHTML = `
      <div class="card">
        <h3>${lang === 'en' ? 'Export & Manual Backup' : 'ব্যাকআপ ও এক্সপোর্ট'}</h3>
        <p class="muted-text" style="margin:6px 0 10px">${lang === 'en' ? 'Includes transactions, accounts, categories, budgets, savings, debts, recurring & settings.' : 'সব লেনদেন, অ্যাকাউন্ট, ক্যাটাগরি, বাজেট, সঞ্চয়, ঋণ, পুনরাবৃত্ত ও সেটিংস অন্তর্ভুক্ত থাকবে।'}</p>
        <div class="btn-row">
          <button class="btn pri" id="bkJsonOut">📦 ${lang === 'en' ? 'Export JSON' : 'JSON ব্যাকআপ'}</button>
          <button class="btn sec" id="bkCsvOut">📄 ${lang === 'en' ? 'Export CSV' : 'CSV এক্সপোর্ট'}</button>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn outline" id="bkSaveSnap">🕒 ${lang === 'en' ? 'Save Local Snapshot' : 'লোকাল স্ন্যাপশট সেভ'}</button>
        </div>
      </div>

      <div class="card">
        <h3>${lang === 'en' ? 'Restore / Import File' : 'ফাইল থেকে রিস্টোর / ইমপোর্ট'}</h3>
        <p class="muted-text" style="margin:6px 0 10px">${lang === 'en' ? 'Supports Smart Khata Pro JSON, legacy khata_v1 JSON, and CSV files.' : 'Smart Khata Pro JSON, পুরনো khata_v1 JSON এবং CSV ফাইল সমর্থিত।'}</p>
        <div class="btn-row">
          <button class="btn pri" id="bkPickFile">📂 ${lang === 'en' ? 'Select JSON / CSV File' : 'ফাইল বাছাই করুন'}</button>
        </div>
        <label class="fld-lbl">${lang === 'en' ? 'Or paste JSON / CSV text below:' : 'অথবা নিচে JSON / CSV কোড পেস্ট করুন:'}</label>
        <textarea id="bkPasteBox" placeholder='{"schemaVersion":2,...}'></textarea>
        <div class="btn-row">
          <button class="btn sec" id="bkPreviewJson">🔍 ${lang === 'en' ? 'Preview JSON' : 'JSON প্রিভিউ'}</button>
          <button class="btn sec" id="bkPreviewCsv">🔍 ${lang === 'en' ? 'Preview CSV' : 'CSV প্রিভিউ'}</button>
        </div>
      </div>

      <div class="card">
        <h3>${lang === 'en' ? 'Automatic Local Snapshots' : 'স্বয়ংক্রিয় লোকাল ব্যাকআপ'}</h3>
        ${snapshots.length ? snapshots.map((sp, i) => `
          <div class="setting-row">
            <div>
              <b>${esc(I18n.formatDate(sp.date, app.state.settings))}</b>
              <small class="muted-text" style="display:block">${I18n.formatDigits(sp.count, app.state.settings.numberFormat)} ${lang === 'en' ? 'transactions' : 'টি লেনদেন'}</small>
            </div>
            <button class="link-btn" data-snap-idx="${i}">${lang === 'en' ? 'Restore' : 'রিস্টোর'}</button>
          </div>
        `).join('') : `<p class="muted-text">${lang === 'en' ? 'Snapshots are created automatically as you use the app.' : 'ব্যবহারের সাথে সাথে স্বয়ংক্রিয় স্ন্যাপশট তৈরি হবে।'}</p>`}
      </div>
    `;

    document.getElementById('bkJsonOut').onclick = () => {
      const obj = root.KhataBackup.buildJsonBackupObject(app.state);
      const json = JSON.stringify(obj, null, 2);
      document.getElementById('bkPasteBox').value = json;
      const res = root.KhataBackup.downloadTextFile(`smart-khata-backup-${root.KhataEngine.localIsoDate()}.json`, json, 'application/json');
      app.toast(res.ok ? (lang === 'en' ? 'JSON Backup exported' : 'JSON ব্যাকআপ এক্সপোর্ট হয়েছে') : (lang === 'en' ? 'Copied to text box' : 'নিচের বক্স থেকে কপি করুন'));
    };

    document.getElementById('bkCsvOut').onclick = () => {
      const csv = root.KhataBackup.exportTransactionsToCsv(app.state.transactions, app.state.categories, app.state.accounts);
      const res = root.KhataBackup.downloadTextFile(`smart-khata-${root.KhataEngine.localIsoDate()}.csv`, csv, 'text/csv;charset=utf-8');
      app.toast(res.ok ? (lang === 'en' ? 'CSV exported' : 'CSV ডাউনলোড হয়েছে') : (lang === 'en' ? 'Error exporting CSV' : 'CSV এক্সপোর্ট ব্যর্থ হয়েছে'));
    };

    document.getElementById('bkSaveSnap').onclick = async () => {
      await app.saveAutoSnapshot(true);
      app.toast(lang === 'en' ? 'Local snapshot saved' : 'লোকাল স্ন্যাপশট সংরক্ষিত হয়েছে');
      app.renderAll();
    };

    document.getElementById('bkPickFile').onclick = () => app.triggerFileImport();
    document.getElementById('bkPreviewJson').onclick = () => app.handleBackupImportText(document.getElementById('bkPasteBox').value, 'json');
    document.getElementById('bkPreviewCsv').onclick = () => app.handleBackupImportText(document.getElementById('bkPasteBox').value, 'csv');

    bodyEl.querySelectorAll('[data-snap-idx]').forEach((b) => {
      b.onclick = () => {
        const sp = snapshots[Number(b.dataset.snapIdx)];
        if (sp && sp.payload) app.handleBackupImportText(sp.payload, 'json');
      };
    });
  }

  /* ==================== 8. SETTINGS ==================== */
  function renderSettings(app, titleEl, actionEl, bodyEl, lang, I18n) {
    titleEl.textContent = I18n.t('modSettings', lang);
    const s = app.state.settings;
    const bioAvail = root.KhataSecurity.isBiometricAvailable();
    const hasPin = !!app.state.pinSecurity;

    bodyEl.innerHTML = `
      <div class="card">
        <h3>${lang === 'en' ? 'Appearance & Language' : 'ভাষা ও প্রদর্শনী'}</h3>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Language / ভাষা' : 'ভাষা / Language'}</b>
          <select id="stLang">
            <option value="bn" ${s.language === 'bn' ? 'selected' : ''}>বাংলা</option>
            <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Theme' : 'থিম'}</b>
          <select id="stTheme">
            <option value="system" ${s.theme === 'system' ? 'selected' : ''}>${lang === 'en' ? 'System Default' : 'সিস্টেম'}</option>
            <option value="light" ${s.theme === 'light' ? 'selected' : ''}>${lang === 'en' ? 'Light' : 'লাইট'}</option>
            <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>${lang === 'en' ? 'Dark' : 'ডার্ক'}</option>
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Currency' : 'মুদ্রা'}</b>
          <select id="stCurrency">
            ${Object.values(I18n.CURRENCIES).map((c) => `<option value="${c.code}" ${s.currency === c.code ? 'selected' : ''}>${esc(lang === 'en' ? c.nameEn : c.nameBn)}</option>`).join('')}
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Number Format' : 'সংখ্যার ধরন'}</b>
          <select id="stNumFmt">
            <option value="bn" ${s.numberFormat === 'bn' ? 'selected' : ''}>বাংলা সংখ্যা (১২৩)</option>
            <option value="en" ${s.numberFormat === 'en' ? 'selected' : ''}>English Digits (123)</option>
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Date Format' : 'তারিখের ধরন'}</b>
          <select id="stDateFmt">
            <option value="DD/MM/YYYY" ${s.dateFormat === 'DD/MM/YYYY' ? 'selected' : ''}>DD/MM/YYYY</option>
            <option value="YYYY-MM-DD" ${s.dateFormat === 'YYYY-MM-DD' ? 'selected' : ''}>YYYY-MM-DD</option>
            <option value="DD MMM YYYY" ${s.dateFormat === 'DD MMM YYYY' ? 'selected' : ''}>DD MMM YYYY</option>
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'First Day of Week' : 'সপ্তাহের প্রথম দিন'}</b>
          <select id="stWeekStart">
            <option value="6" ${Number(s.firstDayOfWeek) === 6 ? 'selected' : ''}>${lang === 'en' ? 'Saturday' : 'শনিবার'}</option>
            <option value="0" ${Number(s.firstDayOfWeek) === 0 ? 'selected' : ''}>${lang === 'en' ? 'Sunday' : 'রবিবার'}</option>
            <option value="1" ${Number(s.firstDayOfWeek) === 1 ? 'selected' : ''}>${lang === 'en' ? 'Monday' : 'সোমবার'}</option>
          </select>
        </div>
      </div>

      <div class="card">
        <h3>${lang === 'en' ? 'Security & App Lock' : 'নিরাপত্তা ও পিন লক'}</h3>
        <div class="notice-box">${esc(I18n.t('pinNotice', lang))}</div>
        <div class="setting-row">
          <div><b>${lang === 'en' ? 'PIN Lock (4-6 digits)' : 'পিন লক (৪-৬ সংখ্যা)'}</b><br><small class="muted-text">${hasPin ? (lang === 'en' ? 'Enabled (Salted PBKDF2-SHA256)' : 'চালু আছে (PBKDF2-SHA256)') : (lang === 'en' ? 'Disabled' : 'বন্ধ আছে')}</small></div>
          <button class="link-btn" id="stPinBtn">${hasPin ? (lang === 'en' ? 'Manage PIN' : 'পরিবর্তন / বন্ধ') : (lang === 'en' ? 'Enable' : 'চালু করুন')}</button>
        </div>
        <div class="setting-row">
          <div><b>${lang === 'en' ? 'Biometric Unlock' : 'বায়োমেট্রিক আনলক'}</b><br><small class="muted-text">${bioAvail ? (lang === 'en' ? 'Supported on this device' : 'ডিভাইসে সাপোর্ট আছে') : (lang === 'en' ? 'Available in Android APK wrapper' : 'অ্যান্ড্রয়েড ডিভাইস বায়োমেট্রিক প্রয়োজন')}</small></div>
          <select id="stBio" ${!hasPin || !bioAvail ? 'disabled' : ''}>
            <option value="false" ${!s.biometricEnabled ? 'selected' : ''}>${lang === 'en' ? 'Off' : 'বন্ধ'}</option>
            <option value="true" ${s.biometricEnabled ? 'selected' : ''}>${lang === 'en' ? 'On' : 'চালু'}</option>
          </select>
        </div>
        <div class="setting-row">
          <b>${lang === 'en' ? 'Auto-Lock Inactivity' : 'স্বয়ংক্রিয় লক সময়'}</b>
          <select id="stAutoLock" ${!hasPin ? 'disabled' : ''}>
            <option value="0" ${Number(s.autoLockMinutes) === 0 ? 'selected' : ''}>${lang === 'en' ? 'On Restart Only' : 'শুধু রিস্টার্টে'}</option>
            <option value="1" ${Number(s.autoLockMinutes) === 1 ? 'selected' : ''}>${lang === 'en' ? '1 Minute' : '১ মিনিট'}</option>
            <option value="5" ${Number(s.autoLockMinutes) === 5 ? 'selected' : ''}>${lang === 'en' ? '5 Minutes' : '৫ মিনিট'}</option>
            <option value="15" ${Number(s.autoLockMinutes) === 15 ? 'selected' : ''}>${lang === 'en' ? '15 Minutes' : '১৫ মিনিট'}</option>
          </select>
        </div>
        ${hasPin ? `<div class="btn-row"><button class="btn sec" id="stLockNow">🔒 ${lang === 'en' ? 'Lock App Now' : 'এখনই লক করুন'}</button></div>` : ''}
      </div>

      <div class="card">
        <h3>${lang === 'en' ? 'Data Management' : 'ডেটা ব্যবস্থাপনা'}</h3>
        <div class="btn-row" style="margin-top:6px">
          <button class="btn sec" id="stGoBackup">💾 ${esc(I18n.t('modBackup', lang))}</button>
          <button class="btn outline" id="stSampleBtn">🧪 ${lang === 'en' ? 'Load Demo Data' : 'টেস্ট ডেটা লোড'}</button>
        </div>
        <div class="btn-row">
          <button class="btn danger" id="stResetBtn">🗑️ ${lang === 'en' ? 'Reset All Data' : 'সব ডেটা রিসেট'}</button>
        </div>
      </div>
    `;

    const bindPref = (id, key, transform) => {
      document.getElementById(id).onchange = (e) => app.updateSettings({ [key]: transform ? transform(e.target.value) : e.target.value });
    };
    bindPref('stLang', 'language');
    bindPref('stTheme', 'theme');
    bindPref('stCurrency', 'currency');
    bindPref('stNumFmt', 'numberFormat');
    bindPref('stDateFmt', 'dateFormat');
    bindPref('stWeekStart', 'firstDayOfWeek', Number);
    bindPref('stBio', 'biometricEnabled', (v) => v === 'true');
    bindPref('stAutoLock', 'autoLockMinutes', Number);

    document.getElementById('stPinBtn').onclick = () => openPinSetupModal(app);
    const lockNow = document.getElementById('stLockNow');
    if (lockNow) lockNow.onclick = () => app.showLockScreen();
    document.getElementById('stGoBackup').onclick = () => app.openMoreSub('backup');
    document.getElementById('stSampleBtn').onclick = () => app.confirmAction(
      lang === 'en' ? 'Add sample Bengali demo transactions, budgets, savings & debts for testing?' : 'টেস্টিংয়ের জন্য নমুনা আয়-ব্যয়, বাজেট, সঞ্চয় ও ঋণের তথ্য যোগ করবেন?',
      () => app.loadSampleTestData()
    );
    document.getElementById('stResetBtn').onclick = () => app.confirmAction(
      lang === 'en' ? 'This will permanently erase all transactions, budgets, savings, and debts. Continue?' : 'সব হিসাব, বাজেট, সঞ্চয় এবং ঋণের তথ্য স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?',
      () => app.resetApplication()
    );
  }

  function openPinSetupModal(app) {
    const I18n = root.KhataI18n;
    const lang = app.state.settings.language;
    const hasPin = !!app.state.pinSecurity;
    app.openModal(hasPin ? (lang === 'en' ? 'Manage PIN' : 'পিন পরিবর্তন / বন্ধ') : (lang === 'en' ? 'Set PIN Lock' : 'পিন লক চালু করুন'), `
      <div class="notice-box">${esc(I18n.t('pinNotice', lang))}</div>
      ${hasPin ? `<label class="fld-lbl">${lang === 'en' ? 'Current PIN' : 'বর্তমান পিন'}</label><input id="pmCur" type="password" inputmode="numeric" maxlength="6">` : ''}
      <label class="fld-lbl">${lang === 'en' ? 'New PIN (4-6 digits)' : 'নতুন পিন (৪ থেকে ৬ সংখ্যা)'}</label>
      <input id="pmNew" type="password" inputmode="numeric" maxlength="6">
      <label class="fld-lbl">${lang === 'en' ? 'Confirm New PIN' : 'পিনটি পুনরায় লিখুন'}</label>
      <input id="pmRep" type="password" inputmode="numeric" maxlength="6">
      <div class="btn-row">
        <button class="btn sec" id="pmCancel">${I18n.t('cancel', lang)}</button>
        <button class="btn pri" id="pmSave">${I18n.t('save', lang)}</button>
      </div>
      ${hasPin ? `<div class="btn-row"><button class="btn danger" id="pmDisable">${lang === 'en' ? 'Disable PIN Lock' : 'পিন লক বন্ধ করুন'}</button></div>` : ''}
    `);
    document.getElementById('pmCancel').onclick = () => app.closeModal();
    document.getElementById('pmSave').onclick = async () => {
      if (hasPin) {
        const res = await root.KhataSecurity.verifyPin(document.getElementById('pmCur').value, app.state.pinSecurity);
        if (!res.ok) return app.toast(lang === 'en' ? 'Current PIN is incorrect' : 'বর্তমান পিন ভুল হয়েছে');
      }
      const p1 = document.getElementById('pmNew').value;
      const p2 = document.getElementById('pmRep').value;
      if (!root.KhataSecurity.isValidPinFormat(p1)) return app.toast(lang === 'en' ? 'Enter 4-6 digits only' : '৪ থেকে ৬ সংখ্যার পিন দিন');
      if (p1 !== p2) return app.toast(lang === 'en' ? 'PINs do not match' : 'পিন দুটি মেলেনি');
      const secObj = await root.KhataSecurity.hashPin(p1);
      await root.KhataDB.setMeta('pinSecurity', secObj);
      app.state.pinSecurity = secObj;
      app.closeModal();
      app.toast(lang === 'en' ? 'PIN Lock saved securely' : 'পিন লক নিরাপদে সংরক্ষিত হয়েছে');
      app.renderAll();
    };
    const disBtn = document.getElementById('pmDisable');
    if (disBtn) {
      disBtn.onclick = async () => {
        const res = await root.KhataSecurity.verifyPin(document.getElementById('pmCur').value, app.state.pinSecurity);
        if (!res.ok) return app.toast(lang === 'en' ? 'Enter current PIN to disable' : 'বন্ধ করতে বর্তমান পিন দিন');
        await root.KhataDB.setMeta('pinSecurity', null);
        app.state.pinSecurity = null;
        await app.updateSettings({ biometricEnabled: false });
        app.closeModal();
        app.toast(lang === 'en' ? 'PIN Lock disabled' : 'পিন লক বন্ধ করা হয়েছে');
        app.renderAll();
      };
    }
  }

  /* ==================== 9. ABOUT ==================== */
  function renderAbout(app, titleEl, actionEl, bodyEl, lang) {
    titleEl.textContent = lang === 'en' ? 'About Smart Khata Pro' : 'অ্যাপ সম্পর্কে';
    bodyEl.innerHTML = `
      <div class="card" style="text-align:center;padding:24px 16px">
        <div style="font-size:52px">📒</div>
        <h2 style="margin:8px 0 4px">আয়-ব্যয় খাতা | Smart Khata Pro</h2>
        <p class="muted-text">${lang === 'en' ? 'Version 2.0 • 100% Offline Personal Finance Manager' : 'সংস্করণ ২.০ • ১০০% অফলাইন ব্যক্তিগত আর্থিক ব্যবস্থাপক'}</p>
      </div>
      <div class="card">
        <h3>${lang === 'en' ? 'Offline Privacy & Data Engine' : 'অফলাইন সুরক্ষা ও ডেটা ইঞ্জিন'}</h3>
        <p class="muted-text" style="margin-top:6px">${lang === 'en'
          ? 'All records are stored locally on your device inside IndexedDB with automatic migration from legacy khata_v1. Transfers, savings movements, and debts never falsely inflate your income or expenses.'
          : 'আপনার সব লেনদেন, অ্যাকাউন্ট, বাজেট, সঞ্চয় এবং ঋণের হিসাব আপনার ডিভাইসের IndexedDB-তে অফলাইনে সংরক্ষিত থাকে। ইন্টারনেট বা লগইনের প্রয়োজন নেই। পুরনো khata_v1 ডেটা স্বয়ংক্রিয়ভাবে নিরাপদে মাইগ্রেট হয়।'}</p>
      </div>
      <div class="card">
        <h3>${lang === 'en' ? 'Security Notice' : 'নিরাপত্তা নির্দেশনা'}</h3>
        <p class="muted-text" style="margin-top:6px">${lang === 'en'
          ? 'PINs are salted and hashed with PBKDF2-SHA256. However, an app-level PIN lock in local HTML/WebView is not equivalent to full-disk hardware encryption. Keep regular JSON backups in a safe location.'
          : 'পিন নম্বর PBKDF2-SHA256 সল্টেড হ্যাশ হিসেবে সংরক্ষিত হয়। তবে লোকাল HTML/WebView অ্যাপের পিন লক পূর্ণ-ডিভাইস এনক্রিপশনের সমতুল্য নয়। নিয়মিত JSON ব্যাকআপ রাখুন।'}</p>
      </div>
    `;
  }

  root.KhataMore = {
    renderMoreHub,
    renderSubView
  };
})(window);
