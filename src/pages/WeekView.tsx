import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { endOfWeek, format, startOfWeek } from 'date-fns'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { QueryErrorAlert } from '@/components/QueryErrorAlert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from '@/components/ui/toast'
import { fetchHabitLogs, fetchHabits, toggleHabitLog } from '@/lib/habitQueries'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  addDaysToYmd,
  cn,
  formatDate,
  today,
} from '@/lib/utils'
import type { Habit, HabitLog } from '@/types'

function parseYmdLocal(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function mondayOfWeekContaining(date: Date): string {
  return formatDate(startOfWeek(date, { weekStartsOn: 1 }))
}

function formatWeekRangeLabel(mondayYmd: string, sundayYmd: string): string {
  const mon = parseYmdLocal(mondayYmd)
  const sun = parseYmdLocal(sundayYmd)
  const left = format(mon, 'MMM d')
  const right = format(sun, 'MMM d, yyyy')
  return `${left} – ${right}`
}

function buildCompletionMap(logs: HabitLog[]): Map<string, boolean> {
  const m = new Map<string, boolean>()
  for (const log of logs) {
    m.set(`${log.habit_id}:${log.date}`, log.completed)
  }
  return m
}

export default function WeekView() {
  usePageTitle('Week')
  const queryClient = useQueryClient()
  const [weekMonday, setWeekMonday] = useState(() =>
    mondayOfWeekContaining(new Date()),
  )

  const sundayYmd = useMemo(
    () =>
      formatDate(
        endOfWeek(parseYmdLocal(weekMonday), { weekStartsOn: 1 }),
      ),
    [weekMonday],
  )

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => addDaysToYmd(weekMonday, i)),
    [weekMonday],
  )

  const isViewingCurrentWeek =
    weekMonday === mondayOfWeekContaining(new Date())
  const todayYmd = today()

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: fetchHabits,
  })

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  )

  const logsQuery = useQuery({
    queryKey: ['habitLogs', 'week', weekMonday],
    queryFn: () => fetchHabitLogs(weekMonday, sundayYmd),
    enabled: habits.length > 0,
  })

  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const loadError =
    habitsQuery.isError || (habits.length > 0 && logsQuery.isError)

  const completionMap = useMemo(() => buildCompletionMap(logs), [logs])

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
      void queryClient.invalidateQueries({ queryKey: ['habitLogs', 'week'] })
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  const overallPct = useMemo(() => {
    const total = habits.length * 7
    if (total === 0) return 0
    let done = 0
    for (const h of habits) {
      for (const d of weekDays) {
        if (completionMap.get(`${h.id}:${d}`) === true) done++
      }
    }
    return Math.round((done / total) * 100)
  }, [habits, weekDays, completionMap])

  const showSkeleton =
    !loadError &&
    (habitsQuery.isLoading || (habits.length > 0 && logsQuery.isLoading))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWeekMonday((m) => addDaysToYmd(m, -7))}
          >
            ← Prev
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWeekMonday((m) => addDaysToYmd(m, 7))}
          >
            Next →
          </Button>
        </div>
        <h1 className="text-center text-lg font-semibold text-foreground sm:flex-1 sm:text-xl">
          {formatWeekRangeLabel(weekMonday, sundayYmd)}
        </h1>
        {!isViewingCurrentWeek ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mx-auto sm:mx-0"
            onClick={() =>
              setWeekMonday(mondayOfWeekContaining(new Date()))
            }
          >
            This Week
          </Button>
        ) : null}
      </div>

      {loadError ? (
        <QueryErrorAlert />
      ) : showSkeleton ? (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-block min-w-[min(100%,920px)] w-full pb-2">
            <div
              className="grid gap-1 rounded-lg border border-border bg-card/50 p-2"
              style={{
                gridTemplateColumns:
                  'minmax(140px,11rem) repeat(7, minmax(3.25rem, 1fr)) minmax(5.5rem, 6.5rem)',
              }}
            >
              {Array.from({ length: 54 }, (_, i) => (
                <Skeleton
                  key={i}
                  className={i < 9 ? 'h-9' : 'h-11'}
                />
              ))}
            </div>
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
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="inline-block min-w-[min(100%,920px)] w-full align-middle">
              <div
                className="grid gap-0 rounded-lg border border-border bg-card text-sm shadow-sm"
                style={{
                  gridTemplateColumns:
                    'minmax(140px,11rem) repeat(7, minmax(3.25rem, 1fr)) minmax(5.5rem, 6.5rem)',
                }}
              >
                {/* Header row */}
                <div className="sticky left-0 z-20 flex items-end border-b border-r border-border bg-card px-2 py-2 sm:px-3">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Habit
                  </span>
                </div>
                {weekDays.map((dayYmd) => {
                  const d = parseYmdLocal(dayYmd)
                  const isTodayCol = dayYmd === todayYmd
                  return (
                    <div
                      key={dayYmd}
                      className={cn(
                        'flex flex-col items-center justify-center border-b border-r border-border px-1 py-2 text-center',
                        isTodayCol &&
                          'bg-primary/15 text-primary dark:bg-primary/20',
                      )}
                    >
                      <span className="text-xs font-semibold">
                        {format(d, 'EEE')}
                      </span>
                      <span
                        className={cn(
                          'text-[11px] tabular-nums text-muted-foreground',
                          isTodayCol && 'font-medium text-primary',
                        )}
                      >
                        {format(d, 'd')}
                      </span>
                    </div>
                  )
                })}
                <div className="flex items-end justify-center border-b border-border bg-muted/30 px-1 py-2 text-center">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Week %
                  </span>
                </div>

                {/* Habit rows */}
                {habits.map((habit: Habit) => {
                  let weekDone = 0
                  for (const d of weekDays) {
                    if (completionMap.get(`${habit.id}:${d}`) === true) {
                      weekDone++
                    }
                  }
                  const weekPct = Math.round((weekDone / 7) * 100)

                  return (
                    <div key={habit.id} className="contents">
                      <div
                        className="sticky left-0 z-10 flex flex-col justify-center gap-1 border-b border-r border-l-4 border-border bg-card px-2 py-2 sm:px-3"
                        style={{
                          borderLeftColor: habit.category_color,
                        }}
                      >
                        <span className="font-semibold leading-tight text-foreground">
                          {habit.name}
                        </span>
                        {habit.category ? (
                          <Badge variant="secondary" className="w-fit text-xs">
                            {habit.category}
                          </Badge>
                        ) : null}
                      </div>
                      {weekDays.map((dayYmd) => {
                        const done =
                          completionMap.get(`${habit.id}:${dayYmd}`) === true
                        const isFuture = dayYmd > todayYmd
                        return (
                          <div
                            key={dayYmd}
                            className={cn(
                              'flex items-center justify-center border-b border-r border-border py-2',
                              dayYmd === todayYmd && 'bg-primary/10',
                              isFuture && 'bg-muted/20',
                            )}
                          >
                            <Checkbox
                              checked={done}
                              disabled={isFuture || toggleMutation.isPending}
                              className={cn(isFuture && 'opacity-40')}
                              aria-label={`${habit.name} on ${dayYmd}`}
                              onCheckedChange={(v) => {
                                if (isFuture) return
                                toggleMutation.mutate({
                                  habitId: habit.id,
                                  date: dayYmd,
                                  completed: v === true,
                                })
                              }}
                            />
                          </div>
                        )
                      })}
                      <div className="flex flex-col justify-center gap-1 border-b border-border bg-muted/10 px-2 py-2">
                        <span className="text-center text-xs font-medium tabular-nums text-foreground">
                          {weekDone}/7
                        </span>
                        <Progress value={weekPct} className="h-1.5" />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <Card className="border-border bg-muted/30 shadow-sm transition-shadow duration-200 hover:shadow-md">
            <CardContent className="py-4 text-center text-sm text-foreground">
              You completed{' '}
              <span className="font-semibold tabular-nums">{overallPct}%</span>{' '}
              of all habits this week
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
