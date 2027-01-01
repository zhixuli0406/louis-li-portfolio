"use strict";

(function initPortfolioApp() {
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
  const formatter = new Intl.NumberFormat(isEnglish ? "en-US" : "zh-TW");

  const i18n = isEnglish
    ? {
        sourceHide: "Hide source sample tables (Orders & Payouts)",
        sourceShow: "Show source sample tables (Orders & Payouts)",
        noteMatch: "Exact match",
        noteMerged: (count) => `Merged ${count} payouts, exact match`,
        noteDeficit: (amt) => `Underpaid by ${amt} TWD`,
        noteSurplus: (amt) => `Overpaid by ${amt} TWD`,
        unitCurrency: "TWD",
        unitOrders: "orders",
        colOrderId: "Order ID",
        colExpected: "Expected",
        colPaid: "Payout",
        colDiff: "Delta",
        colNote: "Notes",
        statusDiff: (count) => `Showing ${count} mismatched orders (sample data)`,
        statusAll: (count) => `Showing ${count} orders (sample data)`,
        filterAll: (count) => `All orders (${count})`,
        filterDiff: (count) => `Mismatches only (${count})`,
      }
    : {
        sourceHide: "收合原始兩份模擬表（訂單明細與撥款明細）",
        sourceShow: "展開檢視原始兩份模擬表（訂單明細與撥款明細）",
        noteMatch: "金額吻合",
        noteMerged: (count) => `合併 ${count} 筆撥款，金額吻合`,
        noteDeficit: (amt) => `少撥 ${amt} 元`,
        noteSurplus: (amt) => `溢撥 ${amt} 元`,
        unitCurrency: "元",
        unitOrders: "筆",
        colOrderId: "訂單編號",
        colExpected: "應收",
        colPaid: "撥款",
        colDiff: "差額",
        colNote: "核對說明",
        statusDiff: (count) => `目前顯示 ${count} 筆差異訂單（模擬資料）`,
        statusAll: (count) => `目前顯示 ${count} 筆訂單（模擬資料）`,
        filterAll: (count) => `全部訂單（${count}）`,
        filterDiff: (count) => `只看差異（${count}）`,
      };

  // Print button binding without inline event handlers (strict CSP)
  const printButton = document.getElementById("print-resume");
  if (printButton) {
    printButton.addEventListener("click", () => {
      window.print();
    });
  }

  // Disclosure toggle for raw simulated source tables (always visible in print via CSS)
  const sourceToggle = document.getElementById("source-toggle");
  const sourcePanel = document.getElementById("source-panel");
  if (sourceToggle && sourcePanel) {
    const toggleLabel = sourceToggle.querySelector(".toggle-label");
    const setExpanded = (expanded) => {
      sourceToggle.setAttribute("aria-expanded", String(expanded));
      sourcePanel.classList.toggle("is-collapsed", !expanded);
      if (toggleLabel) {
        toggleLabel.textContent = expanded ? i18n.sourceHide : i18n.sourceShow;
      }
    };
    setExpanded(false);
    sourceToggle.addEventListener("click", () => {
      const currentlyExpanded = sourceToggle.getAttribute("aria-expanded") === "true";
      setExpanded(!currentlyExpanded);
    });
  }

  const ordersBody = document.getElementById("orders");
  const payoutsBody = document.getElementById("payouts");
  const resultsBody = document.getElementById("results");
  const filterGroup = document.getElementById("filter-group");
  const filterAllButton = document.getElementById("filter-all");
  const filterDiffButton = document.getElementById("filter-diff");
  const statusLine = document.getElementById("result-count");

  if (!ordersBody || !payoutsBody || !resultsBody) {
    return;
  }

  function readLedgerRows(tbody) {
    return Array.from(tbody.rows, (row) => ({
      id: row.cells[0].textContent.trim(),
      amount: Number(row.cells[1].textContent.trim().replaceAll(",", "")),
    }));
  }

  const orders = readLedgerRows(ordersBody);
  const payouts = readLedgerRows(payoutsBody);

  // Aggregate payouts by string order ID to preserve leading zeros
  const payoutSummary = new Map();
  for (const { id, amount } of payouts) {
    const current = payoutSummary.get(id) ?? { total: 0, count: 0 };
    current.total += amount;
    current.count += 1;
    payoutSummary.set(id, current);
  }

  const reconciledRows = orders.map(({ id, amount: expected }) => {
    const entry = payoutSummary.get(id) ?? { total: 0, count: 0 };
    const difference = entry.total - expected;
    let status = "match";
    let note = i18n.noteMatch;
    if (difference === 0 && entry.count > 1) {
      note = i18n.noteMerged(entry.count);
    } else if (difference < 0) {
      status = "deficit";
      note = i18n.noteDeficit(formatter.format(Math.abs(difference)));
    } else if (difference > 0) {
      status = "surplus";
      note = i18n.noteSurplus(formatter.format(difference));
    }
    return { id, expected, paid: entry.total, difference, status, note };
  });

  const differenceCount = reconciledRows.filter((row) => row.difference !== 0).length;

  function sumAmounts(rows) {
    return rows.reduce((total, row) => total + row.amount, 0);
  }

  function updateSummaryValue(elementId, value, unitLabel) {
    const target = document.getElementById(elementId);
    if (!target) {
      return;
    }
    const unitSpan = document.createElement("span");
    unitSpan.className = "unit";
    unitSpan.textContent = unitLabel;
    target.replaceChildren(formatter.format(value), " ", unitSpan);
  }

  updateSummaryValue("orders-total", sumAmounts(orders), i18n.unitCurrency);
  updateSummaryValue("payouts-total", sumAmounts(payouts), i18n.unitCurrency);
  updateSummaryValue("difference-total", differenceCount, i18n.unitOrders);

  // Build all rows once so print CSS always renders 001-003 without altering screen filter state
  function buildAllRows() {
    const fragment = document.createDocumentFragment();
    for (const item of reconciledRows) {
      const tr = document.createElement("tr");
      tr.dataset.hasDiff = String(item.difference !== 0);
      tr.dataset.status = item.status;

      const idCell = document.createElement("th");
      idCell.scope = "row";
      idCell.className = "order-id";
      idCell.dataset.label = i18n.colOrderId;
      idCell.textContent = item.id;
      tr.append(idCell);

      const expectedCell = tr.insertCell();
      expectedCell.className = "num";
      expectedCell.dataset.label = i18n.colExpected;
      expectedCell.textContent = formatter.format(item.expected);

      const paidCell = tr.insertCell();
      paidCell.className = "num";
      paidCell.dataset.label = i18n.colPaid;
      paidCell.textContent = formatter.format(item.paid);

      const diffCell = tr.insertCell();
      diffCell.dataset.label = i18n.colDiff;
      if (item.difference === 0) {
        diffCell.className = "num delta-zero";
        diffCell.textContent = "0";
      } else if (item.difference < 0) {
        diffCell.className = "num delta-neg";
        diffCell.textContent = `−${formatter.format(Math.abs(item.difference))}`;
      } else {
        diffCell.className = "num delta-pos";
        diffCell.textContent = `+${formatter.format(item.difference)}`;
      }

      const noteCell = tr.insertCell();
      noteCell.className = "note-col";
      noteCell.dataset.label = i18n.colNote;
      noteCell.textContent = item.note;

      fragment.append(tr);
    }
    resultsBody.replaceChildren(fragment);
  }

  function applyFilter(mode) {
    const onlyDiff = mode === "diff";
    let visibleCount = 0;

    for (const tr of resultsBody.rows) {
      const hasDiff = tr.dataset.hasDiff === "true";
      const hideOnScreen = onlyDiff && !hasDiff;
      tr.classList.toggle("is-filtered-out", hideOnScreen);
      if (!hideOnScreen) {
        visibleCount += 1;
      }
    }

    if (statusLine) {
      statusLine.textContent = onlyDiff
        ? i18n.statusDiff(visibleCount)
        : i18n.statusAll(visibleCount);
    }

    if (filterAllButton && filterDiffButton) {
      filterAllButton.setAttribute("aria-pressed", String(!onlyDiff));
      filterDiffButton.setAttribute("aria-pressed", String(onlyDiff));
    }
  }

  buildAllRows();

  if (filterGroup && filterAllButton && filterDiffButton) {
    filterAllButton.textContent = i18n.filterAll(reconciledRows.length);
    filterDiffButton.textContent = i18n.filterDiff(differenceCount);

    const buttons = [filterAllButton, filterDiffButton];

    for (const button of buttons) {
      button.addEventListener("click", () => {
        applyFilter(button.dataset.mode);
      });

      // Support Left/Right arrow keys between segmented filter buttons
      button.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
          return;
        }
        event.preventDefault();
        const nextButton = button === filterAllButton ? filterDiffButton : filterAllButton;
        nextButton.focus();
        applyFilter(nextButton.dataset.mode);
      });
    }

    filterGroup.hidden = false;
  }

  applyFilter("all");
})();
