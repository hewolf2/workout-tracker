import { readHealth } from "./health.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  key = "tempo.v1";
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Chicago",
}).format(new Date());
const date = (d) => new Date(d + "T12:00:00Z"),
  fmt = (d, opts = { month: "short", day: "numeric" }) =>
    date(d).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
const day = (d) => date(d).getUTCDay(),
  monday = (d) => shift(d, -((day(d) + 6) % 7)),
  shift = (d, n) =>
    new Date(+date(d) + 86400000 * n).toISOString().slice(0, 10);
const time = (n) =>
  n == null
    ? "—"
    : Math.floor(Math.round(n) / 60) +
      ":" +
      String(Math.round(n) % 60).padStart(2, "0");
const val = (v, u = "") => (v == null ? "—" : esc(v) + u),
  sum = (a) => (a.length ? a.reduce((x, y) => x + y) : null);
const btn = (t, action, c = "") =>
  `<button class="${c}" data-action="${esc(action)}">${t}</button>`;
const fold = (t, body, id = "", open = false) =>
  `<details id="${id}" ${open ? "open" : ""}><summary><span>${t}</span></summary>${body}</details>`;
const row = (a, b) => `<div class="row">${a}${b}</div>`,
  bar = (n, total) =>
    `<div class="bar"><i style="width:${Math.min(100, (100 * n) / total)}%"></i></div>`;
const icon = (i) =>
  `<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${["M3 10L12 3L21 10V21H15V14H9V21H3Z", "M4 4H20V20H4ZM4 9H20M9 9V20", "M3 11A9 9 0 1 1 5 18M3 5V11H9M12 7V12L16 14", "M4 19V12M12 19V5M20 19V9"][i]}"/></svg>`;
const types = [
    "strength_cardio",
    "class",
    "walk",
    "cardio",
    "strength",
    "swim",
  ],
  statuses = ["planned", "in_progress", "completed", "partial", "skipped"];
const basis = ["machine_stack", "per_dumbbell", "bodyweight", "unknown"];
const A = [
  "Leg press",
  "Dumbbell chest press",
  "Cable row",
  "Dumbbell Romanian deadlift",
  "Dumbbell bicep curl",
  "Side-lying leg raise",
  "Dead bug",
];
const B = [
  "Leg press",
  "Seated leg curl",
  "Chest press",
  "Lat pulldown",
  "Shoulder press",
  "Hip abduction",
  "Tricep press",
];
const names = [...new Set([...A, ...B, "TRX row", "TRX assisted squat"])];
const specs = [
  [90, 12, 0, "Keep your heels planted."],
  [15, 12, 1, "On the bench, lower with control."],
  [27.5, 12, 0, "Pull elbows back without rocking."],
  [null, 10, 1, "New trial · 10–15 lb each. Hinge at the hips."],
  [
    12.5,
    12,
    1,
    "Both arms together. Hold until controlled. Optional if short on time.",
  ],
  [null, 15, 2, "Keep hips stacked. Small, controlled lifts."],
  [null, 8, 2, "Keep your back steady. Alternate sides."],
  [50, 12, 0, "Minimum stack. Check how it feels before changing."],
  [20, 12, 0, "Keep shoulders down."],
  [50, 12, 0, "Pull toward your upper chest."],
  [10, 8, 0, "Build controlled reps before load."],
  [70, 15, 0, "Consider 80 only if easy and controlled."],
  [35, 12, 0, "Trial weight. Optional if short on time."],
  [null, 10, 2, "Aim for 10–12. Check TRX location."],
  [null, 12, 2, "Only if your ankle tolerates it. Check TRX location."],
];
function exercise(i) {
  const [weight, reps, b, cue] = specs[i];
  return {
    name: names[i],
    equipment:
      i === 1
        ? "bench and dumbbells"
        : i === 2
          ? "cable pulley"
          : i >= 13
            ? "TRX"
            : ["machine", "dumbbells", "mat"][b],
    floor: i >= 13 ? null : i >= 8 ? 4 : 3,
    weight_basis: basis[b],
    cue,
    notes: [],
    feeling: null,
    sets: [1, 2].map((set_number) => ({
      set_number,
      planned_weight_lb: weight,
      planned_reps: reps,
      reps_per_side: i === 5 || i === 6,
      completed: null,
      weight_lb: null,
      reps: null,
      rpe: null,
      notes: [],
      feeling: null,
    })),
  };
}
const titles = ["Workout A", "Workout B", "Tread Sculpt", "Walk", "Swim"];
function make(i) {
  const solo = i < 2;
  return {
    id: crypto.randomUUID(),
    date: today,
    type: ["strength_cardio", "strength_cardio", "class", "walk", "swim"][i],
    name: titles[i],
    status: "in_progress",
    duration_seconds: null,
    rpe: null,
    feeling: null,
    sources: ["manual"],
    notes: [],
    measurements: [],
    exercises: solo ? (i ? B : A).map((n) => exercise(names.indexOf(n))) : [],
    cardio: solo
      ? Array.from({ length: 11 }, (_, k) => ({
          activity: k % 2 ? "run" : k ? "walk" : "warmup_walk",
          planned_duration_seconds: k ? 90 : 300,
          planned_speed_mph: k % 2 ? 5.6 : 3.3,
          planned_incline_pct: k % 2 ? null : 1,
          start_seconds: null,
          end_seconds: null,
          duration_seconds: null,
          speed_mph: null,
          incline_pct: null,
          completed: null,
          rpe: null,
          feeling: null,
          notes: null,
        }))
      : [],
  };
}
let records = [],
  page = 0,
  w,
  preview = null,
  pending,
  timer;
