/**
 * Smart Khata Pro - Core Financial Calculation & Data Integrity Engine
 * Pure deterministic logic (works in WebView/Browser and Node.js test runner).
 *
 * Financial Integrity Rules:
 * 1. Income increases account balance & counts toward income totals.
 * 2. Expense decreases account balance & counts toward expense totals.
 * 3. Account transfers deduct from sourceAccount and credit destinationAccount,
 *    never inflating income or expense totals.
 * 4. Savings deposits/withdrawals move funds between liquid accounts and savings goals
 *    without creating artificial income or inflating expenses.
 * 5. Debt lending/borrowing and repayments are tracked in the debts ledger; optional linked
 *    account movements adjust account balances without inflating income or expenses.
 * 6. All balances, budgets, and reports are computed directly from stored records.
 */
(function (root) {
  'use strict';

  const DEFAULT_EXPENSE_CATEGORIES = [
    { id: 'exp_food', type: 'expense', nameBn: 'খাবার', nameEn: 'Food', icon: '🍚', color: '#0d9488', legacyIndex: 0, isDefault: true },
    { id: 'exp_grocery', type: 'expense', nameBn: 'বাজার', nameEn: 'Groceries', icon: '🛒', color: '#f59e0b', legacyIndex: 2, isDefault: true },
    { id: 'exp_transport', type: 'expense', nameBn: 'যাতায়াত', nameEn: 'Transport', icon: '🚌', color: '#0ea5e9', legacyIndex: 1, isDefault: true },
    { id: 'exp_rent', type: 'expense', nameBn: 'বাসা ভাড়া', nameEn: 'House Rent', icon: '🏠', color: '#6366f1', legacyIndex: 4, isDefault: true },
    { id: 'exp_utilities', type: 'expense', nameBn: 'বিদ্যুৎ ও গ্যাস', nameEn: 'Electricity & Gas', icon: '💡', color: '#eab308', legacyIndex: 3, isDefault: true },
    { id: 'exp_health', type: 'expense', nameBn: 'চিকিৎসা', nameEn: 'Healthcare', icon: '💊', color: '#e11d48', legacyIndex: 5, isDefault: true },
    { id: 'exp_education', type: 'expense', nameBn: 'শিক্ষা', nameEn: 'Education', icon: '📚', color: '#8b5cf6', legacyIndex: 6, isDefault: true },
    { id: 'exp_shopping', type: 'expense', nameBn: 'কেনাকাটা', nameEn: 'Shopping', icon: '🛍️', color: '#ec4899', legacyIndex: 8, isDefault: true },
    { id: 'exp_entertainment', type: 'expense', nameBn: 'বিনোদন', nameEn: 'Entertainment', icon: '🎬', color: '#a855f7', legacyIndex: 7, isDefault: true },
    { id: 'exp_internet', type: 'expense', nameBn: 'মোবাইল ও ইন্টারনেট', nameEn: 'Mobile & Internet', icon: '📱', color: '#06b6d4', isDefault: true },
    { id: 'exp_family', type: 'expense', nameBn: 'পরিবার', nameEn: 'Family', icon: '👨‍👩‍👧‍👦', color: '#10b981', isDefault: true },
    { id: 'exp_other', type: 'expense', nameBn: 'অন্যান্য', nameEn: 'Other', icon: '📦', color: '#64748b', legacyIndex: 9, isDefault: true }
  ];

  const DEFAULT_INCOME_CATEGORIES = [
    { id: 'inc_salary', type: 'income', nameBn: 'বেতন', nameEn: 'Salary', icon: '💼', color: '#16a34a', legacyIndex: 0, isDefault: true },
    { id: 'inc_business', type: 'income', nameBn: 'ব্যবসা', nameEn: 'Business', icon: '🏪', color: '#0d9488', legacyIndex: 1, isDefault: true },
    { id: 'inc_freelance', type: 'income', nameBn: 'ফ্রিল্যান্সিং', nameEn: 'Freelancing', icon: '💻', color: '#0284c7', isDefault: true },
    { id: 'inc_gift', type: 'income', nameBn: 'উপহার', nameEn: 'Gift', icon: '🎁', color: '#f59e0b', legacyIndex: 2, isDefault: true },
    { id: 'inc_bonus', type: 'income', nameBn: 'বোনাস', nameEn: 'Bonus', icon: '⭐', color: '#8b5cf6', legacyIndex: 3, isDefault: true },
    { id: 'inc_other', type: 'income', nameBn: 'অন্যান্য', nameEn: 'Other', icon: '💰', color: '#64748b', legacyIndex: 4, isDefault: true }
  ];

  const DEFAULT_ACCOUNTS = [
    { id: 'acc_cash', nameBn: 'নগদ ক্যাশ', nameEn: 'Cash', type: 'cash', openingBalance: 0, description: 'হাতে থাকা নগদ টাকা', icon: '💵', color: '#16a34a' },
    { id: 'acc_bkash', nameBn: 'বিকাশ', nameEn: 'bKash', type: 'bkash', openingBalance: 0, description: 'বিকাশ মোবাইল ব্যাংকিং', icon: '📲', color: '#e2136e' },
    { id: 'acc_bank', nameBn: 'ব্যাংক অ্যাকাউন্ট', nameEn: 'Bank Account', type: 'bank', openingBalance: 0, description: 'প্রাথমিক ব্যাংক হিসাব', icon: '🏦', color: '#0284c7' }
  ];

  const DEFAULT_SETTINGS = {
    language: 'bn',
    theme: 'system', // 'light' | 'dark' | 'system'
    currency: 'BDT',
    dateFormat: 'DD/MM/YYYY',
    numberFormat: 'bn', // 'bn' | 'en'
    firstDayOfWeek: 6, // 6 = Saturday (Bangladesh standard), 0 = Sunday, 1 = Monday
    autoLockMinutes: 5, // 0 = off, 1, 5, 15
    biometricEnabled: false
  };

  function generateId(prefix) {
    const rnd = Math.random().toString(36).slice(2, 8);
    return `${prefix || 'id'}_${Date.now().toString(36)}_${rnd}`;
  }

  function localIsoDate(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function localTimeHHMM(dateObj) {
    const d = dateObj || new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function addDaysIso(isoDate, days) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + days);
    return localIsoDate(dt);
  }

  function addMonthsIso(isoDate, months, anchorDay) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const targetMonth = (m - 1) + months;
    const targetYear = y + Math.floor(targetMonth / 12);
    const normMonth = ((targetMonth % 12) + 12) % 12;
    const lastDay = new Date(targetYear, normMonth + 1, 0).getDate();
    const desiredDay = anchorDay || d;
    return localIsoDate(new Date(targetYear, normMonth, Math.min(desiredDay, lastDay)));
  }

  function advanceDueDate(isoDate, frequency, anchorDay) {
    if (frequency === 'daily') return addDaysIso(isoDate, 1);
    if (frequency === 'weekly') return addDaysIso(isoDate, 7);
    if (frequency === 'yearly') return addMonthsIso(isoDate, 12, anchorDay);
    return addMonthsIso(isoDate, 1, anchorDay); // monthly default
  }

  function validateAmount(val) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0;
  }

  function validateTransaction(tx) {
    if (!tx) return { valid: false, errorKey: 'invalid_tx' };
    if (!['income', 'expense', 'transfer', 'savings_deposit', 'savings_withdraw', 'debt_out', 'debt_in'].includes(tx.type)) {
      return { valid: false, errorKey: 'invalid_type' };
    }
    if (!validateAmount(tx.amount)) {
      return { valid: false, errorKey: 'invalid_amount' };
    }
    if (!tx.date || !/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) {
      return { valid: false, errorKey: 'invalid_date' };
    }
    if (tx.type === 'transfer') {
      if (!tx.accountId || !tx.toAccountId) {
        return { valid: false, errorKey: 'missing_account' };
      }
      if (tx.accountId === tx.toAccountId) {
        return { valid: false, errorKey: 'same_account_transfer' };
      }
    } else if (tx.type === 'income' || tx.type === 'expense') {
      if (!tx.accountId) return { valid: false, errorKey: 'missing_account' };
      if (!tx.categoryId) return { valid: false, errorKey: 'missing_category' };
    }
    return { valid: true };
  }

  /**
   * Computes current balance for every account strictly from openingBalance + all stored transactions.
   * - income: +amount to accountId
   * - expense: -amount from accountId
   * - transfer: -amount from accountId, +amount to toAccountId
   * - savings_deposit: -amount from accountId (moved into savings goal)
   * - savings_withdraw: +amount to accountId (withdrawn from savings goal)
   * - debt_out: -amount from accountId (lent or repaid debt)
   * - debt_in: +amount to accountId (borrowed or collected debt)
   */
  function computeAccountBalances(accounts, transactions) {
    const map = {};
    (accounts || []).forEach((acc) => {
      map[acc.id] = Number(acc.openingBalance) || 0;
    });

    (transactions || []).forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (amt <= 0) return;
      if (tx.type === 'income' || tx.type === 'savings_withdraw' || tx.type === 'debt_in') {
        if (tx.accountId && map[tx.accountId] !== undefined) {
          map[tx.accountId] += amt;
        }
      } else if (tx.type === 'expense' || tx.type === 'savings_deposit' || tx.type === 'debt_out') {
        if (tx.accountId && map[tx.accountId] !== undefined) {
          map[tx.accountId] -= amt;
        }
      } else if (tx.type === 'transfer') {
        if (tx.accountId && map[tx.accountId] !== undefined) {
          map[tx.accountId] -= amt;
        }
        if (tx.toAccountId && map[tx.toAccountId] !== undefined) {
          map[tx.toAccountId] += amt;
        }
      }
    });

    return map;
  }

  /**
   * Computes standard income, expense, net savings, and savings rate for a set of transactions.
   * Strictly ignores transfers, savings movements, and debt movements so totals are never inflated.
   */
  function summarizeTransactions(transactions) {
    let income = 0;
    let expense = 0;
    let transferVolume = 0;
    (transactions || []).forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') income += amt;
      else if (tx.type === 'expense') expense += amt;
      else if (tx.type === 'transfer') transferVolume += amt;
    });
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 1000) / 10 : 0;
    return { income, expense, net, savingsRate, transferVolume };
  }

  function filterTransactions(transactions, opts) {
    const o = opts || {};
    const q = (o.search || '').trim().toLowerCase();
    const list = (transactions || []).filter((tx) => {
      if (o.includeInternal === false) {
        if (!['income', 'expense', 'transfer'].includes(tx.type)) return false;
      }
      if (o.type && o.type !== 'all' && tx.type !== o.type) return false;
      if (o.month && (!tx.date || !tx.date.startsWith(o.month))) return false;
      if (o.dateFrom && tx.date < o.dateFrom) return false;
      if (o.dateTo && tx.date > o.dateTo) return false;
      if (o.categoryId && o.categoryId !== 'all' && tx.categoryId !== o.categoryId) return false;
      if (o.accountId && o.accountId !== 'all') {
        if (tx.accountId !== o.accountId && tx.toAccountId !== o.accountId) return false;
      }
      if (q) {
        const hay = `${tx.description || ''} ${tx.note || ''} ${(tx.tags || []).join(' ')} ${o.categoryNames?.[tx.categoryId] || ''} ${o.accountNames?.[tx.accountId] || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortBy = o.sortBy || 'newest';
    list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || (a.createdAt || 0) - (b.createdAt || 0);
      }
      if (sortBy === 'highest') {
        return (Number(b.amount) || 0) - (Number(a.amount) || 0) || b.date.localeCompare(a.date);
      }
      if (sortBy === 'lowest') {
        return (Number(a.amount) || 0) - (Number(b.amount) || 0) || b.date.localeCompare(a.date);
      }
      // newest
      return b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '') || (b.createdAt || 0) - (a.createdAt || 0);
    });

    return list;
  }

  function evaluateBudget(limit, spent) {
    const lim = Number(limit) || 0;
    const sp = Number(spent) || 0;
    const remaining = lim - sp;
    const percent = lim > 0 ? (sp / lim) * 100 : 0;
    let status = 'ok';
    if (lim > 0) {
      if (sp > lim) status = 'exceeded';
      else if (percent >= 100) status = 'limit100';
      else if (percent >= 80) status = 'warning80';
    }
    return { limit: lim, spent: sp, remaining, percent, status };
  }

  function computeMonthlyBudgets(month, budgets, transactions, categories) {
    const monthTx = (transactions || []).filter((tx) => tx.date && tx.date.startsWith(month) && tx.type === 'expense');
    const totalExpense = monthTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const overallRecord = (budgets || []).find((b) => b.month === month && !b.categoryId);
    const overallLimit = overallRecord ? Number(overallRecord.amount) : 0;
    const overall = evaluateBudget(overallLimit, totalExpense);

    const byCatSpent = {};
    monthTx.forEach((tx) => {
      byCatSpent[tx.categoryId] = (byCatSpent[tx.categoryId] || 0) + (Number(tx.amount) || 0);
    });

    const catRecords = (budgets || []).filter((b) => b.month === month && b.categoryId);
    const catMap = {};
    (categories || []).forEach((c) => { catMap[c.id] = c; });

    const categoryBudgets = catRecords.map((b) => {
      const spent = byCatSpent[b.categoryId] || 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        category: catMap[b.categoryId] || null,
        ...evaluateBudget(b.amount, spent)
      };
    });

    return { month, overall, categoryBudgets };
  }

  function computeDebtSummary(debts, todayIso) {
    const today = todayIso || localIsoDate();
    let totalReceivable = 0;
    let totalPayable = 0;
    let overdueCount = 0;

    const enriched = (debts || []).map((d) => {
      const total = Number(d.amount) || 0;
      const paid = Math.min(total, (d.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0));
      const remaining = Math.max(0, total - paid);
      const isSettled = remaining <= 0.001;
      const isOverdue = !isSettled && !!d.dueDate && d.dueDate < today;
      if (!isSettled) {
        if (d.type === 'lent') totalReceivable += remaining;
        else if (d.type === 'borrowed') totalPayable += remaining;
        if (isOverdue) overdueCount++;
      }
      return {
        ...d,
        paidAmount: paid,
        remainingAmount: remaining,
        isSettled,
        isOverdue
      };
    });

    return { totalReceivable, totalPayable, overdueCount, debts: enriched };
  }

  /**
   * Generates due recurring transactions up to todayIso without creating duplicates.
   * Returns { newTransactions, updatedRules }.
   */
  function processDueRecurring(rules, existingTransactions, todayIso) {
    const today = todayIso || localIsoDate();
    const existingKeys = new Set();
    (existingTransactions || []).forEach((tx) => {
      if (tx.occurrenceKey) existingKeys.add(tx.occurrenceKey);
    });

    const newTransactions = [];
    const updatedRules = (rules || []).map((rule) => {
      if (!rule.enabled || !rule.nextDueDate) return rule;
      let cursor = rule.nextDueDate;
      const anchorDay = Number((rule.startDate || rule.nextDueDate).split('-')[2]) || undefined;
      let safety = 0;
      const rCopy = { ...rule };

      while (cursor <= today && safety < 366) {
        if (rCopy.endDate && cursor > rCopy.endDate) {
          rCopy.enabled = false;
          break;
        }
        const occKey = `${rCopy.id}_${cursor}`;
        if (!existingKeys.has(occKey)) {
          existingKeys.add(occKey);
          newTransactions.push({
            id: `tx_rec_${rCopy.id}_${cursor.replace(/-/g, '')}`,
            occurrenceKey: occKey,
            recurringId: rCopy.id,
            type: rCopy.type === 'income' ? 'income' : 'expense',
            amount: Number(rCopy.amount),
            categoryId: rCopy.categoryId,
            accountId: rCopy.accountId,
            date: cursor,
            time: '09:00',
            description: rCopy.title || rCopy.description || '',
            note: rCopy.note || '',
            paymentMethod: rCopy.paymentMethod || 'other',
            tags: ['recurring'],
            createdAt: Date.now()
          });
        }
        cursor = advanceDueDate(cursor, rCopy.frequency || 'monthly', anchorDay);
        safety++;
      }
      rCopy.nextDueDate = cursor;
      if (rCopy.endDate && cursor > rCopy.endDate) {
        rCopy.enabled = false;
      }
      return rCopy;
    });

    return { newTransactions, updatedRules };
  }

  /**
   * Computes date ranges for reports: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
   */
  function getReportDateRange(mode, refDateIso, customFrom, customTo, firstDayOfWeek) {
    const ref = refDateIso || localIsoDate();
    if (mode === 'daily') return { from: ref, to: ref };
    if (mode === 'weekly') {
      const [y, m, d] = ref.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const dow = dt.getDay();
      const startDow = firstDayOfWeek !== undefined ? Number(firstDayOfWeek) : 6;
      const diff = (dow - startDow + 7) % 7;
      const fromDt = new Date(y, m - 1, d - diff);
      const toDt = new Date(fromDt.getFullYear(), fromDt.getMonth(), fromDt.getDate() + 6);
      return { from: localIsoDate(fromDt), to: localIsoDate(toDt) };
    }
    if (mode === 'yearly') {
      const y = ref.slice(0, 4);
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    }
    if (mode === 'custom') {
      const f = customFrom || ref;
      const t = customTo || ref;
      return f <= t ? { from: f, to: t } : { from: t, to: f };
    }
    // monthly default
    const ym = ref.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return { from: `${ym}-01`, to: `${ym}-${String(lastDay).padStart(2, '0')}` };
  }

  function buildReport(transactions, categories, range) {
    const filtered = filterTransactions(transactions, {
      dateFrom: range.from,
      dateTo: range.to,
      includeInternal: false,
      sortBy: 'newest'
    });
    const summary = summarizeTransactions(filtered);
    const catMap = {};
    (categories || []).forEach((c) => { catMap[c.id] = c; });

    const expByCat = {};
    const incByCat = {};
    const dailyMap = {};
    const monthlyMap = {};

    filtered.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'expense') {
        expByCat[tx.categoryId] = (expByCat[tx.categoryId] || 0) + amt;
        dailyMap[tx.date] = (dailyMap[tx.date] || 0) + amt;
      } else if (tx.type === 'income') {
        incByCat[tx.categoryId] = (incByCat[tx.categoryId] || 0) + amt;
      }
      const ym = tx.date.slice(0, 7);
      if (!monthlyMap[ym]) monthlyMap[ym] = { month: ym, income: 0, expense: 0 };
      if (tx.type === 'income') monthlyMap[ym].income += amt;
      if (tx.type === 'expense') monthlyMap[ym].expense += amt;
    });

    const expenseCategories = Object.keys(expByCat)
      .map((cid) => ({
        categoryId: cid,
        category: catMap[cid] || { id: cid, nameBn: 'অন্যান্য', nameEn: 'Other', icon: '📦', color: '#64748b' },
        amount: expByCat[cid],
        percent: summary.expense > 0 ? (expByCat[cid] / summary.expense) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    const incomeCategories = Object.keys(incByCat)
      .map((cid) => ({
        categoryId: cid,
        category: catMap[cid] || { id: cid, nameBn: 'অন্যান্য', nameEn: 'Other', icon: '💰', color: '#16a34a' },
        amount: incByCat[cid],
        percent: summary.income > 0 ? (incByCat[cid] / summary.income) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    const monthlyComparison = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));

    return {
      range,
      summary,
      expenseCategories,
      incomeCategories,
      topExpenseCategory: expenseCategories[0] || null,
      dailyMap,
      monthlyComparison,
      transactions: filtered
    };
  }

  /**
   * Maps legacy "khata_v1" data into the Smart Khata Pro schema without data loss.
   */
  function migrateLegacyKhataV1(rawJsonString) {
    if (!rawJsonString) return null;
    let parsed;
    try {
      parsed = typeof rawJsonString === 'string' ? JSON.parse(rawJsonString) : rawJsonString;
    } catch (e) {
      return null;
    }
    if (!parsed || !Array.isArray(parsed.tx)) return null;

    const expByLegacy = {};
    DEFAULT_EXPENSE_CATEGORIES.forEach((c) => {
      if (c.legacyIndex !== undefined) expByLegacy[c.legacyIndex] = c.id;
    });
    const incByLegacy = {};
    DEFAULT_INCOME_CATEGORIES.forEach((c) => {
      if (c.legacyIndex !== undefined) incByLegacy[c.legacyIndex] = c.id;
    });

    const transactions = parsed.tx
      .filter((t) => t && Number(t.amt) > 0 && t.date)
      .map((t, idx) => {
        const isExp = t.type === 'expense';
        const catId = isExp ? (expByLegacy[t.cat] || 'exp_other') : (incByLegacy[t.cat] || 'inc_other');
        return {
          id: `mig_${t.id || idx}_${idx}`,
          type: isExp ? 'expense' : 'income',
          amount: Number(t.amt),
          categoryId: catId,
          accountId: 'acc_cash',
          date: String(t.date).slice(0, 10),
          time: '12:00',
          description: String(t.note || '').trim(),
          note: '',
          paymentMethod: 'cash',
          tags: ['khata_v1'],
          createdAt: Number(t.id) || Date.now()
        };
      });

    const currentMonth = localIsoDate().slice(0, 7);
    const budgets = [];
    if (Number(parsed.budget) > 0) {
      budgets.push({
        id: `overall_${currentMonth}`,
        month: currentMonth,
        categoryId: null,
        amount: Number(parsed.budget)
      });
    }

    return {
      transactions,
      budgets,
      legacyPinHash: parsed.pin || null
    };
  }

  const api = {
    DEFAULT_EXPENSE_CATEGORIES,
    DEFAULT_INCOME_CATEGORIES,
    DEFAULT_ACCOUNTS,
    DEFAULT_SETTINGS,
    generateId,
    localIsoDate,
    localTimeHHMM,
    addDaysIso,
    addMonthsIso,
    advanceDueDate,
    validateAmount,
    validateTransaction,
    computeAccountBalances,
    summarizeTransactions,
    filterTransactions,
    evaluateBudget,
    computeMonthlyBudgets,
    computeDebtSummary,
    processDueRecurring,
    getReportDateRange,
    buildReport,
    migrateLegacyKhataV1
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.KhataEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
