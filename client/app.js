const API = "http://localhost:4000";

let city = null;       // last data we got from the server
let events = [];       // newest first
let busy = false;      // true while an action is being sent
let flashId = null;    // district to highlight after an action

const $ = (id) => document.getElementById(id);

// Send a request and turn server errors into JavaScript errors
async function request(path, options = {}) {
  const res = await fetch(API + path, { ...options, signal: AbortSignal.timeout(5000) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// Get the latest city data and new events
async function refresh() {
  try {
    city = await request("/api/city");
    const since = events.length ? "?since=" + events[0].timestamp : "";
    const fresh = await request("/api/events" + since);
    // skip anything we already have, in case two refreshes overlap
    const newest = events.length ? events[0].timestamp : 0;
    events = [...fresh.filter((e) => e.timestamp > newest).reverse(), ...events].slice(0, 50);
    $("connection").hidden = true;
    render();
  } catch (err) {
    // fetch throws TypeError or TimeoutError when the server can't be reached
    if (err.name === "TypeError" || err.name === "TimeoutError") {
      $("connection").hidden = false;
    } else {
      showMessage(err.message, true);
    }
  }
}

// Ask for data, wait 2 seconds, repeat
async function poll() {
  await refresh();
  setTimeout(poll, 2000);
}

function level(value) {
  if (value < 40) return "low";
  if (value < 70) return "medium";
  return "high";
}

function valueRow(label, value) {
  return `<div class="value ${level(value)}"><span>${label}</span><b>${value}</b></div>`;
}

function eventName(type) {
  return type === "TRAFFIC_JAM" ? "Traffic jam" : "Power outage";
}

function secondsSince(time) {
  return Math.max(0, Math.round((city.timestamp - time) / 1000));
}

function button(id, action, label) {
  return `<button data-id="${id}" data-action="${action}" ${busy ? "disabled" : ""}>${label}</button>`;
}

// Draw the page from the data
function render() {
  if (!city) return;
  $("loading").hidden = true;

  const s = city.summary;
  $("summary").innerHTML = [
    ["Happiness", s.happiness],
    ["Avg traffic", s.avgTraffic],
    ["Avg power", s.avgPower],
    ["Avg pollution", s.avgPollution],
  ].map(([label, v]) => `<div class="box">${label}<strong>${v}</strong></div>`).join("");

  $("alerts").innerHTML = city.districts
    .filter((d) => d.activeEvent)
    .map((d) => `<div class="alert">${eventName(d.activeEvent.type)} in ${d.name}</div>`)
    .join("");

  $("districts").innerHTML = city.districts.map((d) => {
    const classes = ["card"];
    if (!d.powerOn) classes.push("off");
    if (d.activeEvent) classes.push("event");
    if (d.id === flashId) classes.push("flash");

    const eventText = d.activeEvent
      ? `<p><b>⚠ ${eventName(d.activeEvent.type)}</b> for ${secondsSince(d.activeEvent.startedAt)}s</p>`
      : "";

    return `<div class="${classes.join(" ")}">
      <h3>${d.name}${d.powerOn ? "" : " (power off)"}</h3>
      ${eventText}
      ${valueRow("Traffic", d.traffic)}
      ${valueRow("Power", d.power)}
      ${valueRow("Pollution", d.pollution)}
      ${button(d.id, "add_bus", "Add bus")}
      ${button(d.id, "plant_trees", "Plant trees")}
      ${button(d.id, "toggle_power", d.powerOn ? "Power off" : "Power on")}
    </div>`;
  }).join("");

  $("log").innerHTML = events
    .map((e) => `<li class="${e.type}">${new Date(e.timestamp).toLocaleTimeString()} - ${e.message}</li>`)
    .join("");
}

function showMessage(text, isError) {
  $("message").textContent = text;
  $("message").className = isError ? "error" : "";
}

async function act(id, action) {
  busy = true;
  render();
  try {
    const result = await request(`/api/districts/${id}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    showMessage(result.message, false);
    flashId = id;
    setTimeout(() => { flashId = null; render(); }, 1500);
  } catch (err) {
    showMessage(err.message, true);
  }
  await refresh();
  busy = false;
  render();
}

// One listener for all buttons. pointerdown is used because
// the cards are redrawn often, which can swallow a slow click.
$("districts").addEventListener("pointerdown", (e) => {
  const b = e.target.closest("button");
  if (b && !b.disabled && !busy) act(b.dataset.id, b.dataset.action);
});
// Keyboard users (Enter / Space)
$("districts").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && e.detail === 0 && !busy) act(b.dataset.id, b.dataset.action);
});

poll();
