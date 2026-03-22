import { supabase } from '@/lib/supabase'
import { formatDate, today } from '@/lib/utils'
import type { Habit, HabitLog, HabitNote } from '@/types'

function throwIfError<T>(error: unknown, data: T): T {
  if (error) throw error
  return data
}

function requireRow<T>(row: T | null | undefined): T {
  if (row == null) throw new Error('No row returned')
  return row
}

function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  if (!y || !m || !d) return new Date(NaN)
  return new Date(y, m - 1, d)
}

function addDaysYmd(ymd: string, deltaDays: number): string {
  const d = parseLocalDate(ymd)
  if (Number.isNaN(d.getTime())) return ymd
  d.setDate(d.getDate() + deltaDays)
  return formatDate(d)
}

function daysInCalendarMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

// --- HABITS ---

export async function fetchHabits(): Promise<Habit[]> {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .is('archived_at', null)
    .order('created_at', { ascending: true })

  return throwIfError(error, data) ?? []
}

export async function createHabit(data: {
  name: string
  description?: string
  category?: string
  category_color?: string
  reminder_enabled?: boolean
  reminder_time?: string
}): Promise<Habit> {
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const user = userData.user
  if (!user) throw new Error('Not authenticated')

  const row = {
    user_id: user.id,
    name: data.name,
    description: data.description ?? null,
    category: data.category ?? null,
    category_color: data.category_color ?? '#64748b',
    reminder_enabled: data.reminder_enabled ?? false,
    reminder_time: data.reminder_time ?? null,
    archived_at: null as string | null,
  }

  const { data: created, error } = await supabase
    .from('habits')
    .insert(row)
    .select()
    .single()

  return requireRow(throwIfError(error, created))
}

export async function updateHabit(
  id: string,
  updates: Partial<Habit>,
): Promise<Habit> {
  const rest = Object.fromEntries(
    Object.entries(updates).filter(
      ([key, v]) => key !== 'id' && v !== undefined,
    ),
  ) as Partial<Habit>

  const { data, error } = await supabase
    .from('habits')
    .update(rest)
    .eq('id', id)
    .select()
    .single()

  return requireRow(throwIfError(error, data))
}

export async function archiveHabit(id: string): Promise<void> {
  const { error } = await supabase
    .from('habits')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw error
}

export async function deleteHabit(id: string): Promise<void> {
  const { error } = await supabase.from('habits').delete().eq('id', id)
  if (error) throw error
}

// --- HABIT LOGS ---

export async function fetchHabitLogs(
  startDate: string,
  endDate: string,
): Promise<HabitLog[]> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: true })

  return throwIfError(error, data) ?? []
}

export async function fetchAllLogs(): Promise<HabitLog[]> {
  const { data, error } = await supabase
    .from('habit_logs')
    .select('*')
    .order('date', { ascending: true })

  return throwIfError(error, data) ?? []
}

export async function toggleHabitLog(
  habitId: string,
  date: string,
  completed: boolean,
): Promise<void> {
  const { error } = await supabase.from('habit_logs').upsert(
    { habit_id: habitId, date, completed },
    { onConflict: 'habit_id,date' },
  )

  if (error) throw error
}

// --- HABIT NOTES ---

export async function fetchNote(
  habitId: string,
  date: string,
): Promise<HabitNote | null> {
  const { data, error } = await supabase
    .from('habit_notes')
    .select('*')
    .eq('habit_id', habitId)
    .eq('date', date)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function upsertNote(
  habitId: string,
  date: string,
  note: string,
): Promise<void> {
  const { error } = await supabase.from('habit_notes').upsert(
    { habit_id: habitId, date, note },
    { onConflict: 'habit_id,date' },
  )

  if (error) throw error
}

export async function deleteNote(
  habitId: string,
  date: string,
): Promise<void> {
  const { error } = await supabase
    .from('habit_notes')
    .delete()
    .eq('habit_id', habitId)
    .eq('date', date)

  if (error) throw error
}

// --- CALCULATIONS ---

export function calculateStreak(habitId: string, logs: HabitLog[]): number {
  const completedDates = new Set(
    logs
      .filter((l) => l.habit_id === habitId && l.completed)
      .map((l) => l.date),
  )

  if (completedDates.size === 0) return 0

  const todayStr = today()
  const yesterdayStr = addDaysYmd(todayStr, -1)

  let anchor: string | null = null
  if (completedDates.has(todayStr)) anchor = todayStr
  else if (completedDates.has(yesterdayStr)) anchor = yesterdayStr
  else return 0

  let count = 0
  let cursor = anchor
  while (completedDates.has(cursor)) {
    count++
    cursor = addDaysYmd(cursor, -1)
  }

  return count
}

export function calculateLongestStreak(
  habitId: string,
  logs: HabitLog[],
): number {
  const dates = [
    ...new Set(
      logs
        .filter((l) => l.habit_id === habitId && l.completed)
        .map((l) => l.date),
    ),
  ].sort((a, b) => a.localeCompare(b))

  if (dates.length === 0) return 0

  let longest = 1
  let current = 1

  for (let i = 1; i < dates.length; i++) {
    const prev = parseLocalDate(dates[i - 1]!)
    const cur = parseLocalDate(dates[i]!)
    const diffMs = cur.getTime() - prev.getTime()
    const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000))

    if (diffDays === 1) current++
    else current = 1

    longest = Math.max(longest, current)
  }

  return longest
}

/** `month` is calendar month 1–12. */
export function calculateMonthlyCompletion(
  habitId: string,
  year: number,
  month: number,
  logs: HabitLog[],
): number {
  const totalDays = daysInCalendarMonth(year, month)
  if (totalDays === 0) return 0

  const completedInMonth = logs.filter((l) => {
    if (l.habit_id !== habitId || !l.completed) return false
    const [y, m] = l.date.split('-').map(Number)
    return y === year && m === month
  }).length

  const pct = (completedInMonth / totalDays) * 100
  return Math.round(pct)
}
