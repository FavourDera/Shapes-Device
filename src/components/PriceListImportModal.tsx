import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CommunityPriceItem, MerchantStore } from '../types/marketplace';
import { USD_TO_NGN_RATE } from '../data/shapesData';
import { appendMerchantPriceList } from '../utils/storeLinks';

const CATEGORIES = [
  'iPhones',
  'MacBooks',
  'Androids',
  'Windows',
  'Cameras',
  'Electronics',
  'Audio',
  'Wearables',
  'Accessories',
];

interface ParsedApiRow {
  category: string;
  model: string;
  spec: string;
  condition: string;
  priceUsd: number;
  originalPrice: number;
  originalCurrency: 'NGN' | 'USD';
  availability: 'In Stock' | 'Low Stock' | 'Pre-Order';
}

interface PriceListImportModalProps {
  open: boolean;
  merchant: MerchantStore | null;
  onClose: () => void;
  onPublished: (count: number, title: string) => void;
  onNotify: (msg: string) => void;
}

export function PriceListImportModal({
  open,
  merchant,
  onClose,
  onPublished,
  onNotify,
}: PriceListImportModalProps) {
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [currencyHint, setCurrencyHint] = useState<'auto' | 'NGN' | 'USD'>('auto');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [detectedCurrency, setDetectedCurrency] = useState<'NGN' | 'USD' | null>(null);
  const [sheetTitle, setSheetTitle] = useState('');
  const [rows, setRows] = useState<CommunityPriceItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && merchant) {
      setSheetTitle(`${merchant.storeName} Price List · ${new Date().toLocaleDateString()}`);
      setErrorMsg(null);
      setWarnings([]);
    }
  }, [open, merchant]);

  if (!open || !merchant) return null;

  const handleParse = async () => {
    setErrorMsg(null);
    setWarnings([]);

    if (mode === 'upload' && !selectedFile) {
      setErrorMsg('Select a Word (.docx), PDF (.pdf), CSV, or TXT file first.');
      return;
    }
    if (mode === 'paste' && !rawText.trim()) {
      setErrorMsg('Paste a table or price list text first.');
      return;
    }

    setParsing(true);
    try {
      let res: Response;
      if (mode === 'upload' && selectedFile) {
        const fd = new FormData();
        fd.append('file', selectedFile);
        fd.append('defaultCurrency', currencyHint);
        res = await fetch('/api/price-list/parse', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch('/api/price-list/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText, defaultCurrency: currencyHint }),
        });
      }

      const data = (await res.json()) as {
        items?: ParsedApiRow[];
        currencyDetected?: 'NGN' | 'USD';
        warnings?: string[];
        error?: string;
      };

      if (!res.ok) {
        setErrorMsg(data.error || 'Could not read that price list.');
        return;
      }

      const parsed = Array.isArray(data.items) ? data.items : [];
      if (parsed.length === 0) {
        setErrorMsg(
          'No device rows with prices were detected. Try pasting tab-separated or pipe-separated rows (Model | Specs | Condition | Price).',
        );
        setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
        return;
      }

      setDetectedCurrency(data.currencyDetected || 'USD');
      setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setRows(
        parsed.map((item, idx) => ({
          id: `imp_${Date.now()}_${idx}`,
          category: CATEGORIES.includes(item.category) ? item.category : 'Accessories',
          model: item.model,
          spec: item.spec || 'Standard',
          condition: item.condition || 'Mint Open-Box',
          price: Math.max(1, Math.round(item.priceUsd)),
          availability: item.availability || 'In Stock',
        })),
      );
      if (mode === 'upload' && selectedFile) {
        const base = selectedFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (base) setSheetTitle(base);
      }
      onNotify(`Extracted ${parsed.length} device prices.`);
    } catch {
      setErrorMsg('Network error while reading document.');
    } finally {
      setParsing(false);
    }
  };

  const handleUpdateRow = (id: string, field: keyof CommunityPriceItem, val: string | number) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `imp_${Date.now()}_add`,
        category: 'iPhones',
        model: '',
        spec: '256GB',
        condition: 'Brand New',
        price: 500,
        availability: 'In Stock',
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handlePublish = () => {
    const valid = rows.filter((r) => r.model.trim() && Number(r.price) > 0);
    if (valid.length === 0) {
      setErrorMsg('Keep at least one valid row with a model name and price.');
      return;
    }
    const title = sheetTitle.trim() || `${merchant.storeName} Price List`;
    appendMerchantPriceList(
      merchant.id,
      title,
      `Imported ${valid.length} items${detectedCurrency ? ` (${detectedCurrency} source)` : ''}. Tap any row to request or enquire directly.`,
      valid,
    );
    setRows([]);
    setSelectedFile(null);
    setRawText('');
    onPublished(valid.length, title);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import price list document or table"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-4xl max-h-[90dvh] flex flex-col bg-[#F7F7F5] dark:bg-[#111110] text-[#141413] dark:text-[#F4F4F0] rounded-t-3xl sm:rounded-2xl border border-[#E4E4E0] dark:border-[#2A2A27] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white dark:bg-[#191918] border-b border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold truncate">
              Import Price List
            </h2>
            <p className="text-xs text-[#686763] dark:text-[#A1A19B] truncate">
              {merchant.storeName} · Word (.docx), PDF, CSV, or pasted table
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close price list importer"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-[#EBEBE6] dark:hover:bg-[#232320] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Source Mode Switch + Currency Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27]">
              <button
                type="button"
                onClick={() => {
                  setMode('upload');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'upload'
                    ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                    : 'text-[#686763] dark:text-[#A1A19B]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('paste');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'paste'
                    ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                    : 'text-[#686763] dark:text-[#A1A19B]'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste Table</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#686763] dark:text-[#A1A19B]">Prices in:</span>
              <select
                value={currencyHint}
                onChange={(e) => setCurrencyHint(e.target.value as 'auto' | 'NGN' | 'USD')}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] font-medium focus:outline-none"
              >
                <option value="auto">Auto-detect (₦ / $)</option>
                <option value="NGN">Nigerian Naira (₦)</option>
                <option value="USD">US Dollars ($)</option>
              </select>
            </div>
          </div>

          {mode === 'upload' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) {
                  setSelectedFile(dropped);
                  setErrorMsg(null);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-[#D6D6D0] dark:border-[#343430] hover:border-[#D94E28] bg-white dark:bg-[#191918] p-6 sm:p-8 text-center cursor-pointer transition-colors space-y-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pdf,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  setErrorMsg(null);
                }}
              />
              {selectedFile ? (
                <>
                  <FileSpreadsheet className="w-8 h-8 text-[#D94E28] mx-auto" />
                  <p className="text-sm font-semibold">{selectedFile.name}</p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Click to choose another file
                  </p>
                </>
              ) : (
                <>
                  <FileText className="w-8 h-8 text-[#686763] dark:text-[#A1A19B] mx-auto" />
                  <p className="text-sm font-semibold">
                    Drop a Word (.docx), PDF, or CSV price list table here
                  </p>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    Or click to browse from your device (up to 10 MB)
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder={`Paste a table from Word, Excel, Docs, or PDF. Example:\nModel | Spec | Condition | Price\niPhone 15 Pro | 256GB | UK Used | ₦1,250,000\nMacBook Pro M3 | 16GB / 512GB | Brand New | $1,899\nGalaxy S24 Ultra | 512GB | Mint Open-Box | ₦1,420,000`}
                className="w-full rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] p-3.5 text-xs sm:text-sm font-mono focus:outline-none focus:border-[#D94E28] resize-y"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={parsing}
              onClick={() => void handleParse()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D94E28] text-white text-xs sm:text-sm font-semibold hover:bg-[#BF411F] disabled:opacity-55"
            >
              {parsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reading price table...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Extract Prices</span>
                </>
              )}
            </button>

            {detectedCurrency && rows.length > 0 && (
              <span className="text-xs text-[#686763] dark:text-[#A1A19B]">
                Detected {detectedCurrency} prices · Stored cleanly with live ₦ / $ conversion
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              {warnings.join(' ')}
            </div>
          )}

          {/* Editable Preview Table */}
          {rows.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#E4E4E0] dark:border-[#2A2A27]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  placeholder="Price list title"
                  className="flex-1 min-w-[220px] px-3 py-2 text-sm font-semibold rounded-xl bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] focus:outline-none focus:border-[#D94E28]"
                />
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#D94E28] rounded-lg hover:bg-[#D94E28]/10"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add row</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#E4E4E0] dark:border-[#2A2A27] bg-white dark:bg-[#191918] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E4E0] dark:border-[#2A2A27] bg-[#FAF9F6] dark:bg-[#141413] font-mono text-[10px] uppercase tracking-wider text-[#686763] dark:text-[#A1A19B]">
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Model</th>
                      <th className="py-2.5 px-3">Specs</th>
                      <th className="py-2.5 px-3">Condition</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">USD ($)</th>
                      <th className="py-2.5 px-3 text-right">NGN (₦)</th>
                      <th className="py-2.5 px-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b last:border-b-0 border-[#F0F0EC] dark:border-[#262623]"
                      >
                        <td className="p-2">
                          <select
                            value={row.category || 'iPhones'}
                            onChange={(e) => handleUpdateRow(row.id, 'category', e.target.value)}
                            className="px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2 min-w-[160px]">
                          <input
                            type="text"
                            value={row.model}
                            onChange={(e) => handleUpdateRow(row.id, 'model', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                          />
                        </td>
                        <td className="p-2 min-w-[110px]">
                          <input
                            type="text"
                            value={row.spec}
                            onChange={(e) => handleUpdateRow(row.id, 'spec', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                          />
                        </td>
                        <td className="p-2 min-w-[115px]">
                          <input
                            type="text"
                            value={row.condition}
                            onChange={(e) => handleUpdateRow(row.id, 'condition', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={row.availability}
                            onChange={(e) =>
                              handleUpdateRow(
                                row.id,
                                'availability',
                                e.target.value as CommunityPriceItem['availability'],
                              )
                            }
                            className="px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]"
                          >
                            <option value="In Stock">In Stock</option>
                            <option value="Low Stock">Low Stock</option>
                            <option value="Pre-Order">Pre-Order</option>
                          </select>
                        </td>
                        <td className="p-2 text-right min-w-[85px]">
                          <input
                            type="number"
                            min={1}
                            value={row.price || ''}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'price', Number(e.target.value))
                            }
                            className="w-full text-right font-mono px-2 py-1.5 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] tabular-nums"
                          />
                        </td>
                        <td className="p-2 text-right font-mono tabular-nums text-[#686763] dark:text-[#A1A19B] whitespace-nowrap">
                          ₦{Math.round((Number(row.price) || 0) * USD_TO_NGN_RATE).toLocaleString()}
                        </td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            aria-label="Remove row"
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1.5 text-[#686763] hover:text-[#D94E28]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white dark:bg-[#191918] border-t border-[#E4E4E0] dark:border-[#2A2A27] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#686763] dark:text-[#A1A19B] tabular-nums">
            {rows.length > 0 ? `${rows.length} items ready` : 'Upload or paste to extract items'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#E4E4E0] dark:border-[#2A2A27] text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] text-xs font-semibold disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Update Price List</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
