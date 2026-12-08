/**
 * Smart Khata Pro - Lightweight Offline SVG Charts Module
 * Zero external dependencies; renders crisp interactive SVG charts with Bengali/English labels.
 */
(function (root) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderDonut(container, items, total, settings) {
    const I18n = root.KhataI18n;
    const lang = (settings && settings.language) || 'bn';
    const nf = (settings && settings.numberFormat) || 'bn';

    if (!items || !items.length || total <= 0) {
      container.innerHTML = `<div class="empty-state"><div>📊</div><p>${lang === 'en' ? 'No expense data for this period' : 'এই সময়ে কোনো ব্যয়ের তথ্য নেই'}</p></div>`;
      return;
    }

    let offset = 25;
    let circles = '';
    const topItems = items.slice(0, 7);
    const others = items.slice(7);
    const displayItems = others.length
      ? [
          ...topItems,
          {
            category: { icon: '📦', nameBn: 'অন্যান্য', nameEn: 'Others', color: '#64748b' },
            amount: others.reduce((s, x) => s + x.amount, 0),
            percent: others.reduce((s, x) => s + x.percent, 0)
          }
        ]
      : topItems;

    displayItems.forEach((x, idx) => {
      const pct = total > 0 ? (x.amount / total) * 100 : 0;
      const col = (x.category && x.category.color) || '#0d9488';
      circles += `<circle class="donut-seg" data-idx="${idx}" r="15.9155" cx="21" cy="21" fill="none" stroke="${col}" stroke-width="6.2" stroke-dasharray="${pct} ${Math.max(0, 100 - pct)}" stroke-dashoffset="${offset}" />`;
      offset -= pct;
    });

    const legend = displayItems
      .map((x, idx) => {
        const col = (x.category && x.category.color) || '#0d9488';
        const name = I18n.catName(x.category, lang);
        const pctLabel = I18n.formatDigits(Math.round(x.percent || (x.amount / total) * 100), nf);
        return `<div class="legend-item" data-idx="${idx}">
          <span class="dot" style="background:${col}"></span>
          <span class="leg-name">${x.category ? x.category.icon : ''} ${esc(name)}</span>
          <b>${pctLabel}%</b>
        </div>`;
      })
      .join('');

    container.innerHTML = `
      <div class="donut-wrap">
        <div class="donut-svg-box">
          <svg viewBox="0 0 42 42" role="img" aria-label="${esc(I18n.t('spendingByCategory', lang))}">
            <circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--chip)" stroke-width="6.2" />
            ${circles}
          </svg>
          <div class="donut-center">
            <small>${lang === 'en' ? 'Total' : 'মোট'}</small>
            <b>${esc(I18n.formatMoney(total, settings))}</b>
          </div>
        </div>
        <div class="legend-list">${legend}</div>
      </div>`;
  }

  function renderCategoryBars(container, items, settings) {
    const I18n = root.KhataI18n;
    const lang = (settings && settings.language) || 'bn';
    const nf = (settings && settings.numberFormat) || 'bn';

    if (!items || !items.length) {
      container.innerHTML = `<p class="muted-text">${lang === 'en' ? 'No category spending yet.' : 'এখনো কোনো খাতভিত্তিক খরচ নেই।'}</p>`;
      return;
    }
    const maxAmt = Math.max(...items.map((x) => x.amount), 1);
    container.innerHTML = items
      .map((x) => {
        const col = (x.category && x.category.color) || '#0d9488';
        const name = I18n.catName(x.category, lang);
        const w = Math.max(2, (x.amount / maxAmt) * 100);
        const pct = I18n.formatDigits(Math.round(x.percent || 0), nf);
        return `<div class="cat-bar-row">
          <div class="cat-bar-head">
            <span>${x.category ? x.category.icon : '📦'} ${esc(name)} <small class="muted-text">(${pct}%)</small></span>
            <b>${esc(I18n.formatMoney(x.amount, settings))}</b>
          </div>
          <div class="prog-track"><div class="prog-fill" style="width:${w}%;background:${col}"></div></div>
        </div>`;
      })
      .join('');
  }

  function renderDailyBars(container, daysList, settings) {
    const I18n = root.KhataI18n;
    const nf = (settings && settings.numberFormat) || 'bn';
    const lang = (settings && settings.language) || 'bn';

    if (!daysList || !daysList.length) {
      container.innerHTML = `<p class="muted-text">${lang === 'en' ? 'No daily data' : 'দৈনিক তথ্য নেই'}</p>`;
      return;
    }
    const maxV = Math.max(...daysList.map((d) => d.amount), 1);
    container.innerHTML = `<div class="bar-chart">
      ${daysList
        .map((d, idx) => {
          const h = d.amount > 0 ? Math.max(6, Math.round((d.amount / maxV) * 100)) : 2;
          const valLabel = d.amount > 0 ? I18n.formatDigits(Math.round(d.amount), nf) : '';
          const dateLabel = I18n.formatDigits(`${Number(d.date.slice(8))}/${Number(d.date.slice(5, 7))}`, nf);
          return `<div class="bar-col ${d.isToday ? 'is-today' : ''}" title="${esc(d.date)}: ${esc(I18n.formatMoney(d.amount, settings))}">
            <span class="bar-val">${esc(valLabel)}</span>
            <div class="bar-stick-wrap"><div class="bar-stick" style="height:${h}%"></div></div>
            <span class="bar-lbl">${esc(dateLabel)}</span>
          </div>`;
        })
        .join('')}
    </div>`;
  }

  function renderIncomeVsExpense(container, income, expense, settings) {
    const I18n = root.KhataI18n;
    const lang = (settings && settings.language) || 'bn';
    const maxV = Math.max(income, expense, 1);
    const incW = Math.round((income / maxV) * 100);
    const expW = Math.round((expense / maxV) * 100);

    container.innerHTML = `
      <div class="ive-row">
        <div class="ive-head"><span>⬇️ ${esc(I18n.t('typeIncome', lang))}</span><b class="text-inc">${esc(I18n.formatMoney(income, settings))}</b></div>
        <div class="prog-track lg"><div class="prog-fill" style="width:${incW}%;background:var(--inc)"></div></div>
      </div>
      <div class="ive-row">
        <div class="ive-head"><span>⬆️ ${esc(I18n.t('typeExpense', lang))}</span><b class="text-exp">${esc(I18n.formatMoney(expense, settings))}</b></div>
        <div class="prog-track lg"><div class="prog-fill" style="width:${expW}%;background:var(--exp)"></div></div>
      </div>`;
  }

  function renderMonthlyComparison(container, monthlyItems, settings) {
    const I18n = root.KhataI18n;
    const lang = (settings && settings.language) || 'bn';
    const nf = (settings && settings.numberFormat) || 'bn';

    if (!monthlyItems || !monthlyItems.length) {
      container.innerHTML = `<p class="muted-text">${lang === 'en' ? 'No monthly data to compare.' : 'তুলনা করার মতো মাসিক তথ্য নেই।'}</p>`;
      return;
    }
    const recent = monthlyItems.slice(-6);
    const maxV = Math.max(...recent.flatMap((m) => [m.income, m.expense]), 1);

    container.innerHTML = `
      <div class="mcomp-legend">
        <span><i style="background:var(--inc)"></i> ${esc(I18n.t('typeIncome', lang))}</span>
        <span><i style="background:var(--exp)"></i> ${esc(I18n.t('typeExpense', lang))}</span>
      </div>
      <div class="mcomp-chart">
        ${recent
          .map((m) => {
            const [y, mon] = m.month.split('-');
            const mLabel = (I18n.MONTHS_SHORT[lang] || I18n.MONTHS_SHORT.bn)[Number(mon) - 1] || mon;
            const ih = m.income > 0 ? Math.max(5, Math.round((m.income / maxV) * 100)) : 2;
            const eh = m.expense > 0 ? Math.max(5, Math.round((m.expense / maxV) * 100)) : 2;
            return `<div class="mcomp-col">
              <div class="mcomp-bars">
                <div class="mcomp-bar inc" style="height:${ih}%" title="${esc(I18n.formatMoney(m.income, settings))}"></div>
                <div class="mcomp-bar exp" style="height:${eh}%" title="${esc(I18n.formatMoney(m.expense, settings))}"></div>
              </div>
              <small>${esc(mLabel)} '${esc(I18n.formatDigits(y.slice(2), nf))}</small>
            </div>`;
          })
          .join('')}
      </div>`;
  }

  root.KhataCharts = {
    renderDonut,
    renderCategoryBars,
    renderDailyBars,
    renderIncomeVsExpense,
    renderMonthlyComparison
  };
})(window);
