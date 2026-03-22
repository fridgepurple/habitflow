import { AlertCircle } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'

export function QueryErrorAlert() {
  return (
    <Alert variant="destructive" className="border-2 border-destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>
        Failed to load data. Please refresh.
      </AlertDescription>
    </Alert>
  )
}
