const producerEl = document.getElementById("producer");
const consumerEl = document.getElementById("consumer");
const bufferEl = document.getElementById("buffer");
const policyEl = document.getElementById("policy");

const depthEl = document.getElementById("depth");
const dropsEl = document.getElementById("drops");
const latencyEl = document.getElementById("latency");
const eventsEl = document.getElementById("events");

const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");

let queue = [];
let dropped = 0;
let history = [];
let burstUntil = 0;

function now() {
  return performance.now();
}

function log(msg, color = "#a4c2c8") {
  const li = document.createElement("li");
  li.textContent = `${new Date().toLocaleTimeString()} - ${msg}`;
  li.style.color = color;
  eventsEl.prepend(li);
  if (eventsEl.children.length > 22) eventsEl.removeChild(eventsEl.lastChild);
}

function tick() {
  const t = now();
  let prod = Number(producerEl.value);
  const cons = Number(consumerEl.value);
  const cap = Number(bufferEl.value);

  if (t < burstUntil) prod *= 2;

  const produced = Math.round(prod / 10);
  const consumed = Math.round(cons / 10);

  for (let i = 0; i < produced; i += 1) {
    const msg = { ts: t, id: crypto.randomUUID().slice(0, 6) };

    if (queue.length < cap) {
      queue.push(msg);
      continue;
    }

    const policy = policyEl.value;
    if (policy === "drop-tail") {
      dropped += 1;
    } else if (policy === "drop-head") {
      queue.shift();
      queue.push(msg);
      dropped += 1;
    } else {
      if (Math.random() < 0.2) queue.push(msg);
      else dropped += 1;
      if (queue.length > cap) {
        queue.length = cap;
        dropped += 1;
      }
    }
  }

  for (let i = 0; i < consumed; i += 1) {
    if (!queue.length) break;
    queue.shift();
  }

  const avgLat = queue.length
    ? queue.reduce((sum, m) => sum + (t - m.ts), 0) / queue.length
    : 0;

  history.push({ depth: queue.length, drops: dropped, avgLat });
  if (history.length > 180) history.shift();

  depthEl.textContent = String(queue.length);
  dropsEl.textContent = String(dropped);
  latencyEl.textContent = `${avgLat.toFixed(1)} ms`;

  if (queue.length > cap * 0.9) log("Buffer near saturation", "#ffb298");

  draw();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#101c20";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 26;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeStyle = "#32545a";
  ctx.strokeRect(pad, pad, w, h);

  if (!history.length) return;

  const maxDepth = Math.max(...history.map((x) => x.depth), 1);
  const maxDrops = Math.max(...history.map((x) => x.drops), 1);
  const maxLat = Math.max(...history.map((x) => x.avgLat), 1);

  plot(history.map((x) => x.depth / maxDepth), "#7fd7ff");
  plot(history.map((x) => x.drops / maxDrops), "#ff9aa5");
  plot(history.map((x) => x.avgLat / maxLat), "#ffd48b");

  function plot(series, color) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    series.forEach((v, i) => {
      const x = pad + (w * i) / Math.max(series.length - 1, 1);
      const y = pad + h * (1 - v);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

function reset() {
  queue = [];
  dropped = 0;
  history = [];
  burstUntil = 0;
  eventsEl.innerHTML = "";
  draw();
}

document.getElementById("burst").addEventListener("click", () => {
  burstUntil = now() + 5000;
  log("Burst enabled for 5 seconds", "#9ddfff");
});
document.getElementById("reset").addEventListener("click", reset);

setInterval(tick, 100);
reset();
