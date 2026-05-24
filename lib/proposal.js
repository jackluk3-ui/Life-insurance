// 保費融資建議書 — 計算 + 渲染引擎
// 數據由各 customer HTML 以 inline 的 window.PROPOSAL_DATA 提供。

(function () {
  "use strict";

  const fmt0 = (n) =>
    n == null || isNaN(n) ? "—" : Math.round(n).toLocaleString("en-US");
  const fmt2 = (n) =>
    n == null || isNaN(n)
      ? "—"
      : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (n) =>
    n == null || isNaN(n) ? "—" : (n * 100).toFixed(1) + "%";

  // 純計算：把原始每年數據 + 融資參數，算出每年衍生欄位。
  // params: { ratio (0.85 / 0.875), annualInterest (港幣) }
  function compute(data, params) {
    const rows = data.rows;
    const firstDaySV = data.firstDaySurrenderValue;
    const loan = firstDaySV * params.ratio;
    const firstCumPrem = rows.length ? rows[0].cumulativePremium : 0;
    const downPayment = firstCumPrem - loan;

    const out = rows.map((r, i) => {
      const sv = (r.svA || 0) + (r.svB || 0);
      const db = (r.dbA || 0) + (r.dbB || 0);
      const yearIndex = i + 1; // 第幾個保單年度（利息按年累計）
      const cumInterest = params.annualInterest * yearIndex;
      const svAfterLoan = sv - loan;
      const dbAfterLoan = db - loan;
      const outOfPocket = downPayment + cumInterest;
      const netProfit = svAfterLoan - outOfPocket;
      const roi = downPayment > 0 ? netProfit / downPayment : null;
      return {
        ...r,
        yearIndex,
        sv,
        db,
        cumInterest,
        svAfterLoan,
        dbAfterLoan,
        outOfPocket,
        netProfit,
        roi,
      };
    });

    return { loan, downPayment, firstCumPrem, rows: out };
  }

  function renderHeader(data) {
    const h = data.header || {};
    const el = document.getElementById("proposal-header");
    if (!el) return;
    el.innerHTML = `
      <h1>${data.productName || "保費融資建議書"}</h1>
      <table class="meta">
        <tr><th>被保人</th><td>${h.insured || "—"}</td>
            <th>性別</th><td>${h.gender || "—"}</td></tr>
        <tr><th>投保年齡</th><td>${h.age != null ? h.age : "—"}</td>
            <th>核保類別</th><td>${h.riskClass || "—"}</td></tr>
        <tr><th>基本計劃保額</th><td>${fmt0(h.basicSumAssured)}</td>
            <th>首日退保價值</th><td>${fmt2(data.firstDaySurrenderValue)}</td></tr>
      </table>`;
  }

  function renderSummary(result, params) {
    const el = document.getElementById("proposal-summary");
    if (!el) return;
    el.innerHTML = `
      <div class="summary-grid">
        <div><span class="label">貸款比例</span><span class="val">${pct(params.ratio)}</span></div>
        <div><span class="label">貸款額</span><span class="val">${fmt2(result.loan)}</span></div>
        <div><span class="label">首期保費 (自付)</span><span class="val">${fmt2(result.downPayment)}</span></div>
        <div><span class="label">每年利息</span><span class="val">${fmt0(params.annualInterest)}</span></div>
      </div>`;
  }

  function renderTable(result) {
    const el = document.getElementById("proposal-table");
    if (!el) return;
    const body = result.rows
      .map(
        (r) => `
        <tr>
          <td>${r.yearLabel}</td>
          <td>${fmt0(r.cumulativePremium)}</td>
          <td>${fmt0(r.sv)}</td>
          <td>${fmt0(r.db)}</td>
          <td>${fmt0(r.cumInterest)}</td>
          <td>${fmt0(r.svAfterLoan)}</td>
          <td>${fmt0(r.dbAfterLoan)}</td>
          <td>${fmt0(r.outOfPocket)}</td>
          <td class="${r.netProfit >= 0 ? "pos" : "neg"}">${fmt0(r.netProfit)}</td>
          <td class="${r.roi >= 0 ? "pos" : "neg"}">${pct(r.roi)}</td>
        </tr>`
      )
      .join("");
    el.innerHTML = `
      <table class="detail">
        <thead>
          <tr>
            <th>年度 / 年齡</th><th>累計已繳保費</th><th>退保價值 (總)</th>
            <th>身故賠償 (總)</th><th>累計利息</th><th>還款後退保價值</th>
            <th>還款後身故賠償</th><th>累計自付</th><th>淨回報</th><th>回報率</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>`;
  }

  let charts = [];
  function renderCharts(result) {
    if (typeof Chart === "undefined") return; // CDN 未載入時跳過
    charts.forEach((c) => c.destroy());
    charts = [];
    const labels = result.rows.map((r) => r.yearLabel);
    const mk = (id, datasets, opts) => {
      const cv = document.getElementById(id);
      if (!cv) return;
      charts.push(
        new Chart(cv, {
          type: "line",
          data: { labels, datasets },
          options: Object.assign(
            { responsive: true, maintainAspectRatio: false, interaction: { mode: "index" } },
            opts || {}
          ),
        })
      );
    };
    mk("chart-db", [
      { label: "身故賠償 (總)", data: result.rows.map((r) => r.db), borderColor: "#1565c0", tension: 0.2 },
      { label: "還款後身故賠償", data: result.rows.map((r) => r.dbAfterLoan), borderColor: "#90caf9", tension: 0.2 },
    ]);
    mk("chart-sv", [
      { label: "退保價值 (總)", data: result.rows.map((r) => r.sv), borderColor: "#2e7d32", tension: 0.2 },
      { label: "還款後退保價值", data: result.rows.map((r) => r.svAfterLoan), borderColor: "#a5d6a7", tension: 0.2 },
    ]);
    mk(
      "chart-roi",
      [{ label: "回報率 %", data: result.rows.map((r) => (r.roi == null ? null : r.roi * 100)), borderColor: "#c62828", tension: 0.2 }],
      { scales: { y: { ticks: { callback: (v) => v + "%" } } } }
    );
  }

  function readParams() {
    const ratioEl = document.querySelector('input[name="ratio"]:checked');
    const interestEl = document.getElementById("annual-interest");
    return {
      ratio: ratioEl ? parseFloat(ratioEl.value) : 0.85,
      annualInterest: interestEl ? parseFloat(interestEl.value) || 0 : 0,
    };
  }

  function refresh() {
    const data = window.PROPOSAL_DATA;
    if (!data) return;
    const params = readParams();
    const result = compute(data, params);
    renderSummary(result, params);
    renderTable(result);
    renderCharts(result);
  }

  function init() {
    const data = window.PROPOSAL_DATA;
    if (!data) {
      console.warn("window.PROPOSAL_DATA 未設定");
      return;
    }
    renderHeader(data);
    document
      .querySelectorAll('input[name="ratio"], #annual-interest')
      .forEach((el) => el.addEventListener("input", refresh));
    const printBtn = document.getElementById("print-btn");
    if (printBtn) printBtn.addEventListener("click", () => window.print());
    refresh();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.ProposalEngine = { compute, refresh };
})();
