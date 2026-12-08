/**
 * Smart Khata Pro - Internationalization & Formatting Module (bn / en)
 * Default language: Bengali (bn), Currency: BDT (৳), Number format: Bengali digits.
 */
(function (root) {
  'use strict';

  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  const MONTHS = {
    bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  };

  const MONTHS_SHORT = {
    bn: ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };

  const WEEKDAYS_SHORT = {
    bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'],
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  };

  const CURRENCIES = {
    BDT: { symbol: '৳', code: 'BDT', nameBn: 'বাংলাদেশি টাকা (৳ BDT)', nameEn: 'Bangladeshi Taka (৳ BDT)' },
    USD: { symbol: '$', code: 'USD', nameBn: 'মার্কিন ডলার ($ USD)', nameEn: 'US Dollar ($ USD)' },
    EUR: { symbol: '€', code: 'EUR', nameBn: 'ইউরো (€ EUR)', nameEn: 'Euro (€ EUR)' },
    INR: { symbol: '₹', code: 'INR', nameBn: 'ভারতীয় রুপি (₹ INR)', nameEn: 'Indian Rupee (₹ INR)' },
    GBP: { symbol: '£', code: 'GBP', nameBn: 'ব্রিটিশ পাউন্ড (£ GBP)', nameEn: 'British Pound (£ GBP)' }
  };

  const STRINGS = {
    bn: {
      appTitle: 'আয়-ব্যয় খাতা',
      appSubtitle: 'Smart Khata Pro • ১০০% অফলাইন',
      navHome: 'হোম',
      navTx: 'লেনদেন',
      navBudget: 'বাজেট',
      navReports: 'রিপোর্ট',
      navMore: 'আরও',
      totalBalance: 'মোট অ্যাকাউন্ট ব্যালেন্স',
      monthlyIncome: 'মাসের আয়',
      monthlyExpense: 'মাসের ব্যয়',
      netSavings: 'নিট সঞ্চয়',
      todaySummary: 'আজকের হিসাব',
      todayIncome: 'আজকের আয়',
      todayExpense: 'আজকের ব্যয়',
      monthlyBudgetProgress: 'মাসিক বাজেট অগ্রগতি',
      setBudget: 'বাজেট সেট',
      quickActions: 'দ্রুত কাজ',
      qaAddIncome: 'আয় যোগ করুন',
      qaAddExpense: 'ব্যয় যোগ করুন',
      qaTransfer: 'টাকা ট্রান্সফার',
      qaAddDebt: 'ঋণ যোগ করুন',
      recentTx: 'সাম্প্রতিক লেনদেন',
      seeAll: 'সব দেখুন',
      spendingByCategory: 'খাত অনুযায়ী খরচ',
      last7Days: 'সর্বশেষ ৭ দিনের খরচ',
      upcomingReminders: 'আসন্ন বিল ও রিমাইন্ডার',
      noTransactions: 'এই সময়ে কোনো লেনদেন নেই। দ্রুত বোতামে চেপে প্রথম হিসাব যোগ করুন।',
      noUpcoming: 'আপাতত কোনো আসন্ন বিল বা ঋণের তাগাদা নেই।',
      typeIncome: 'আয়',
      typeExpense: 'ব্যয়',
      typeTransfer: 'ট্রান্সফার',
      typeAll: 'সব',
      addTransaction: 'নতুন লেনদেন',
      editTransaction: 'লেনদেন সম্পাদনা',
      txDetails: 'লেনদেনের বিবরণ',
      amount: 'টাকার পরিমাণ',
      category: 'ক্যাটাগরি',
      account: 'অ্যাকাউন্ট',
      fromAccount: 'উৎস অ্যাকাউন্ট',
      toAccount: 'গন্তব্য অ্যাকাউন্ট',
      date: 'তারিখ',
      time: 'সময়',
      description: 'বিবরণ',
      note: 'নোট (ঐচ্ছিক)',
      paymentMethod: 'পেমেন্ট মাধ্যম',
      attachmentRef: 'সংযুক্তি রেফারেন্স (ঐচ্ছিক)',
      tags: 'ট্যাগ (কমা দিয়ে আলাদা করুন)',
      save: 'সংরক্ষণ করুন',
      cancel: 'বাতিল',
      delete: 'মুছুন',
      edit: 'সম্পাদনা',
      duplicate: 'কপি করুন',
      close: 'বন্ধ করুন',
      confirm: 'নিশ্চিত করুন',
      yesProceed: 'হ্যাঁ, এগিয়ে যান',
      searchPlaceholder: 'বিবরণ, খাত বা ট্যাগ খুঁজুন...',
      sortNewest: 'নতুন আগে',
      sortOldest: 'পুরনো আগে',
      sortHighest: 'বেশি টাকা আগে',
      sortLowest: 'কম টাকা আগে',
      allAccounts: 'সব অ্যাকাউন্ট',
      allCategories: 'সব ক্যাটাগরি',
      budgetWarning80: 'সতর্কতা: বাজেটের ৮০% এর বেশি খরচ হয়ে গেছে!',
      budgetWarning100: 'বাজেটের ১০০% পূর্ণ হয়েছে!',
      budgetExceeded: 'সতর্কতা: মাসিক বাজেট ছাড়িয়ে গেছে!',
      budgetSafe: 'বাজেটের মধ্যে আছে',
      overallBudget: 'সামগ্রিক মাসিক বাজেট',
      categoryBudgets: 'ক্যাটাগরি ভিত্তিক বাজেট',
      budgetHistory: 'বাজেট ইতিহাস ও তুলনা',
      spent: 'খরচ',
      remaining: 'বাকি',
      limit: 'সীমা',
      overBy: 'অতিরিক্ত খরচ',
      moreHubTitle: 'সকল মডিউল ও টুলস',
      modSavings: 'সঞ্চয় লক্ষ্য',
      modSavingsSub: 'সঞ্চয় গোল, জমা ও উত্তোলন',
      modDebts: 'ঋণ ও ধার',
      modDebtsSub: 'ধার দেওয়া, নেওয়া ও কিস্তি',
      modAccounts: 'অ্যাকাউন্টসমূহ',
      modAccountsSub: 'ক্যাশ, ব্যাংক, বিকাশ, নগদ, রকেট',
      modCategories: 'ক্যাটাগরি',
      modCategoriesSub: 'কাস্টম খাত, আইকন ও রঙ',
      modRecurring: 'পুনরাবৃত্ত লেনদেন',
      modRecurringSub: 'মাসিক বেতন, ভাড়া, বিল অটো-শিডিউল',
      modReminders: 'রিমাইন্ডার',
      modRemindersSub: 'বিল ও ঋণ পরিশোধের তারিখ',
      modBackup: 'ব্যাকআপ ও রিস্টোর',
      modBackupSub: 'JSON, CSV ইমপোর্ট/এক্সপোর্ট ও মাইগ্রেশন',
      modSettings: 'সেটিংস',
      modSettingsSub: 'ভাষা, থিম, পিন লক, বায়োমেট্রিক',
      modAbout: 'অ্যাপ সম্পর্কে',
      modAboutSub: 'নিরাপত্তা, অফলাইন তথ্য ও নির্দেশিকা',
      savingsGoals: 'সঞ্চয় লক্ষ্যসমূহ',
      addGoal: 'নতুন সঞ্চয় লক্ষ্য',
      deposit: 'জমা দিন',
      withdraw: 'উত্তোলন',
      goalCompleted: 'অভিনন্দন! সঞ্চয় লক্ষ্য পূরণ হয়েছে!',
      debtsTitle: 'ঋণ ও ধারের খাতা',
      receivable: 'পাওনা (ধার দিয়েছি)',
      payable: 'দেনা (ধার নিয়েছি)',
      lentLabel: 'টাকা ধার দিয়েছি',
      borrowedLabel: 'টাকা ধার নিয়েছি',
      overdue: 'মেয়াদ উত্তীর্ণ',
      settled: 'পরিশোধিত',
      partialPaid: 'আংশিক পরিশোধ',
      recordPayment: 'পরিশোধ যোগ করুন',
      fullSettle: 'সম্পূর্ণ পরিশোধ',
      lockTitle: 'আয়-ব্যয় খাতা লক করা আছে',
      lockSub: 'হিসাব দেখতে আপনার পিন দিন',
      unlockBiometric: 'ফিঙ্গারপ্রিন্ট / বায়োমেট্রিক আনলক',
      pinWrong: 'ভুল পিন, আবার চেষ্টা করুন',
      pinNotice: 'গুরুত্বপূর্ণ নিরাপত্তা তথ্য: লোকাল HTML অ্যাপের ভেতরের পিন লক শুধুমাত্র অ্যাপের স্ক্রিন সুরক্ষার জন্য; এটি পূর্ণ-ডিভাইস এনক্রিপশনের সমতুল্য নয়। সংবেদনশীল ব্যাকআপ ফাইল নিরাপদে সংরক্ষণ করুন।',
      pmCash: 'নগদ',
      pmMobile: 'মোবাইল ব্যাংকিং',
      pmBank: 'ব্যাংক / কার্ড',
      pmOther: 'অন্যান্য'
    },
    en: {
      appTitle: 'Smart Khata Pro',
      appSubtitle: 'আয়-ব্যয় খাতা • 100% Offline',
      navHome: 'Home',
      navTx: 'Ledger',
      navBudget: 'Budget',
      navReports: 'Reports',
      navMore: 'More',
      totalBalance: 'Total Account Balance',
      monthlyIncome: 'Monthly Income',
      monthlyExpense: 'Monthly Expense',
      netSavings: 'Net Savings',
      todaySummary: 'Today Summary',
      todayIncome: 'Today Income',
      todayExpense: 'Today Expense',
      monthlyBudgetProgress: 'Monthly Budget Progress',
      setBudget: 'Set Budget',
      quickActions: 'Quick Actions',
      qaAddIncome: 'Add Income',
      qaAddExpense: 'Add Expense',
      qaTransfer: 'Transfer',
      qaAddDebt: 'Add Debt',
      recentTx: 'Recent Transactions',
      seeAll: 'See All',
      spendingByCategory: 'Spending by Category',
      last7Days: 'Last 7 Days Spending',
      upcomingReminders: 'Upcoming Bills & Reminders',
      noTransactions: 'No transactions in this period. Tap a quick action above to start.',
      noUpcoming: 'No upcoming bills or debt due reminders.',
      typeIncome: 'Income',
      typeExpense: 'Expense',
      typeTransfer: 'Transfer',
      typeAll: 'All',
      addTransaction: 'Add Transaction',
      editTransaction: 'Edit Transaction',
      txDetails: 'Transaction Details',
      amount: 'Amount',
      category: 'Category',
      account: 'Account',
      fromAccount: 'From Account',
      toAccount: 'To Account',
      date: 'Date',
      time: 'Time',
      description: 'Description',
      note: 'Note (Optional)',
      paymentMethod: 'Payment Method',
      attachmentRef: 'Attachment Reference (Optional)',
      tags: 'Tags (comma separated)',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      duplicate: 'Duplicate',
      close: 'Close',
      confirm: 'Confirm',
      yesProceed: 'Yes, Proceed',
      searchPlaceholder: 'Search description, category, tags...',
      sortNewest: 'Newest First',
      sortOldest: 'Oldest First',
      sortHighest: 'Highest Amount',
      sortLowest: 'Lowest Amount',
      allAccounts: 'All Accounts',
      allCategories: 'All Categories',
      budgetWarning80: 'Warning: Over 80% of budget spent!',
      budgetWarning100: '100% of monthly budget reached!',
      budgetExceeded: 'Alert: Monthly budget exceeded!',
      budgetSafe: 'Within budget',
      overallBudget: 'Overall Monthly Budget',
      categoryBudgets: 'Category Budgets',
      budgetHistory: 'Budget History & Comparison',
      spent: 'Spent',
      remaining: 'Remaining',
      limit: 'Limit',
      overBy: 'Over by',
      moreHubTitle: 'All Modules & Tools',
      modSavings: 'Savings Goals',
      modSavingsSub: 'Goals, deposits & withdrawals',
      modDebts: 'Debts & Lending',
      modDebtsSub: 'Lent, borrowed & repayments',
      modAccounts: 'Accounts',
      modAccountsSub: 'Cash, Bank, bKash, Nagad, Rocket',
      modCategories: 'Categories',
      modCategoriesSub: 'Custom categories, icons & colors',
      modRecurring: 'Recurring',
      modRecurringSub: 'Salary, rent, utilities auto-schedule',
      modReminders: 'Reminders',
      modRemindersSub: 'Upcoming bills & debt due dates',
      modBackup: 'Backup & Restore',
      modBackupSub: 'JSON, CSV import/export & migration',
      modSettings: 'Settings',
      modSettingsSub: 'Language, theme, PIN lock, biometric',
      modAbout: 'About App',
      modAboutSub: 'Security notice, offline info & guide',
      savingsGoals: 'Savings Goals',
      addGoal: 'New Savings Goal',
      deposit: 'Add Money',
      withdraw: 'Withdraw',
      goalCompleted: 'Congratulations! Savings goal reached!',
      debtsTitle: 'Debt & Lending Tracker',
      receivable: 'Receivable (Lent)',
      payable: 'Payable (Borrowed)',
      lentLabel: 'Money Lent',
      borrowedLabel: 'Money Borrowed',
      overdue: 'Overdue',
      settled: 'Settled',
      partialPaid: 'Partial',
      recordPayment: 'Add Payment',
      fullSettle: 'Full Settlement',
      lockTitle: 'Smart Khata Pro is Locked',
      lockSub: 'Enter your PIN to access your ledger',
      unlockBiometric: 'Unlock with Biometrics',
      pinWrong: 'Incorrect PIN, please try again',
      pinNotice: 'Security Notice: A PIN lock inside a local HTML app protects app access on screen, but is not equivalent to full-device encryption. Keep backup files safe.',
      pmCash: 'Cash',
      pmMobile: 'Mobile Banking',
      pmBank: 'Bank / Card',
      pmOther: 'Other'
    }
  };

  function toBnDigits(input) {
    return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
  }

  function formatDigits(input, numberFormat) {
    return numberFormat === 'en' ? String(input) : toBnDigits(input);
  }

  function formatNumberIndian(num) {
    const rounded = Math.round((Number(num) || 0) * 100) / 100;
    const neg = rounded < 0;
    const abs = Math.abs(rounded);
    const parts = abs.toFixed(abs % 1 === 0 ? 0 : 2).split('.');
    let intPart = parts[0];
    if (intPart.length > 3) {
      const last3 = intPart.slice(-3);
      const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      intPart = rest + ',' + last3;
    }
    return (neg ? '-' : '') + intPart + (parts[1] ? '.' + parts[1] : '');
  }

  function formatMoney(amount, settings) {
    const s = settings || {};
    const curr = CURRENCIES[s.currency || 'BDT'] || CURRENCIES.BDT;
    const nf = s.numberFormat || 'bn';
    const raw = formatNumberIndian(amount);
    const sign = Number(amount) < 0 ? '−' : '';
    const clean = raw.replace(/^-/, '');
    return `${sign}${curr.symbol} ${formatDigits(clean, nf)}`;
  }

  function formatMonthLabel(ym, settings) {
    if (!ym || ym.length < 7) return '';
    const [y, m] = ym.split('-');
    const s = settings || {};
    const lang = s.language || 'bn';
    const nf = s.numberFormat || 'bn';
    const mName = (MONTHS[lang] || MONTHS.bn)[Number(m) - 1] || m;
    return `${mName} ${formatDigits(y, nf)}`;
  }

  function formatDate(isoDate, settings) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return isoDate || '';
    const s = settings || {};
    const lang = s.language || 'bn';
    const nf = s.numberFormat || 'bn';
    const fmt = s.dateFormat || 'DD/MM/YYYY';
    const [y, m, d] = isoDate.slice(0, 10).split('-');
    if (fmt === 'YYYY-MM-DD') {
      return formatDigits(`${y}-${m}-${d}`, nf);
    }
    if (fmt === 'DD MMM YYYY') {
      const mShort = (MONTHS_SHORT[lang] || MONTHS_SHORT.bn)[Number(m) - 1] || m;
      return `${formatDigits(Number(d), nf)} ${mShort} ${formatDigits(y, nf)}`;
    }
    return formatDigits(`${d}/${m}/${y}`, nf);
  }

  function t(key, lang) {
    const l = lang === 'en' ? 'en' : 'bn';
    return (STRINGS[l] && STRINGS[l][key]) || STRINGS.bn[key] || key;
  }

  function catName(cat, lang) {
    if (!cat) return lang === 'en' ? 'Other' : 'অন্যান্য';
    return lang === 'en' ? (cat.nameEn || cat.nameBn) : (cat.nameBn || cat.nameEn);
  }

  const api = {
    CURRENCIES,
    MONTHS,
    MONTHS_SHORT,
    WEEKDAYS_SHORT,
    toBnDigits,
    formatDigits,
    formatNumberIndian,
    formatMoney,
    formatMonthLabel,
    formatDate,
    t,
    catName
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.KhataI18n = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
