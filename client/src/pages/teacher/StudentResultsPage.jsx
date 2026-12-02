import { useLocation } from 'react-router-dom'
import { PageHeader } from '../../components/ui'
import TestResultsAnalyticsView from '../../components/tests/TestResultsAnalyticsView'

export default function StudentResultsPage() {
  const loc = useLocation()
  const params = new URLSearchParams(loc.search)
  const initTestId = params.get('testId') || ''

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Student Results"
        description="Analyze batch performance, publish/hide scores, and click any student to inspect right vs. wrong answers."
        breadcrumbs={[{ label: 'Teacher', to: '/teacher' }, { label: 'Student Results' }]}
      />

      <TestResultsAnalyticsView initialTestId={initTestId} />
    </div>
  )
}
