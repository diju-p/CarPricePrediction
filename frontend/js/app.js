// Main page logic: load options, predict, report.
let last = null;
let trainingYearMax = 2025;

/* ---------- Form setup ---------- */
function setupBrandAndModel(meta) {
  const brands = Object.keys(meta.models_by_brand);
  options($("brand"), brands, brand => brand === "Maruti" ? "Maruti Suzuki" : brand);

  const updateModels = () => {
    const brand = $("brand").value;
    const prefix = brand === "Maruti Suzuki" ? "Maruti" : brand;
    options($("model_name"), meta.models_by_brand[brand], model =>
      model.toLowerCase().startsWith(`${prefix.toLowerCase()} `) ? model.slice(prefix.length).trim() : model);
  };

  $("brand").value = meta.models_by_brand["Maruti Suzuki"] ? "Maruti Suzuki" : brands[0];
  $("brand").addEventListener("change", updateModels);
  updateModels();

  // Select Swift by default if it is available.
  const models = meta.models_by_brand[$("brand").value];
  const swift = models.find(value => /^swift$/i.test(value)) || models.find(value => /swift/i.test(value));
  if (swift) $("model_name").value = swift;
}

function setupDropdowns(meta) {
  options($("fuel_type"), meta.fuels, pretty);
  $("fuel_type").value = meta.fuels.includes("petrol") ? "petrol" : meta.fuels[0];

  options($("transmission"), meta.transmissions, pretty);
  $("transmission").value = meta.transmissions.includes("manual") ? "manual" : meta.transmissions[0];

  options($("number_of_owners"), meta.owners, value => Number(value) === 6 ? "6+" : String(value));
  $("number_of_owners").value = meta.owners.includes(1) ? "1" : String(meta.owners[0]);

  $("city-options").replaceChildren(...meta.cities.map(city => new Option(city, city)));
  $("city").value = meta.cities.includes("Mumbai") ? "Mumbai" : meta.cities[0];
}

function setupYearNote(meta) {
  trainingYearMax = meta.year_max;
  const update = () => {
    const year = Number($("model_year").value);
    $("year-note").textContent = year > trainingYearMax
      ? `No ${year} listings are in the training data; this estimate extrapolates from listings through ${trainingYearMax}.`
      : "";
  };
  $("model_year").addEventListener("input", update);
  update();
}

/* ---------- Dashboard ---------- */
function showScores(meta) {
  $("scores").innerHTML = "<tr><th>Model<th>R²<th>MAE (INR)<th>RMSE (INR)</tr>" +
    meta.results.map(result =>
      `<tr><td>${result.model}<td>${result.r2.toFixed(2)}<td>${money(result.mae)}<td>${money(result.rmse)}</tr>`
    ).join("");

  const modelCount = Object.values(meta.models_by_brand).reduce((total, list) => total + list.length, 0);
  $("note").textContent = `Validation used ${meta.listings.toLocaleString("en-IN")} Indian listings through model year ${meta.year_max}. The model supports ${modelCount.toLocaleString("en-IN")} car models. Prices vary by condition and location.`;
}

/* ---------- Prediction ---------- */
function readForm() {
  const data = { brand: $("brand").value, model: $("model_name").value };
  ["model_year", "km_driven", "fuel_type", "transmission", "number_of_owners", "city"]
    .forEach(key => data[key] = $(key).value);
  return data;
}

function showResult(result) {
  const note = result.extrapolated ? ` (extrapolated from ${result.training_year_max} listings)` : "";
  $("price").textContent = money(result.price);
  $("range").textContent = `Estimated range ${money(result.low)} to ${money(result.high)}${note}`;
  $("report").hidden = false;
}

async function predict(event) {
  event.preventDefault();
  const data = readForm();
  $("error").textContent = "";
  $("go").disabled = true;
  $("spin").style.display = "block";

  try {
    const response = await fetch(API + "/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);

    last = { ...data, ...result };
    showResult(result);
    addToHistory(last);
  } catch (error) {
    $("error").textContent = error.message;
  } finally {
    $("go").disabled = false;
    $("spin").style.display = "none";
  }
}

/* ---------- Report ---------- */
function downloadReport() {
  const text = [
    "AutoWorth India-market price estimate",
    `Car: ${last.brand} ${last.model}`,
    `Model year: ${last.model_year}`,
    `City: ${last.city}`,
    `Mileage: ${Number(last.km_driven).toLocaleString("en-IN")} km`,
    `Fuel: ${pretty(last.fuel_type)}`,
    `Transmission: ${pretty(last.transmission)}`,
    `Previous owners: ${last.number_of_owners}`,
    `Estimated price: ${money(last.price)}`,
    `Estimated range: ${money(last.low)} to ${money(last.high)}`,
    ...(last.extrapolated ? [`Note: extrapolated from listings through ${last.training_year_max}.`] : []),
    "",
    "Estimate based on Indian used-car listings. Actual resale prices depend on vehicle condition and location."
  ].join("\n");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = "india-car-price-report.txt";
  link.click();
}

/* ---------- Card tilt effect ---------- */
function setupTilt(card) {
  card.addEventListener("pointermove", event => {
    const rect = card.getBoundingClientRect();
    const rotateY = ((event.clientX - rect.left) / rect.width - .5) * 9;
    const rotateX = (.5 - (event.clientY - rect.top) / rect.height) * 9;
    card.style.transform = `perspective(800px) rotateY(${rotateY}deg) rotateX(${rotateX}deg)`;
  });
  card.addEventListener("pointerleave", () => card.style.transform = "");
}

/* ---------- Start ---------- */
async function start() {
  drawHistory();
  const response = await fetch(API + "/meta");
  if (!response.ok) throw new Error("Could not load car options.");
  const meta = await response.json();

  setupBrandAndModel(meta);
  setupDropdowns(meta);
  setupYearNote(meta);
  showScores(meta);
  charts(meta);
}

$("form").addEventListener("submit", predict);
$("clear").addEventListener("click", clearHistory);
$("report").addEventListener("click", downloadReport);
setupTilt($("result"));

try { showroom(); } catch (error) { console.warn("3D unavailable", error); }
start().catch(error => { $("error").textContent = error.message; });
