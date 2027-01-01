import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { useTranslation } from '@/hooks';
import { aiService } from '@/services/ai.service';
import { useToastStore } from '@/store';
import type { AiActionProposalDto, AiExcelAnalyzeResponseDto, AiExcelModuleKey } from '@/types';
import { extractErrorMessage } from '@/utils';

const MODULE_OPTIONS: ReadonlyArray<{
  value: AiExcelModuleKey;
  label: string;
  headers: string[];
  sampleRow: string[];
}> = [
  {
    value: 'expenses',
    label: 'Expenses',
    headers: ['Expense Date', 'Title', 'Amount', 'Category', 'Vehicle No', 'Payment Mode', 'Vendor', 'Bill No', 'Notes'],
    sampleRow: ['2027-01-01', 'Diesel Refill', '2500', 'Fuel', 'AB12CD3456', 'UPI', 'Highway Fuel Station', 'BILL-101', 'Full tank'],
  },
  {
    value: 'vehicles',
    label: 'Vehicles',
    headers: ['Vehicle No', 'Category', 'Type', 'Brand', 'Model', 'Fuel', 'Meter Reading', 'Year', 'Ownership', 'Status'],
    sampleRow: ['AB12CD3456', 'Tractor', 'Tractor', 'Atlas Motors', 'Model X55', 'Diesel', '1200', '2025', 'Own', 'Active'],
  },
  {
    value: 'implements',
    label: 'Implements',
    headers: ['Implement Name', 'Implement Category', 'Compatible Vehicle', 'Count', 'Ownership', 'Status', 'Notes'],
    sampleRow: ['Heavy Plough Unit', 'Plough', 'Tractor', '2', 'Own', 'Active', 'Standard hitch'],
  },
  {
    value: 'clients',
    label: 'Clients / Customers',
    headers: ['Client Name', 'Mobile No', 'Email', 'Alternate Phone', 'Address'],
    sampleRow: ['Metro Agro Farms', '9000000001', 'contact@example.com', '', 'Main Road, Town'],
  },
  {
    value: 'drivers',
    label: 'Drivers / Operators',
    headers: ['Driver Name', 'Mobile No', 'Email', 'License No', 'License Expiry', 'Experience Years', 'Specialization', 'Address'],
    sampleRow: ['Sample Operator', '9000000002', '', 'TN00 20200000001', '2030-12-31', '5', 'Tractor', 'West Street'],
  },
  {
    value: 'rate_cards',
    label: 'Rate Cards',
    headers: ['Vehicle Type', 'Vehicle No', 'Implement Category', 'Implement Name', 'Client', 'Unit Type', 'Rate', 'Waiting Per Hr', 'Notes'],
    sampleRow: ['Tractor', '', 'Plough', '', '', 'Hours', '1000', '200', 'Standard tariff'],
  },
  {
    value: 'maintenance',
    label: 'Maintenance Records',
    headers: ['Vehicle No', 'Implement', 'Service Type', 'Service Date', 'Service Reading', 'Next Reading', 'Performed By', 'Workshop', 'Notes'],
    sampleRow: ['AB12CD3456', '', 'Oil Change', '2027-01-01', '1200', '1500', 'Service Team', 'City Garage', 'Routine check'],
  },
];

interface AiExcelImportModalProps {
  open: boolean;
  conversationId: number | null;
  onClose: () => void;
  onProposalReady: (proposal: AiActionProposalDto) => void;
}

