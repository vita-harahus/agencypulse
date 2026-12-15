import { useRef, useState } from 'react'
import { readSheet } from 'read-excel-file/browser'
import { AlertTriangle, Check, Copy, Download, FileSpreadsheet, Sparkles, UploadCloud } from 'lucide-react'
import { format, startOfMonth, subMonths } from 'date-fns'
import { toast } from 'sonner'
import { useAppData } from '@/store/AppData'
import {
  mapColumns,
  parseCsv,
  reconcile,
  sampleStatement,
  splitSheet,
  type Cell,
  type CheckedLine,
  type Field,
  type Flag,
} from '@/lib/statement'
import { cn, formatDate, formatMoney } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field as FormField, Select } from '@/components/ui/field'
import { PageHeader } from '@/components/layout/AppShell'

const FIELD_LABEL: Record<Field, string> = {
  policy_number: 'Policy number',
  insured: 'Insured',
  premium: 'Premium',
  commission: 'Commission paid',
}

const FLAG_INFO: Record<Flag | 'ok', { label: string; style: string }> = {
  ok: { label: 'Matches', style: 'bg-st-won-bg text-st-won' },
  underpaid: { label: 'Underpaid', style: 'bg-st-lost-bg text-st-lost' },
  missing: { label: 'Not paid', style: 'bg-st-lost-bg text-st-lost' },
  overpaid: { label: 'Overpaid', style: 'bg-st-nego-bg text-st-nego' },
  unmatched: { label: 'Not our policy', style: 'bg-st-new-bg text-st-new' },
}

interface Loaded {
  fileName: string
  headers: string[]
  rows: Cell[][]
  map: Record<Field, number | null>
}

