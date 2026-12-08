'use strict';

const assert = require('assert');
const Engine = require('../app/src/main/assets/khata/js/engine.js');
const Backup = require('../app/src/main/assets/khata/js/backup.js');
const I18n = require('../app/src/main/assets/khata/js/i18n.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const baseAccounts = Engine.DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
const baseCategories = [...Engine.DEFAULT_EXPENSE_CATEGORIES, ...Engine.DEFAULT_INCOME_CATEGORIES];

// 1 & 2. Add income and expense + 19. Multi-account balance calculations
test('1-2 & 19. Income, expense, and multi-account balance integrity', () => {
  const tx = [
    { id: 't1', type: 'income', amount: 50000, categoryId: 'inc_salary', accountId: 'acc_bank', date: '2026-12-01' },
    { id: 't2', type: 'expense', amount: 1200, categoryId: 'exp_food', accountId: 'acc_cash', date: '2026-12-02' },
    { id: 't3', type: 'income', amount: 5000, categoryId: 'inc_freelance', accountId: 'acc_bkash', date: '2026-12-03' }
  ];
  const bals = Engine.computeAccountBalances(baseAccounts, tx);
  assert.strictEqual(bals.acc_bank, 50000);
  assert.strictEqual(bals.acc_cash, -1200);
  assert.strictEqual(bals.acc_bkash, 5000);

  const sum = Engine.summarizeTransactions(tx);
  assert.strictEqual(sum.income, 55000);
  assert.strictEqual(sum.expense, 1200);
  assert.strictEqual(sum.net, 53800);
});

// 3 & 4. Edit and delete transaction updates balances and summaries
test('3-4. Edit and delete transaction recalculates accurately', () => {
  let tx = [
    { id: 't1', type: 'income', amount: 10000, categoryId: 'inc_salary', accountId: 'acc_cash', date: '2026-12-01' },
    { id: 't2', type: 'expense', amount: 2500, categoryId: 'exp_grocery', accountId: 'acc_cash', date: '2026-12-02' }
  ];
  // Edit t2 to 4000
  tx = tx.map((t) => (t.id === 't2' ? { ...t, amount: 4000 } : t));
  assert.strictEqual(Engine.computeAccountBalances(baseAccounts, tx).acc_cash, 6000);
  assert.strictEqual(Engine.summarizeTransactions(tx).expense, 4000);

  // Delete t2
  tx = tx.filter((t) => t.id !== 't2');
  assert.strictEqual(Engine.computeAccountBalances(baseAccounts, tx).acc_cash, 10000);
  assert.strictEqual(Engine.summarizeTransactions(tx).expense, 0);
});

// 5. Transfer between accounts (and prevent same-account transfer)
test('5. Account transfer adjusts balances without inflating income/expense', () => {
  const invalidSame = Engine.validateTransaction({
    type: 'transfer', amount: 1000, date: '2026-12-05', accountId: 'acc_bank', toAccountId: 'acc_bank'
  });
  assert.strictEqual(invalidSame.valid, false);
  assert.strictEqual(invalidSame.errorKey, 'same_account_transfer');

  const tx = [
    { id: 't1', type: 'income', amount: 20000, categoryId: 'inc_salary', accountId: 'acc_bank', date: '2026-12-01' },
    { id: 't2', type: 'transfer', amount: 7500, accountId: 'acc_bank', toAccountId: 'acc_bkash', date: '2026-12-02' }
  ];
  const bals = Engine.computeAccountBalances(baseAccounts, tx);
  assert.strictEqual(bals.acc_bank, 12500);
  assert.strictEqual(bals.acc_bkash, 7500);

  const sum = Engine.summarizeTransactions(tx);
  assert.strictEqual(sum.income, 20000);
  assert.strictEqual(sum.expense, 0);
});

// 6 & 7. Monthly budget creation, 80% warning, and exceeding budget
test('6-7. Monthly budget warning80 and exceeded alerts', () => {
  const budgets = [
    { id: 'overall_2026-12', month: '2026-12', categoryId: null, amount: 10000 },
    { id: 'cat_2026-12_exp_food', month: '2026-12', categoryId: 'exp_food', amount: 3000 }
  ];
  const txWarn = [
    { id: 'e1', type: 'expense', amount: 8500, categoryId: 'exp_food', accountId: 'acc_cash', date: '2026-12-04' }
  ];
  const res1 = Engine.computeMonthlyBudgets('2026-12', budgets, txWarn, baseCategories);
  assert.strictEqual(res1.overall.status, 'warning80');
  assert.strictEqual(res1.categoryBudgets[0].status, 'exceeded');

  const txOver = [...txWarn, { id: 'e2', type: 'expense', amount: 2500, categoryId: 'exp_grocery', accountId: 'acc_cash', date: '2026-12-05' }];
  const res2 = Engine.computeMonthlyBudgets('2026-12', budgets, txOver, baseCategories);
  assert.strictEqual(res2.overall.status, 'exceeded');
  assert.strictEqual(res2.overall.remaining, -1000);
});

// 8. Savings movements do not inflate income or expenses
test('8. Savings deposit and withdrawal link to account without inflating income/expense', () => {
  const tx = [
    { id: 'i1', type: 'income', amount: 30000, categoryId: 'inc_salary', accountId: 'acc_bank', date: '2026-12-01' },
    { id: 's1', type: 'savings_deposit', amount: 5000, accountId: 'acc_bank', date: '2026-12-03' },
    { id: 's2', type: 'savings_withdraw', amount: 1500, accountId: 'acc_cash', date: '2026-12-05' }
  ];
  const bals = Engine.computeAccountBalances(baseAccounts, tx);
  assert.strictEqual(bals.acc_bank, 25000);
  assert.strictEqual(bals.acc_cash, 1500);
  const sum = Engine.summarizeTransactions(tx);
  assert.strictEqual(sum.income, 30000);
  assert.strictEqual(sum.expense, 0);
});

// 9. Debt partial repayment & overdue detection
test('9. Debt partial repayment, settlement, and overdue status', () => {
  const debts = [
    {
      id: 'd1', type: 'lent', personName: 'Karim', amount: 5000, date: '2026-11-01', dueDate: '2026-12-01',
      payments: [{ id: 'p1', amount: 2000, date: '2026-11-20' }]
    },
    {
      id: 'd2', type: 'borrowed', personName: 'Rahim', amount: 3000, date: '2026-12-01', dueDate: '2026-12-20',
      payments: [{ id: 'p2', amount: 3000, date: '2026-12-05' }]
    }
  ];
  const res = Engine.computeDebtSummary(debts, '2026-12-08');
  assert.strictEqual(res.totalReceivable, 3000);
  assert.strictEqual(res.totalPayable, 0);
  assert.strictEqual(res.overdueCount, 1);
  assert.strictEqual(res.debts[0].isOverdue, true);
  assert.strictEqual(res.debts[1].isSettled, true);
});

// 10. Recurring transaction generation & duplicate prevention
test('10. Recurring scheduler generates due items once and prevents duplicates', () => {
  const rules = [
    { id: 'r1', title: 'Rent', type: 'expense', amount: 12000, categoryId: 'exp_rent', accountId: 'acc_bank', frequency: 'monthly', nextDueDate: '2026-10-31', enabled: true }
  ];
  const firstRun = Engine.processDueRecurring(rules, [], '2026-12-08');
  assert.strictEqual(firstRun.newTransactions.length, 2); // 2026-10-31 and 2026-11-30
  assert.strictEqual(firstRun.updatedRules[0].nextDueDate, '2026-12-31');

  // Re-running with old rules against existing transactions must produce 0 duplicates
  const secondRun = Engine.processDueRecurring(rules, firstRun.newTransactions, '2026-12-08');
  assert.strictEqual(secondRun.newTransactions.length, 0);
});

// 11-14. JSON Backup/Restore, CSV Export/Import, and khata_v1 migration
test('11-14. JSON backup, legacy khata_v1 migration, and CSV round-trip', () => {
  const legacyV1 = JSON.stringify({
    v: 1,
    budget: 18000,
    pin: 'a2hhdGExMjM0',
    tx: [{ id: 101, type: 'expense', amt: 450, cat: 0, date: '2026-12-05', note: 'দুপুরের খাবার' }]
  });
  const mig = Engine.migrateLegacyKhataV1(legacyV1);
  assert.strictEqual(mig.transactions.length, 1);
  assert.strictEqual(mig.transactions[0].categoryId, 'exp_food');
  assert.strictEqual(mig.budgets[0].amount, 18000);

  const state = {
    transactions: mig.transactions,
    accounts: baseAccounts,
    categories: baseCategories,
    budgets: mig.budgets,
    savings: [],
    debts: [],
    recurring: [],
    settings: Engine.DEFAULT_SETTINGS
  };
  const jsonStr = JSON.stringify(Backup.buildJsonBackupObject(state));
  const check = Backup.validateAndAnalyzeBackup(jsonStr, state);
  assert.strictEqual(check.valid, true);
  assert.strictEqual(check.stats.duplicateTx, 1);

  const csv = Backup.exportTransactionsToCsv(state.transactions, baseCategories, baseAccounts);
  const csvImp = Backup.analyzeCsvImport(csv, { ...state, transactions: [] });
  assert.strictEqual(csvImp.valid, true);
  assert.strictEqual(csvImp.stats.newCount, 1);
});

// 18. Month navigation & Bengali formatting
test('18. Bengali formatting and report ranges', () => {
  const formatted = I18n.formatMoney(125000, { currency: 'BDT', numberFormat: 'bn' });
  assert.strictEqual(formatted, '৳ ১,২৫,০০০');
  const range = Engine.getReportDateRange('monthly', '2026-02-15');
  assert.strictEqual(range.from, '2026-02-01');
  assert.strictEqual(range.to, '2026-02-28');
});

// 20. Empty data & large dataset (2,500 transactions) performance
test('20. Empty dataset and 2,500-transaction stress test', () => {
  const emptySum = Engine.summarizeTransactions([]);
  assert.strictEqual(emptySum.income, 0);
  assert.strictEqual(emptySum.expense, 0);

  const largeTx = [];
  for (let i = 0; i < 2500; i++) {
    largeTx.push({
      id: `l_${i}`,
      type: i % 5 === 0 ? 'income' : 'expense',
      amount: 100 + (i % 50),
      categoryId: i % 5 === 0 ? 'inc_salary' : 'exp_food',
      accountId: 'acc_cash',
      date: '2026-12-01',
      description: `Item ${i}`
    });
  }
  const t0 = Date.now();
  const bals = Engine.computeAccountBalances(baseAccounts, largeTx);
  const rep = Engine.buildReport(largeTx, baseCategories, { from: '2026-12-01', to: '2026-12-31' });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 1000, `Large dataset took ${elapsed}ms`);
  assert.strictEqual(rep.transactions.length, 2500);
  assert.ok(typeof bals.acc_cash === 'number');
});

console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY.`);
