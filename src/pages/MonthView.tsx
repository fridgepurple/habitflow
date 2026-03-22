import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  startOfMonth,
} from 'date-fns'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { QueryErrorAlert } from '@/components/QueryErrorAlert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from '@/components/ui/toast'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  calculateMonthlyCompletion,
  calculateStreak,
  fetchHabitLogs,
  fetchHabits,
  toggleHabitLog,
} from '@/lib/habitQueries'
import { addDaysToYmd, cn, formatDate, today } from '@/lib/utils'
import type { Habit } from '@/types'

function prevCalendarMonth(
  year: number,
  month: number,
): { year: number; month: number } {
  if (month === 1) return { year: year - 1, month: 12 }
  return { year, month: month - 1 }
}

function buildCompletionMap(
  logs: { habit_id: string; date: string; completed: boolean }[],
): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const log of logs) {
    m.set(`${log.habit_id}:${log.date}`, log.completed)
  }
  return m
}

export default function MonthView() {
  usePageTitle('Month')
  const queryClient = useQueryClient()
  const now = new Date()
  const [viewMonth, setViewMonth] = useState({
    y: now.getFullYear(),
    m: now.getMonth() + 1,
  })

  const { y: year, m: month } = viewMonth
  const monthAnchor = useMemo(
    () => new Date(year, month - 1, 1),
    [year, month],
  )

  const monthStartYmd = useMemo(
    () => formatDate(startOfMonth(monthAnchor)),
    [monthAnchor],
  )
  const monthEndYmd = useMemo(
    () => formatDate(endOfMonth(monthAnchor)),
    [monthAnchor],
  )

  const prevAnchor = useMemo(() => addMonths(monthAnchor, -1), [monthAnchor])
  const prevMonthStartYmd = useMemo(
    () => formatDate(startOfMonth(prevAnchor)),
    [prevAnchor],
  )
  const prevMonthEndYmd = useMemo(
    () => formatDate(endOfMonth(prevAnchor)),
    [prevAnchor],
  )

  const prevYm = useMemo(
    () => prevCalendarMonth(year, month),
    [year, month],
  )

  const daysInMonth = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfMonth(monthAnchor),
        end: endOfMonth(monthAnchor),
      }).map((d) => formatDate(d)),
    [monthAnchor],
  )

  const todayYmd = today()
  const isViewingCurrentMonth =
    year === now.getFullYear() && month === now.getMonth() + 1

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: fetchHabits,
  })

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  )

  const monthLogsQuery = useQuery({
    queryKey: ['habitLogs', 'month', year, month],
    queryFn: () => fetchHabitLogs(monthStartYmd, monthEndYmd),
    enabled: habits.length > 0,
  })

  const monthLogs = useMemo(
    () => monthLogsQuery.data ?? [],
    [monthLogsQuery.data],
  )

  const prevMonthLogsQuery = useQuery({
    queryKey: ['habitLogs', 'month-prev', year, month],
    queryFn: () => fetchHabitLogs(prevMonthStartYmd, prevMonthEndYmd),
    enabled: habits.length > 0,
  })

  const prevMonthLogs = useMemo(
    () => prevMonthLogsQuery.data ?? [],
    [prevMonthLogsQuery.data],
  )

  const streakStartYmd = useMemo(() => addDaysToYmd(todayYmd, -365), [todayYmd])

  const streakLogsQuery = useQuery({
    queryKey: ['habitLogs', 'streak'],
    queryFn: () => fetchHabitLogs(streakStartYmd, todayYmd),
    enabled: habits.length > 0,
  })

  const streakLogs = useMemo(
    () => streakLogsQuery.data ?? [],
    [streakLogsQuery.data],
  )

  const loadError =
    habitsQuery.isError ||
    (habits.length > 0 &&
      (monthLogsQuery.isError ||
        prevMonthLogsQuery.isError ||
        streakLogsQuery.isError))

  const monthMap = useMemo(() => buildCompletionMap(monthLogs), [monthLogs])

  const toggleMutation = useMutation({
    mutationFn: ({
      habitId,
      date,
      completed,
    }: {
      habitId: string
      date: string
      completed: boolean
    }) => toggleHabitLog(habitId, date, completed),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habitLogs', 'month'] })
      void queryClient.invalidateQueries({ queryKey: ['habitLogs', 'streak'] })
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  function shiftMonth(delta: number) {
    setViewMonth((prev) => {
      const d = addMonths(new Date(prev.y, prev.m - 1, 1), delta)
      return { y: d.getFullYear(), m: d.getMonth() + 1 }
    })
  }

  const showSkeleton =
    !loadError &&
    (habitsQuery.isLoading ||
      (habits.length > 0 &&
        (monthLogsQuery.isLoading ||
          prevMonthLogsQuery.isLoading ||
          streakLogsQuery.isLoading)))

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => shiftMonth(-1)}
          >
            ← Prev
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => shiftMonth(1)}
          >
            Next →
          </Button>
        </div>
        <h1 className="text-center text-xl font-semibold text-foreground sm:flex-1 sm:text-2xl">
          {format(monthAnchor, 'MMMM yyyy')}
        </h1>
        {!isViewingCurrentMonth ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mx-auto sm:mx-0"
            onClick={() => {
              const d = new Date()
              setViewMonth({ y: d.getFullYear(), m: d.getMonth() + 1 })
            }}
          >
            This Month
          </Button>
        ) : null}
      </div>

      {loadError ? (
        <QueryErrorAlert />
      ) : showSkeleton ? (
        <div className="space-y-6">
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <div className="flex min-w-min gap-4 pb-2 sm:grid sm:min-w-0 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-40 w-[280px] shrink-0 sm:w-auto" />
              ))}
            </div>
          </div>
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Skeleton className="h-64 min-w-[640px] rounded-lg" />
          </div>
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
          <section aria-label="Monthly progress" className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Progress this month
            </h2>
            <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <div className="flex min-w-min gap-4 pb-2 md:grid md:min-w-0 md:grid-cols-2 lg:grid-cols-3">
              {habits.map((habit: Habit) => {
                const pct = calculateMonthlyCompletion(
                  habit.id,
                  year,
                  month,
                  monthLogs,
                )
                const lastPct = calculateMonthlyCompletion(
                  habit.id,
                  prevYm.year,
                  prevYm.month,
                  prevMonthLogs,
                )
                const diff = pct - lastPct
                const streak = calculateStreak(habit.id, streakLogs)

                return (
                  <Card key={habit.id} className="border-border shadow-sm">
                    <CardHeader className="space-y-2 pb-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <CardTitle className="text-base leading-tight">
                          {habit.name}
                        </CardTitle>
                        {habit.category ? (
                          <Badge variant="secondary">{habit.category}</Badge>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-4xl font-bold tabular-nums tracking-tight text-foreground">
                        {pct}%
                      </div>
                      <Progress value={pct} className="h-2" />
                      <p className="text-sm text-muted-foreground">
                        {streak > 0
                          ? `🔥 ${streak} day streak`
                          : 'No active streak'}
                      </p>
                      <div className="text-sm font-medium">
                        {diff > 0 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <ArrowUp className="h-4 w-4" aria-hidden />
                            +{diff}%
                          </span>
                        ) : diff < 0 ? (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                            <ArrowDown className="h-4 w-4" aria-hidden />
                            {diff}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Same as last month
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
              </div>
            </div>
          </section>

          <section aria-label="Month grid" className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Daily grid
            </h2>
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <div
                className="inline-block min-w-full align-middle"
                style={{
                  minWidth: `${Math.max(640, 120 + daysInMonth.length * 36)}px`,
                }}
              >
                <div
                  className="grid gap-0 rounded-lg border border-border bg-card text-xs shadow-sm"
                  style={{
                    gridTemplateColumns: `minmax(7rem, 9rem) repeat(${daysInMonth.length}, minmax(2rem, 2.25rem))`,
                  }}
                >
                  <div className="sticky left-0 z-20 border-b border-r border-border bg-card px-2 py-2 font-medium text-muted-foreground">
                    Habit
                  </div>
                  {daysInMonth.map((dayYmd) => {
                    const d = new Date(
                      Number(dayYmd.slice(0, 4)),
                      Number(dayYmd.slice(5, 7)) - 1,
                      Number(dayYmd.slice(8, 10)),
                    )
                    const isTodayCol = dayYmd === todayYmd
                    return (
                      <div
                        key={dayYmd}
                        className={cn(
                          'flex items-center justify-center border-b border-r border-border py-2 font-medium tabular-nums text-muted-foreground',
                          isTodayCol && 'bg-primary/15 text-primary',
                        )}
                      >
                        {format(d, 'd')}
                      </div>
                    )
                  })}

                  {habits.map((habit: Habit) => (
                    <div key={habit.id} className="contents">
                      <div
                        className="sticky left-0 z-10 flex items-center border-b border-r border-l-4 border-border bg-card px-2 py-1.5 text-sm font-medium text-foreground"
                        style={{ borderLeftColor: habit.category_color }}
                      >
                        <span className="truncate">{habit.name}</span>
                      </div>
                      {daysInMonth.map((dayYmd) => {
                        const done =
                          monthMap.get(`${habit.id}:${dayYmd}`) === true
                        const isFuture = dayYmd > todayYmd
                        const isTodayCol = dayYmd === todayYmd
                        return (
                          <div
                            key={dayYmd}
                            className={cn(
                              'flex items-center justify-center border-b border-r border-border py-1',
                              isTodayCol && 'bg-primary/10',
                              isFuture && 'bg-muted/15',
                            )}
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={done}
                              aria-label={`${habit.name} on ${dayYmd}`}
                              disabled={
                                isFuture || toggleMutation.isPending
                              }
                              className={cn(
                                'flex h-8 w-8 items-center justify-center rounded-md transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                                isFuture && 'cursor-not-allowed opacity-40',
                              )}
                              onClick={() => {
                                if (isFuture) return
                                toggleMutation.mutate({
                                  habitId: habit.id,
                                  date: dayYmd,
                                  completed: !done,
                                })
                              }}
                            >
                              <span
                                className={cn(
                                  'h-2.5 w-2.5 shrink-0 rounded-full transition-colors duration-200',
                                  done
                                    ? 'bg-primary'
                                    : 'border border-muted-foreground/45 bg-transparent',
                                )}
                                aria-hidden
                              />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
