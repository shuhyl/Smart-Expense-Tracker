/**
 * Smart Khata Pro - Backup, Restore, CSV Export/Import & Print Module
 * Compatible with standard Web APIs AND Android WebView KhataBridge (SAF + PrintManager).
 */
(function (root) {
  'use strict';

  const BACKUP_SCHEMA_VERSION = 2;

  function buildJsonBackupObject(state) {
    return {
      app: 'Smart Khata Pro',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        transactions: state.transactions || [],
        accounts: state.accounts || [],
        categories: state.categories || [],
        budgets: state.budgets || [],
        savings: state.savings || [],
        debts: state.debts || [],
        recurring: state.recurring || [],
        settings: state.settings || {}
      }
    };
  }

  function getEngine() {
    if (root.KhataEngine) return root.KhataEngine;
    if (typeof require === 'function') return require('./engine.js');
    return null;
  }

  /**
   * Validates either v2 backup object OR legacy khata_v1 JSON backup ({v:1, tx:[], budget:15000}).
   * Returns { valid, format, normalizedData, stats, error }.
   */
  function validateAndAnalyzeBackup(rawText, currentState) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      return { valid: false, error: 'JSON ফরম্যাট সঠিক নয় / Invalid JSON format' };
    }
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'ব্যাকআপ ডেটা ফাঁকা বা অবৈধ' };
    }

    const Engine = getEngine();
    let normalized = null;
    let format = 'v2';

    // Support legacy khata_v1 JSON export: { v: 1, tx: [...], budget: ... }
    if (Array.isArray(parsed.tx) && !parsed.data) {
      format = 'khata_v1';
      const mig = Engine.migrateLegacyKhataV1(parsed);
      if (!mig) return { valid: false, error: 'খাতা v1 ব্যাকআপ পড়া যায়নি' };
      normalized = {
        transactions: mig.transactions,
        accounts: Engine.DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
        categories: [...Engine.DEFAULT_EXPENSE_CATEGORIES, ...Engine.DEFAULT_INCOME_CATEGORIES].map((c) => ({ ...c })),
        budgets: mig.budgets,
        savings: [],
        debts: [],
        recurring: [],
        settings: currentState.settings
      };
    } else if (parsed.data && Array.isArray(parsed.data.transactions)) {
      const d = parsed.data;
      normalized = {
        transactions: Array.isArray(d.transactions) ? d.transactions : [],
        accounts: Array.isArray(d.accounts) && d.accounts.length ? d.accounts : Engine.DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
        categories: Array.isArray(d.categories) && d.categories.length ? d.categories : [...Engine.DEFAULT_EXPENSE_CATEGORIES, ...Engine.DEFAULT_INCOME_CATEGORIES].map((c) => ({ ...c })),
        budgets: Array.isArray(d.budgets) ? d.budgets : [],
        savings: Array.isArray(d.savings) ? d.savings : [],
        debts: Array.isArray(d.debts) ? d.debts : [],
        recurring: Array.isArray(d.recurring) ? d.recurring : [],
        settings: d.settings ? Object.assign({}, Engine.DEFAULT_SETTINGS, d.settings) : currentState.settings
      };
    } else {
      return { valid: false, error: 'অজানা ব্যাকআপ কাঠামো / Unsupported backup structure' };
    }

    // Duplicate detection by ID
    const existingTxIds = new Set((currentState.transactions || []).map((t) => t.id));
    let duplicateTx = 0;
    let newTx = 0;
    normalized.transactions.forEach((t) => {
      if (existingTxIds.has(t.id)) duplicateTx++;
      else newTx++;
    });

    return {
      valid: true,
      format,
      normalizedData: normalized,
      stats: {
        totalTx: normalized.transactions.length,
        newTx,
        duplicateTx,
        accounts: normalized.accounts.length,
        categories: normalized.categories.length,
        budgets: normalized.budgets.length,
        savings: normalized.savings.length,
        debts: normalized.debts.length,
        recurring: normalized.recurring.length,
        exportedAt: parsed.exportedAt || null
      }
    };
  }

  function csvCell(val) {
    const s = String(val == null ? '' : val);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function exportTransactionsToCsv(transactions, categories, accounts) {
    const catMap = {};
    (categories || []).forEach((c) => { catMap[c.id] = c; });
    const accMap = {};
    (accounts || []).forEach((a) => { accMap[a.id] = a; });

    const header = [
      'id', 'date', 'time', 'type', 'amount', 'category', 'account',
      'toAccount', 'description', 'note', 'paymentMethod', 'tags'
    ].join(',');

    const sorted = [...(transactions || [])]
      .filter((t) => ['income', 'expense', 'transfer'].includes(t.type))
      .sort((a, b) => a.date.localeCompare(b.date));

    const rows = sorted.map((t) => {
      const cat = catMap[t.categoryId];
      const acc = accMap[t.accountId];
      const toAcc = accMap[t.toAccountId];
      return [
        csvCell(t.id),
        csvCell(t.date),
        csvCell(t.time || '12:00'),
        csvCell(t.type),
        t.amount,
        csvCell(cat ? cat.nameBn : (t.type === 'transfer' ? 'ট্রান্সফার' : 'অন্যান্য')),
        csvCell(acc ? acc.nameBn : ''),
        csvCell(toAcc ? toAcc.nameBn : ''),
        csvCell(t.description || ''),
        csvCell(t.note || ''),
        csvCell(t.paymentMethod || ''),
        csvCell((t.tags || []).join(';'))
      ].join(',');
    });

    return '\ufeff' + [header, ...rows].join('\n');
  }

  /**
   * RFC-4180 CSV parser supporting both Smart Khata Pro CSV and simple legacy khata_v1 CSV.
   */
  function parseCsvRows(text) {
    const clean = String(text || '').replace(/^\ufeff/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(cell.trim());
          rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell.trim());
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => c !== ''));
  }

  function analyzeCsvImport(csvText, currentState) {
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return { valid: false, error: 'CSV ফাইলে কোনো লেনদেনের সারি পাওয়া যায়নি' };
    }

    const headers = rows[0].map((h) => h.toLowerCase().trim());
    const isPro = headers.includes('amount') || headers.includes('date');
    const isLegacyBn = headers.includes('তারিখ') || headers.includes('পরিমাণ');

    if (!isPro && !isLegacyBn) {
      return { valid: false, error: 'CSV কলাম হেডার চেনা যায়নি (date, type, amount প্রয়োজন)' };
    }

    const Engine = getEngine();
    const cats = currentState.categories || [];
    const accs = currentState.accounts || [];
    const existingIds = new Set((currentState.transactions || []).map((t) => t.id));
    const existingFingerprints = new Set(
      (currentState.transactions || []).map((t) => `${t.date}|${t.type}|${t.amount}|${t.description || ''}`)
    );

    const parsedTx = [];
    let duplicateCount = 0;
    let skippedInvalid = 0;

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      let txObj;

      if (isPro) {
        const get = (col) => {
          const idx = headers.indexOf(col);
          return idx >= 0 ? (r[idx] || '') : '';
        };
        const rawDate = get('date').slice(0, 10);
        const rawType = get('type').toLowerCase();
        const type = rawType === 'income' || rawType === 'আয়' ? 'income'
          : rawType === 'transfer' || rawType === 'ট্রান্সফার' ? 'transfer' : 'expense';
        const amount = Number(get('amount'));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || !(amount > 0)) {
          skippedInvalid++;
          continue;
        }
        const catStr = get('category').toLowerCase();
        const matchedCat = cats.find((c) => c.type === type && (c.nameBn.toLowerCase() === catStr || c.nameEn.toLowerCase() === catStr));
        const defaultCat = type === 'income' ? 'inc_other' : 'exp_other';

        const accStr = get('account').toLowerCase();
        const matchedAcc = accs.find((a) => a.nameBn.toLowerCase() === accStr || a.nameEn.toLowerCase() === accStr);
        const toAccStr = get('toaccount').toLowerCase();
        const matchedToAcc = accs.find((a) => a.nameBn.toLowerCase() === toAccStr || a.nameEn.toLowerCase() === toAccStr);

        txObj = {
          id: get('id') || Engine.generateId('csv'),
          date: rawDate,
          time: get('time') || '12:00',
          type,
          amount,
          categoryId: type === 'transfer' ? null : (matchedCat ? matchedCat.id : defaultCat),
          accountId: matchedAcc ? matchedAcc.id : (accs[0] ? accs[0].id : 'acc_cash'),
          toAccountId: type === 'transfer' ? (matchedToAcc ? matchedToAcc.id : (accs[1] ? accs[1].id : 'acc_bank')) : null,
          description: get('description'),
          note: get('note'),
          paymentMethod: get('paymentmethod') || 'cash',
          tags: get('tags') ? get('tags').split(';').filter(Boolean) : ['csv'],
          createdAt: Date.now() + i
        };
      } else {
        // Legacy khata_v1 CSV: তারিখ,ধরন,খাত,পরিমাণ,বিবরণ
        const rawDate = (r[0] || '').slice(0, 10);
        const type = (r[1] || '').includes('আয়') ? 'income' : 'expense';
        const catStr = (r[2] || '').toLowerCase();
        const amount = Number(r[3]);
        const desc = r[4] || '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || !(amount > 0)) {
          skippedInvalid++;
          continue;
        }
        const matchedCat = cats.find((c) => c.type === type && (c.nameBn.toLowerCase() === catStr || c.nameEn.toLowerCase() === catStr));
        txObj = {
          id: Engine.generateId('csv'),
          date: rawDate,
          time: '12:00',
          type,
          amount,
          categoryId: matchedCat ? matchedCat.id : (type === 'income' ? 'inc_other' : 'exp_other'),
          accountId: accs[0] ? accs[0].id : 'acc_cash',
          description: desc,
          note: '',
          paymentMethod: 'cash',
          tags: ['csv'],
          createdAt: Date.now() + i
        };
      }

      const fp = `${txObj.date}|${txObj.type}|${txObj.amount}|${txObj.description || ''}`;
      if (existingIds.has(txObj.id) || existingFingerprints.has(fp)) {
        duplicateCount++;
        txObj._isDuplicate = true;
      }
      parsedTx.push(txObj);
    }

    return {
      valid: parsedTx.length > 0,
      transactions: parsedTx,
      stats: {
        totalParsed: parsedTx.length,
        newCount: parsedTx.length - duplicateCount,
        duplicateCount,
        skippedInvalid
      },
      error: parsedTx.length === 0 ? 'কোনো বৈধ লেনদেন পাওয়া যায়নি' : null
    };
  }

  /**
   * Saves a file via Android SAF Bridge when inside WebView, or Web Blob Download in browser.
   */
  function downloadTextFile(filename, content, mimeType) {
    if (window.KhataBridge && typeof window.KhataBridge.exportFile === 'function') {
      try {
        window.KhataBridge.exportFile(filename, mimeType || 'text/plain', content);
        return { method: 'android_saf', ok: true };
      } catch (e) {}
    }

    try {
      const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return { method: 'web_blob', ok: true };
    } catch (e) {
      return { method: 'error', ok: false, error: e.message };
    }
  }

  function printReport(title) {
    if (window.KhataBridge && typeof window.KhataBridge.printDocument === 'function') {
      try {
        window.KhataBridge.printDocument(title || 'Smart Khata Pro Report');
        return true;
      } catch (e) {}
    }
    try {
      window.print();
      return true;
    } catch (e) {
      return false;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildJsonBackupObject,
      validateAndAnalyzeBackup,
      exportTransactionsToCsv,
      parseCsvRows,
      analyzeCsvImport
    };
  } else {
    root.KhataBackup = {
      buildJsonBackupObject,
      validateAndAnalyzeBackup,
      exportTransactionsToCsv,
      analyzeCsvImport,
      downloadTextFile,
      printReport
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
