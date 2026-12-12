import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Download, Search, Trash2 } from 'lucide-react';
import { HistoryEntry } from '../types/resolve';
import {
  clearAllHistory,
  deleteHistoryEntry,
  getAllHistoryEntries,
} from '../lib/historyDb';
import { formatBytes, formatDateTime, formatDurationMs } from '../lib/format';
import { PageTransition } from '../components/layout/PageTransition';

export const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await getAllHistoryEntries();
      setEntries(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = entries.filter((e) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      e.filename.toLowerCase().includes(q) ||
      (e.metrics.model_display_name ?? '').toLowerCase().includes(q)
    );
  });

  const handleDelete = async (id: string) => {
    await deleteHistoryEntry(id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClear = async () => {
    await clearAllHistory();
    setEntries([]);
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Local Archive
          </div>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-text-primary">
            Processing History
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Stored locally in your browser via IndexedDB. Server temp files auto-purge after 1 hour.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter filename or model..."
              className="pl-8 pr-3 py-2 rounded-full border border-border bg-bg-secondary text-xs text-text-primary focus:outline-none focus:border-accent"
            />
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2 rounded-full border border-border text-xs text-text-secondary hover:text-red-400 hover:border-red-400 transition-colors"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-text-secondary font-mono">
          Loading local history...
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center space-y-4">
          <p className="text-sm text-text-secondary">
            {entries.length === 0
              ? 'No enhanced images recorded yet.'
              : 'No history entries match your filter.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className="px-5 py-2.5 rounded-full bg-accent text-accent-ink text-xs font-medium"
          >
            Open Studio
          </button>
        </div>
      ) : (
        <div className="mt-8 divide-y divide-border border-t border-b border-border">
          {filtered.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(0.25, idx * 0.03) }}
              className="py-5 flex flex-col md:flex-row md:items-center gap-5"
            >
              <div className="flex items-center gap-2 shrink-0">
                {item.beforeThumbDataUrl ? (
                  <img
                    src={item.beforeThumbDataUrl}
                    alt={`${item.filename} original`}
                    className="w-16 h-16 rounded-lg object-cover border border-border"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg border border-border bg-bg-secondary" />
                )}
                {item.afterThumbDataUrl ? (
                  <img
                    src={item.afterThumbDataUrl}
                    alt={`${item.filename} enhanced`}
                    className="w-16 h-16 rounded-lg object-cover border border-accent/40"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg border border-border bg-bg-secondary" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-display text-base font-medium text-text-primary truncate">
                    {item.filename}
                  </span>
                  <span className="font-mono text-[11px] text-accent">
                    {item.metrics.original_width}×{item.metrics.original_height} →{' '}
                    {item.metrics.enhanced_width}×{item.metrics.enhanced_height}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-text-secondary">
                  <span>{item.metrics.model_display_name ?? 'AI Model'}</span>
                  <span>{formatDurationMs(item.metrics.processing_time_ms)}</span>
                  <span>{formatBytes(item.metrics.enhanced_size_bytes)}</span>
                  <span>{formatDateTime(item.createdAt)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    navigate('/studio', { state: { presetOptions: item.options } })
                  }
                  className="px-3.5 py-2 rounded-full border border-border text-xs text-text-primary hover:border-accent flex items-center gap-1.5"
                >
                  Reuse Preset
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                {item.downloadUrl && (
                  <a
                    href={item.downloadUrl}
                    download
                    className="p-2 rounded-full border border-border text-text-primary hover:border-accent"
                    title="Download if still cached in temp storage"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-2 rounded-full border border-border text-text-secondary hover:text-red-400"
                  aria-label="Delete entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </PageTransition>
  );
};
