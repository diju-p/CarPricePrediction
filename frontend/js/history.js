// Prediction history, saved in the browser.
const HISTORY_KEY = "indiaCarsV2";
let history_ = [];
try { history_ = JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch {}

function drawHistory() {
  const table = $("rows");
  table.innerHTML = "";

  const add = (cells, tag) => {
    const row = table.insertRow();
    cells.forEach(value => {
      const cell = document.createElement(tag);
      cell.textContent = value;
      row.append(cell);
    });
  };

  add(["Car", "Year", "City", "Odometer (km)", "Fuel", "Transmission", "Owners", "Estimate"], "th");
  history_.forEach(item => add([
    `${item.brand} ${item.model}`,
    item.model_year,
    item.city,
    (+item.km_driven).toLocaleString("en-IN"),
    pretty(item.fuel_type),
    pretty(item.transmission),
    item.number_of_owners,
    money(item.price)
  ], "td"));

  if (!history_.length) add(["No estimates yet. Predict two cars to compare them."], "td");
}

function addToHistory(item) {
  history_ = [item, ...history_].slice(0, 10);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history_)); } catch {}
  drawHistory();
}

function clearHistory() {
  history_ = [];
  try { localStorage.removeItem(HISTORY_KEY); } catch {}
  drawHistory();
}
