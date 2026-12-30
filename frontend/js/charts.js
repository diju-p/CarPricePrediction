// Model dashboard charts.
function drawScatter(points) {
  const chart = $("scatter").getContext("2d");
  const observedMax = Math.max(...points.flat());
  const max = Math.min(50000000, Math.max(1000000, Math.ceil(observedMax / 10000000) * 10000000));
  const x = value => 60 + value / max * 560;
  const y = value => 370 - value / max * 350;

  chart.font = "14px Saira";
  chart.strokeStyle = "#0b2136";
  chart.strokeRect(60, 20, 560, 350);
  chart.beginPath();
  chart.moveTo(x(0), y(0));
  chart.lineTo(x(max), y(max));
  chart.stroke();

  chart.fillStyle = "#12807a99";
  points.filter(point => Math.max(...point) <= max).forEach(point => {
    chart.beginPath();
    chart.arc(x(point[0]), y(point[1]), 4, 0, 7);
    chart.fill();
  });

  chart.fillStyle = "#0b2136";
  chart.fillText("Actual price (INR)", 250, 400);
  chart.save();
  chart.translate(30, 290);
  chart.rotate(-Math.PI / 2);
  chart.fillText("Predicted price (INR)", 0, 0);
  chart.restore();
}

function drawImportance(importance) {
  const bars = $("bars").getContext("2d");
  const top = Math.max(1, ...importance.map(([, value]) => value));

  bars.font = "15px Saira";
  importance.forEach(([name, value], index) => {
    bars.fillStyle = "#0b2136";
    bars.fillText(name.replaceAll("_", " "), 0, 30 + index * 50);
    bars.fillStyle = "#ffb020";
    bars.fillRect(130, 14 + index * 50, Math.max(2, Math.max(0, value) / top * 320), 22);
  });
}

function charts(meta) {
  drawScatter(meta.scatter);
  drawImportance(meta.importance);
}