function tell(msg) {
  $("#toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 4300);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(records));
    $("#save").textContent = "Saved locally";
    $("#save").style.color = "";
    return true;
  } catch {
    $("#save").textContent = "Unsaved · Retry";
    $("#save").style.color = "red";
    tell("Storage unavailable. Export your log before leaving.");
    return false;
  }
}
function validate(a) {
  const num = (n) => n == null || (Number.isFinite(n) && n >= 0),
    rating = (n) => n == null || (num(n) && n >= 1 && n <= 10),
    strings = (x) => Array.isArray(x) && x.every((s) => typeof s === "string");
  if (!Array.isArray(a) || new Set(a.map((x) => x.id)).size !== a.length)
    throw Error("Expected an array of workouts with unique IDs.");
  for (const x of a) {
    if (
      typeof x.id !== "string" ||
      !x.id.trim() ||
      !/^\d{4}-\d\d-\d\d$/.test(x.date) ||
      shift(x.date, 0) !== x.date ||
      typeof x.name !== "string" ||
      !statuses.includes(x.status) ||
      !types.includes(x.type) ||
      !strings(x.notes) ||
      !strings(x.sources) ||
      !num(x.duration_seconds) ||
      !rating(x.rpe) ||
      ![x.exercises, x.cardio, x.measurements].every(Array.isArray)
    )
      throw Error("Invalid workout " + x.id);
    for (const e of x.exercises)
      if (
        typeof e.name !== "string" ||
        !basis.includes(e.weight_basis) ||
        !Array.isArray(e.sets) ||
        !strings(e.notes) ||
        !e.sets.every((s) =>
          [s.weight_lb, s.reps, s.planned_weight_lb, s.planned_reps].every(num),
        )
      )
        throw Error("Invalid exercise");
    for (const s of [...x.exercises.flatMap((e) => e.sets), ...x.cardio])
      if (
        ![null, true, false].includes(s.completed) ||
        !rating(s.rpe) ||
        ![
          s.start_seconds,
          s.end_seconds,
          s.duration_seconds,
          s.speed_mph,
          s.incline_pct,
          s.planned_duration_seconds,
          s.planned_speed_mph,
          s.planned_incline_pct,
        ].every(num)
      )
        throw Error("Invalid set or interval");
    for (const m of x.measurements)
      if (
        !num(m.distance_mi) ||
        !num(m.duration_seconds) ||
        typeof m.source !== "string"
      )
        throw Error("Invalid measurement");
  }
  return a;
}
const sorted = () =>
  [...records].reverse().sort((a, b) => b.date.localeCompare(a.date));
const done = () =>
  sorted().filter((x) => x.status === "completed" && x.date <= today);
const gym = (x) => !["walk", "swim"].includes(x.type);
const short = (x) => esc(x.name.split(" — ")[0]);
const sets = (x) => x.exercises.flatMap((e) => e.sets),
  checked = (a) => a.filter((s) => s.completed === true).length;
