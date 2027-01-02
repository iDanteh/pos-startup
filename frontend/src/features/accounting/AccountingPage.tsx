import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, TrendingUp, TrendingDown, DollarSign, ChevronLeft, ChevronRight } from 'lucide-react'
import { getSummary, getJournal, type JournalEntryDto } from '@/api/accounting'
import { Spinner } from '@/components/ui/Spinner'
import { Card }   from '@/components/ui/Card'
import { cn }     from '@/lib/cn'
import { formatMXN } from '@/lib/format'

// ── Helpers de fecha ───────────────────────────────────────────────────────
function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

// ── AccountingPage ─────────────────────────────────────────────────────────
export function AccountingPage() {
  const now   = new Date()
  const [from, setFrom] = useState(toISODate(startOfMonth(now)))
  const [to,   setTo]   = useState(toISODate(now))
  const [page, setPage] = useState(1)

  const { data: summary, isLoading: sumLoading } = useQuery({
    queryKey: ['accounting-summary', from, to],
    queryFn:  () => getSummary(from, to),
  })

  const { data: journal, isLoading: jrnLoading } = useQuery({
    queryKey: ['accounting-journal', from, to, page],
    queryFn:  () => getJournal(from, to, page),
    placeholderData: prev => prev,
  })

  const totalPages = journal ? Math.ceil(journal.total / journal.limit) : 1

  function handlePeriod(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setFrom(fd.get('from') as string)
    setTo(fd.get('to') as string)
    setPage(1)
  }

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Contabilidad</h1>
          <p className="text-body-14 text-fg-secondary">Estado de resultados y libro diario</p>
        </div>

        {/* Selector de período */}
        <form onSubmit={handlePeriod} className="flex items-center gap-2">
          <input
            name="from"
            type="date"
            defaultValue={from}
            className="h-9 rounded-md border border-line bg-card px-3 text-small-13 text-fg focus:outline-none focus:border-action"
          />
          <span className="text-fg-tertiary text-small-13">→</span>
          <input
            name="to"
            type="date"
            defaultValue={to}
            className="h-9 rounded-md border border-line bg-card px-3 text-small-13 text-fg focus:outline-none focus:border-action"
          />
          <button
            type="submit"
            className="h-9 rounded-md bg-action px-4 text-small-13 font-medium text-white hover:bg-action/90 transition-colors"
          >
            Aplicar
          </button>
        </form>
      </div>

      {/* KPIs de resultados */}
      {sumLoading ? (
        <div className="flex justify-center py-10"><Spinner size="lg" /></div>
      ) : summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            icon={<TrendingUp className="size-5 text-success-600" />}
            label="Ingresos"
            value={formatMXN(summary.revenue.total)}
            color="success"
          />
          <KpiCard
            icon={<TrendingDown className="size-5 text-danger-600" />}
            label="Gastos"
            value={formatMXN(summary.expenses.total)}
            color="danger"
          />
          <KpiCard
            icon={<DollarSign className="size-5 text-brand-600" />}
            label="Utilidad neta"
            value={formatMXN(summary.netIncome)}
            color={summary.netIncome >= 0 ? 'success' : 'danger'}
          />
        </div>
      ) : null}

      {/* Detalle por cuenta */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AccountTable title="Ingresos" accounts={summary.revenue.accounts} type="revenue" />
          <AccountTable title="Gastos"   accounts={summary.expenses.accounts} type="expense" />
        </div>
      )}

      {/* Libro diario */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="size-4 text-fg-secondary" />
          <h2 className="text-body-14 font-semibold text-fg">Libro diario</h2>
          {journal && (
            <span className="text-micro-12 text-fg-tertiary">({journal.total} asientos)</span>
          )}
        </div>

        {jrnLoading ? (
          <div className="flex justify-center py-8"><Spinner size="md" /></div>
        ) : journal?.items.length === 0 ? (
          <Card className="py-12 text-center text-fg-secondary text-body-14">
            Sin asientos en el período seleccionado
          </Card>
        ) : (
          <div className="space-y-3">
            {journal?.items.map(entry => (
              <JournalEntryRow key={entry.id} entry={entry} />
            ))}
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-card text-fg hover:bg-subtle disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-small-13 text-fg-secondary">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-card text-fg hover:bg-subtle disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── KPI Card ───────────────────────────────────────────────────────────────
function KpiCard({
  icon, label, value, color,
}: {
  icon:  React.ReactNode
  label: string
  value: string
  color: 'success' | 'danger' | 'brand'
}) {
  const bg: Record<string, string> = {
    success: 'bg-success-50',
    danger:  'bg-red-50',
    brand:   'bg-brand-50',
  }
  return (
    <Card className="flex items-center gap-4 p-4">
      <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', bg[color])}>
        {icon}
      </div>
      <div>
        <p className="text-micro-12 text-fg-tertiary uppercase tracking-wide">{label}</p>
        <p className="text-heading-20 font-bold text-fg tabular-nums">{value}</p>
      </div>
    </Card>
  )
}

// ── Account balance table ─────────────────────────────────────────────────
function AccountTable({
  title, accounts, type,
}: {
  title:    string
  accounts: { code: string; name: string; balance: number }[]
  type:     'revenue' | 'expense'
}) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-small-13 font-semibold text-fg">{title}</h3>
      </div>
      {accounts.length === 0 ? (
        <p className="px-4 py-6 text-small-13 text-fg-tertiary">Sin movimientos</p>
      ) : (
        <table className="w-full">
          <tbody>
            {accounts.map(acc => (
              <tr key={acc.code} className="border-b border-line last:border-0 hover:bg-subtle transition-colors">
                <td className="px-4 py-2.5 font-mono text-micro-12 text-fg-tertiary w-14">{acc.code}</td>
                <td className="px-2 py-2.5 text-small-13 text-fg">{acc.name}</td>
                <td className={cn(
                  'px-4 py-2.5 text-right font-mono text-small-13 font-semibold tabular-nums',
                  type === 'revenue' ? 'text-success-700' : 'text-danger-700',
                )}>
                  {formatMXN(acc.balance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

// ── Journal entry row ─────────────────────────────────────────────────────
function JournalEntryRow({ entry }: { entry: JournalEntryDto }) {
  const [open, setOpen] = useState(false)
  const totalDebit  = entry.lines.reduce((s, l) => s + l.debit,  0)
  const totalCredit = entry.lines.reduce((s, l) => s + l.credit, 0)

  return (
    <Card className="overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-subtle transition-colors"
      >
        <div className="min-w-0">
          <p className="text-small-13 font-medium text-fg truncate">{entry.description}</p>
          <p className="text-micro-12 text-fg-tertiary">
            {new Date(entry.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
            {' · '}{entry.referenceType}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-small-13 font-semibold tabular-nums text-fg">
            {formatMXN(totalDebit)}
          </p>
          <p className="text-micro-12 text-fg-tertiary">
            {open ? '▲ Ocultar' : '▼ Ver líneas'}
          </p>
        </div>
      </button>

      {open && (
        <div className="border-t border-line">
          <table className="w-full text-small-13">
            <thead className="bg-subtle">
              <tr>
                <th className="px-4 py-1.5 text-left font-medium text-fg-secondary text-micro-12">Cuenta</th>
                <th className="px-4 py-1.5 text-right font-medium text-fg-secondary text-micro-12">Débito</th>
                <th className="px-4 py-1.5 text-right font-medium text-fg-secondary text-micro-12">Crédito</th>
              </tr>
            </thead>
            <tbody>
              {entry.lines.map((line, i) => (
                <tr key={i} className="border-t border-line/50">
                  <td className="px-4 py-2">
                    <span className="font-mono text-micro-12 text-fg-tertiary mr-2">{line.code}</span>
                    {line.name}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-fg">
                    {line.debit  > 0 ? formatMXN(line.debit)  : '—'}
                  </td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-fg">
                    {line.credit > 0 ? formatMXN(line.credit) : '—'}
                  </td>
                </tr>
              ))}
              {/* Total row */}
              <tr className="border-t border-line bg-subtle font-semibold">
                <td className="px-4 py-2 text-micro-12 text-fg-secondary">TOTAL</td>
                <td className="px-4 py-2 text-right font-mono tabular-nums text-fg">{formatMXN(totalDebit)}</td>
                <td className="px-4 py-2 text-right font-mono tabular-nums text-fg">{formatMXN(totalCredit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
