const $ = (q) => document.querySelector(q);
const video = $("video");
let queue = [];
$("#restore").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 1e6) throw Error("Playlist must be under 1 MB.");
    const data = JSON.parse(await file.text());
    const next = restoreList(data);
    if (queue.length && !confirm("Replace this playlist?")) return;
    clear();
    queue = next;
    const first = data[0];
    if (
      typeof first.start === "string" &&
      Number.isFinite(Date.parse(first.start)) &&
      Number.isInteger(first.gap) &&
      first.gap >= 1 &&
      first.gap <= 1440
    ) {
      const d = new Date(first.start);
      $("#start").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      $("#gap").value = first.gap;
    }
    render();
  } catch (err) {
    $("#status").textContent =
      "Could not load playlist. Check the JSON format and order.";
  } finally {
    e.target.value = "";
  }
};
$("#start").oninput = $("#gap").oninput = render;
function plan() {
  const start = $("#start").value,
    gap = $("#gap").value;
  return manifest(queue).map((m, i) =>
    start ? { ...m, start: slot(start, gap, i), gap: +gap } : m,
  );
}
video.onerror = () => {
  if (video.hasAttribute("src"))
    $("#status").textContent = "This browser cannot play the selected clip.";
};

let active = null;
video.onloadedmetadata = () => {
  if (!active || video.currentSrc !== active.url) return;
  active.info = clipInfo(video.videoWidth, video.videoHeight, video.duration);
  $("#now").textContent = active.name + " · " + active.info;
  render();
};
video.onended = () => {
  if (!$("#autoplay").checked || !active) return;
  const next = queue.slice(queue.indexOf(active) + 1).find((item) => item.url);
  if (next) preview(next);
};
function preview(item) {
  active = item;
  video.hidden = false;
  video.src = item.url;
  $("#now").textContent = item.name;
  video.play().catch(() => {
    if (active === item)
      $("#status").textContent = "Press play or check this video format.";
  });
  video.scrollIntoView({ block: "nearest" });
}
function stop() {
  active = null;
  $("#now").textContent = "";
  video.pause();
  video.hidden = true;
  video.removeAttribute("src");
  video.load();
}
function clear() {
  stop();
  for (const item of queue) if (item.url) URL.revokeObjectURL(item.url);
  queue = [];
  $("#start").value = "";
  $("#gap").value = 15;
  render();
}
function render() {
  $("#list").textContent = "";
  $("output").textContent =
    queue.length + (queue.length === 1 ? " clip" : " clips");
  $("#save").disabled = !queue.length;
  $("#status").textContent = "";
  let schedule = [];
  try {
    schedule = plan();
  } catch (err) {
    $("#status").textContent = err.message;
    $("#save").disabled = true;
  }
  queue.forEach((item, i) => {
    const row = document.createElement("article"),
      actions = document.createElement("div");
    actions.className = "row";
    const info = document.createElement("span");
    info.textContent =
      i +
      1 +
      ". " +
      item.name +
      (item.url ? "" : "  (list only)") +
      (schedule[i] && schedule[i].start
        ? "\n" + new Date(schedule[i].start).toLocaleString()
        : "");
    if (item.info) info.append("\n" + item.info);
    if (item === active) row.className = "current";
    const caption = document.createElement("input");
    caption.placeholder = "Add a caption";
    caption.setAttribute("aria-label", "Caption for " + item.name);
    caption.maxLength = 500;
    caption.value = item.caption || "";
    caption.style.width = "100%";
    caption.oninput = () => {
      item.caption = caption.value;
    };
    row.append(info, actions, caption);
    function button(label, fn) {
      const b = document.createElement("button");
      b.textContent = label;
      b.className = "alt";
      b.onclick = fn;
      actions.append(b);
    }
    if (item.url) button("Preview", () => preview(item));
    if (queue.length > 3)
      button("Move to", () => {
        const destination = prompt(
          "Position from 1 to " + queue.length,
          String(i + 1),
        );
        if (destination === null) return;
        try {
          moveTo(queue, i, Number(destination) - 1);
          render();
        } catch (e) {
          $("#status").textContent = e.message;
        }
      });
    if (i)
      button("Up", () => {
        move(queue, i, -1);
        render();
      });
    if (i < queue.length - 1)
      button("Down", () => {
        move(queue, i, 1);
        render();
      });
    button("Remove", () => {
      if (item.url) {
        if (active === item) stop();
        URL.revokeObjectURL(item.url);
      }
      queue.splice(i, 1);
      render();
    });
    $("#list").append(row);
  });
}
$("input").onchange = (e) => {
  for (const f of e.target.files)
    if (f.type.startsWith("video/")) {
      const missing = queue.find((item) => !item.url && item.name === f.name);
      if (missing) missing.url = URL.createObjectURL(f);
      else if (queue.length < 500)
        queue.push({ name: f.name, url: URL.createObjectURL(f) });
      else {
        e.target.value = "";
        render();
        $("#status").textContent = "500 clip limit reached.";
        return;
      }
    }
  e.target.value = "";
  render();
};
$("#demo").onclick = () => {
  if (queue.length && !confirm("Replace this playlist with sample names?"))
    return;
  clear();
  queue = ["Workshop tour.mp4", "CAD model.mp4", "Final assembly.mp4"].map(
    (name) => ({ name }),
  );
  render();
};
$("#clear").onclick = () => {
  if (!queue.length || confirm("Clear the playlist and unsaved captions?"))
    clear();
};
$("#save").onclick = () => {
  const json = JSON.stringify(plan(), null, 2);
  if (new Blob([json]).size > 1000000) {
    $("#status").textContent =
      "Reduce caption length or the number of clips to fit 1 MB.";
    return;
  }
  if (window.QueueExport && window.QueueExport.saveJson) {
    window.QueueExport.saveJson(json);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = "playlist.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
render();
