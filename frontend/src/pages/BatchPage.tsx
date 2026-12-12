import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  Download,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  EnhancementOptions,
  JobResponse,
  ModelInfo,
} from '../types/resolve';
import {
  controlJob,
  createBatchJobs,
  deleteJob,
  fetchJob,
  fetchModels,
  getBatchZipUrl,
  subscribeJobEvents,
} from '../lib/api';
import { formatBytes, formatDurationMs } from '../lib/format';
import { useSettings } from '../context/SettingsContext';
import { PageTransition } from '../components/layout/PageTransition';
import { UploadDropzone } from '../components/studio/UploadDropzone';
import { SettingsPanel } from '../components/studio/SettingsPanel';

export const BatchPage: React.FC = () => {
  const { prefs } = useSettings();
  const location = useLocation();

  const [options, setOptions] = useState<EnhancementOptions>(prefs.defaultOptions);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [batchId, setBatchId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const subsRef = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    fetchModels().then(setModels).catch(() => {});
    return () => {
      subsRef.current.forEach((unsub) => unsub());
      subsRef.current.clear();
    };
  }, []);

  const watchJob = useCallback((jobId: string) => {
    if (subsRef.current.has(jobId)) return;
    const unsub = subscribeJobEvents(
      jobId,
      async (ev) => {
        setJobs((prev) =>
          prev.map((j) =>
            j.job_id === jobId
              ? {
                  ...j,
                  status: ev.status,
                  stage: ev.stage,
                  stage_index: ev.stage_index,
                  progress: ev.progress,
                  message: ev.message,
                  error: ev.error,
                }
              : j
          )
        );
        if (ev.status === 'completed' || ev.status === 'failed' || ev.status === 'cancelled') {
          try {
            const full = await fetchJob(jobId);
            setJobs((prev) => prev.map((j) => (j.job_id === jobId ? full : j)));
          } catch {
            // ignore
          }
          subsRef.current.delete(jobId);
        }
      },
      () => {
        subsRef.current.delete(jobId);
      }
    );
    subsRef.current.set(jobId, unsub);
  }, []);

  const enqueueFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setSubmitting(true);
      setError(null);
      try {
        const res = await createBatchJobs(files, options, batchId);
        setBatchId(res.batch_id);
        setJobs((prev) => [...prev, ...res.jobs]);
        for (const j of res.jobs) {
          watchJob(j.job_id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to queue batch.');
      } finally {
        setSubmitting(false);
      }
    },
    [batchId, options, watchJob]
  );

  useEffect(() => {
    const state = location.state as { initialFiles?: File[] } | null;
    if (state?.initialFiles && state.initialFiles.length > 0) {
      enqueueFiles(state.initialFiles);
    }
    // run once on navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleControl = async (
    jobId: string,
    action: 'pause' | 'resume' | 'cancel' | 'retry'
  ) => {
    try {
      const updated = await controlJob(jobId, action);
      setJobs((prev) => prev.map((j) => (j.job_id === jobId ? updated : j)));
      if (action === 'retry' || action === 'resume') {
        watchJob(jobId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleRemove = async (jobId: string) => {
    subsRef.current.get(jobId)?.();
    subsRef.current.delete(jobId);
    try {
      await deleteJob(jobId);
    } catch {
      // ignore if already gone
    }
    setJobs((prev) => prev.filter((j) => j.job_id !== jobId));
  };

  const completedJobs = jobs.filter((j) => j.status === 'completed');

  return (
    <PageTransition className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Batch Queue
          </div>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-text-primary">
            Multi-Image Super-Resolution
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Queue multiple images sequentially on your GPU/CPU and export all results as a ZIP archive.
          </p>
        </div>

        {completedJobs.length > 0 && (
          <a
            href={getBatchZipUrl(completedJobs.map((j) => j.job_id))}
            download={`resolve_batch_${completedJobs.length}.zip`}
            className="px-5 py-2.5 rounded-full bg-accent text-accent-ink text-xs font-medium flex items-center gap-2 hover:opacity-90"
          >
            <Archive className="w-4 h-4" />
            Download All Completed ({completedJobs.length})
          </a>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Batch Settings Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-border bg-bg-secondary/75 p-5">
          <div className="text-xs font-display uppercase tracking-widest text-text-primary pb-3 mb-4 border-b border-border">
            Batch Preset & Enhancement
          </div>
          <SettingsPanel
            options={options}
            onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
            origWidth={1024}
            origHeight={1024}
            models={models}
            onRun={() => {}}
            isProcessing={submitting}
            hasImage={false}
            hasResult={false}
          />
        </aside>

        {/* Dropzone + Queue List */}
        <div className="lg:col-span-8 space-y-6">
          <UploadDropzone
            compact
            multiple
            onFilesSelected={enqueueFiles}
            title="Drop images to add to the processing queue"
            subtitle="Files added here automatically inherit the batch settings on the left."
          />

          {error && (
            <div className="p-3 rounded-xl border border-red-500/40 bg-red-500/10 text-xs font-mono text-red-400">
              {error}
            </div>
          )}

          {jobs.length === 0 ? (
            <div className="rounded-2xl border border-border/70 p-12 text-center text-sm text-text-secondary">
              Your batch queue is empty. Drop multiple JPG, PNG, or WebP files above to begin.
            </div>
          ) : (
            <div className="space-y-3">
              {jobs.map((item) => (
                <div
                  key={item.job_id}
                  className="rounded-xl border border-border bg-bg-secondary/60 p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <img
                    src={item.output_url || item.input_url}
                    alt={item.original_filename}
                    className="w-16 h-16 rounded-lg object-cover border border-border shrink-0 bg-bg-primary"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-text-primary truncate">
                        {item.original_filename}
                      </span>
                      <span className="font-mono text-[11px] uppercase text-accent shrink-0">
                        {item.status} · {Math.round(item.progress)}%
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-text-secondary">
                      <span>
                        {item.metrics.original_width}×{item.metrics.original_height}
                        {item.metrics.enhanced_width
                          ? ` → ${item.metrics.enhanced_width}×${item.metrics.enhanced_height}`
                          : ''}
                      </span>
                      <span>{formatBytes(item.metrics.original_size_bytes)}</span>
                      {item.metrics.processing_time_ms && (
                        <span>{formatDurationMs(item.metrics.processing_time_ms)}</span>
                      )}
                      {item.metrics.model_display_name && (
                        <span className="text-text-primary">{item.metrics.model_display_name}</span>
                      )}
                    </div>

                    <div className="h-1 w-full rounded-full bg-border overflow-hidden">
                      <div
                        style={{ width: `${item.progress}%` }}
                        className={`h-full transition-all duration-300 ${
                          item.status === 'failed' ? 'bg-red-400' : 'bg-accent'
                        }`}
                      />
                    </div>

                    <div className="text-[11px] text-text-secondary">
                      {item.error ? (
                        <span className="text-red-400">{item.error}</span>
                      ) : (
                        `${item.stage} — ${item.message}`
                      )}
                    </div>
                  </div>

                  {/* Item Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(item.status === 'queued' || item.status === 'processing') && (
                      <button
                        type="button"
                        onClick={() => handleControl(item.job_id, 'pause')}
                        title="Pause"
                        className="p-2 rounded-full border border-border text-text-secondary hover:text-text-primary"
                      >
                        <Pause className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {item.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() => handleControl(item.job_id, 'resume')}
                        title="Resume"
                        className="p-2 rounded-full border border-border text-accent hover:border-accent"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(item.status === 'queued' ||
                      item.status === 'processing' ||
                      item.status === 'paused') && (
                      <button
                        type="button"
                        onClick={() => handleControl(item.job_id, 'cancel')}
                        title="Cancel"
                        className="p-2 rounded-full border border-border text-red-400 hover:border-red-400"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(item.status === 'failed' || item.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => handleControl(item.job_id, 'retry')}
                        title="Retry"
                        className="p-2 rounded-full border border-border text-accent hover:border-accent"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {item.status === 'completed' && item.download_url && (
                      <a
                        href={item.download_url}
                        download
                        title="Download"
                        className="p-2 rounded-full bg-accent text-accent-ink hover:opacity-90"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {item.status === 'completed' && (
                      <CheckCircle2 className="w-4 h-4 text-accent mx-1" />
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemove(item.job_id)}
                      title="Remove from queue"
                      className="p-2 rounded-full border border-border text-text-secondary hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
};
