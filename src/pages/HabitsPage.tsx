import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ClipboardList,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useCallback, useMemo, useState, type FormEvent } from 'react'

import { QueryErrorAlert } from '@/components/QueryErrorAlert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  archiveHabit,
  createHabit,
  deleteHabit,
  fetchAllLogs,
  fetchHabits,
  updateHabit,
} from '@/lib/habitQueries'
import { formatDate } from '@/lib/utils'
import type { Habit, HabitLog } from '@/types'

const CATEGORY_PRESETS = [
  'Health',
  'Fitness',
  'Learning',
  'Work',
  'Personal',
  'Mindfulness',
] as const

const COLOR_SWATCHES = [
  { name: 'indigo', hex: '#6366f1' },
  { name: 'emerald', hex: '#10b981' },
  { name: 'amber', hex: '#f59e0b' },
  { name: 'rose', hex: '#f43f5e' },
  { name: 'violet', hex: '#8b5cf6' },
  { name: 'sky', hex: '#0ea5e9' },
] as const

function addDaysToYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + delta)
  return formatDate(dt)
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function buildExportCsv(habits: Habit[], logs: HabitLog[]): string {
  const habitIds = new Set(habits.map((h) => h.id))
  const relevant = logs.filter((l) => habitIds.has(l.habit_id))

  const byDate = new Map<string, Map<string, boolean>>()
  for (const log of relevant) {
    let row = byDate.get(log.date)
    if (!row) {
      row = new Map()
      byDate.set(log.date, row)
    }
    row.set(log.habit_id, log.completed)
  }

  const dates: string[] =
    relevant.length === 0
      ? []
      : (() => {
          const sorted = [...new Set(relevant.map((l) => l.date))].sort()
          const min = sorted[0]!
          const max = sorted[sorted.length - 1]!
          const out: string[] = []
          let cur = min
          while (cur <= max) {
            out.push(cur)
            cur = addDaysToYmd(cur, 1)
          }
          return out
        })()

  const header = ['Date', ...habits.map((h) => escapeCsvCell(h.name))].join(',')
  const body = dates.map((date) => {
    const row = byDate.get(date)
    const cells = habits.map((h) => (row?.get(h.id) === true ? '1' : '0'))
    return [date, ...cells].join(',')
  })

  return [header, ...body].join('\n')
}