export default function Commissions() {
  const { db, now, saveStatement } = useAppData()
  const fileInput = useRef<HTMLInputElement>(null)
  const months = [1, 2, 3].map((n) => startOfMonth(subMonths(now, n)))
  const [carrierId, setCarrierId] = useState(db.carriers[0].id)
  const [periodKey, setPeriodKey] = useState(format(months[0], 'yyyy-MM'))
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [show, setShow] = useState<Flag | 'all' | 'issues'>('issues')

  const carrier = db.carriers.find((c) => c.id === carrierId)!
  const period = months.find((m) => format(m, 'yyyy-MM') === periodKey) ?? months[0]

  const result = loaded ? reconcile(db, carrier, loaded.rows, loaded.map, period) : null

  const take = (fileName: string, sheet: Cell[][]) => {
    const { headers, rows } = splitSheet(sheet)
    if (!headers.length) {
      toast.error('Could not find a table with a policy number column in this file.')
      return
    }
    setLoaded({ fileName, headers, rows, map: mapColumns(headers) })
    setShow('issues')
  }

  const onFile = async (file: File) => {
    try {
      if (/\.csv$/i.test(file.name)) take(file.name, parseCsv(await file.text()))
      else take(file.name, (await readSheet(file)) as Cell[][])
    } catch {
      toast.error('This file could not be read. Try CSV or XLSX.')
    }
  }

  const sampleText = () => sampleStatement(db, carrier, period)
  const sampleName = `${carrier.short.toLowerCase()}-statement-${periodKey}.csv`

  const visible = (result?.lines ?? []).filter((l) =>
    show === 'all' ? true : show === 'issues' ? l.flag !== null : l.flag === show,
  )

  const disputeText = (lines: CheckedLine[]) =>
    [
      `Hello ${carrier.name} agency support,`,
      '',
      `On our ${format(period, 'MMMM yyyy')} commission statement we found these differences against our agreed ${Math.round(carrier.commission * 100)}% rate:`,
      ...lines
        .filter((l) => l.flag === 'underpaid' || l.flag === 'missing')
        .map(
          (l) =>
            `- ${l.policy_number} (${l.insured}): expected ${formatMoney(l.expected)}, paid ${formatMoney(l.commission)}`,
        ),
      '',
      'Could you check these and send a correction?',
    ].join('\n')

  return (
    <div>
      <PageHeader
        title="Commission statements"
        description="Upload what a carrier paid you. Every line is checked against your own policies and agreed rate."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <div className="space-y-3">
              <FormField label="Carrier">
                <Select value={carrierId} onChange={(e) => (setCarrierId(e.target.value), setLoaded(null))}>
                  {db.carriers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {Math.round(c.commission * 100)}%
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Statement month">
                <Select value={periodKey} onChange={(e) => (setPeriodKey(e.target.value), setLoaded(null))}>
                  {months.map((m) => (
                    <option key={m.toISOString()} value={format(m, 'yyyy-MM')}>
                      {format(m, 'MMMM yyyy')}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            <button
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files[0]
                if (f) void onFile(f)
              }}
              className="mt-4 flex w-full flex-col items-center rounded-xl border-2 border-dashed border-line bg-canvas px-4 py-7 text-center transition hover:border-brand hover:bg-brand-50"
            >
              <UploadCloud className="size-7 text-brand-ink" />
              <span className="mt-2 text-[13.5px] font-semibold">Drop the statement here</span>
              <span className="text-[12px] text-muted">CSV or Excel, any column names</span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onFile(f)
                e.target.value = ''
              }}
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="ai" size="sm" onClick={() => take(sampleName, parseCsv(sampleText()))}>
                <Sparkles /> Try a sample
              </Button>
              <a
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(sampleText())}`}
                download={sampleName}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface text-[12.5px] font-medium shadow-card hover:bg-canvas"
              >
                <Download className="size-3.5" /> Sample file
              </a>
            </div>
          </Card>

          {loaded && (
            <Card className="p-5">
              <p className="flex items-center gap-2 text-[13px] font-semibold">
                <Sparkles className="size-4 text-brand-ink" /> Columns found in {loaded.fileName}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">Matched by name. Change any that look wrong.</p>
              <div className="mt-3 space-y-2">
                {(Object.keys(FIELD_LABEL) as Field[]).map((f) => (
                  <div key={f} className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2">
                    <span className="text-[12.5px] text-ink-2">{FIELD_LABEL[f]}</span>
                    <Select
                      value={loaded.map[f] ?? ''}
                      aria-label={FIELD_LABEL[f]}
                      onChange={(e) =>
                        setLoaded({
                          ...loaded,
                          map: { ...loaded.map, [f]: e.target.value === '' ? null : Number(e.target.value) },
                        })
                      }
                    >
                      <option value="">Not in file</option>
                      {loaded.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {!result ? (
            <Card className="flex flex-col items-center px-6 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-ink">
                <FileSpreadsheet className="size-6" />
              </span>
              <p className="mt-3 text-[15px] font-semibold">Carriers underpay more often than you think</p>
              <p className="mt-1 max-w-md text-[13px] text-muted">
                Old rates, missed policies, lines that are not yours. Load a statement and AgencyPulse shows what each
                carrier still owes you, with a ready message to send them.
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Card className="min-w-0 p-4">
                  <p className="text-[12.5px] text-muted">Expected at {Math.round(carrier.commission * 100)}%</p>
                  <p className="num mt-1 truncate text-[22px] font-semibold">{formatMoney(result.expected)}</p>
                </Card>
                <Card className="min-w-0 p-4">
                  <p className="text-[12.5px] text-muted">Paid on your policies</p>
                  <p className="num mt-1 truncate text-[22px] font-semibold">{formatMoney(result.paid)}</p>
                </Card>
                <Card
                  className={cn(
                    'min-w-0 p-4',
                    result.shortfall > 0 ? 'border-st-lost/30 bg-st-lost-bg' : 'border-st-won/30 bg-st-won-bg',
                  )}
                >
                  <p className="text-[12.5px] text-ink-2">{result.shortfall > 0 ? 'Carrier owes you' : 'All paid'}</p>
                  <p
                    className={cn(
                      'num mt-1 truncate text-[22px] font-semibold',
                      result.shortfall > 0 ? 'text-st-lost' : 'text-st-won',
                    )}
                  >
                    {formatMoney(Math.max(0, result.shortfall))}
                  </p>
                </Card>
              </div>

              <Card className="min-w-0 overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-line-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['issues', `Issues ${result.lines.length - result.counts.ok}`],
                        ['all', `All ${result.lines.length}`],
                        ['underpaid', `Underpaid ${result.counts.underpaid}`],
                        ['missing', `Not paid ${result.counts.missing}`],
                        ['unmatched', `Not ours ${result.counts.unmatched}`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setShow(id)}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[12px] font-medium',
                          show === id ? 'bg-night text-on-night' : 'bg-line-2 text-ink-2 hover:bg-line',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {result.shortfall > 0 && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard?.writeText(disputeText(result.lines))
                          toast.success('Message to the carrier copied')
                        }}
                      >
                        <Copy /> Copy dispute note
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        saveStatement({
                          carrier_id: carrier.id,
                          period: format(period, 'yyyy-MM-01'),
                          file_name: loaded!.fileName,
                          lines: result.lines.filter((l) => l.flag !== 'missing'),
                        })
                        toast.success('Statement saved')
                        setLoaded(null)
                      }}
                    >
                      <Check /> Save
                    </Button>
                  </div>
                </div>
                {visible.length === 0 ? (
                  <p className="px-5 py-10 text-center text-[13px] text-muted">Nothing in this filter.</p>
                ) : (
                  <ul className="divide-y divide-line-2">
                    {visible.map((l, i) => {
                      const info = FLAG_INFO[l.flag ?? 'ok']
                      return (
                        <li
                          key={`${l.policy_number}-${i}`}
                          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-5 py-3 sm:grid-cols-[minmax(0,1.6fr)_100px_100px_110px] sm:items-center"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold">{l.insured || '—'}</span>
                            <span className="block truncate font-mono text-[11.5px] text-muted">{l.policy_number}</span>
                          </span>
                          <span className="justify-self-end sm:order-last">
                            <span className={cn('rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold', info.style)}>
                              {info.label}
                            </span>
                          </span>
                          <span className="num text-[12.5px] sm:text-right">
                            <span className="text-muted sm:hidden">Expected </span>
                            {l.flag === 'unmatched' ? '—' : formatMoney(l.expected)}
                          </span>
                          <span
                            className={cn(
                              'num text-[12.5px] font-semibold sm:text-right',
                              (l.flag === 'underpaid' || l.flag === 'missing') && 'text-st-lost',
                            )}
                          >
                            <span className="font-normal text-muted sm:hidden">Paid </span>
                            {formatMoney(l.commission)}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Card>
            </>
          )}

          <Card>
            <CardHeader title="Saved statements" />
            {db.statements.length === 0 ? (
              <p className="px-5 pb-5 text-[13px] text-muted">None yet. Saved statements appear here.</p>
            ) : (
              <ul className="divide-y divide-line-2 border-t border-line-2">
                {db.statements.map((s) => {
                  const c = db.carriers.find((x) => x.id === s.carrier_id)
                  const flagged = s.lines.filter((l) => !l.policy_id).length
                  return (
                    <li key={s.id} className="flex items-center gap-3 px-5 py-3 text-[13px]">
                      <span className="size-2.5 shrink-0 rounded-sm" style={{ background: c?.color }} />
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{c?.name}</span>
                        <span className="text-muted"> · {format(new Date(`${s.period}T12:00:00`), 'MMMM yyyy')}</span>
                      </span>
                      <span className="hidden text-[12px] text-muted sm:inline">{formatDate(s.imported_at)}</span>
                      <span className="num shrink-0 font-semibold">
                        {formatMoney(s.lines.reduce((a, l) => a + l.commission, 0))}
                      </span>
                      {flagged > 0 && (
                        <span title={`${flagged} lines are not the agency's`}>
                          <AlertTriangle className="size-4 text-accent" />
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