function downloadTemplateCsv(moduleKey: string): void {
  const spec = MODULE_OPTIONS.find((m) => m.value === moduleKey) || MODULE_OPTIONS[0];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [spec.headers.map(escape).join(','), spec.sampleRow.map(escape).join(',')].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `trams_${spec.value}_template.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AiExcelImportModal: React.FC<AiExcelImportModalProps> = ({
  open,
  conversationId,
  onClose,
  onProposalReady,
}) => {
  const { t } = useTranslation();
  const toast = useToastStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputMode, setInputMode] = useState<'file' | 'text'>('file');
  const [pastedText, setPastedText] = useState<string>('');
  const [templateModule, setTemplateModule] = useState<AiExcelModuleKey>('expenses');
  const [analyzing, setAnalyzing] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [analysis, setAnalysis] = useState<AiExcelAnalyzeResponseDto | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [mappingDraft, setMappingDraft] = useState<Record<string, string>>({});

  const maxBatch = analysis?.max_confirm_batch ?? 50;

  const validSelectedRows = useMemo(() => {
    if (!analysis) return [];
    return analysis.rows.filter((r) => r.is_valid && selectedRows.has(r.row_index));
  }, [analysis, selectedRows]);

  if (!open) return null;

  const runAnalyze = async (
    file: File | null,
    opts?: {
      rawText?: string;
      fileName?: string;
      sheetName?: string;
      targetModule?: string;
      columnMapping?: Record<string, string>;
    }
  ) => {
    setAnalyzing(true);
    try {
      const res = await aiService.analyzeExcel({
        file: file || undefined,
        rawText: opts?.rawText,
        fileName: opts?.fileName || file?.name || 'pasted_notes.txt',
        sheetName: opts?.sheetName,
        targetModule: opts?.targetModule,
        columnMapping: opts?.columnMapping,
      });
      setAnalysis(res);
      setMappingDraft(res.column_mapping || {});
      const autoSelected = new Set<number>();
      for (const row of res.rows) {
        if (row.is_valid && autoSelected.size < (res.max_confirm_batch || 50)) {
          autoSelected.add(row.row_index);
        }
      }
      setSelectedRows(autoSelected);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to read uploaded file or notes.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChosen = (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Please upload a file smaller than 5 MB.');
      return;
    }
    setSelectedFile(file);
    void runAnalyze(file);
  };

  const handleAnalyzePastedText = () => {
    if (!pastedText.trim()) {
      toast.warning('Paste notes, WhatsApp lines, JSON, or a table first.');
      return;
    }
    void runAnalyze(null, { rawText: pastedText.trim(), fileName: 'pasted_notes.txt' });
  };

  const handleModuleChange = (nextMod: string) => {
    if (!analysis) return;
    if (inputMode === 'text' && pastedText.trim()) {
      void runAnalyze(null, {
        rawText: pastedText.trim(),
        fileName: 'pasted_notes.txt',
        sheetName: analysis.selected_sheet,
        targetModule: nextMod,
      });
      return;
    }
    if (!selectedFile) return;
    void runAnalyze(selectedFile, { sheetName: analysis.selected_sheet, targetModule: nextMod });
  };

  const handleSheetChange = (nextSheet: string) => {
    if (!selectedFile || !analysis) return;
    void runAnalyze(selectedFile, { sheetName: nextSheet });
  };

  const handleColumnMapChange = (col: string, fieldKey: string) => {
    if (!analysis) return;
    const nextMap = { ...mappingDraft };
    if (!fieldKey) {
      delete nextMap[col];
    } else {
      Object.keys(nextMap).forEach((k) => {
        if (nextMap[k] === fieldKey) delete nextMap[k];
      });
      nextMap[col] = fieldKey;
    }
    setMappingDraft(nextMap);
    if (inputMode === 'text' && pastedText.trim()) {
      void runAnalyze(null, {
        rawText: pastedText.trim(),
        fileName: 'pasted_notes.txt',
        sheetName: analysis.selected_sheet,
        targetModule: analysis.detected_module,
        columnMapping: nextMap,
      });
      return;
    }
    if (!selectedFile) return;
    void runAnalyze(selectedFile, {
      sheetName: analysis.selected_sheet,
      targetModule: analysis.detected_module,
      columnMapping: nextMap,
    });
  };

  const toggleRow = (rowIndex: number) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) {
        next.delete(rowIndex);
      } else if (next.size >= maxBatch) {
        toast.warning(`Maximum ${maxBatch} rows can be imported per confirmation card.`);
      } else {
        next.add(rowIndex);
      }
      return next;
    });
  };

  const toggleSelectAllValid = () => {
    if (!analysis) return;
    const allValid = analysis.rows.filter((r) => r.is_valid).slice(0, maxBatch);
    if (validSelectedRows.length === allValid.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(allValid.map((r) => r.row_index)));
    }
  };

  const handlePrepareImport = async () => {
    if (!analysis || validSelectedRows.length === 0) return;
    setPreparing(true);
    try {
      const proposal = await aiService.prepareExcelImport({
        conversationId,
        fileName: analysis.file_name,
        sheetName: analysis.selected_sheet,
        targetModule: analysis.detected_module,
        rows: validSelectedRows.map((r) => r.mapped),
      });
      onProposalReady(proposal);
      toast.success('Import preview ready. Review and confirm in chat.');
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to prepare Excel import preview.'));
    } finally {
      setPreparing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-line bg-surface shadow-modal flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-line bg-canvas/60">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-heading flex items-center gap-2 leading-snug">
              <FileSpreadsheet className="w-4 h-4 text-accent shrink-0" />
              <span>{t('Import Data (Excel / Text / Word / PDF)')}</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-secondary mt-0.5">
              {t('Upload spreadsheets, text notes, Word, PDF, JSON — or paste WhatsApp/diary lines to gather and confirm records.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-subtle text-secondary hover:text-heading transition-colors shrink-0"
            aria-label={t('Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Source Mode Switch */}
          <div className="grid grid-cols-2 sm:inline-flex rounded-xl border border-line bg-canvas p-1 gap-1">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                inputMode === 'file' ? 'bg-accent text-white shadow-sm' : 'text-secondary hover:text-heading'
              }`}
            >
              {t('Upload File')}
            </button>
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                inputMode === 'text' ? 'bg-accent text-white shadow-sm' : 'text-secondary hover:text-heading'
              }`}
            >
              {t('Paste Text / Notes')}
            </button>
          </div>

          {inputMode === 'file' ? (
            /* Upload + Template bar */
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-stretch">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChosen(e.dataTransfer.files?.[0]);
                }}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line hover:border-accent bg-canvas/60 hover:bg-accent-soft/20 px-4 py-4 text-center sm:text-left transition-colors"
              >
                {analyzing ? (
                  <Loader2 className="w-5 h-5 text-accent animate-spin shrink-0" />
                ) : (
                  <Upload className="w-5 h-5 text-accent shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-heading truncate">
                    {selectedFile ? selectedFile.name : t('Choose or drop Excel, CSV, TXT, Word, PDF, or JSON')}
                  </p>
                  <p className="text-[11px] text-secondary">
                    {t('Supports .xlsx, .csv, .tsv, .txt, .md, .log, .json, .docx, .pdf (max 5 MB, 50 rows/confirm)')}
                  </p>
                </div>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv,.tsv,.txt,.md,.log,.json,.docx,.pdf"
                className="hidden"
                onChange={(e) => {
                  handleFileChosen(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              <div className="flex flex-col sm:flex-row md:flex-col gap-2 sm:items-center md:items-stretch justify-between rounded-xl border border-line bg-canvas/50 p-2.5 md:min-w-[190px]">
                <select
                  value={templateModule}
                  onChange={(e) => setTemplateModule(e.target.value as AiExcelModuleKey)}
                  className="w-full min-w-0 sm:flex-1 md:flex-none rounded-lg border border-input-border bg-input-bg px-2.5 py-1.5 text-xs text-heading"
                >
                  {MODULE_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {t(m.label)}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadTemplateCsv(templateModule)}
                  className="shrink-0 justify-center text-xs"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  {t('Sample CSV')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-line bg-canvas/50 p-3">
              <textarea
                rows={5}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={t(
                  'Paste WhatsApp messages, daily notes, JSON, Markdown table, or key-value blocks:\n01/01/2027 - Diesel 2500 AB12CD3456 UPI\n02/01/2027 - Toll charge 150 AB12CD3456 Cash'
                )}
                className="w-full rounded-lg border border-input-border bg-input-bg px-3 py-2 text-xs text-heading placeholder:text-secondary/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-secondary">
                  {t('Auto-detects dates, plates, mobile numbers, amounts, payment modes, fuels & units.')}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={analyzing || !pastedText.trim()}
                  onClick={handleAnalyzePastedText}
                >
                  {analyzing && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                  {t('Gather Data')}
                </Button>
              </div>
            </div>
          )}

          {analysis && (
            <>
              {/* Module + Sheet controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-line bg-canvas/40 p-3">
                <label className="block text-[11px] font-medium text-secondary">
                  {t('Target Module')}
                  <select
                    value={analysis.detected_module}
                    onChange={(e) => handleModuleChange(e.target.value)}
                    disabled={analyzing}
                    className="mt-1 w-full rounded-lg border border-input-border bg-input-bg px-2.5 py-1.5 text-xs font-semibold text-heading"
                  >
                    {MODULE_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {t(m.label)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-medium text-secondary">
                  {t('Sheet')}
                  <select
                    value={analysis.selected_sheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    disabled={analyzing || analysis.sheets.length <= 1}
                    className="mt-1 w-full rounded-lg border border-input-border bg-input-bg px-2.5 py-1.5 text-xs text-heading"
                  >
                    {analysis.sheets.map((sh) => (
                      <option key={sh} value={sh}>
                        {sh}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap items-center sm:justify-end gap-2 pt-0 sm:pt-4">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 text-success px-2.5 py-1 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {analysis.valid_rows} {t('valid')}
                  </span>
                  {analysis.invalid_rows > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 text-danger px-2.5 py-1 text-[11px] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {analysis.invalid_rows} {t('needs fix')}
                    </span>
                  )}
                </div>
              </div>

              {/* Warnings / Permissions */}
              {(!analysis.canImportModule || analysis.warnings.length > 0 || analysis.injection_detected) && (
                <div className="space-y-1.5">
                  {!analysis.canImportModule && (
                    <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{t('Your role does not have Create permission for this module.')}</span>
                    </div>
                  )}
                  {analysis.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Column mapping */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-secondary mb-2">
                  {t('Column Mapping')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {analysis.columns.map((col) => (
                    <div
                      key={col}
                      className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 rounded-lg border border-line bg-canvas/50 px-2.5 py-2 sm:py-1.5"
                    >
                      <span className="text-xs font-medium text-heading truncate flex-1" title={col}>
                        {col}
                      </span>
                      <select
                        value={mappingDraft[col] || ''}
                        onChange={(e) => handleColumnMapChange(col, e.target.value)}
                        className="w-full sm:w-[140px] rounded-md border border-input-border bg-input-bg px-1.5 py-1 text-[11px] text-heading shrink-0"
                      >
                        <option value="">{t('Ignore')}</option>
                        {analysis.available_fields.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label}{f.required ? ' *' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Row preview table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-secondary">
                    {t('Row Preview')} ({validSelectedRows.length}/{Math.min(analysis.valid_rows, maxBatch)} {t('selected')})
                  </p>
                  {analysis.valid_rows > 0 && (
                    <button
                      type="button"
                      onClick={toggleSelectAllValid}
                      className="text-[11px] font-semibold text-accent hover:underline"
                    >
                      {t('Toggle all valid')}
                    </button>
                  )}
                </div>
                <div className="rounded-xl border border-line overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[600px]">
                    <thead className="bg-canvas text-[11px] text-secondary border-b border-line">
                      <tr>
                        <th className="px-2.5 py-2 w-8">#</th>
                        <th className="px-2.5 py-2 w-20">{t('Status')}</th>
                        {analysis.available_fields
                          .filter((f) => Object.values(mappingDraft).includes(f.key))
                          .map((f) => (
                            <th key={f.key} className="px-2.5 py-2 whitespace-nowrap">
                              {f.label}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {analysis.rows.slice(0, 50).map((row) => {
                        const checked = selectedRows.has(row.row_index);
                        return (
                          <tr
                            key={row.row_index}
                            className={row.is_valid ? 'hover:bg-canvas/50' : 'bg-danger/5'}
                          >
                            <td className="px-2.5 py-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!row.is_valid}
                                onChange={() => toggleRow(row.row_index)}
                                className="rounded border-line accent-accent"
                              />
                            </td>
                            <td className="px-2.5 py-2 whitespace-nowrap">
                              {row.is_valid ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {t('Ready')}
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger"
                                  title={row.errors.join(' | ')}
                                >
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  {t('Fix')}
                                </span>
                              )}
                            </td>
                            {analysis.available_fields
                              .filter((f) => Object.values(mappingDraft).includes(f.key))
                              .map((f) => (
                                <td key={f.key} className="px-2.5 py-2 text-heading max-w-[180px] truncate">
                                  {row.mapped[f.key] !== undefined && row.mapped[f.key] !== null
                                    ? String(row.mapped[f.key])
                                    : '-'}
                                </td>
                              ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {analysis.rows.some((r) => !r.is_valid) && (
                  <p className="text-[11px] text-danger mt-1.5">
                    {analysis.rows
                      .filter((r) => !r.is_valid)
                      .slice(0, 3)
                      .map((r) => `Row ${r.row_index}: ${r.errors.join(', ')}`)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-line bg-canvas/60">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={
              !analysis ||
              !analysis.canImportModule ||
              validSelectedRows.length === 0 ||
              preparing ||
              analyzing
            }
            onClick={() => void handlePrepareImport()}
          >
            {preparing && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
            {t('Continue to Confirm')}
            {validSelectedRows.length > 0 ? ` (${validSelectedRows.length})` : ''}
          </Button>
        </div>
      </div>
    </div>
  );
};
