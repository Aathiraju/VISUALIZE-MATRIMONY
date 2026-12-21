// Location match report for a profile: what the add-on shows about a match.
//
// Sample data for the demo, the same for a profile every time (seeded by its
// id). In the real service this comes from the backend, built only from the
// location the match chose to share. Exact places are never shown, only
// patterns: office days, working hours, nights out, home city.

export type ReportDay = {
  /** Day label, e.g. "Mon". */
  day: string;
  /** Location sharing was on that day. */
  shared: boolean;
  weekend: boolean;
  /** At the workplace (weekdays). */
  atWork?: boolean;
  /** Out after 11 pm. */
  lateNight?: boolean;
  /** What a weekend day looked like (weekends only). */
  activity?: "family" | "outing" | "home" | "travel";
};

export type TodayEvent = { time: string; label: "leftHome" | "reachedWork" | "leftWork" | "reachedHome" };

export type LocationReport = {
  days: ReportDay[]; // the last 7 days, oldest first; the last one is today
  sharedDays: number;
  offToday: boolean;
  officeDays: number;
  weekdaysShared: number;
  avgHours: string; // average time at work, e.g. "8h 40m"
  workWindow: string; // usual hours, e.g. "9:40 am – 6:30 pm"
  lateNights: number;
  homeCityMatches: boolean;
  today: TodayEvent[];
  score: number; // 0-100
  verdict: "great" | "good" | "know";
  /** Routine consistency for the last 4 weeks, oldest first; the last one is this week. */
  weeks: number[];
  /** How weekends look: mostly at home, a mix, or often away. */
  weekends: "home" | "mixed" | "away";
  /** Trips out of the home city in the last 7 days. */
  trips: number;
  /** Office-based, hybrid (some days from home) or field work. */
  workType: "office" | "hybrid" | "field";
  /** Stayed at the same home every shared day. */
  sameHome: boolean;
  /** Report period, e.g. "12 – 18 Dec". */
  period: string;
};

// small deterministic random from the profile id
function seeded(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = (mins: number) => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "12 – 18 Dec" (or "28 Nov – 4 Dec") for the 7 days ending today. */
export function periodOf(now = new Date()) {
  const from = new Date(now);
  from.setDate(now.getDate() - 6);
  const f = from.getMonth() === now.getMonth() ? `${from.getDate()}` : `${from.getDate()} ${MON[from.getMonth()]}`;
  return `${f} – ${now.getDate()} ${MON[now.getMonth()]}`;
}

export function buildLocationReport(profileId: string, now = new Date()): LocationReport {
  const rnd = seeded(profileId);
  // a third of the profiles share every day; the rest turned it off on some days
  const mode = Math.floor(rnd() * 3); // 0 full, 1 off 2 days this week, 2 off today
  const offIdx = new Set<number>(mode === 1 ? [1 + Math.floor(rnd() * 3), 4] : mode === 2 ? [6] : []);

  const days: ReportDay[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i));
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const shared = !offIdx.has(i);
    days.push({
      day: DAY[d.getDay()],
      shared,
      weekend,
      atWork: shared && !weekend ? rnd() > 0.08 : undefined,
      activity: shared && weekend ? (["family", "outing", "home", "family", "outing", "travel"] as const)[Math.floor(rnd() * 6)] : undefined,
      lateNight: shared ? rnd() > 0.9 : undefined,
    });
  }

  const start = 9 * 60 + 15 + Math.floor(rnd() * 40); // 9:15 – 9:55
  const hours = 8 * 60 + 20 + Math.floor(rnd() * 50); // 8h20 – 9h10
  const weekdaysShared = days.filter((d) => d.shared && !d.weekend).length;
  const officeDays = days.filter((d) => d.atWork).length;
  const lateNights = days.filter((d) => d.lateNight).length;
  const sharedDays = days.filter((d) => d.shared).length;
  const homeCityMatches = rnd() > 0.1;

  const todayInfo = days[6];
  const today: TodayEvent[] = [];
  if (todayInfo.shared && !todayInfo.weekend) {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const steps: [number, TodayEvent["label"]][] = [
      [start - 35, "leftHome"],
      [start, "reachedWork"],
      [start + hours, "leftWork"],
      [start + hours + 40, "reachedHome"],
    ];
    for (const [m, label] of steps) if (m <= nowMins) today.push({ time: clock(m), label });
  }

  const officeRate = weekdaysShared ? officeDays / weekdaysShared : 0;
  const score = Math.round(Math.max(0, Math.min(100, officeRate * 70 + (homeCityMatches ? 20 : 0) + 10 - lateNights * 8)));
  const verdict = score >= 80 ? "great" : score >= 60 ? "good" : "know";

  const weeks = [0, 1, 2].map(() => Math.round(Math.max(40, Math.min(98, score + (rnd() - 0.5) * 18))));
  weeks.push(score);
  const wr = rnd();
  const weekends = wr < 0.6 ? "home" : wr < 0.9 ? "mixed" : "away";
  const trips = rnd() < 0.75 ? 0 : 1;

  const wt = rnd();
  const workType = officeRate >= 0.8 ? "office" : wt < 0.6 ? "hybrid" : "field";
  const sameHome = rnd() > 0.1;

  return {
    workType,
    sameHome,
    period: periodOf(now),
    weeks,
    weekends,
    trips,
    days,
    sharedDays,
    offToday: !todayInfo.shared,
    officeDays,
    weekdaysShared,
    avgHours: `${Math.floor(hours / 60)}h ${String(hours % 60).padStart(2, "0")}m`,
    workWindow: `${clock(start)} – ${clock(start + hours)}`,
    lateNights,
    homeCityMatches,
    today,
    score,
    verdict,
  };
}

/** A fixed example report (a sample match, "Priya S"), shown in the (i) popup so anyone can see what the add-on gives. */
export const SAMPLE_REPORT: LocationReport = {
  days: [
    { day: "Fri", shared: true, weekend: false, atWork: true },
    { day: "Sat", shared: true, weekend: true, activity: "outing" },
    { day: "Sun", shared: true, weekend: true, activity: "family" },
    { day: "Mon", shared: true, weekend: false, atWork: true },
    { day: "Tue", shared: true, weekend: false, atWork: true },
    { day: "Wed", shared: true, weekend: false, atWork: true },
    { day: "Thu", shared: true, weekend: false, atWork: true },
  ],
  sharedDays: 7,
  offToday: false,
  officeDays: 5,
  weekdaysShared: 5,
  avgHours: "8h 45m",
  workWindow: "9:30 am – 6:15 pm",
  lateNights: 0,
  homeCityMatches: true,
  today: [
    { time: "8:50 am", label: "leftHome" },
    { time: "9:28 am", label: "reachedWork" },
    { time: "6:12 pm", label: "leftWork" },
    { time: "6:55 pm", label: "reachedHome" },
  ],
  score: 88,
  verdict: "great",
  weeks: [82, 85, 84, 88],
  weekends: "home",
  trips: 0,
  workType: "office",
  sameHome: true,
  period: periodOf(),
};
