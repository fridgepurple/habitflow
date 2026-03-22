import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { QueryErrorAlert } from '@/components/QueryErrorAlert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  calculateStreak,
  deleteNote,
  fetchHabitLogs,
  fetchHabits,
  fetchNote,
  toggleHabitLog,
  upsertNote,
} from '@/lib/habitQueries'
import { addDaysToYmd, cn, today } from '@/lib/utils'
import type { Habit, HabitNote } from '@/types'

function parseYmdLocal(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function formatHeaderLabel(ymd: string): string {
  const t = today()
  const yest = addDaysToYmd(t, -1)
  const pretty = format(parseYmdLocal(ymd), 'MMMM d')
  if (ymd === t) return `Today, ${pretty}`
  if (ymd === yest) return `Yesterday, ${pretty}`
  return format(parseYmdLocal(ymd), 'EEE, MMMM d')
}

function motivationMessage(pct: number): string {
  if (pct === 0) return "Let's get started! 💪"
  if (pct < 50) return 'Good progress!'
  if (pct < 100) return 'Almost there! 🔥'
  return 'Perfect day! 🏆'
}

function StreakBadge({ streak }: { streak: number }) {
  const prev = useRef<number | null>(null)
  const [pop, setPop] = useState(false)

  useEffect(() => {
    if (prev.current === null) {
      prev.current = streak
      return
    }
    const milestones = [7, 30, 100]
    if (milestones.includes(streak) && streak > prev.current) {
      const t0 = window.setTimeout(() => setPop(true), 0)
      const t1 = window.setTimeout(() => setPop(false), 600)
      prev.current = streak
      return () => {
        window.clearTimeout(t0)
        window.clearTimeout(t1)
      }
    }
    prev.current = streak
  }, [streak])

  if (streak >= 30) {
    return (
      <Badge
        className={cn(
          'border-0 bg-amber-500/20 text-amber-900 dark:text-amber-200',
          pop && 'animate-streak-pop',
        )}
      >
        🏆 {streak}
      </Badge>
    )
  }
  if (streak >= 1) {
    return (
      <Badge
        className={cn(
          'border-0 bg-orange-500/20 text-orange-900 dark:text-orange-200',
          pop && 'animate-streak-pop',
        )}
      >
        🔥 {streak}
      </Badge>
    )
  }
  return null
}

export default function Dashboard() {
  usePageTitle('Today')
  const queryClient = useQueryClient()
  const [selectedDate, setSelectedDate] = useState(() => today())
  const [noteHabit, setNoteHabit] = useState<Habit | null>(null)
  const [noteDraft, setNoteDraft] = useState('')

  const logEnd = today()
  const logStart = useMemo(() => addDaysToYmd(logEnd, -365), [logEnd])

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: fetchHabits,
  })

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  )

  const logsQuery = useQuery({
    queryKey: ['habitLogs', 'dashboard', logStart, logEnd],
    queryFn: () => fetchHabitLogs(logStart, logEnd),
    enabled: habits.length > 0,
  })

  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const habitIdsKey = useMemo(
    () => [...habits.map((h) => h.id)].sort().join(','),
    [habits],
  )

  const notesQuery = useQuery({
    queryKey: ['habitNotes', selectedDate, habitIdsKey],
    queryFn: async (): Promise<Record<string, HabitNote | null>> => {
      const entries = await Promise.all(
        habits.map(
          async (h) =>
            [h.id, await fetchNote(h.id, selectedDate)] as const,
        ),
      )
      return Object.fromEntries(entries)
    },
    enabled: habits.length > 0,
  })

  const notesByHabit = useMemo(
    () => notesQuery.data ?? {},
    [notesQuery.data],
  )

  const loadError =
    habitsQuery.isError ||
    (habits.length > 0 && logsQuery.isError) ||
    (habits.length > 0 && notesQuery.isError)

  const isToday = selectedDate === today()
  const canGoNext = !isToday

  const completionByHabit = useMemo(() => {
    const map = new Map<string, boolean>()
    for (const log of logs) {
      if (log.date === selectedDate) {
        map.set(log.habit_id, log.completed)
      }
    }
    return map
  }, [logs, selectedDate])

  const completedCount = useMemo(() => {
    return habits.filter((h) => completionByHabit.get(h.id) === true).length
  }, [habits, completionByHabit])

  const totalHabits = habits.length
  const pct =
    totalHabits === 0 ? 0 : Math.round((completedCount / totalHabits) * 100)

  const toggleMutation = useMutation({
    mutationFn: ({
      habitId,
      completed,
    }: {
      habitId: string
      completed: boolean
    }) => toggleHabitLog(habitId, selectedDate, completed),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['habitLogs', 'dashboard'],
      })
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  const saveNoteMutation = useMutation({
    mutationFn: async ({
      habitId,
      text,
    }: {
      habitId: string
      text: string
    }) => {
      const trimmed = text.trim()
      if (trimmed === '') {
        await deleteNote(habitId, selectedDate)
      } else {
        await upsertNote(habitId, selectedDate, trimmed)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habitNotes'] })
      toast.success('Note saved 📝')
      setNoteHabit(null)
      setNoteDraft('')
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  function goToDate(next: string) {
    setNoteHabit(null)
    setNoteDraft('')
    setSelectedDate(next)
  }

  const showSkeleton =
    !loadError &&
    (habitsQuery.isLoading || (habits.length > 0 && logsQuery.isLoading))

  function openNoteDialog(habit: Habit) {
    setNoteHabit(habit)
    setNoteDraft(notesByHabit[habit.id]?.note ?? '')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center justify-center gap-1 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous day"
            onClick={() =>
              goToDate(addDaysToYmd(selectedDate, -1))
            }
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h1 className="min-w-0 flex-1 px-2 text-center text-lg font-semibold tracking-tight text-foreground sm:text-2xl">
            {formatHeaderLabel(selectedDate)}
          </h1>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next day"
            disabled={!canGoNext}
            onClick={() =>
              goToDate(addDaysToYmd(selectedDate, 1))
            }
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {!isToday ? (
          <Button
            type="button"
            variant="secondary"
            className="mx-auto w-full max-w-xs sm:mx-0 sm:w-auto"
            onClick={() => goToDate(today())}
          >
            Today
          </Button>
        ) : null}
      </div>

      {loadError ? (
        <QueryErrorAlert />
      ) : showSkeleton ? (
        <div className="space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-2/5 max-w-xs" />
                    <Skeleton className="h-3 w-1/3 max-w-[200px]" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : habits.length === 0 ? (
        <Card className="mx-auto max-w-md border-dashed">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <Zap className="h-12 w-12 text-primary" aria-hidden />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-foreground">
                No habits yet
              </h2>
              <p className="text-sm text-muted-foreground">
                Go to Habits to create your first one
              </p>
            </div>
            <Button asChild>
              <Link to="/habits">Go to Habits</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-border bg-card">
            <CardContent className="space-y-3 p-4 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  {completedCount} / {totalHabits} habits completed
                </p>
                <p className="text-sm text-muted-foreground">
                  {motivationMessage(pct)}
                </p>
              </div>
              <Progress value={pct} className="h-2" />
            </CardContent>
          </Card>

          <ul className="space-y-3">
            {habits.map((habit) => {
              const done = completionByHabit.get(habit.id) === true
              const streak = calculateStreak(habit.id, logs)
              const hasNote = Boolean(notesByHabit[habit.id]?.note)

              return (
                <li key={habit.id}>
                  <Card
                    className="overflow-hidden border-l-4 shadow-sm"
                    style={{ borderLeftColor: habit.category_color }}
                  >
                    <CardContent className="flex flex-wrap items-center gap-3 p-4 sm:gap-4">
                      <Checkbox
                        id={`habit-${habit.id}`}
                        checked={done}
                        onCheckedChange={(v) => {
                          const next = v === true
                          toggleMutation.mutate({
                            habitId: habit.id,
                            completed: next,
                          })
                        }}
                        disabled={toggleMutation.isPending}
                        aria-label={`Mark ${habit.name} ${done ? 'incomplete' : 'complete'}`}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <label
                          htmlFor={`habit-${habit.id}`}
                          className={cn(
                            'block cursor-pointer text-base font-semibold leading-tight',
                            done && 'text-muted-foreground line-through',
                          )}
                        >
                          {habit.name}
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          {habit.category ? (
                            <Badge variant="secondary">{habit.category}</Badge>
                          ) : null}
                          <StreakBadge streak={streak} />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="relative shrink-0"
                        aria-label={`Note for ${habit.name}`}
                        onClick={() => openNoteDialog(habit)}
                      >
                        <MessageSquare className="h-4 w-4" />
                        {hasNote ? (
                          <span
                            className="absolute right-1 top-1 h-2 w-2 rounded-full bg-yellow-400 ring-2 ring-background"
                            aria-hidden
                          />
                        ) : null}
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <Dialog
        open={Boolean(noteHabit)}
        onOpenChange={(open) => {
          if (!open) {
            setNoteHabit(null)
            setNoteDraft('')
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {noteHabit ? `Note — ${noteHabit.name}` : 'Note'}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write a note for this day…"
            rows={5}
            className="resize-none"
          />
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setNoteHabit(null)
                setNoteDraft('')
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saveNoteMutation.isPending || !noteHabit}
              onClick={() => {
                if (!noteHabit) return
                saveNoteMutation.mutate({
                  habitId: noteHabit.id,
                  text: noteDraft,
                })
              }}
            >
              {saveNoteMutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
