import { useQuery } from '@tanstack/react-query'
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import {
  CheckCircle2,
  Flame,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { QueryErrorAlert } from '@/components/QueryErrorAlert'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  calculateMonthlyCompletion,
  calculateStreak,
  fetchAllLogs,
  fetchHabitLogs,
  fetchHabits,
} from '@/lib/habitQueries'
import { usePageTitle } from '@/lib/usePageTitle'
import { addDaysToYmd, cn, formatDate, today } from '@/lib/utils'
import type { Habit, HabitLog } from '@/types'

function buildYearWeekGrid(year: number): Date[][] {
  const jan1 = new Date(year, 0, 1)
  const dec31 = new Date(year, 11, 31)
  const start = startOfWeek(jan1, { weekStartsOn: 1 })
  const end = endOfWeek(dec31, { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })
  const weeks: Date[][] = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }
  return weeks
}

function dayCompletion(
  ymd: string,
  habits: Habit[],
  logs: HabitLog[],
): { done: number; total: number; rate: number } {
  const total = habits.length
  if (total === 0) return { done: 0, total: 0, rate: 0 }
  const done = habits.filter((h) =>
    logs.some(
      (l) => l.habit_id === h.id && l.date === ymd && l.completed,
    ),
  ).length
  return { done, total, rate: (done / total) * 100 }
}

function heatmapCellClass(rate: number, done: number): string {
  if (done === 0 || rate === 0) return 'bg-muted'
  if (rate <= 25) return 'bg-green-100 dark:bg-green-950'
  if (rate <= 50) return 'bg-green-300 dark:bg-green-700'
  if (rate <= 75) return 'bg-green-500 dark:bg-green-500'
  return 'bg-green-700 dark:bg-green-300'
}

function monthLabelForWeek(week: Date[], year: number): string {
  for (const d of week) {
    if (d.getFullYear() === year && d.getDate() === 1) {
      return format(d, 'MMM')
    }
  }
  return ''
}

