"use strict";

const formatter = new Intl.NumberFormat("zh-TW");
const readRows = (id) => Array.from(document.getElementById(id).rows, ({ cells }) => [
  cells[0].textContent,
  Number(cells[1].textContent),
]);

const orders = readRows("orders");
const payouts = readRows("payouts");
const payoutsByOrder = new Map();
for (const [id, amount] of payouts) {
  payoutsByOrder.set(id, (payoutsByOrder.get(id) ?? 0) + amount);
}

const results = orders.map(([id, expected]) => {
  const paid = payoutsByOrder.get(id) ?? 0;
  return { id, expected, paid, difference: paid - expected };
});
const differences = results.filter(({ difference }) => difference !== 0);

function setTotal(id, amount, unit) {
  const label = document.createElement("small");
  label.textContent = unit;
  document.getElementById(id).replaceChildren(formatter.format(amount), " ", label);
}

function sum(rows) {
  return rows.reduce((total, [, amount]) => total + amount, 0);
}

setTotal("orders-total", sum(orders), "元");
setTotal("payouts-total", sum(payouts), "元");
setTotal("difference-total", differences.length, "筆");

const table = document.getElementById("results");
const toggle = document.getElementById("differences-toggle");
const count = document.getElementById("result-count");

function render(onlyDifferences) {
  const visible = onlyDifferences ? differences : results;
  const rows = visible.map(({ id, expected, paid, difference }) => {
    const row = document.createElement("tr");
    const order = document.createElement("th");
    order.scope = "row";
    order.textContent = id;
    row.append(order);
    row.insertCell().textContent = formatter.format(expected);
    row.insertCell().textContent = formatter.format(paid);

    const delta = row.insertCell();
    if (difference === 0) {
      delta.textContent = "0";
    } else {
      delta.className = difference < 0 ? "negative" : "positive";
      delta.textContent = (difference < 0 ? "−" : "+") + formatter.format(Math.abs(difference));
    }
    return row;
  });
  table.replaceChildren(...rows);
  count.textContent = onlyDifferences ? `顯示 ${visible.length} 筆差異訂單` : `顯示 ${visible.length} 筆訂單`;
  toggle.setAttribute("aria-pressed", String(onlyDifferences));
}

toggle.addEventListener("click", () => render(toggle.getAttribute("aria-pressed") === "false"));
render(false);
toggle.hidden = false;
