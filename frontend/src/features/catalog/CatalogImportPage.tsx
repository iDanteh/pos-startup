import { useState, useRef } from 'react'
import { useMutation }       from '@tanstack/react-query'
import { useNavigate }       from 'react-router'
import {
  Upload, Download, AlertCircle, CheckCircle2,
  XCircle, ArrowLeft, FileText,
} from 'lucide-react'
import { importProducts, type ImportProductRow, type ImportResult } from '@/api/products'
import { Button }    from '@/components/ui/Button'
import { Card }      from '@/components/ui/Card'
import { cn }        from '@/lib/cn'
import { formatMXN } from '@/lib/format'

// ── CSV template ──────────────────────────────────────────────────────────────

const HEADERS = ['nombre','codigo_barras','precio','costo','iva_incluido','categoria','stock_minimo','rastrear_stock']

const TEMPLATE_ROWS = [
  'Coca Cola 600ml,7501055360617,16.00,10.00,si,Bebidas,5,no',
  'Sabritas Original 45g,7501030501015,14.00,8.50,si,Botanas,10,si',
  'Leche Lala 1L,,26.00,18.00,si,Lácteos,3,si',
]

function downloadTemplate() {
  const csv = [HEADERS.join(','), ...TEMPLATE_ROWS].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), { href: url, download: 'plantilla_productos.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

// ── CSV parser ────────────────────────────────────────────────────────────────

interface ParsedRow {
  _row:          number
  _valid:        boolean
  _errors:       string[]
  name:          string
  barcode:       string
  price:         string
  cost:          string
  taxIncluded:   string
  categoryName:  string
  minStock:      string
  trackInventory: string
}

function parseBool(v: string): boolean {
  return ['si', 'sí', 'yes', 'true', '1'].includes(v.toLowerCase().trim())
}

function parseCSV(text: string): ParsedRow[] {
  const lines = text.split('\n').map(l => l.replace(/\r/g, '').trim()).filter(Boolean)
  if (lines.length < 2) return []

  // Find header row (first line)
  const headers = lines[0].toLowerCase().split(',').map(h => h.trim())
  const nameIdx  = headers.indexOf('nombre')
  const bcIdx    = headers.indexOf('codigo_barras')
  const priceIdx = headers.indexOf('precio')
  const costIdx  = headers.indexOf('costo')
  const ivaIdx   = headers.indexOf('iva_incluido')
  const catIdx   = headers.indexOf('categoria')
  const minIdx   = headers.indexOf('stock_minimo')
  const trackIdx = headers.indexOf('rastrear_stock')

  if (nameIdx === -1 || priceIdx === -1) return []

  const rows: ParsedRow[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map(c => c.trim())
    const errors: string[] = []

    const name  = nameIdx  >= 0 ? (cells[nameIdx]  ?? '') : ''
    const price = priceIdx >= 0 ? (cells[priceIdx] ?? '') : ''

    if (!name)             errors.push('Nombre requerido')
    if (!price)            errors.push('Precio requerido')
    if (price && isNaN(parseFloat(price))) errors.push('Precio inválido')
    if (price && parseFloat(price) <= 0)   errors.push('Precio debe ser > 0')

    rows.push({
      _row:          i + 1,
      _valid:        errors.length === 0,
      _errors:       errors,
      name,
      barcode:       bcIdx    >= 0 ? (cells[bcIdx]    ?? '') : '',
      price,
      cost:          costIdx  >= 0 ? (cells[costIdx]  ?? '') : '',
      taxIncluded:   ivaIdx   >= 0 ? (cells[ivaIdx]   ?? 'si') : 'si',
      categoryName:  catIdx   >= 0 ? (cells[catIdx]   ?? '') : '',
      minStock:      minIdx   >= 0 ? (cells[minIdx]   ?? '') : '',
      trackInventory: trackIdx >= 0 ? (cells[trackIdx] ?? 'no') : 'no',
    })
  }
  return rows
}

function toApiRow(r: ParsedRow): ImportProductRow {
  return {
    name:           r.name,
    barcode:        r.barcode || undefined,
    price:          parseFloat(r.price),
    cost:           r.cost ? parseFloat(r.cost) : undefined,
    taxIncluded:    parseBool(r.taxIncluded),
    categoryName:   r.categoryName || undefined,
    minStock:       r.minStock ? parseFloat(r.minStock) : undefined,
    trackInventory: parseBool(r.trackInventory),
  }
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function CatalogImportPage() {
  const navigate     = useNavigate()
  const fileRef      = useRef<HTMLInputElement>(null)
  const [rows, setRows]       = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [result, setResult]   = useState<ImportResult | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const validRows   = rows.filter(r => r._valid)
  const invalidRows = rows.filter(r => !r._valid)

  const importMut = useMutation({
    mutationFn: () => importProducts(validRows.map(toApiRow)),
    onSuccess:  data => setResult(data),
  })

  function handleFile(file: File) {
    if (!file.name.endsWith('.csv')) return
    setFileName(file.name)
    setResult(null)
    const reader = new FileReader()
    reader.onload = e => {
      const text = e.target?.result as string
      setRows(parseCSV(text))
    }
    reader.readAsText(file, 'UTF-8')
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''   // reset para permitir re-seleccionar el mismo archivo
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div className="p-6 max-w-5xl space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/catalog')}
          className="flex items-center gap-1.5 text-small-13 text-fg-secondary hover:text-fg transition-colors"
        >
          <ArrowLeft className="size-4" />Catálogo
        </button>
        <span className="text-fg-tertiary">/</span>
        <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Importar productos</h1>
      </div>

      {/* Instrucciones + template */}
      <Card className="p-5 flex flex-col sm:flex-row gap-4 items-start">
        <FileText className="size-8 shrink-0 text-brand-500 mt-0.5" />
        <div className="flex-1 space-y-2">
          <p className="text-body-14 font-medium text-fg">Formato requerido</p>
          <p className="text-small-13 text-fg-secondary leading-relaxed">
            El archivo CSV debe tener las columnas: <code className="bg-subtle px-1 rounded text-micro-12">nombre, codigo_barras, precio, costo, iva_incluido, categoria, stock_minimo, rastrear_stock</code>.
            Los valores booleanos se expresan como <code className="bg-subtle px-1 rounded text-micro-12">si</code> / <code className="bg-subtle px-1 rounded text-micro-12">no</code>.
            IVA siempre 16%. Máximo 2 000 filas por archivo.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={downloadTemplate} className="shrink-0">
          <Download className="size-4 mr-1.5" />Descargar plantilla
        </Button>
      </Card>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 cursor-pointer transition-colors',
          dragOver
            ? 'border-action bg-brand-50'
            : 'border-line bg-card hover:border-action/60 hover:bg-subtle',
        )}
      >
        <Upload className={cn('size-8', dragOver ? 'text-action' : 'text-fg-tertiary')} />
        <div className="text-center">
          <p className="text-body-14 font-medium text-fg">
            {fileName ? fileName : 'Arrastra tu CSV aquí'}
          </p>
          <p className="text-small-13 text-fg-tertiary mt-0.5">
            {fileName ? `${rows.length} filas detectadas` : 'o haz clic para seleccionar el archivo'}
          </p>
        </div>
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={onFileChange} />
      </div>

      {/* Preview */}
      {rows.length > 0 && !result && (
        <>
          {/* Resumen de validación */}
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-success-200 bg-success-50 px-3 py-2">
              <CheckCircle2 className="size-4 text-success-600" />
              <span className="text-small-13 font-medium text-success-700">{validRows.length} válidas</span>
            </div>
            {invalidRows.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                <XCircle className="size-4 text-red-600" />
                <span className="text-small-13 font-medium text-red-700">{invalidRows.length} con errores (se omitirán)</span>
              </div>
            )}
          </div>

          {/* Tabla preview */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-small-13">
                <thead className="sticky top-0 bg-subtle border-b border-line">
                  <tr>
                    <th className="px-3 py-2 text-left text-micro-12 font-semibold text-fg-secondary w-10">#</th>
                    <th className="px-3 py-2 text-left text-micro-12 font-semibold text-fg-secondary">Nombre</th>
                    <th className="px-3 py-2 text-left text-micro-12 font-semibold text-fg-secondary">Código de barras</th>
                    <th className="px-3 py-2 text-right text-micro-12 font-semibold text-fg-secondary">Precio</th>
                    <th className="px-3 py-2 text-right text-micro-12 font-semibold text-fg-secondary">Costo</th>
                    <th className="px-3 py-2 text-left text-micro-12 font-semibold text-fg-secondary">Categoría</th>
                    <th className="px-3 py-2 text-left text-micro-12 font-semibold text-fg-secondary w-24">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 200).map(row => (
                    <tr
                      key={row._row}
                      className={cn(
                        'border-t border-line/50',
                        !row._valid && 'bg-red-50',
                      )}
                    >
                      <td className="px-3 py-2 font-mono text-micro-12 text-fg-tertiary">{row._row}</td>
                      <td className="px-3 py-2 font-medium text-fg">{row.name || <span className="text-fg-tertiary italic">—</span>}</td>
                      <td className="px-3 py-2 font-mono text-micro-12 text-fg-secondary">{row.barcode || '—'}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-fg">
                        {row.price ? formatMXN(parseFloat(row.price) || 0) : <span className="text-red-500">—</span>}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-fg-secondary">
                        {row.cost ? formatMXN(parseFloat(row.cost) || 0) : '—'}
                      </td>
                      <td className="px-3 py-2 text-fg-secondary">{row.categoryName || '—'}</td>
                      <td className="px-3 py-2">
                        {row._valid ? (
                          <span className="inline-flex items-center gap-1 text-success-700 text-micro-12">
                            <CheckCircle2 className="size-3" />OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 text-micro-12" title={row._errors.join(', ')}>
                            <AlertCircle className="size-3" />{row._errors[0]}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 200 && (
                <p className="px-4 py-2 text-micro-12 text-fg-tertiary border-t border-line">
                  Mostrando las primeras 200 de {rows.length} filas. Todas se importarán.
                </p>
              )}
            </div>
          </Card>

          {/* Botón importar */}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => { setRows([]); setFileName('') }}>
              Cancelar
            </Button>
            <Button
              variant="accent"
              disabled={validRows.length === 0 || importMut.isPending}
              loading={importMut.isPending}
              onClick={() => importMut.mutate()}
            >
              {importMut.isPending
                ? 'Importando…'
                : `Importar ${validRows.length} producto${validRows.length !== 1 ? 's' : ''}`
              }
            </Button>
          </div>
        </>
      )}

      {/* Resultado */}
      {result && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-6 text-success-600" />
            <h2 className="text-body-14 font-semibold text-fg">Importación completada</h2>
          </div>

          <div className="flex flex-wrap gap-4 text-small-13">
            <Stat label="Importados"  value={result.imported} color="success" />
            <Stat label="Omitidos"    value={result.skipped}  color="warning" />
            <Stat label="Con errores" value={result.errors.length} color="danger" />
          </div>

          {result.errors.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-line">
              <p className="text-small-13 font-medium text-fg-secondary">Filas con error:</p>
              <ul className="space-y-1 max-h-48 overflow-y-auto">
                {result.errors.map((e, i) => (
                  <li key={i} className="flex gap-2 text-micro-12">
                    <span className="shrink-0 text-fg-tertiary">Fila {e.row}:</span>
                    <span className="font-medium text-fg">{e.name}</span>
                    <span className="text-red-600">— {e.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button variant="accent" onClick={() => navigate('/catalog')}>
              Ver catálogo
            </Button>
            <Button variant="secondary" onClick={() => { setRows([]); setFileName(''); setResult(null) }}>
              Importar otro archivo
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}

// ── Stat chip ────────────────────────────────────────────────────────────────
function Stat({ label, value, color }: { label: string; value: number; color: 'success' | 'warning' | 'danger' }) {
  const styles = {
    success: 'bg-success-50 text-success-700 border-success-200',
    warning: 'bg-amber-50  text-amber-700  border-amber-200',
    danger:  'bg-red-50    text-red-700    border-red-200',
  }
  return (
    <div className={cn('flex items-center gap-2 rounded-lg border px-3 py-2', styles[color])}>
      <span className="text-heading-20 font-bold tabular-nums">{value}</span>
      <span className="text-micro-12 font-medium">{label}</span>
    </div>
  )
}