export default function YearView() {
  usePageTitle('Year')
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [habitFilter, setHabitFilter] = useState<string>('all')

  const yearStartYmd = `${selectedYear}-01-01`
  const yearEndYmd = `${selectedYear}-12-31`

  const monthStartNow = formatDate(startOfMonth(now))
  const monthEndNow = formatDate(endOfMonth(now))

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: fetchHabits,
  })

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  )

  const yearLogsQuery = useQuery({
    queryKey: ['habitLogs', 'year', selectedYear],
    queryFn: () => fetchHabitLogs(yearStartYmd, yearEndYmd),
    enabled: habits.length > 0,
  })

  const yearLogs = useMemo(
    () => yearLogsQuery.data ?? [],
    [yearLogsQuery.data],
  )

  const monthLogsNowQuery = useQuery({
    queryKey: ['habitLogs', 'yearview-current-month'],
    queryFn: () => fetchHabitLogs(monthStartNow, monthEndNow),
    enabled: habits.length > 0,
  })

  const monthLogsNow = useMemo(
    () => monthLogsNowQuery.data ?? [],
    [monthLogsNowQuery.data],
  )

  const streakLogsQuery = useQuery({
    queryKey: ['habitLogs', 'yearview-streak'],
    queryFn: () => {
      const end = today()
      return fetchHabitLogs(addDaysToYmd(end, -365), end)
    },
    enabled: habits.length > 0,
  })

  const streakLogs = useMemo(
    () => streakLogsQuery.data ?? [],
    [streakLogsQuery.data],
  )

  const allLogsQuery = useQuery({
    queryKey: ['habitLogs', 'all'],
    queryFn: fetchAllLogs,
    enabled: habits.length > 0,
  })

  const allLogs = useMemo(
    () => allLogsQuery.data ?? [],
    [allLogsQuery.data],
  )

  const loadError =
    habitsQuery.isError ||
    (habits.length > 0 &&
      (yearLogsQuery.isError ||
        monthLogsNowQuery.isError ||
        streakLogsQuery.isError ||
        allLogsQuery.isError))

  const weeks = useMemo(
    () => buildYearWeekGrid(selectedYear),
    [selectedYear],
  )

  const weekMonthLabels = useMemo(
    () => weeks.map((w) => monthLabelForWeek(w, selectedYear)),
    [weeks, selectedYear],
  )

  const bestStreak = useMemo(() => {
    if (habits.length === 0) return 0
    return Math.max(
      ...habits.map((h) => calculateStreak(h.id, streakLogs)),
      0,
    )
  }, [habits, streakLogs])

  const thisMonthAvg = useMemo(() => {
    if (habits.length === 0) return 0
    const pcts = habits.map((h) =>
      calculateMonthlyCompletion(h.id, currentYear, currentMonth, monthLogsNow),
    )
    return Math.round(
      pcts.reduce((a, b) => a + b, 0) / pcts.length,
    )
  }, [habits, currentYear, currentMonth, monthLogsNow])

  const topHabitThisMonth = useMemo((): Habit | null => {
    if (habits.length === 0) return null
    let best: Habit | null = null
    let bestPct = -1
    for (const h of habits) {
      const pct = calculateMonthlyCompletion(
        h.id,
        currentYear,
        currentMonth,
        monthLogsNow,
      )
      if (pct > bestPct) {
        bestPct = pct
        best = h
      }
    }
    return best
  }, [habits, currentYear, currentMonth, monthLogsNow])

  const totalCheckIns = useMemo(
    () => allLogs.filter((l) => l.completed).length,
    [allLogs],
  )

  const chartData = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const month = i + 1
      const row: Record<string, string | number> = {
        name: format(new Date(selectedYear, month - 1, 1), 'MMM'),
      }
      let sum = 0
      for (const h of habits) {
        const pct = calculateMonthlyCompletion(
          h.id,
          selectedYear,
          month,
          yearLogs,
        )
        row[`h_${h.id}`] = pct
        sum += pct
      }
      row.avg = habits.length ? Math.round(sum / habits.length) : 0
      return row
    })
  }, [habits, selectedYear, yearLogs])

  const hasYearActivity = useMemo(
    () => yearLogs.some((l) => l.completed),
    [yearLogs],
  )

  const visibleHabits =
    habitFilter === 'all'
      ? habits
      : habits.filter((h) => h.id === habitFilter)

  const showSkeleton =
    !loadError &&
    (habitsQuery.isLoading ||
      (habits.length > 0 &&
        (yearLogsQuery.isLoading ||
          monthLogsNowQuery.isLoading ||
          streakLogsQuery.isLoading ||
          allLogsQuery.isLoading)))

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-8">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedYear((y) => y - 1)}
          >
            ← {selectedYear - 1}
          </Button>
          <h1 className="text-2xl font-semibold tabular-nums text-foreground sm:text-3xl">
            {selectedYear}
          </h1>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedYear((y) => y + 1)}
          >
            {selectedYear + 1} →
          </Button>
        </div>

        {selectedYear !== currentYear ? (
          <div className="flex justify-center">
            <button
              type="button"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => setSelectedYear(currentYear)}
            >
              This year ({currentYear})
            </button>
          </div>
        ) : null}

        {loadError ? (
          <QueryErrorAlert />
        ) : showSkeleton ? (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="flex min-w-min gap-4 pb-2 sm:grid sm:min-w-0 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28 w-[220px] shrink-0 sm:w-auto" />
              ))}
            </div>
            <Skeleton className="mt-6 h-48 min-w-[520px] rounded-lg" />
          </div>
        ) : habits.length === 0 ? (
          <p className="text-center text-muted-foreground">
            No habits yet — go to{' '}
            <Link
              to="/habits"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Habits
            </Link>{' '}
            to create some.
          </p>
        ) : (
          <>
            {habits.length > 0 &&
            !yearLogsQuery.isLoading &&
            !hasYearActivity ? (
              <p className="text-center text-sm text-muted-foreground">
                No data for this year yet. Start tracking to see your progress!
              </p>
            ) : null}
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <div className="flex min-w-min gap-4 pb-2 sm:grid sm:min-w-0 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Best Streak
                  </CardTitle>
                  <Flame className="h-4 w-4 text-orange-500" aria-hidden />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold tabular-nums">
                    🔥 {bestStreak} days
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    This Month
                  </CardTitle>
                  <TrendingUp className="h-4 w-4 text-primary" aria-hidden />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold tabular-nums">{thisMonthAvg}%</p>
                  <p className="text-xs text-muted-foreground">
                    Avg completion (all habits)
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Top Habit</CardTitle>
                  <Trophy className="h-4 w-4 text-amber-500" aria-hidden />
                </CardHeader>
                <CardContent>
                  <p className="line-clamp-2 text-lg font-semibold leading-tight">
                    {topHabitThisMonth?.name ?? '—'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Check-ins
                  </CardTitle>
                  <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold tabular-nums">
                    {totalCheckIns.toLocaleString()}
                  </p>
                </CardContent>
              </Card>
              </div>
            </div>

            <section className="space-y-2" aria-label="Activity heatmap">
              <h2 className="text-lg font-semibold">Activity</h2>
              <div className="overflow-x-auto pb-2">
                <div className="inline-block min-w-0">
                  <div
                    className="mb-1 grid"
                    style={{
                      gridTemplateColumns: `repeat(${weeks.length}, 14px)`,
                      gap: '3px',
                    }}
                  >
                    {weekMonthLabels.map((label, w) => (
                      <div
                        key={w}
                        className="flex h-4 max-w-[14px] items-start justify-center overflow-visible text-[9px] font-medium leading-none text-muted-foreground"
                      >
                        {label}
                      </div>
                    ))}
                  </div>
                  <div
                    className="grid"
                    style={{
                      gridTemplateRows: 'repeat(7, 14px)',
                      gridTemplateColumns: `repeat(${weeks.length}, 14px)`,
                      gap: '3px',
                    }}
                  >
                    {Array.from({ length: 7 }, (_, row) =>
                      weeks.map((week, col) => {
                        const day = week[row]
                        if (!day) {
                          return (
                            <div
                              key={`${row}-${col}`}
                              style={{ width: 14, height: 14 }}
                            />
                          )
                        }
                        const inYear = day.getFullYear() === selectedYear
                        const ymd = formatDate(day)
                        const { done, total, rate } = dayCompletion(
                          ymd,
                          habits,
                          yearLogs,
                        )
                        const cellClass = inYear
                          ? heatmapCellClass(rate, done)
                          : 'bg-transparent'

                        if (!inYear) {
                          return (
                            <div
                              key={`${row}-${col}`}
                              className="rounded-sm opacity-0"
                              style={{ width: 14, height: 14 }}
                              aria-hidden
                            />
                          )
                        }

                        return (
                          <Tooltip key={`${row}-${col}`}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={cn(
                                  'h-[14px] w-[14px] shrink-0 rounded-sm p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                                  cellClass,
                                )}
                                aria-label={`${format(day, 'PPP')}: ${done} of ${total} habits`}
                              />
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              <p className="font-medium">{format(day, 'PPP')}</p>
                              <p className="text-muted-foreground">
                                {done}/{total} habits completed
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        )
                      }),
                    ).flat()}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 text-[11px] text-muted-foreground">
                <span>Empty</span>
                <div className="flex items-center gap-1">
                  <div
                    className="rounded-sm bg-muted"
                    style={{ width: 14, height: 14 }}
                  />
                  <div
                    className="rounded-sm bg-green-100 dark:bg-green-950"
                    style={{ width: 14, height: 14 }}
                  />
                  <div
                    className="rounded-sm bg-green-300 dark:bg-green-700"
                    style={{ width: 14, height: 14 }}
                  />
                  <div
                    className="rounded-sm bg-green-500"
                    style={{ width: 14, height: 14 }}
                  />
                  <div
                    className="rounded-sm bg-green-700 dark:bg-green-300"
                    style={{ width: 14, height: 14 }}
                  />
                </div>
                <span className="hidden sm:inline">→</span>
                <span>Low</span>
                <span>→</span>
                <span>Medium</span>
                <span>→</span>
                <span>High</span>
                <span>→</span>
                <span>Full</span>
              </div>
            </section>

            <section className="space-y-3" aria-label="Monthly trends">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-semibold">Monthly trend</h2>
                <Select value={habitFilter} onValueChange={setHabitFilter}>
                  <SelectTrigger className="w-full sm:w-[220px]">
                    <SelectValue placeholder="Filter habits" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Habits</SelectItem>
                    {habits.map((h) => (
                      <SelectItem key={h.id} value={h.id}>
                        {h.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <div className="h-[360px] min-w-[320px] w-full rounded-lg border border-border bg-card p-2 sm:p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      width={40}
                      tick={{ fontSize: 12 }}
                    />
                    <RechartsTooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null
                        const habitLines =
                          habitFilter === 'all'
                            ? payload.filter((p) => String(p.dataKey).startsWith('h_'))
                            : payload.filter(
                                (p) => p.dataKey === `h_${habitFilter}`,
                              )
                        const avgEntry = payload.find((p) => p.dataKey === 'avg')
                        return (
                          <div className="rounded-md border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
                            <p className="mb-2 font-semibold">{label}</p>
                            <ul className="max-h-48 space-y-1 overflow-y-auto">
                              {habitLines.map((e) => (
                                <li
                                  key={String(e.dataKey)}
                                  className="flex justify-between gap-6 tabular-nums"
                                >
                                  <span style={{ color: e.color }}>{e.name}</span>
                                  <span>{e.value}%</span>
                                </li>
                              ))}
                              {habitFilter === 'all' && avgEntry ? (
                                <li className="flex justify-between gap-6 border-t border-border pt-1 font-medium tabular-nums text-primary">
                                  <span>Average</span>
                                  <span>{avgEntry.value}%</span>
                                </li>
                              ) : null}
                            </ul>
                          </div>
                        )
                      }}
                    />
                    <Legend />
                    {habitFilter === 'all'
                      ? habits.map((h) => (
                          <Line
                            key={h.id}
                            type="monotone"
                            dataKey={`h_${h.id}`}
                            name={h.name}
                            stroke={h.category_color}
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            activeDot={{ r: 5 }}
                          />
                        ))
                      : visibleHabits.map((h) => (
                          <Line
                            key={h.id}
                            type="monotone"
                            dataKey={`h_${h.id}`}
                            name={h.name}
                            stroke={h.category_color}
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            activeDot={{ r: 5 }}
                          />
                        ))}
                    {habitFilter === 'all' ? (
                      <Line
                        type="monotone"
                        dataKey="avg"
                        name="Average"
                        stroke="var(--chart-primary, #0d9488)"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        dot={false}
                      />
                    ) : null}
                  </LineChart>
                </ResponsiveContainer>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </TooltipProvider>
  )
}
