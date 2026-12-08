/**
 * Smart Khata Pro - IndexedDB Persistent Storage & LocalStorage Preferences
 * Primary database: IndexedDB ("SmartKhataProDB", v1)
 * Lightweight preferences cache: localStorage ("khata_prefs_v2")
 * Safe migration from legacy localStorage ("khata_v1")
 */
(function (root) {
  'use strict';

  const DB_NAME = 'SmartKhataProDB';
  const DB_VERSION = 1;
  const PREFS_KEY = 'khata_prefs_v2';
  const STORES = ['transactions', 'accounts', 'categories', 'budgets', 'savings', 'debts', 'recurring', 'meta'];

  let dbInstance = null;

  function openDb() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('transactions')) {
          const s = db.createObjectStore('transactions', { keyPath: 'id' });
          s.createIndex('date', 'date', { unique: false });
          s.createIndex('type', 'type', { unique: false });
          s.createIndex('categoryId', 'categoryId', { unique: false });
          s.createIndex('accountId', 'accountId', { unique: false });
        }
        if (!db.objectStoreNames.contains('accounts')) {
          db.createObjectStore('accounts', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('categories')) {
          const s = db.createObjectStore('categories', { keyPath: 'id' });
          s.createIndex('type', 'type', { unique: false });
        }
        if (!db.objectStoreNames.contains('budgets')) {
          const s = db.createObjectStore('budgets', { keyPath: 'id' });
          s.createIndex('month', 'month', { unique: false });
        }
        if (!db.objectStoreNames.contains('savings')) {
          db.createObjectStore('savings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('debts')) {
          const s = db.createObjectStore('debts', { keyPath: 'id' });
          s.createIndex('type', 'type', { unique: false });
        }
        if (!db.objectStoreNames.contains('recurring')) {
          const s = db.createObjectStore('recurring', { keyPath: 'id' });
          s.createIndex('nextDueDate', 'nextDueDate', { unique: false });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      req.onsuccess = (e) => {
        dbInstance = e.target.result;
        dbInstance.onclose = () => { dbInstance = null; };
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error);
    });
  }

  function txOp(storeName, mode, fn) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      try {
        result = fn(store, tx);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(result && result.result !== undefined ? result.result : result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    }));
  }

  function getAll(storeName) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    }));
  }

  function putItem(storeName, item) {
    return txOp(storeName, 'readwrite', (store) => store.put(item));
  }

  function putMany(storeName, items) {
    if (!items || !items.length) return Promise.resolve();
    return txOp(storeName, 'readwrite', (store) => {
      items.forEach((it) => store.put(it));
    });
  }

  function deleteItem(storeName, key) {
    return txOp(storeName, 'readwrite', (store) => store.delete(key));
  }

  function clearStore(storeName) {
    return txOp(storeName, 'readwrite', (store) => store.clear());
  }

  function getMeta(key) {
    return openDb().then((db) => new Promise((resolve, reject) => {
      const tx = db.transaction('meta', 'readonly');
      const req = tx.objectStore('meta').get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    }));
  }

  function setMeta(key, value) {
    return putItem('meta', { key, value });
  }

  function loadLightweightPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) return Object.assign({}, root.KhataEngine.DEFAULT_SETTINGS, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, root.KhataEngine.DEFAULT_SETTINGS);
  }

  function saveLightweightPrefs(settings) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  /**
   * Initializes defaults & performs non-destructive migration from khata_v1 if present.
   */
  async function initializeAndLoadAll() {
    await openDb();
    const Engine = root.KhataEngine;

    let [transactions, accounts, categories, budgets, savings, debts, recurring, settingsMeta, pinMeta, migratedFlag, autoBackups] = await Promise.all([
      getAll('transactions'),
      getAll('accounts'),
      getAll('categories'),
      getAll('budgets'),
      getAll('savings'),
      getAll('debts'),
      getAll('recurring'),
      getMeta('settings'),
      getMeta('pinSecurity'),
      getMeta('khataV1Migrated'),
      getMeta('autoBackups')
    ]);

    // Seed default accounts if empty
    if (!accounts.length) {
      accounts = Engine.DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
      await putMany('accounts', accounts);
    }

    // Seed default categories if empty
    if (!categories.length) {
      categories = [
        ...Engine.DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
        ...Engine.DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c }))
      ];
      await putMany('categories', categories);
    }

    // Initialize settings
    let settings = settingsMeta ? Object.assign({}, Engine.DEFAULT_SETTINGS, settingsMeta) : loadLightweightPrefs();
    if (!settingsMeta) {
      await setMeta('settings', settings);
    }
    saveLightweightPrefs(settings);

    // Safe migration from original "khata_v1" LocalStorage
    let migrationResult = null;
    if (!migratedFlag) {
      let legacyRaw = null;
      try { legacyRaw = localStorage.getItem('khata_v1'); } catch (e) {}
      if (legacyRaw) {
        const mig = Engine.migrateLegacyKhataV1(legacyRaw);
        if (mig) {
          if (mig.transactions.length) {
            await putMany('transactions', mig.transactions);
            transactions = [...transactions, ...mig.transactions];
          }
          if (mig.budgets.length) {
            for (const b of mig.budgets) {
              if (!budgets.find((eb) => eb.id === b.id)) {
                await putItem('budgets', b);
                budgets.push(b);
              }
            }
          }
          if (mig.legacyPinHash && !pinMeta) {
            pinMeta = { mode: 'legacy_b64', hash: mig.legacyPinHash, length: 4 };
            await setMeta('pinSecurity', pinMeta);
          }
          migrationResult = { count: mig.transactions.length };
        }
      }
      await setMeta('khataV1Migrated', { doneAt: Date.now(), migratedCount: migrationResult ? migrationResult.count : 0 });
    }

    return {
      transactions,
      accounts,
      categories,
      budgets,
      savings,
      debts,
      recurring,
      settings,
      pinSecurity: pinMeta || null,
      autoBackups: autoBackups || [],
      migrationResult
    };
  }

  async function replaceAllData(snapshot) {
    await Promise.all([
      clearStore('transactions'),
      clearStore('accounts'),
      clearStore('categories'),
      clearStore('budgets'),
      clearStore('savings'),
      clearStore('debts'),
      clearStore('recurring')
    ]);
    await Promise.all([
      putMany('transactions', snapshot.transactions || []),
      putMany('accounts', snapshot.accounts || []),
      putMany('categories', snapshot.categories || []),
      putMany('budgets', snapshot.budgets || []),
      putMany('savings', snapshot.savings || []),
      putMany('debts', snapshot.debts || []),
      putMany('recurring', snapshot.recurring || [])
    ]);
    if (snapshot.settings) {
      await setMeta('settings', snapshot.settings);
      saveLightweightPrefs(snapshot.settings);
    }
  }

  async function resetAllLedgerData() {
    const Engine = root.KhataEngine;
    await Promise.all([
      clearStore('transactions'),
      clearStore('budgets'),
      clearStore('savings'),
      clearStore('debts'),
      clearStore('recurring'),
      clearStore('accounts'),
      clearStore('categories')
    ]);
    const accounts = Engine.DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
    const categories = [
      ...Engine.DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
      ...Engine.DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c }))
    ];
    await putMany('accounts', accounts);
    await putMany('categories', categories);
    return { accounts, categories };
  }

  root.KhataDB = {
    STORES,
    openDb,
    getAll,
    putItem,
    putMany,
    deleteItem,
    clearStore,
    getMeta,
    setMeta,
    loadLightweightPrefs,
    saveLightweightPrefs,
    initializeAndLoadAll,
    replaceAllData,
    resetAllLedgerData
  };
})(window);
