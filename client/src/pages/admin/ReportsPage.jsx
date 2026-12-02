import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { reportService } from '../../services'
import { PageHeader, Card, Tabs, Button, Input, Select } from '../../components/ui'
import TestResultsAnalyticsView from '../../components/tests/TestResultsAnalyticsView'
import { Download, ClipboardList, TestTube2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ReportsPage({ defaultTab = null }) {
  const location = useLocation()
  const query = new URLSearchParams(location.search)
  const queryTab = query.get('tab')
  const queryTestId = query.get('testId') || ''

  const [activeTab, setActiveTab] = useState(
    defaultTab || (queryTab === 'results' ? 'results' : 'attendance')
  )
  const [attFilters, setAttFilters] = useState(() => {
    const now = new Date()
    return {
      type: 'daily',
      date: now.toISOString().slice(0, 10),
      month: now.getMonth() + 1,
      year: now.getFullYear(),
    }
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab)
    else if (queryTab === 'results' || queryTab === 'attendance') setActiveTab(queryTab)
  }, [defaultTab, queryTab])

  const handleExportExcel = async () => {
    setLoading(true)
    try {
      const r = await reportService.exportAttendanceExcel(attFilters)
      const url = URL.createObjectURL(
        new Blob([r.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      )
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance-report-${attFilters.type}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Attendance Excel downloaded!')
    } catch {
      toast.error('Export failed')
    } finally {
      setLoading(false)
    }
  }

  const handleExportResultsCSV = async (selectedTestId = '') => {
    setLoading(true)
    try {
      const r = await reportService.exportResultsCSV(selectedTestId ? { testId: selectedTestId } : {})
      const url = URL.createObjectURL(new Blob([r.data], { type: 'text/csv' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'test-results-report.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Results CSV downloaded!')
    } catch {
      toast.error('Export failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={activeTab === 'results' ? 'Test Results & Academic Reports' : 'Academic Reports & Exports'}
        description="Analyze MCQ test performance, inspect student answer sheets, and export formatted academic reports."
        breadcrumbs={[
          { label: 'Admin', to: '/admin' },
          { label: activeTab === 'results' ? 'Test Results' : 'Academic Reports' },
        ]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'attendance', label: 'Attendance Reports', icon: ClipboardList },
          { id: 'results', label: 'Test Result Reports', icon: TestTube2 },
        ]}
      />

      {activeTab === 'attendance' ? (
        <Card
          title="Attendance Excel Export"
          subtitle="Choose report granularity and date range before exporting (.xlsx)"
          className="max-w-3xl"
        >
          <div className="grid sm:grid-cols-3 gap-4 mb-5">
            <Select
              label="Report Type"
              value={attFilters.type}
              onChange={(e) => setAttFilters((f) => ({ ...f, type: e.target.value }))}
            >
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
              <option value="student">Student-wise</option>
              <option value="batch">Batch-wise</option>
            </Select>

            {attFilters.type === 'daily' && (
              <Input
                label="Date"
                type="date"
                value={attFilters.date}
                onChange={(e) => setAttFilters((f) => ({ ...f, date: e.target.value }))}
              />
            )}

            {(attFilters.type === 'monthly' || attFilters.type === 'batch') && (
              <>
                <Select
                  label="Month"
                  value={attFilters.month}
                  onChange={(e) => setAttFilters((f) => ({ ...f, month: Number(e.target.value) }))}
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {new Date(2024, m - 1).toLocaleString('en-IN', { month: 'long' })}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Year"
                  type="number"
                  value={attFilters.year}
                  onChange={(e) => setAttFilters((f) => ({ ...f, year: Number(e.target.value) }))}
                />
              </>
            )}
          </div>

          <Button variant="primary" leftIcon={Download} loading={loading} onClick={handleExportExcel}>
            Export to Excel (.xlsx)
          </Button>
        </Card>
      ) : (
        <TestResultsAnalyticsView
          initialTestId={queryTestId}
          showCsvExport
          onExportCsv={handleExportResultsCSV}
          exporting={loading}
        />
      )}
    </div>
  )
}