function week(d) {
  const start = monday(d),
    list = done().filter((x) => monday(x.date) === start),
    n = list.filter(gym).length;
  return `<article>${row("<h3>" + (start === monday(today) ? "This week" : fmt(start) + " – " + fmt(shift(start, 6))) + "</h3>", "<b>" + n + " / 3 gym visits</b>")}<div class="days">${Array.from(
    { length: 7 },
    (_, i) => {
      const dt = shift(start, i),
        sessions = list.filter((x) => x.date === dt);
      return `<small>${"MTWTFSS"[i]}<b class="${sessions.some(gym) ? "done" : ""} ${dt === today ? "today" : ""}">${sessions.some(gym) ? "✓" : sessions.length ? "•" : Number(dt.slice(-2))}</b></small>`;
    },
  ).join(
    "",
  )}</div><p class="muted">2 minimum · 3 ideal · ${list.filter((x) => x.type === "class").length} classes · ${list.filter((x) => x.type === "walk").length} walks</p></article>`;
}
function card(x) {
  return btn(
    `<span>${short(x)}<small style="display:block">${fmt(x.date, { month: "short", day: "numeric", year: "numeric" })} · ${x.status.replace("_", " ")} · ${time(x.duration_seconds)}</small></span><span>›</span>`,
    "edit " + records.indexOf(x),
    "card row wide",
  );
}
function home() {
  const x =
    sorted().find((x) => x.status === "in_progress") ||
    sorted().find(
      (x) =>
        x.date === today &&
        ["completed", "planned", "partial"].includes(x.status),
    );
  const i = day(today) === 5 ? 2 : day(today) === 3 ? 1 : 0;
  return `<div class="label">${fmt(today, { weekday: "long", month: "long", day: "numeric" })}</div>${row("<h1>Today</h1>", btn("＋ New workout", "new", "dark"))}
 <section class="hero"><span class="pill">${x ? (x.status === "completed" ? "✓ Completed" : x.status.replace("_", " ")) : [1, 3, 5].includes(day(today)) ? "Suggested" : "Optional session"}</span><h1>${x ? short(x) : titles[i]}</h1>
 <p>${x ? fmt(x.date) + " · " + (x.exercises.length ? x.exercises.length + " exercises" : time(x.duration_seconds) + " min") : i === 2 ? "Group class · 7–8/10" : "Full body · 45 min target"}</p>
 ${btn(x ? (x.status === "in_progress" ? "Resume workout →" : "Review workout →") : "Start workout →", x ? "edit " + records.indexOf(x) : "start " + i, "primary")}</section>
 ${week(today)}${row("<h2>Quick start</h2>", btn("All plans ›", "page 1"))}<div class="grid">${[0, 1].map((i) => btn('<span class="label">Floor ' + (i ? "3 → 4" : "3") + "</span><h3>" + titles[i] + "</h3><small>" + (i ? "Machines" : "Dumbbells & cable") + "</small>", "preview " + i, "card")).join("")}</div>
 <h2>Next session</h2><article><h3>Keep a steady pace</h3><p>${esc(coach())}</p></article>`;
}
function coach() {
  const x = done().find(
    (x) =>
      x !== w &&
      (!w || x.date <= w.date) &&
      x.cardio.some((c) => c.activity === "run" && c.completed),
  );
  const run = x?.cardio.find((c) => c.activity === "run" && c.completed);
  const summary = run
    ? [
        run.duration_seconds == null ? "" : time(run.duration_seconds),
        run.speed_mph == null ? "" : run.speed_mph + " mph",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  return (
    (x
      ? fmt(x.date) +
        " · " +
        summary +
        " · " +
        (x.cardio_feeling || x.feeling || "Last interval session") +
        ". "
      : "") +
    "Repeat the current intervals until manageable. Use 75 seconds if needed. Build duration before speed."
  );
}
function plans() {
  const choices = [
    [
      "Workout A",
      "Floor 3 · Dumbbells & cable",
      "preview 0",
      "M3 9v6m4-9v12m10-12v12m4-9v6M7 12h10",
    ],
    [
      "Workout B",
      "Floors 3 & 4 · Machines",
      "preview 1",
      "M4 4h16v16H4zM4 10h16M4 15h16M10 7h4M10 13h4M10 18h4",
    ],
    [
      "Import from Apple Watch",
      "Choose a workout from Apple Health",
      "watch",
      "M8 5l1-4h6l1 4M8 19l1 4h6l1-4M5 8q0-3 3-3h8q3 0 3 3v8q0 3-3 3H8q-3 0-3-3zM12 8v4l3 2",
    ],
    [
      "Generate something new",
      "Tailored to your time & energy",
      "generate",
      "M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9M19 2v6m-3-3h6",
    ],
  ];
  return (
    '<h1>Workouts</h1><p>What fits your day?</p><section class="choices">' +
    choices
      .map(([title, desc, action, path]) =>
        btn(
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' +
            path +
            '"/></svg><span>' +
            title +
            "<small>" +
            desc +
            "</small></span>›",
          action,
          "choice",
        ),
      )
      .join("") +
    "</section>"
  );
}
function select(id, title, options) {
  return (
    "<label>" +
    title +
    '<select id="' +
    id +
    '">' +
    options.map((t) => "<option>" + esc(t) + "</option>").join("") +
    "</select></label>"
  );
}
function watch() {
  show(
    "Import from Apple Watch",
    `<p>On iPhone, open Health → profile picture → Export All Health Data. Save to Files and choose the ZIP or extracted export.xml below.</p><small>Read locally. Only the workout you save goes into your log.</small><input id="health" type="file" accept=".zip,.xml"><p role="status" id="reading"></p><div id="results"></div>` +
      fold(
        "Log manually instead",
        titles
          .slice(2)
          .map((t, i) => btn(t, "start " + (i + 2), "wide"))
          .join(""),
      ),
  );
  const picker = $("#health");
  let controller;
  modal.onclose = () => {
    if (!picker.isConnected || !modal.open) {
      controller?.abort();
      picker.onchange = null;
      modal.onclose = null;
      if (!modal.open) modal.replaceChildren();
    }
  };
  picker.onchange = async () => {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    const output = $("#results"),
      message = $("#reading");
    output.replaceChildren();
    message.textContent = "Reading workouts…";
    try {
      const items = await readHealth(picker.files[0], signal);
      if (signal.aborted) return;
      message.textContent = items.length
        ? "Choose a workout"
        : "No workouts found in this file.";
      if (!items.length) return;
      output.innerHTML =
        select(
          "activity",
          "Newest first · Chicago time",
          items.map(
            (x) =>
              x.date +
              " " +
              new Date(x.started).toLocaleTimeString("en-US", {
                timeZone: "America/Chicago",
                hour: "numeric",
                minute: "2-digit",
              }) +
              " · " +
              x.name,
          ),
        ) + '<div id="review"></div>';
      const activity = $("#activity");
      activity.onchange = () => {
        const x = items[activity.selectedIndex],
          m = x.measurements[0];
        const existing = records.find((r) => r.id === x.id);
        const sameDay = records.some((r) => r.date === x.date);
        $("#review").innerHTML =
          "<p>" +
          time(x.duration_seconds) +
          " min:sec · " +
          val(m.distance_mi == null ? null : +m.distance_mi.toFixed(2), " mi") +
          " · " +
          val(
            m.active_calories_kcal == null
              ? null
              : Math.round(m.active_calories_kcal),
            " kcal",
          ) +
          "</p>" +
          (existing
            ? "<p>Already imported.</p>" +
              btn(
                "Open workout",
                "edit " + records.indexOf(existing),
                "wide dark",
              )
            : (sameDay
                ? '<p class="hint">Another session is logged that day. Save only if this is a separate workout.</p>'
                : "") +
              '<label>Workout name<input id="watchName" maxlength="120" value="' +
              esc(x.name) +
              '"></label>' +
              select("watchType", "Category", types) +
              '<label>Notes<textarea id="watchNotes"></textarea></label><button id="logWatch" class="wide primary">Save workout</button>');
        if (existing) return;
        $("#watchType").value = x.type;
        $("#logWatch").onclick = () => {
          if (records.some((r) => r.id === x.id)) return;
          x.name = $("#watchName").value.trim() || x.name;
          x.type = $("#watchType").value;
          x.notes = $("#watchNotes").value.trim().split("\n").filter(Boolean);
          records.push(x);
          const saved = save();
          modal.close();
          go(2);
          if (saved) tell("Workout imported");
        };
      };
      activity.onchange();
    } catch (err) {
      if (!signal.aborted)
        message.textContent =
          "Could not read this export. Try the extracted export.xml.";
    }
  };
}
function generator() {
  show(
    "Generate something new",
    '<label>Available minutes (10–60)<input id="minutes" type="number" min="10" max="60" required value="30" inputmode="numeric"></label>' +
      select("energy", "How are you feeling?", [
        "Ready",
        "Low energy",
        "Recovering from illness",
      ]) +
      select("ankle", "How is your ankle?", [
        "Comfortable",
        "Avoid running",
        "Pain or instability",
      ]) +
      select("focus", "Focus", ["Balanced", "Strength", "Easy walking"]) +
      select("gear", "Equipment", [
        "Choose from history",
        "Dumbbells & cable",
        "Machines",
      ]) +
      '<p class="muted">Includes a 3-minute cooldown. No automatic weight increases.</p>' +
      btn("Preview workout", "build", "wide primary"),
  );
}
// Preserve the template's empty actuals. Only targets change during generation.
function treadmill(template, minutes, gentle, lastRun) {
  if (!minutes) return [];
  const running = !gentle && minutes >= 9 && lastRun?.duration_seconds >= 15;
  const effort = running
    ? Math.min(90, Math.floor(lastRun.duration_seconds))
    : minutes < 6
      ? 30
      : 90;
  const recovery = minutes < 6 ? 60 : 90;
  const warmup = running ? 300 : Math.min(300, Math.floor(minutes / 3) * 60);
  const pace = gentle ? 2.5 : 2.9;
  const intervals = [];
  function add(label, seconds, speed, incline = 0, run = false) {
    intervals.push({
      ...template[run ? 1 : 2],
      label,
      planned_duration_seconds: seconds,
      planned_speed_mph: speed,
      planned_incline_pct: incline,
    });
  }
  add("Warm-up", warmup, pace);
  let remaining = minutes * 60 - warmup;
  while (remaining >= effort + recovery) {
    if (running) add("Run", effort, Math.min(5.6, lastRun.speed_mph), 0, true);
    else if (gentle) add("Steady walk", effort, 2.8);
    else add("Brisk walk", effort, 3.3, 1);
    remaining -= effort + recovery;
    // Use any leftover time to ease down instead of cutting a recovery short.
    const final = remaining < effort + recovery;
    add(
      final ? "Final recovery" : "Recovery",
      recovery + (final ? remaining : 0),
      pace,
    );
  }
  return intervals;
}

function build() {
  const minutes = Number($("#minutes").value);
  if (!$("#minutes").checkValidity()) {
    generator();
    tell("Choose 10–60 whole minutes");
    return;
  }
  const energy = $("#energy").selectedIndex,
    ankle = $("#ankle").selectedIndex,
    focus = $("#focus").selectedIndex,
    gear = $("#gear").selectedIndex;
  const history = done();
  const last = history.find((x) => x.exercises.length);
  const index = gear
    ? gear - 1
    : Number(!!last?.exercises.some((e) => e.name === A[1] || e.name === A[2]));
  const plan = make(index);
  const seated = ankle === 2,
    easy = energy > 0 || ankle > 0;
  const walking = focus === 2 && !seated;
  if (seated && focus === 2) {
    generator();
    tell("Avoid walking with pain or instability. Choose strength or rest.");
    return;
  }
  if (seated && gear === 1) {
    generator();
    tell("For ankle discomfort, choose seated machines or rest.");
    return;
  }
  const budget = minutes - 3;
  const cardio = walking
    ? budget
    : seated || focus === 1
      ? 0
      : Math.min(20, Math.floor(budget * 0.45));
  const strength = budget - cardio;
  const source = seated
    ? make(1).exercises.filter((e) => [B[2], B[3], B[4], B[6]].includes(e.name))
    : plan.exercises;
  const count = easy || strength < 9 ? 1 : 2;
  const choices = source.slice(0, Math.floor(strength / (count * 2)));
  let adjusted = 0;
  for (const e of choices) {
    e.sets = e.sets.slice(0, count);
    const previous = history
      .flatMap((x) => x.exercises)
      .find(
        (f) =>
          match(e, f) &&
          f.sets.some(
            (s) => s.completed === true && (s.reps > 0 || s.weight_lb > 0),
          ),
      );
    if (!previous) continue;
    const confirmed = previous.sets.filter(
      (s) => s.completed === true && (s.reps > 0 || s.weight_lb > 0),
    );
    for (const [i, s] of e.sets.entries()) {
      const prior = confirmed[i] ?? confirmed.at(-1);
      if (!prior) continue;
      if (prior.reps > 0) s.planned_reps = Math.min(s.planned_reps, prior.reps);
      if (prior.weight_lb != null && s.planned_weight_lb != null)
        s.planned_weight_lb = Math.min(prior.weight_lb, s.planned_weight_lb);
    }
    if (confirmed.length) adjusted++;
    if (
      e.sets.some(
        (s) => s.planned_weight_lb !== specs[names.indexOf(e.name)][0],
      )
    )
      e.cue = "Repeat a familiar load with controlled reps.";
  }
  const lastRun = history
    .flatMap((x) => x.cardio)
    .find(
      (c) =>
        c.completed &&
        c.activity === "run" &&
        c.duration_seconds > 0 &&
        c.speed_mph > 0,
    );
  const intervals = treadmill(plan.cardio, cardio, easy || walking, lastRun);
  const runTarget = intervals.find((c) => c.activity === "run");
  const runSource = runTarget && history.find((x) => x.cardio.includes(lastRun));
  const cardioGuide = !cardio
    ? ""
    : runSource
      ? "Run targets based on your " + fmt(runSource.date) + " intervals. "
      : easy || walking
        ? "Gentle walking intervals selected. "
        : cardio < 9
          ? "Walking intervals for a short block. "
          : "Brisk walking intervals. No qualifying run found in this browser. ";
  plan.cardio = intervals;
  plan.exercises = choices;
  plan.type = walking ? "walk" : cardio ? "strength_cardio" : "strength";
  plan.name = walking
    ? "Easy walk"
    : seated
      ? "Seated upper body"
      : cardio
        ? "Balanced session"
        : "Strength session";
  plan.custom = true;
  plan.guide =
    [
      minutes + " min available",
      cardio ? cardio + " min treadmill" : "",
      choices.length ? strength + " min strength" : "",
      "3 min stretch",
    ]
      .filter(Boolean)
      .join(" · ") +
    ". " +
    cardioGuide +
    (adjusted ? adjusted + " exercises matched to your confirmed sets. " : "") +
    (choices.length > adjusted
      ? "Template targets for other exercises. "
      : "") +
    (easy ? "Keep effort light. Rest if unwell. " : "") +
    (seated
      ? "Only pain-free seated movements. Stop if symptoms worsen."
      : cardio && !intervals.some((c) => c.activity === "run")
        ? "Choose a comfortable walking pace."
        : "Keep reps controlled and take full rests.");
  w = plan;
  preview = "custom";
  render();
}
function history() {
  return (
    "<h1>History</h1>" +
    (records.length
      ? ""
      : '<p class="hint">Import your workout JSON here. Your log stays in this browser. Export a backup before switching devices or clearing site data.</p>') +
    '<p>Chicago dates · Time in min:sec · — unknown</p><div class="row wrap">' +
    btn("Export JSON", "export") +
    btn("Import JSON", "import") +
    btn("Copy log", "copy") +
    '</div><input hidden style="display:none" type=file accept=".json" id=file>' +
    sorted().map(card).join("")
  );
}
const path = (p) => p.split(".").reduce((o, k) => o[k], w);
function field(p, title, kind = "number", hint = "—") {
  let v = path(p),
    a = 'data-path="' + p + '"';
  if (kind === "check")
    return `<label class="check"><input type=checkbox ${a} ${v === true ? "checked" : ""} aria-label="${esc(title || "Completed")}">${title}</label>`;
  if (kind === "notes")
    return `<label>${title}<textarea ${a}>${esc(Array.isArray(v) ? v.join("\n") : v)}</textarea></label>`;
  return `<label>${title}<input type="${kind}" ${a} ${kind === "number" ? 'inputmode="decimal" min="0" step="any"' : ""} placeholder="${esc(hint)}" value="${esc(v)}"></label>`;
}
const fields = (items, p = "") =>
  '<div class="fields">' +
  items.map(([k, t, kind]) => field(p + k, t, kind)).join("") +
  "</div>";
const unit = (e) =>
  ({
    per_dumbbell: "lb each",
    bodyweight: "Bodyweight",
    unknown: "lb · basis unknown",
    machine_stack: "lb stack",
  })[e.weight_basis];
const actual = (s, e) =>
  (e.weight_basis === "bodyweight" ? "BW" : val(s.weight_lb, " lb")) +
  " × " +
  val(s.reps) +
  (s.reps_per_side ? "/side" : "");
const match = (e, f) =>
  e.name === f.name &&
  e.weight_basis === f.weight_basis &&
  e.equipment === f.equipment &&
  (!e.floor || !f.floor || e.floor === f.floor);
function advice(last) {
  if (!last) return "";
  const feel = String(last.feeling || "").toLowerCase();
  if (/hard|struggl|challenging|exhaust/.test(feel) && !feel.includes("not"))
    return "Hold steady. Prioritize controlled reps before adding load.";
  if (/easy|not too/.test(feel))
    return "Felt easy last time. Try the suggested load only if comfortable.";
  return "Keep the load steady until controlled with 2–3 reps left.";
}
function strength(e, i) {
  const p = "exercises." + i + ".",
    last = done()
      .filter((x) => x !== w && x.date <= w.date)
      .flatMap((x) => x.exercises)
      .find(
        (f) =>
          match(e, f) &&
          f.sets.some((s) => s.reps != null || s.weight_lb != null),
      );
  const body = e.weight_basis === "bodyweight";
  return fold(
    esc(e.name) +
      "<small>" +
      checked(e.sets) +
      "/" +
      e.sets.length +
      " sets · " +
      unit(e) +
      (e.skip ? " · Skipped" : "") +
      "</small>",
    `<p>${esc(e.cue)}</p><small>${esc(e.equipment)}</small>${last ? '<p class="hint">Last logged · ' + last.sets.map((s) => actual(s, last)).join(" / ") + " " + esc(last.feeling) + "<br>" + advice(last) + "</p>" : ""}
 ${e.sets
   .map((s, j) => {
     const q = p + "sets." + j + ".";
     return `<div class="line"><small>Target · ${body ? "BW" : s.planned_weight_lb == null && e.name === A[3] && e.cue ? "10–15 lb each" : val(s.planned_weight_lb, " " + unit(e))} × ${val(s.planned_reps)}${s.reps_per_side ? "/side" : ""}</small>
 <div class="set"><b>${j + 1}</b>${body ? "BW" : field(q + "weight_lb", "Actual lb")}${field(q + "reps", s.reps_per_side ? "Reps/side" : "Reps")}${field(q + "completed", "", "check")}</div>
 ${fold(
   "Set options",
   fields(
     [
       ["rpe", "RPE 1–10"],
       ["side", "Side / both", "text"],
     ],
     q,
   ) +
     field(q + "reps_per_side", "Reps per side", "check") +
     field(q + "notes", "Set notes", "notes") +
     btn("Remove set", "remove " + i + " " + j),
   "options" + i + "-" + j,
 )}</div>`;
   })
   .join("")}
 <div class="row wrap">${btn("＋ Set", "add " + i)}${btn("Substitute", "swap " + i)}</div>
 ${field(p + "feeling", "Difficulty", "text")}${field(p + "notes", "Exercise notes", "notes")}${field(p + "skip", "Skip reason (if skipped)", "text")}`,
    "ex" + i,
  );
}
function intervals() {
  let t = 0,
    n = 0;
  return w.cardio
    .map((c, i) => {
      const d = c.duration_seconds ?? c.planned_duration_seconds,
        start = c.planned_duration_seconds != null ? t : c.start_seconds;
      if (c.planned_duration_seconds != null) t += d;
      const end = c.planned_duration_seconds != null ? t : c.end_seconds,
        run = c.activity === "run";
      return `<div class="row line">${btn("<span>" + (start == null ? time(d) : time(start) + "–" + time(end)) + "<small>" + esc(c.label ?? c.activity.replaceAll("_", " ")) + (run ? " " + ++n : "") + "</small></span><span>" + val(c.speed_mph ?? c.planned_speed_mph, " mph") + "<small>" + (c.incline_pct ?? c.planned_incline_pct ?? (run && c.planned_duration_seconds ? "0–1" : "—")) + "% · Edit</small></span>", "interval " + i, "interval")}${field("cardio." + i + ".completed", "", "check")}</div>`;
    })
    .join("");
}
function progress() {
  return (
    row(
      "<b>" + checked(sets(w)) + " / " + sets(w).length + " sets</b>",
      "<b>" + checked(w.cardio) + " / " + w.cardio.length + " intervals</b>",
    ) +
    bar(
      checked(sets(w)) + checked(w.cardio),
      sets(w).length + w.cardio.length || 1,
    )
  );
}
const metrics = [
  ["distance_mi", "Distance (mi)"],
  ["peak", "Peak mph"],
  ["peak_seconds", "Peak seconds"],
  ["running", "Run minutes"],
  ["speed", "Speed mph"],
  ["incline", "Incline %"],
  ["hr", "Heart rate"],
  ["recovery", "Recovery bpm"],
  ["cardio_feeling", "Cardio difficulty", "text"],
  ["ankle", "Ankle response", "text"],
];
function durationFields() {
  const d = w.duration_seconds;
  return (
    '<div class="fields">' +
    ["Total minutes", "Plus seconds"]
      .map(
        (t, i) =>
          "<label>" +
          t +
          '<input type=number min=0 inputmode=numeric data-time="' +
          i +
          '" value="' +
          (d == null
            ? ""
            : i
              ? Math.round((d % 60) * 1000) / 1000
              : Math.floor(d / 60)) +
          '"></label>',
      )
      .join("") +
    "</div>"
  );
}
function editor() {
  const solo = w.type === "strength_cardio",
    cl = w.type === "class";
  return (
    row(
      btn("‹ Back", "back"),
      preview != null
        ? btn("Start workout", "start " + preview, "primary")
        : btn("Finish / update", "finish", "primary"),
    ) +
    `<h2>${esc(w.name)}</h2><small>${fmt(w.date)} · ${preview != null ? "Preview" : w.status.replace("_", " ")} · ${esc(w.sources.join(", "))}</small>
 ${w.custom ? "<p class=hint>" + esc(w.guide) + "</p>" : solo ? "<p>Full body & endurance · Aim for 45 min · Effort 6–7/10</p><small>20 min treadmill · 22–25 min strength · 3 min stretch</small>" : cl ? "<p>HIIT · Effort target 7–8/10</p>" : ""}
 ${w.notes.length ? '<p class="hint">' + esc(w.notes.join(" ")) + "</p>" : ""}
 ${sets(w).length || w.cardio.length ? '<div class="sticky" id="progress">' + progress() + "</div>" : ""}
 ${w.cardio.length ? fold("Treadmill <small>" + (w.cardio.some((c) => c.activity === "run") ? "Indoor Run" : "Indoor Walk") + " · elapsed min:sec</small>", (solo && !w.custom ? "<p>" + esc(coach()) + '</p><p class="muted">Stop running for ankle pain, instability or stride changes. Check for delayed swelling. No increases after pain or illness.</p>' : "") + "<small>Tap a row to edit. Check to confirm shown values. Ranges stay unknown.</small>" + intervals(), "tread", preview != null || w.status === "in_progress") : ""}
 ${w.measurements.map((m) => fold(esc(m.source) + " · " + esc(m.activity) + "<small>" + time(m.duration_seconds) + " · " + val(m.distance_mi, " mi") + "</small>", esc(m.notes) + " " + val(m.active_calories_kcal, " estimated active kcal"))).join("")}
 ${fold(
   cl ? "Class details" : "Cardio summary",
   fields([
     ["cardio_seconds", "Cardio seconds"],
     ...metrics,
     ...(cl
       ? [
           ["upper", "Upper lb each", "text"],
           ["lower", "Lower lb each", "text"],
           ["muscular", "Muscular difficulty", "text"],
         ]
       : []),
   ]),
   "summary",
   !solo && !w.custom,
 )}
 ${w.exercises.length ? '<h2>Strength</h2><p class="muted">Traditional Strength Training · Rest 30–60 sec. Check a set to confirm entered values or accept the target. — means unknown.</p>' : ""}
 ${w.exercises.map((e, i) => (!i || e.floor !== w.exercises[i - 1].floor ? '<p class="label">' + (e.floor ? "Floor " + esc(e.floor) : "Floor unspecified") + "</p>" : "") + strength(e, i)).join("")}
 ${w.substitutions?.length ? fold("Replaced exercises", esc(w.substitutions.map((e) => e.name + " · " + e.sets.map((s) => actual(s, e)).join(", ")).join(" / "))) : ""}
 <article>${solo || w.custom ? field("cooldown", "3 min gentle stretching", "check") : ""}${field("hydration", "One Owala · optional", "check")}</article>
 ${fold(
   "Session & recovery",
   (w.started ? field("name", "Workout name", "text") : "") +
     field("date", "Workout date", "date") +
     durationFields() +
     fields([
       ["rpe", "Effort 1–10"],
       ["feeling", "Feeling", "text"],
       ["energy", "Energy", "text"],
       ["soreness", "Soreness", "text"],
       ["illness", "Illness", "text"],
       ["sleep", "Sleep hours"],
       ["rest_hr", "Resting HR"],
       ["hrv", "HRV ms"],
       ["water", "Water oz"],
       ["weight", "Body weight lb"],
     ]) +
     field("notes", "Workout notes", "notes"),
   "session",
 )}
 ${preview != null ? btn("Start workout", "start " + preview, "wide primary") : btn("Finish / update", "finish", "wide primary")}`
  );
}
function stats() {
  const list = done(),
    weeks = [...new Set([monday(today), ...list.map((x) => monday(x.date))])];
  const groups = [];
  for (const x of list)
    for (const e of x.exercises) {
      let g = groups.find((a) => match(e, a[0].e));
      if (!g) groups.push((g = []));
      g.push({ x, e });
    }
  return (
    "<h1>Progress</h1><p>Completed sessions · — means unknown</p><h2>Consistency</h2>" +
    week(today) +
    fold(
      "Weeks with records",
      weeks
        .map((d) => {
          const a = list.filter((x) => monday(x.date) === d),
            mins = sum(
              a.map((x) => x.duration_seconds).filter((v) => v != null),
            );
          return (
            '<div class="line">' +
            fmt(d) +
            " · " +
            a.filter(gym).length +
            " gym · " +
            a.filter((x) => x.type === "walk").length +
            " walks · " +
            a.filter((x) => x.type === "class").length +
            " classes" +
            bar(a.filter(gym).length, 3) +
            "<small>" +
            time(mins) +
            " known min:sec · " +
            a.filter((x) => x.duration_seconds == null).length +
            " unknown durations · " +
            records.filter(
              (x) => monday(x.date) === d && x.status === "planned",
            ).length +
            " planned</small></div>"
          );
        })
        .join(""),
    ) +
    '<h2>Endurance</h2><p class="muted">Run intervals exclude separate peak efforts. Device readings stay separate, treadmill first.</p>' +
    list
      .filter(
        (x) =>
          x.cardio.length ||
          x.measurements.length ||
          x.distance_mi != null ||
          x.peak != null ||
          x.running != null ||
          x.speed != null,
      )
      .map((x) => {
        const runs = x.cardio.filter(
            (c) =>
              c.activity === "run" && c.completed && c.duration_seconds != null,
          ),
          peak = x.cardio.find((c) => c.activity === "run_peak" && c.completed);
        return fold(
          fmt(x.date) +
            " · " +
            short(x) +
            "<small>" +
            (runs.length
              ? runs.length +
                " runs · " +
                time(sum(runs.map((c) => c.duration_seconds))) +
                " running"
              : x.peak != null || peak
                ? "Peak " +
                  val(x.peak ?? peak?.speed_mph, " mph") +
                  " for " +
                  time(x.peak_seconds ?? peak?.duration_seconds)
                : time(x.duration_seconds)) +
            "</small>",
          "<p>" +
            esc(x.feeling) +
            " " +
            esc(x.cardio_feeling) +
            " · RPE " +
            val(x.rpe) +
            "</p>" +
            (runs.length
              ? "<p>Longest " +
                time(Math.max(...runs.map((c) => c.duration_seconds))) +
                " · " +
                [
                  ...new Set(
                    runs.map(
                      (c) =>
                        val(c.speed_mph, " mph") +
                        " / " +
                        val(c.incline_pct, "%"),
                    ),
                  ),
                ].join(", ") +
                "</p>" +
                esc(runs[0].notes)
              : "") +
            "<p>Reported running " +
            val(x.running, " min") +
            " · Speed " +
            val(x.speed, " mph") +
            " · Incline " +
            val(x.incline, "%") +
            "</p>" +
            "<p>Peak " +
            val(x.peak ?? peak?.speed_mph, " mph") +
            " · " +
            time(x.peak_seconds ?? peak?.duration_seconds) +
            " · HR " +
            val(x.hr) +
            " · Recovery " +
            val(x.recovery) +
            "</p>" +
            [
              {
                source: "Manual",
                distance_mi: x.distance_mi,
                duration_seconds:
                  x.cardio_seconds ?? (!gym(x) ? x.duration_seconds : null),
              },
              ...x.measurements,
            ]
              .filter((m) => m.distance_mi != null)
              .sort(
                (a, b) =>
                  Number(b.source === "Treadmill") -
                  Number(a.source === "Treadmill"),
              )
              .map(
                (m) =>
                  "<p>" +
                  esc(m.source) +
                  " · " +
                  val(m.distance_mi, " mi") +
                  " · " +
                  time(
                    m.distance_mi && m.duration_seconds != null
                      ? m.duration_seconds / m.distance_mi
                      : null,
                  ) +
                  "/mi</p>",
              )
              .join(""),
        );
      })
      .join("") +
    "<h2>Strength</h2><small>Confirmed volume uses both dumbbells and both sides unless marked unilateral. Incomplete data stays unknown.</small>" +
    groups
      .map((g) => {
        const e = g[0].e,
          best = g
            .flatMap((a) => a.e.sets)
            .filter(
              (s) =>
                s.completed &&
                s.weight_lb != null &&
                s.reps != null &&
                ["machine_stack", "per_dumbbell"].includes(e.weight_basis),
            )
            .sort((a, b) => b.weight_lb - a.weight_lb || b.reps - a.reps)[0];
        return fold(
          esc(e.name) +
            " · " +
            unit(e) +
            "<small>Last · " +
            e.sets.map((s) => actual(s, e)).join(" / ") +
            "</small>",
          (best ? "Best confirmed load · " + actual(best, e) : "") +
            g
              .map(({ x, e }) => {
                const v = e.sets
                  .filter(
                    (s) =>
                      s.completed &&
                      s.weight_lb != null &&
                      s.reps != null &&
                      ["machine_stack", "per_dumbbell"].includes(
                        e.weight_basis,
                      ),
                  )
                  .map(
                    (s) =>
                      s.weight_lb *
                      s.reps *
                      (s.side && s.side !== "both"
                        ? 1
                        : (s.reps_per_side ? 2 : 1) *
                          (e.weight_basis === "per_dumbbell" ? 2 : 1)),
                  );
                return (
                  '<div class="line">' +
                  fmt(x.date) +
                  " · " +
                  checked(e.sets) +
                  " confirmed · " +
                  val(
                    v.length === e.sets.length ? sum(v) : null,
                    " lb volume",
                  ) +
                  "<p>" +
                  e.sets
                    .map((s) => actual(s, e) + " · RPE " + val(s.rpe))
                    .join("<br>") +
                  "</p>" +
                  esc(e.feeling) +
                  "</div>"
                );
              })
              .join(""),
        );
      })
      .join("") +
    "<h2>Recovery</h2>" +
    list
      .map((x) => {
        const data = [
          "ankle",
          "energy",
          "sleep",
          "soreness",
          "illness",
          "water",
          "rest_hr",
          "hrv",
          "weight",
        ]
          .filter((k) => x[k] != null)
          .map((k) => k + " " + esc(x[k]));
        return data.length
          ? "<article>" + fmt(x.date) + " · " + data.join(" · ") + "</article>"
          : "";
      })
      .join("")
  );
}
function render(keep = false) {
  const opened = keep
      ? [...document.querySelectorAll("main details[open]")].map((d) => d.id)
      : [],
    y = scrollY;
  main.innerHTML = w ? editor() : [home, plans, history, stats][page]();
  if (keep)
    main
      .querySelectorAll("details")
      .forEach((d) => (d.open = opened.includes(d.id)));
  if (preview != null)
    main
      .querySelectorAll(
        "input,textarea,button:not([data-action^=start],[data-action=back])",
      )
      .forEach((el) => (el.disabled = true));
  $("nav").innerHTML = ["Today", "Workouts", "History", "Progress"]
    .map((t, i) => btn(icon(i) + t, "page " + i, page === i ? "active" : ""))
    .join("");
  scrollTo(0, keep ? y : 0);
}
function show(title, content) {
  modal.innerHTML = row("<h3>" + title + "</h3>", btn("✕", "close")) + content;
  modal.showModal();
  modal.scrollTop = 0;
}
function go(i) {
  page = i;
  w = null;
  preview = null;
  render();
}
function change(el) {
  const p = el.dataset.path;
  if (!p || !w || preview != null) return;
  const k = p.split(".").pop(),
    o = p.includes(".") ? path(p.slice(0, p.lastIndexOf("."))) : w;
  let v = el.value;
  if (el.type === "number") {
    v = v === "" ? null : Number(v);
    if (
      v != null &&
      (v < 0 ||
        (k === "rpe" && (v < 1 || v > 10)) ||
        (k === "reps" && !Number.isInteger(v)))
    ) {
      el.value = o[k] ?? "";
      tell("Check your value · RPE is 1–10");
      return;
    }
  } else if (el.type === "checkbox") v = el.checked;
  else if (k === "notes" && Array.isArray(o[k])) v = v ? v.split("\n") : [];
  else if (k === "date" && !v) {
    el.value = o.date;
    return;
  } else if (k === "name" && !v) v = "Workout";
  else if (!v) v = null;
  o[k] = v;
  if (k === "completed" && v) {
    for (const a of [
      "weight_lb",
      "reps",
      "speed_mph",
      "duration_seconds",
      "incline_pct",
    ])
      if (o[a] == null && o["planned_" + a] != null) o[a] = o["planned_" + a];
  }
  if (p.startsWith("cardio.") && o.planned_duration_seconds != null) {
    let t = 0;
    for (const c of w.cardio) {
      const d = c.duration_seconds ?? c.planned_duration_seconds;
      c.start_seconds = c.completed ? t : null;
      c.end_seconds = c.completed ? t + d : null;
      t += d;
    }
  }
  save();
  if (el.type === "checkbox") render(true);
}
document.oninput = (e) => {
  if (e.target.dataset.time == null) return change(e.target);
  const [m, s] = [...document.querySelectorAll("[data-time]")].map(
    (el) => el.value,
  );
  if (+s >= 60 || +s < 0 || +m < 0 || !Number.isInteger(+m)) {
    tell("Use whole minutes and 0–59 seconds");
    return;
  }
  w.duration_seconds = m === "" && s === "" ? null : +m * 60 + Number(s);
  save();
};
$("#save").onclick = () =>
  save() && tell("Saved in this browser · Export backups in History");
document.onclick = async (ev) => {
  const action = ev.target.closest("button")?.dataset.action;
  if (!action) return;
  const [a, b, c] = action.split(" "),
    i = Number(b),
    j = Number(c);
  modal.close();
  if (a === "close") {
    if (w) render(true);
    return;
  }
  if (a === "page") return go(i);
  if (a === "back") return go(page);
  if (a === "edit") {
    w = records[i];
    preview = null;
    return render();
  }
  if (a === "new") return go(1);
  if (a === "watch") return watch();
  if (a === "generate") return generator();
  if (a === "build") return build();
  if (a === "preview") {
    preview = i;
    w = make(i);
    return render();
  }
  if (a === "start") {
    const active = records.find((x) => x.status === "in_progress");
    if (active) {
      w = active;
      tell(
        "Resumed your open session. Finish or save partial before starting another.",
      );
    } else {
      w = b === "custom" ? w : make(i);
      records.push(w);
      save();
    }
    preview = null;
    return render();
  }
  if (a === "interval") {
    const p = "cardio." + i + ".",
      s = w.cardio[i];
    return show(
      "Interval " + (i + 1),
      "<p>Target · " +
        time(s.planned_duration_seconds) +
        " · " +
        val(s.planned_speed_mph, " mph") +
        "</p>" +
        fields(
          [
            ["duration_seconds", "Actual seconds"],
            ["speed_mph", "Actual mph"],
            ["incline_pct", "Incline %"],
            ["rpe", "Effort 1–10"],
          ],
          p,
        ) +
        field(p + "notes", "Notes", "notes") +
        btn("Done", "close", "wide primary"),
    );
  }
  if (a === "add") {
    const e = w.exercises[i],
      s = e.sets.at(-1);
    e.sets.push({
      set_number: e.sets.length + 1,
      planned_reps: s?.planned_reps ?? null,
      planned_weight_lb: s?.planned_weight_lb ?? null,
      reps_per_side: s?.reps_per_side ?? false,
      reps: null,
      weight_lb: null,
      rpe: null,
      feeling: null,
      notes: [],
      completed: null,
    });
  } else if (a === "remove") {
    if (!confirm("Remove this set and its entries?")) return;
    w.exercises[i].sets.splice(j, 1);
    w.exercises[i].sets.forEach((s, n) => (s.set_number = n + 1));
  } else if (a === "swap")
    return show(
      "Replace exercise",
      names.map((n, j) => btn(n, "replace " + i + " " + j, "wide")).join(""),
    );
  else if (a === "replace") {
    const e = w.exercises[i];
    if (
      e.sets.some(
        (s) => s.completed || s.weight_lb != null || s.reps != null,
      ) ||
      e.notes.length
    )
      return tell("Keep logged work. Substitute only untouched exercises.");
    (w.substitutions ??= []).push(e);
    w.exercises[i] = exercise(j);
  } else if (a === "finish")
    return show(
      "Save session",
      "<p>Unconfirmed entries stay as recorded. No missing results will be filled.</p>" +
        ["completed", "partial", "skipped", "in_progress"]
          .map((t, k) =>
            btn(
              ["Completed", "Partial", "Skipped", "Keep in progress"][k],
              "status " + t,
              k ? "wide" : "wide primary",
            ),
          )
          .join(""),
    );
  else if (a === "status") {
    const fresh =
      w.date <= today && w.status !== "completed" && b === "completed";
    w.status = b;
    if (!save()) return;
    if (fresh) {
      const others = done().filter((x) => x !== w && x.date <= w.date);
      const milestone =
        w.type === "class" && !others.some((x) => x.type === "class")
          ? "First class logged!"
          : gym(w) &&
              others.filter((x) => gym(x) && monday(x.date) === monday(w.date))
                .length === 1
            ? "Two gym sessions this week!"
            : w.exercises.some((e) =>
                  e.sets.some((s) => {
                    const prev = others
                      .filter((x) => x.date <= w.date)
                      .flatMap((x) => x.exercises)
                      .filter((f) => match(e, f))
                      .flatMap((f) => f.sets)
                      .filter(
                        (t) =>
                          t.completed &&
                          t.reps === s.reps &&
                          t.weight_lb != null,
                      );
                    return (
                      ["machine_stack", "per_dumbbell"].includes(
                        e.weight_basis,
                      ) &&
                      s.completed &&
                      s.reps != null &&
                      s.weight_lb != null &&
                      prev.length &&
                      prev.every((t) => s.weight_lb > t.weight_lb)
                    );
                  }),
                )
              ? "New best at the same reps!"
              : "";
      if (milestone) tell("✨ " + milestone + " ✨");
    }
    return go(0);
  } else if (a === "export") {
    const link = document.createElement("a");
    link.download = "tempo-" + today + ".json";
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], {
        type: "application/json",
      }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    return;
  } else if (a === "copy") {
    try {
      await navigator.clipboard.writeText(JSON.stringify(records, null, 2));
      tell("Log copied");
    } catch {
      tell("Clipboard unavailable. Use Export JSON.");
    }
    return;
  } else if (a === "import") {
    const f = $("#file");
    f.value = "";
    f.onchange = async () => {
      try {
        pending = validate(JSON.parse(await f.files[0].text()));
        show(
          "Review import",
          "<p>Matching IDs replace local edits.</p>" +
            pending
              .map(
                (x) =>
                  "<p>" +
                  esc(x.date) +
                  " · " +
                  short(x) +
                  " · " +
                  (records.some((y) => y.id === x.id) ? "Replace" : "New") +
                  "</p>",
              )
              .join("") +
            btn(
              "Import " + pending.length + " workouts",
              "apply",
              "wide primary",
            ),
        );
      } catch (err) {
        tell("Import rejected · " + err.message);
      }
    };
    f.click();
    return;
  } else if (a === "apply") {
    records = [
      ...new Map([...records, ...pending].map((x) => [x.id, x])).values(),
    ];
    pending = null;
  }
  save();
  render(true);
};
modal.oncancel = () => render(true);
try {
  const stored = localStorage.getItem(key);
  if (stored) records = validate(JSON.parse(stored));
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("./offline.js")
      .catch(() => tell("Offline access unavailable"));
  save();
  render();
} catch (err) {
  main.textContent = "Unable to load your history. " + err.message;
}
