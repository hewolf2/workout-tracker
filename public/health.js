// Read only export.xml from a standard Apple Health ZIP. Keep the large XML off the heap.
async function xmlStream(file) {
  if (!/\.zip$/i.test(file.name)) return file.stream();
  const view = async (offset, size) =>
    new DataView(await file.slice(offset, offset + size).arrayBuffer());
  const end = await view(file.size - 22, 22);
  if (end.getUint32(0, true) !== 0x06054b50)
    throw Error("Unzip the archive and select export.xml.");
  let offset = end.getUint32(16, true);
  for (let n = end.getUint16(10, true); n > 0; n--) {
    const entry = await view(offset, 46);
    if (entry.getUint32(0, true) !== 0x02014b50) break;
    const length = entry.getUint16(28, true);
    const name = await file.slice(offset + 46, offset + 46 + length).text();
    if (name.split("/").pop() === "export.xml") {
      const local = entry.getUint32(42, true),
        header = await view(local, 30);
      const start =
        local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
      const stream = file
        .slice(start, start + entry.getUint32(20, true))
        .stream();
      const method = entry.getUint16(10, true);
      if (method === 0) return stream;
      if (method === 8)
        return stream.pipeThrough(new DecompressionStream("deflate-raw"));
      break;
    }
    offset +=
      46 + length + entry.getUint16(30, true) + entry.getUint16(32, true);
  }
  throw Error("Select the extracted export.xml from Apple Health.");
}
const chicago = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Chicago",
});
function convert(value, unit, factors) {
  if (!value?.trim() || !Object.hasOwn(factors, unit)) return null;
  const result = Number(value) * factors[unit];
  return Number.isFinite(result) && result >= 0 ? result : null;
}
const miles = {
  mi: 1,
  km: 1 / 1.609344,
  m: 1 / 1609.344,
  yd: 1 / 1760,
  ft: 1 / 5280,
};
function workout(el) {
  const get = (k) => el.getAttribute(k);
  const kind = get("workoutActivityType")?.replace(
    /^HKWorkoutActivityType/,
    "",
  );
  const start = new Date(
    get("startDate")
      ?.replace(" ", "T")
      .replace(/ ([+-]\d\d)(\d\d)$/, "$1:$2"),
  );
  if (!kind || isNaN(start)) return;
  const name = kind.replace(/([a-z])([A-Z])/g, "$1 $2");
  const type = /Swimming/.test(kind)
    ? "swim"
    : /Walking|Hiking/.test(kind)
      ? "walk"
      : /Strength/.test(kind)
        ? "strength"
        : /Running|Cycling|Rowing/.test(kind)
          ? "cardio"
          : "class";
  const duration_seconds = convert(get("duration"), get("durationUnit"), {
    min: 60,
    sec: 1,
    s: 1,
    h: 3600,
  });
  const measurement = {
    source: "Apple Health",
    activity: name,
    duration_seconds,
    distance_mi: convert(get("totalDistance"), get("totalDistanceUnit"), miles),
    active_calories_kcal: null,
    notes: null,
  };
  return {
    id: "health-" + start.toISOString() + "-" + kind,
    date: chicago.format(start),
    name,
    type,
    status: "completed",
    duration_seconds,
    rpe: null,
    feeling: null,
    notes: [],
    exercises: [],
    cardio: [],
    measurements: [measurement],
    sources: ["Apple Health"],
    started: start.toISOString(),
  };
}
export async function readHealth(file, signal) {
  const stream = await xmlStream(file);
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  const parser = new DOMParser(),
    results = new Map();
  let buffer = "",
    current;
  try {
    while (true) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      // Ignore unrelated health records, metadata, routes, and the document DTD.
      const tags = /<(Workout|WorkoutStatistics)\b[^>]*>|<\/Workout>/g;
      for (const [tag, kind] of buffer.matchAll(tags)) {
        if (!kind) {
          current = null;
          continue;
        }
        const el = parser.parseFromString(
          tag.replace(/\/?>$/, "/>"),
          "application/xml",
        ).documentElement;
        if (el.tagName !== kind) continue;
        if (kind === "Workout") {
          current = workout(el);
          if (current) results.set(current.id, current);
          if (tag.endsWith("/>")) current = null;
        } else if (current) {
          const type = el.getAttribute("type") || "",
            m = current.measurements[0];
          const sum = el.getAttribute("sum"),
            unit = el.getAttribute("unit");
          if (type.includes("Distance"))
            m.distance_mi ??= convert(sum, unit, miles);
          if (type.endsWith("ActiveEnergyBurned"))
            m.active_calories_kcal = convert(sum, unit, {
              kcal: 1,
              kJ: 1 / 4.184,
            });
        }
      }
      buffer = buffer.slice(buffer.lastIndexOf(">") + 1);
      if (buffer.length > 1048576) throw Error("Invalid Apple Health file.");
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  return [...results.values()].sort((a, b) =>
    b.started.localeCompare(a.started),
  );
}
