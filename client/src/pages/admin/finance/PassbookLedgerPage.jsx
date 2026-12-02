import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { financeService } from '../../../services'
import SearchInput from '../../../components/ui/SearchInput'
import { BookOpenCheck, Download, Printer, ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'

const BRANCHES = ['All', 'Coaching', 'Online Learning', 'Guest Lecture', 'Client Project', 'Video Media', 'Others']

export default function PassbookLedgerPage() {
  const [searchParams] = useSearchParams()
  const [entries, setEntries] = useState([])
  const [summary, setSummary] = useState({})
  const [loading, setLoading] = useState(true)
  const [branch, setBranch] = useState(searchParams.get('branch') || 'All')
  const [type, setType] = useState('All')
  const [search, setSearch] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const loadLedger = useCallback(async () => {
    setLoading(true)
    try {
      const res = await financeService.getPassbookLedger({
        branch,
        type,
        search,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      })
      setEntries(res.data?.data?.entries || [])
      setSummary(res.data?.data?.summary || {})
    } catch {
      toast.error('Failed to load passbook ledger')
    } finally {
      setLoading(false)
    }
  }, [branch, type, search, startDate, endDate])

  useEffect(() => {
    loadLedger()
  }, [loadLedger])

  const exportPassbookCSV = () => {
    const headers = ['Date', 'Reference', 'Branch', 'Particulars', 'Party', 'Mode', 'Credit (INR)', 'Debit (INR)', 'Running Balance (INR)']
    const rows = entries.map((e) => [
      new Date(e.date).toLocaleDateString('en-IN'),
      e.reference || '',
      e.branch,
      e.particulars,
      e.party || '',
      e.paymentMode,
      e.credit || 0,
      e.debit || 0,
      e.runningBalance,
    ])
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `excellup-passbook-${branch.toLowerCase().replace(/\s+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpenCheck className="w-6 h-6 text-primary-600" /> Bank-Style Passbook Ledger
          </h1>
          <p className="text-gray-500 text-sm">Chronological credit & debit statement with live running balance across Excellup</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="btn-secondary text-xs flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button onClick={exportPassbookCSV} className="btn-primary text-xs flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Export Passbook CSV
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><ArrowDownLeft className="w-5 h-5" /></div>
          <div><p className="text-xs text-gray-500">Total Credits (Money In)</p><p className="text-xl font-bold text-emerald-700">+₹{(summary.filteredCredit ?? summary.totalCredit ?? 0).toLocaleString('en-IN')}</p></div>
        </div>
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center"><ArrowUpRight className="w-5 h-5" /></div>
          <div><p className="text-xs text-gray-500">Total Debits (Money Out)</p><p className="text-xl font-bold text-rose-600">-₹{(summary.filteredDebit ?? summary.totalDebit ?? 0).toLocaleString('en-IN')}</p></div>
        </div>
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><Wallet className="w-5 h-5" /></div>
          <div><p className="text-xs text-gray-500">Closing In-Fund Balance</p><p className="text-xl font-bold text-gray-900">₹{(summary.closingBalance ?? 0).toLocaleString('en-IN')}</p></div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search receipt, party, particulars..." />
          </div>
          <select value={branch} onChange={(e) => setBranch(e.target.value)} className="input-field">
            {BRANCHES.map((b) => <option key={b} value={b}>{b === 'All' ? 'All Branches' : b}</option>)}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} className="input-field">
            <option value="All">All Entries (Credit + Debit)</option>
            <option value="CREDIT">Credits Only (In)</option>
            <option value="DEBIT">Debits Only (Out)</option>
          </select>
          <div className="flex gap-2">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field text-xs" title="From Date" />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field text-xs" title="To Date" />
          </div>
        </div>
      </div>

      {/* Passbook Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
              <tr>
                <th className="table-header">Date</th>
                <th className="table-header">Particulars / Party</th>
                <th className="table-header hidden md:table-cell">Branch</th>
                <th className="table-header hidden sm:table-cell">Mode / Ref</th>
                <th className="table-header text-right text-emerald-700">Credit (+₹)</th>
                <th className="table-header text-right text-rose-700">Debit (-₹)</th>
                <th className="table-header text-right">Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                [...Array(5)].map((_, i) => <tr key={i}><td colSpan={7}><div className="h-8 skeleton m-3" /></td></tr>)
              ) : entries.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-gray-400">No passbook transactions match these filters.</td></tr>
              ) : (
                entries.map((e) => (
                  <tr key={e._id} className="hover:bg-gray-50/70">
                    <td className="table-cell text-gray-500 whitespace-nowrap">{new Date(e.date).toLocaleDateString('en-IN')}</td>
                    <td className="table-cell">
                      <p className="font-medium text-gray-900">{e.particulars}</p>
                      {e.party && <p className="text-[11px] text-gray-400">{e.party}</p>}
                    </td>
                    <td className="table-cell hidden md:table-cell">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">{e.branch}</span>
                    </td>
                    <td className="table-cell hidden sm:table-cell">
                      <p className="text-gray-700">{e.paymentMode}</p>
                      <p className="font-mono text-[10px] text-gray-400">{e.reference}</p>
                    </td>
                    <td className="table-cell text-right font-bold text-emerald-600 whitespace-nowrap">
                      {e.credit > 0 ? `+₹${e.credit.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="table-cell text-right font-bold text-rose-600 whitespace-nowrap">
                      {e.debit > 0 ? `-₹${e.debit.toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="table-cell text-right font-bold text-gray-900 whitespace-nowrap">
                      ₹{e.runningBalance.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
