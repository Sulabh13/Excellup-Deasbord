import { useState } from 'react'
import { reportService } from '../../services'
import { PageHeader, Card, Tabs, Button, Input, Select } from '../../components/ui'
import { Download, ClipboardList, TestTube2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('attendance')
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

  const handleExportResultsCSV = async () => {
    setLoading(true)
    try {
      const r = await reportService.exportResultsCSV({})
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
        title="Academic Reports & Exports"
        description="Download formatted attendance workbooks and MCQ assessment result CSVs."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Academic Reports' }]}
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
        <Card
          title="Test Result Export"
          subtitle="Export all student MCQ test attempts, scores, percentages, and submission status as CSV."
          className="max-w-2xl"
        >
          <Button variant="primary" leftIcon={Download} loading={loading} onClick={handleExportResultsCSV}>
            Export Results CSV
          </Button>
        </Card>
      )}
    </div>
  )
}
