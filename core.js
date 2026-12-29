function move(queue, index, delta) {
  const next = index + delta;
  if (next < 0 || next >= queue.length || index < 0 || index >= queue.length)
    return;
  [queue[index], queue[next]] = [queue[next], queue[index]];
}
function manifest(queue) {
  return queue.map(({ name, caption }, i) => ({
    order: i + 1,
    name,
    ...(caption ? { caption } : {}),
  }));
}
if (typeof module !== "undefined") module.exports = { move, manifest };

function restoreList(data) {
  if (!Array.isArray(data) || !data.length || data.length > 500)
    throw Error("Choose a playlist with 1 to 500 entries.");
  return data.map((item, i) => {
    if (
      !item ||
      item.order !== i + 1 ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      item.name.length > 255
    )
      throw Error("Check the order and filenames in this playlist.");
    if (
      item.caption !== undefined &&
      (typeof item.caption !== "string" || item.caption.length > 2200)
    )
      throw Error("Invalid caption");
    return {
      name: item.name,
      ...(item.caption ? { caption: item.caption } : {}),
    };
  });
}
function slot(start, gap, index) {
  if (!start) return null;
  if (!Number.isInteger(+gap) || gap < 1 || gap > 1440)
    throw Error("Gap must be 1 to 1440 whole minutes.");
  const time = new Date(new Date(start).getTime() + index * gap * 60000);
  if (!Number.isFinite(time.getTime()))
    throw Error("Choose a valid start time.");
  return time.toISOString();
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { slot, restoreList });
function moveTo(list, from, to) {
  if (
    ![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < list.length)
  )
    throw Error("Choose a valid position.");
  const [clip] = list.splice(from, 1);
  list.splice(to, 0, clip);
}
function clipInfo(width, height, duration) {
  if (!width || !height || !Number.isFinite(duration))
    return "Preview unavailable";
  const seconds = Math.round(duration);
  return [
    width === height ? "Square" : width > height ? "Landscape" : "Portrait",
    width + " × " + height,
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"),
  ].join(" · ");
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { moveTo, clipInfo });