function formatTime12h(time: string): string {
  const [hStr, mStr] = time.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return time
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${period}`
}

type HabitFormState = {
  name: string
  description: string
  category: string
  category_color: string
  reminder_enabled: boolean
  reminder_time: string
}

const defaultForm = (): HabitFormState => ({
  name: '',
  description: '',
  category: '',
  category_color: COLOR_SWATCHES[0]!.hex,
  reminder_enabled: false,
  reminder_time: '09:00',
})

export default function HabitsPage() {
  usePageTitle('Habits')
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [form, setForm] = useState<HabitFormState>(defaultForm)

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: fetchHabits,
  })

  const habits = useMemo(
    () => habitsQuery.data ?? [],
    [habitsQuery.data],
  )
  const loadError = habitsQuery.isError

  const openCreate = () => {
    setEditingHabit(null)
    setForm(defaultForm())
    setDialogOpen(true)
  }

  const openEdit = (habit: Habit) => {
    setEditingHabit(habit)
    setForm({
      name: habit.name,
      description: habit.description ?? '',
      category: habit.category ?? '',
      category_color: habit.category_color,
      reminder_enabled: habit.reminder_enabled,
      reminder_time: habit.reminder_time?.slice(0, 5) ?? '09:00',
    })
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: HabitFormState) => {
      const name = payload.name.trim()
      const descTrim = payload.description.trim()
      const catTrim = payload.category.trim()
      const reminderTime = payload.reminder_enabled
        ? payload.reminder_time || null
        : null

      if (editingHabit) {
        return updateHabit(editingHabit.id, {
          name,
          description: descTrim === '' ? null : descTrim,
          category: catTrim === '' ? null : catTrim,
          category_color: payload.category_color,
          reminder_enabled: payload.reminder_enabled,
          reminder_time: reminderTime,
        })
      }

      return createHabit({
        name,
        description: descTrim || undefined,
        category: catTrim || undefined,
        category_color: payload.category_color,
        reminder_enabled: payload.reminder_enabled,
        reminder_time: reminderTime ?? undefined,
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] })
      toast.success('Habit saved! ✅')
      setDialogOpen(false)
      setEditingHabit(null)
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  const archiveMutation = useMutation({
    mutationFn: archiveHabit,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] })
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteHabit,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['habits'] })
    },
    onError: () => {
      toast.error('Something went wrong. Please try again.')
    },
  })

  const handleExportCsv = useCallback(async () => {
    try {
      const [habitList, logs] = await Promise.all([
        fetchHabits(),
        fetchAllLogs(),
      ])
      const csv = buildExportCsv(habitList, logs)
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'habits-export.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Exported successfully! 📊')
    } catch {
      toast.error('Something went wrong. Please try again.')
    }
  }, [])

  function handleDelete(habit: Habit) {
    if (
      !window.confirm(
        `Delete “${habit.name}”? This removes all logs and notes for this habit.`,
      )
    ) {
      return
    }
    deleteMutation.mutate(habit.id)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) {
      toast.error('Name is required')
      return
    }
    saveMutation.mutate(form)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          My Habits
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleExportCsv()}
          >
            Export CSV
          </Button>
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            + New Habit
          </Button>
        </div>
      </div>

      {loadError ? (
        <QueryErrorAlert />
      ) : habitsQuery.isLoading ? (
        <ul className="space-y-4">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Card className="overflow-hidden">
                <CardHeader className="space-y-3 pb-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-1 flex-col gap-2">
                      <Skeleton className="h-6 w-48 max-w-full" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <div className="flex gap-1">
                      <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                      <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                      <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                    </div>
                  </div>
                  <Skeleton className="h-12 w-full max-w-md" />
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      ) : habits.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-8 rounded-2xl border border-dashed border-border/80 bg-gradient-to-b from-muted/40 to-muted/10 px-6 py-16 text-center">
          <div className="relative">
            <div
              className="absolute -right-2 -top-2 h-16 w-16 rounded-full bg-primary/10"
              aria-hidden
            />
            <div
              className="absolute -bottom-1 -left-3 h-10 w-10 rounded-full bg-primary/5"
              aria-hidden
            />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
              <ClipboardList
                className="h-12 w-12 text-muted-foreground"
                aria-hidden
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-lg font-medium text-foreground">
              No habits yet
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Create a habit to start tracking progress on your dashboard and
              calendar views.
            </p>
          </div>
          <Button
            type="button"
            size="icon"
            className="h-14 w-14 rounded-full shadow-md"
            onClick={openCreate}
            aria-label="Create your first habit"
          >
            <Plus className="h-7 w-7" aria-hidden />
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-1 lg:grid-cols-2">
          {habits.map((habit) => (
            <li key={habit.id}>
              <Card
                className="overflow-hidden border-l-4 shadow-sm"
                style={{ borderLeftColor: habit.category_color }}
              >
                <CardHeader className="space-y-2 pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-lg leading-tight">
                        {habit.name}
                      </CardTitle>
                      {habit.category ? (
                        <Badge variant="secondary">{habit.category}</Badge>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${habit.name}`}
                        onClick={() => openEdit(habit)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Archive ${habit.name}`}
                        onClick={() => archiveMutation.mutate(habit.id)}
                        disabled={archiveMutation.isPending}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={`Delete ${habit.name}`}
                        onClick={() => handleDelete(habit)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {habit.description ? (
                    <CardDescription className="text-sm leading-relaxed">
                      {habit.description}
                    </CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent className="pt-0">
                  {habit.reminder_enabled && habit.reminder_time ? (
                    <p className="text-sm text-muted-foreground">
                      ⏰ {formatTime12h(habit.reminder_time.slice(0, 5))}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingHabit(null)
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingHabit ? 'Edit habit' : 'New habit'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="habit-name">Name</Label>
              <Input
                id="habit-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. Morning run"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="habit-description">Description</Label>
              <Textarea
                id="habit-description"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Optional details"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="habit-category">Category</Label>
              <Input
                id="habit-category"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
                placeholder="Type or pick below"
              />
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_PRESETS.map((c) => (
                  <Button
                    key={c}
                    type="button"
                    variant={form.category === c ? 'secondary' : 'outline'}
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setForm((f) => ({ ...f, category: c }))}
                  >
                    {c}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium leading-none">
                Category color
              </span>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map(({ name, hex }) => (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    className="h-9 w-9 rounded-full border-2 border-transparent shadow-sm ring-offset-2 ring-offset-background transition-[box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{
                      backgroundColor: hex,
                      boxShadow:
                        form.category_color === hex
                          ? '0 0 0 2px hsl(var(--background)), 0 0 0 4px hsl(var(--ring))'
                          : undefined,
                    }}
                    onClick={() =>
                      setForm((f) => ({ ...f, category_color: hex }))
                    }
                    aria-label={`Color ${name}`}
                    aria-pressed={form.category_color === hex}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="habit-reminder">Enable reminder</Label>
                <p className="text-xs text-muted-foreground">
                  Optional daily nudge
                </p>
              </div>
              <Switch
                id="habit-reminder"
                checked={form.reminder_enabled}
                onCheckedChange={(checked) =>
                  setForm((f) => ({ ...f, reminder_enabled: checked }))
                }
              />
            </div>
            {form.reminder_enabled ? (
              <div className="space-y-2">
                <Label htmlFor="habit-reminder-time">Reminder time</Label>
                <Input
                  id="habit-reminder-time"
                  type="time"
                  value={form.reminder_time}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, reminder_time: e.target.value }))
                  }
                />
              </div>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
