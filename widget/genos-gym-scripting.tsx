// Geno's Gym home-screen widget for the Scripting app (widget.tsx).
// Shows this week's gym days, your streak and today's plan.
// The app fills in the values below when you copy this script from Settings.

import { HStack, Script, Spacer, Text, VStack, Widget, ZStack, fetch } from "scripting"

const SUPABASE_URL = "__SUPABASE_URL__"
const SUPABASE_KEY = "__SUPABASE_KEY__"
const WIDGET_CODE = "__WIDGET_CODE__"
const APP_URL = "__APP_URL__"

type Routine = { name: string; color?: string; count?: number }
type Snapshot = {
  goal?: number
  weekStart?: number
  plan?: { [dow: string]: Routine[] }
  done?: string[]
  last?: { name: string; date: string; summary?: string } | null
  prs?: { name: string; text: string; date: string }[]
  active?: { name: string } | null
  theme?: { top?: string; bottom?: string; card?: string; text?: string; muted?: string; accent?: string; sage?: string; onAccent?: string }
}

let T = { top: "#231d17", bottom: "#16130f", card: "#2b241d", text: "#f1e9dd", muted: "#ab9f8e", accent: "#d4824f", sage: "#9bab86", onAccent: "#1d120a" }

async function loadSnapshot(): Promise<Snapshot | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_gym_widget`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secret: WIDGET_CODE })
    })
    if (!res.ok) return null
    const data = await res.json()
    return data && typeof data === "object" && !data.message ? data : null
  } catch (e) {
    return null
  }
}

// ---- dates (all worked out on the phone, so the widget stays right after midnight) ----
const pad = (n: number) => String(n).padStart(2, "0")
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
function addDays(d: Date, n: number): Date { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x }
function weekStartOf(d: Date, ws: number): Date { return addDays(d, -((d.getDay() - ws + 7) % 7)) }
function weekCount(start: Date, done: Set<string>): number { let n = 0; for (let i = 0; i < 7; i++) if (done.has(ymd(addDays(start, i)))) n++; return n }
function streak(done: Set<string>, goal: number, ws: number): number {
  let w = weekStartOf(new Date(), ws), n = 0
  if (weekCount(w, done) >= goal) n++
  w = addDays(w, -7)
  while (n < 520 && weekCount(w, done) >= goal) { n++; w = addDays(w, -7) }
  return n
}
function agoText(s: string): string {
  const [y, m, d] = s.split("-").map(Number)
  const days = Math.round((addDays(new Date(), 0).getTime() - new Date(y, m - 1, d).getTime()) / 864e5)
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? `${days} days ago` : days < 14 ? "last week" : `${Math.round(days / 7)} weeks ago`
}
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"]

type Day = { letter: string; date: number; state: "done" | "planned" | "missed" | "rest"; today: boolean }

function weekDays(data: Snapshot, done: Set<string>): Day[] {
  const ws = data.weekStart ?? 1, start = weekStartOf(new Date(), ws), t = ymd(new Date())
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i), k = ymd(d), planned = ((data.plan || {})[String(d.getDay())] || []).length > 0
    const state = done.has(k) ? "done" : planned ? (k < t ? "missed" : "planned") : "rest"
    return { letter: LETTERS[d.getDay()], date: d.getDate(), state, today: k === t } as Day
  })
}

// ---- pieces ----
const circle = { type: "capsule" } as any

function Dot({ day, size, showLetter }: { day: Day; size: number; showLetter: boolean }) {
  // Done = filled clay circle. Planned = sage ring. Today (not done yet) = light ring.
  const ring = day.state === "done" ? null : day.today ? T.text : day.state === "planned" ? T.sage : null
  const fill = day.state === "done" ? T.accent : T.card
  const label = day.state === "done" ? "✓" : String(day.date)
  const color = day.state === "done" ? T.onAccent : day.state === "missed" ? "rgba(171,159,142,0.55)" : T.text
  const inner = ring ? size - Math.max(4, Math.round(size / 7)) : size
  return <VStack spacing={3}>
    {showLetter ? <Text font={9} fontWeight={day.today ? "heavy" : "semibold"} foregroundStyle={(day.today ? T.text : T.muted) as any}>{day.letter}</Text> : null}
    <ZStack frame={{ width: size, height: size }}>
      {ring ? <VStack frame={{ width: size, height: size }} widgetBackground={{ style: ring as any, shape: circle }}><Spacer /></VStack> : null}
      <VStack frame={{ width: inner, height: inner }} widgetBackground={{ style: fill as any, shape: circle }}><Spacer /></VStack>
      {size >= 16 ? <Text font={Math.round(size * 0.42)} fontWeight="bold" foregroundStyle={color as any}>{label}</Text> : null}
    </ZStack>
  </VStack>
}

function WeekRow({ days, size, gap, letters }: { days: Day[]; size: number; gap: number; letters: boolean }) {
  return <HStack spacing={gap}>{days.map(d => <Dot day={d} size={size} showLetter={letters} />)}</HStack>
}

function Label({ text, color }: { text: string; color?: string }) {
  return <Text font={9} fontWeight="bold" foregroundStyle={(color || T.accent) as any} lineLimit={1}>{text.toUpperCase()}</Text>
}

function TodayCard({ data, done, compact }: { data: Snapshot; done: Set<string>; compact: boolean }) {
  const t = ymd(new Date())
  const plan = (data.plan || {})[String(new Date().getDay())] || []
  let title = "Rest day", sub = "Nothing planned", stripe = T.muted
  if (data.active) { title = data.active.name; sub = "In progress"; stripe = T.accent }
  else if (done.has(t)) { title = "Done today ✓"; sub = plan.length ? plan.map(p => p.name).join(" · ") : "Nice work"; stripe = T.sage }
  else if (plan.length) { title = plan[0].name; sub = plan.length > 1 ? `+ ${plan.slice(1).map(p => p.name).join(", ")}` : `${plan[0].count || 0} exercises`; stripe = plan[0].color || T.accent }
  return <HStack spacing={8} padding={{ top: 8, bottom: 8, leading: 8, trailing: 8 }} widgetBackground={{ style: T.card as any, shape: { type: "rect", cornerRadius: 12 } as any }} frame={{ maxWidth: "infinity", alignment: "leading" } as any}>
    <VStack frame={{ width: 4, height: compact ? 34 : 40 }} widgetBackground={{ style: stripe as any, shape: circle }}><Spacer /></VStack>
    <VStack alignment="leading" spacing={1}>
      <Text font={compact ? 14 : 16} fontWeight="bold" foregroundStyle={T.text as any} lineLimit={1}>{title}</Text>
      <Text font={11} foregroundStyle={T.muted as any} lineLimit={1}>{sub}</Text>
    </VStack>
    <Spacer />
  </HStack>
}

async function main() {
  const data = await loadSnapshot()
  const family = Widget.family
  if (data && data.theme) T = { ...T, ...data.theme } as any
  const bg = { gradient: [{ color: T.top, location: 0 }, { color: T.bottom, location: 1 }], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } } as any
  const full = { maxWidth: "infinity", maxHeight: "infinity" } as any

  if (!data) {
    Widget.present(<VStack padding={12} alignment="leading" spacing={4} widgetBackground={bg} widgetURL={APP_URL} frame={{ ...full, alignment: "topLeading" }}>
      <Text font={14} fontWeight="bold" foregroundStyle={T.text as any}>Geno's Gym</Text>
      <Text font={11} foregroundStyle={T.muted as any}>Open the app once, then copy the widget script again from Settings.</Text>
    </VStack>)
    return
  }

  // Refresh every 30 minutes, and again just after midnight so the new day shows up.
  const now = new Date(), midnight = addDays(now, 1)
  midnight.setMinutes(1)
  const refresh = { policy: "after", date: new Date(Math.min(now.getTime() + 30 * 60 * 1000, midnight.getTime())) } as any

  const done = new Set(data.done || [])
  const goal = Math.max(1, data.goal || 3)
  const ws = data.weekStart ?? 1
  const days = weekDays(data, done)
  const count = weekCount(weekStartOf(new Date(), ws), done)
  const st = streak(done, goal, ws)
  const streakText = st ? `${st}-week streak` : count >= goal ? "Goal hit!" : `${goal - count} to go`

  if (family === "systemSmall") {
    Widget.present(<VStack alignment="leading" spacing={6} padding={12} widgetBackground={bg} widgetURL={APP_URL} frame={{ ...full, alignment: "topLeading" }}>
      <Label text="This week" />
      <HStack alignment="lastTextBaseline" spacing={2}>
        <Text font={34} fontWeight="heavy" foregroundStyle={T.text as any}>{String(count)}</Text>
        <Text font={16} fontWeight="bold" foregroundStyle={T.muted as any}>/{goal}</Text>
        <Spacer />
      </HStack>
      <WeekRow days={days} size={15} gap={3} letters={false} />
      <Spacer />
      <Text font={11} fontWeight="semibold" foregroundStyle={(st ? T.accent : T.muted) as any} lineLimit={1}>{streakText}</Text>
    </VStack>, refresh)
    return
  }

  if (family === "systemLarge") {
    const monthKey = ymd(new Date()).slice(0, 7)
    const month = [...done].filter(d => d.startsWith(monthKey)).length
    const Stat = ({ value, label }: { value: string; label: string }) => <VStack alignment="leading" spacing={1} padding={8} widgetBackground={{ style: T.card as any, shape: { type: "rect", cornerRadius: 12 } as any }} frame={{ maxWidth: "infinity", alignment: "leading" } as any}>
      <Text font={22} fontWeight="heavy" foregroundStyle={T.text as any}>{value}</Text>
      <Text font={10} foregroundStyle={T.muted as any} lineLimit={1}>{label}</Text>
    </VStack>
    Widget.present(<VStack alignment="leading" spacing={10} padding={14} widgetBackground={bg} widgetURL={APP_URL} frame={{ ...full, alignment: "top" }}>
      <HStack>
        <Text font={17} fontWeight="heavy" foregroundStyle={T.text as any}>GENO'S GYM</Text>
        <Spacer />
        <Text font={11} fontWeight="semibold" foregroundStyle={(st ? T.accent : T.muted) as any}>{streakText}</Text>
      </HStack>
      <HStack><Spacer /><WeekRow days={days} size={32} gap={9} letters={true} /><Spacer /></HStack>
      <HStack spacing={8}>
        <Stat value={`${count}/${goal}`} label="This week" />
        <Stat value={String(st)} label="Weeks in a row" />
        <Stat value={String(month)} label="This month" />
      </HStack>
      <Label text="Today" />
      <TodayCard data={data} done={done} compact={false} />
      {data.last ? <VStack alignment="leading" spacing={2}>
        <Label text="Last workout" color={T.muted} />
        <Text font={13} fontWeight="semibold" foregroundStyle={T.text as any} lineLimit={1}>{`${data.last.name} · ${agoText(data.last.date)}`}</Text>
        {data.last.summary ? <Text font={11} foregroundStyle={T.muted as any} lineLimit={1}>{data.last.summary}</Text> : null}
      </VStack> : null}
      {(data.prs || []).length ? <VStack alignment="leading" spacing={2}>
        <Label text="Recent PRs" color={T.muted} />
        {(data.prs || []).slice(0, 2).map(p => <HStack>
          <Text font={12} foregroundStyle={T.text as any} lineLimit={1}>{p.name}</Text>
          <Spacer />
          <Text font={12} fontWeight="bold" foregroundStyle={T.accent as any} lineLimit={1}>{p.text}</Text>
        </HStack>)}
      </VStack> : null}
      <Spacer />
    </VStack>, refresh)
    return
  }

  // Medium: the week on the left, today on the right.
  Widget.present(<HStack spacing={12} padding={14} widgetBackground={bg} widgetURL={APP_URL} frame={full}>
    <VStack alignment="leading" spacing={8}>
      <HStack alignment="lastTextBaseline" spacing={4}>
        <Text font={28} fontWeight="heavy" foregroundStyle={T.text as any}>{`${count}/${goal}`}</Text>
        <Text font={11} fontWeight="semibold" foregroundStyle={T.muted as any}>this week</Text>
      </HStack>
      <WeekRow days={days} size={18} gap={4} letters={true} />
      <Text font={11} fontWeight="semibold" foregroundStyle={(st ? T.accent : T.muted) as any} lineLimit={1}>{streakText}</Text>
    </VStack>
    <VStack alignment="leading" spacing={5}>
      <Label text="Today" />
      <TodayCard data={data} done={done} compact={true} />
    </VStack>
  </HStack>, refresh)
}

// Only draw when running on the Home Screen. (Running this file directly in
// the app does nothing; run index.tsx instead.)
if (Script.env === "widget") main()
