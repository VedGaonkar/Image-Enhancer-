import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Info,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  ComparisonMode,
  EnhancementOptions,
  JobProgressEvent,
  JobResponse,
  ModelInfo,
} from '../types/resolve';
import {
  controlJob,
  createSingleJob,
  fetchJob,
  fetchModels,
  reprocessJob,
  subscribeJobEvents,
} from '../lib/api';
import { createThumbnailDataUrl, saveHistoryEntry } from '../lib/historyDb';
import { useSettings } from '../context/SettingsContext';
import { PageTransition } from '../components/layout/PageTransition';
import { UploadDropzone } from '../components/studio/UploadDropzone';
import { SettingsPanel } from '../components/studio/SettingsPanel';
import { InfoDashboard } from '../components/studio/InfoDashboard';
import { FloatingToolbar } from '../components/studio/FloatingToolbar';
import { ProcessingOverlay } from '../components/studio/ProcessingOverlay';
import { ExportModal } from '../components/studio/ExportModal';
import { ComparisonViewport } from '../components/comparison/ComparisonViewport';
import { BottomSheet } from '../components/ui/BottomSheet';

interface LocalImageItem {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

export const StudioPage: React.FC = () => {
  const { prefs } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const [options, setOptions] = useState<EnhancementOptions>(prefs.defaultOptions);
  const [models, setModels] = useState<ModelInfo[]>([]);

  const [localImage, setLocalImage] = useState<LocalImageItem | null>(null);
  const [queuedExtras, setQueuedExtras] = useState<File[]>([]);
  const [job, setJob] = useState<JobResponse | null>(null);
  const [progressEvent, setProgressEvent] = useState<JobProgressEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [compareMode, setCompareMode] = useState<ComparisonMode>('slider');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pixelInspect, setPixelInspect] = useState(false);
  const [justRevealed, setJustRevealed] = useState(false);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<'settings' | 'info' | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const unsubRef = useRef<(() => void) | null>(null);
  const savedJobRef = useRef<string | null>(null);

  useEffect(() => {
    fetchModels()
      .then(setModels)
      .catch(() => {
        // backend may still be starting
      });
  }, []);

  useEffect(() => {
    const state = location.state as { presetOptions?: EnhancementOptions } | null;
    if (state?.presetOptions) {
      setOptions(state.presetOptions);
    }
  }, [location.state]);

  useEffect(() => {
    return () => {
      unsubRef.current?.();
      if (localImage?.previewUrl) URL.revokeObjectURL(localImage.previewUrl);
    };
  }, [localImage?.previewUrl]);

  const loadLocalFile = useCallback((files: File[]) => {
    if (files.length === 0) return;
    const primary = files[0];
    setQueuedExtras(files.slice(1));
    setErrorMsg(null);
    setJob(null);
    setProgressEvent(null);
    setJustRevealed(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });

    const url = URL.createObjectURL(primary);
    const img = new Image();
    img.onload = () => {
      setLocalImage((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          file: primary,
          previewUrl: url,
          width: img.naturalWidth,
          height: img.naturalHeight,
        };
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg('Failed to decode the selected image preview.');
    };
    img.src = url;
  }, []);

  const attachJobStream = useCallback((jobId: string) => {
    unsubRef.current?.();
    unsubRef.current = subscribeJobEvents(
      jobId,
      async (ev) => {
        setProgressEvent(ev);
        if (ev.status === 'completed' || ev.status === 'failed' || ev.status === 'cancelled') {
          try {
            const latest = await fetchJob(jobId);
            setJob(latest);
            if (ev.status === 'completed') {
              setJustRevealed(true);
              window.setTimeout(() => setJustRevealed(false), 1200);
              if (savedJobRef.current !== `${jobId}:${latest.updated_at}`) {
                savedJobRef.current = `${jobId}:${latest.updated_at}`;
                const [beforeThumb, afterThumb] = await Promise.all([
                  createThumbnailDataUrl(latest.input_url),
                  latest.output_url
                    ? createThumbnailDataUrl(latest.output_url)
                    : Promise.resolve(''),
                ]);
                await saveHistoryEntry({
                  id: `${latest.job_id}_${Math.round(latest.updated_at)}`,
                  jobId: latest.job_id,
                  filename: latest.original_filename,
                  createdAt: latest.updated_at,
                  options: latest.options,
                  metrics: latest.metrics,
                  beforeThumbDataUrl: beforeThumb,
                  afterThumbDataUrl: afterThumb,
                  outputUrl: latest.output_url,
                  downloadUrl: latest.download_url,
                });
              }
            } else if (ev.status === 'failed') {
              setErrorMsg(latest.error || ev.error || 'Processing failed.');
            }
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Could not fetch job state');
          }
        }
      },
      async () => {
        try {
          const latest = await fetchJob(jobId);
          setJob(latest);
          if (latest.status === 'failed') {
            setErrorMsg(latest.error || 'Processing failed.');
          }
        } catch {
          // ignore
        }
      }
    );
  }, []);

  const runProcessing = useCallback(
    async (overrideOpts?: Partial<EnhancementOptions>) => {
      const merged = overrideOpts ? { ...options, ...overrideOpts } : options;
      if (overrideOpts) setOptions(merged);
      setErrorMsg(null);
      setJustRevealed(false);

      try {
        let created: JobResponse;
        if (job && localImage && job.original_filename === localImage.file.name) {
          created = await reprocessJob(job.job_id, merged);
        } else if (localImage) {
          created = await createSingleJob(localImage.file, merged);
        } else {
          return;
        }
        setJob(created);
        setProgressEvent({
          job_id: created.job_id,
          status: created.status,
          stage: created.stage,
          stage_index: created.stage_index,
          total_stages: 5,
          progress: created.progress,
          message: created.message,
          error: null,
        });
        attachJobStream(created.job_id);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to start AI processing.');
      }
    },
    [attachJobStream, job, localImage, options]
  );

  const isProcessing =
    job?.status === 'queued' ||
    job?.status === 'processing' ||
    job?.status === 'paused';

  const origW = job?.metrics.original_width ?? localImage?.width ?? 0;
  const origH = job?.metrics.original_height ?? localImage?.height ?? 0;

  const syntheticMetrics = useMemo(() => {
    if (job) return job.metrics;
    if (!localImage) return null;
    return {
      original_width: localImage.width,
      original_height: localImage.height,
      enhanced_width: null,
      enhanced_height: null,
      original_size_bytes: localImage.file.size,
      enhanced_size_bytes: null,
      original_megapixels: Number(
        ((localImage.width * localImage.height) / 1_000_000).toFixed(2)
      ),
      enhanced_megapixels: null,
      upscale_multiplier: null,
      pixel_increase_percent: null,
      processing_time_ms: null,
      model_used: null,
      model_display_name: null,
      face_restoration_used: false,
      output_format: options.output_format,
      device_used: null,
    };
  }, [job, localImage, options.output_format]);

  const beforeSrc = job?.input_url ?? localImage?.previewUrl ?? '';
  const afterSrc = job?.status === 'completed' ? job.output_url : null;

  return (
    <PageTransition className="h-[calc(100vh-64px)] flex flex-col overflow-hidden">
      {/* Main 3-Zone Editorial Workspace */}
      <div className="flex-1 min-h-0 flex relative px-3 sm:px-5 pb-3 gap-3">
        {/* Left Collapsible Settings Sidebar (Desktop) */}
        <motion.aside
          animate={{ width: leftOpen ? 304 : 0, opacity: leftOpen ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          className="hidden lg:block shrink-0 overflow-hidden"
        >
          <div className="w-[304px] h-full rounded-2xl border border-border bg-bg-secondary/80 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-border">
              <span className="font-display text-xs font-medium uppercase tracking-[0.18em] text-text-primary">
                Parameters
              </span>
              <button
                type="button"
                onClick={() => setLeftOpen(false)}
                aria-label="Collapse settings panel"
                className="p-1 rounded-md text-text-secondary hover:text-text-primary"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <SettingsPanel
                options={options}
                onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
                origWidth={origW}
                origHeight={origH}
                models={models}
                onRun={() => runProcessing()}
                isProcessing={Boolean(isProcessing)}
                hasImage={Boolean(localImage)}
                hasResult={Boolean(afterSrc)}
              />
            </div>
          </div>
        </motion.aside>

        {/* Centre Interactive Image Canvas */}
        <main className="relative flex-1 min-w-0 rounded-2xl border border-border bg-bg-secondary/35 flex flex-col overflow-hidden">
          {/* Canvas Top Action Strip */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border/70 bg-bg-secondary/40 z-20">
            <div className="flex items-center gap-2">
              {!leftOpen && (
                <button
                  type="button"
                  onClick={() => setLeftOpen(true)}
                  className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border text-[11px] text-text-secondary hover:text-text-primary"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  Settings
                </button>
              )}
              {localImage && (
                <label className="cursor-pointer px-3 py-1 rounded-full border border-border text-[11px] text-text-secondary hover:text-text-primary flex items-center gap-1.5">
                  <Upload className="w-3 h-3" />
                  Replace Image
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) loadLocalFile(Array.from(e.target.files));
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
              {queuedExtras.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    navigate('/batch', { state: { initialFiles: [localImage?.file, ...queuedExtras].filter(Boolean) } })
                  }
                  className="px-3 py-1 rounded-full border border-accent/40 bg-accent/10 text-[11px] font-mono text-accent flex items-center gap-1.5"
                >
                  <Layers className="w-3 h-3" />+{queuedExtras.length} queued · Open Batch
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!rightOpen && (
                <button
                  type="button"
                  onClick={() => setRightOpen(true)}
                  className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border text-[11px] text-text-secondary hover:text-text-primary"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  Info
                </button>
              )}
              {/* Mobile Sheet Triggers */}
              <button
                type="button"
                onClick={() => setMobileSheet('settings')}
                className="lg:hidden px-3 py-1 rounded-full border border-border text-xs text-text-primary flex items-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                Controls
              </button>
              <button
                type="button"
                onClick={() => setMobileSheet('info')}
                className="lg:hidden px-3 py-1 rounded-full border border-border text-xs text-text-primary flex items-center gap-1.5"
              >
                <Info className="w-3.5 h-3.5" />
                Info
              </button>
            </div>
          </div>

          {/* Canvas Body */}
          <div className="relative flex-1 min-h-0">
            {!localImage ? (
              <div className="h-full flex items-center justify-center p-6">
                <div className="w-full max-w-xl">
                  <UploadDropzone onFilesSelected={loadLocalFile} multiple />
                </div>
              </div>
            ) : (
              <motion.div
                key={localImage.previewUrl}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                className="w-full h-full"
              >
                <ComparisonViewport
                  beforeSrc={beforeSrc}
                  afterSrc={afterSrc}
                  aspectWidth={job?.metrics.enhanced_width ?? origW}
                  aspectHeight={job?.metrics.enhanced_height ?? origH}
                  mode={compareMode}
                  onModeChange={setCompareMode}
                  zoom={zoom}
                  onZoomChange={setZoom}
                  pan={pan}
                  onPanChange={setPan}
                  pixelInspect={pixelInspect}
                  justRevealed={justRevealed}
                  title={localImage.file.name}
                />
              </motion.div>
            )}

            {isProcessing && job && (
              <ProcessingOverlay
                event={progressEvent}
                onPause={() => controlJob(job.job_id, 'pause').then(setJob)}
                onResume={() => controlJob(job.job_id, 'resume').then(setJob)}
                onCancel={() => controlJob(job.job_id, 'cancel').then(setJob)}
              />
            )}

            {errorMsg && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 max-w-md liquid-glass border-red-500/40 rounded-xl px-4 py-2.5 text-xs text-red-400 font-mono">
                {errorMsg}
              </div>
            )}

            {/* Floating Bottom Editing Toolbar */}
            {localImage && (
              <div className="pointer-events-none absolute bottom-4 inset-x-4 z-20 flex justify-center">
                <div className="pointer-events-auto">
                  <FloatingToolbar
                    mode={compareMode}
                    onModeChange={setCompareMode}
                    zoom={zoom}
                    onZoomChange={setZoom}
                    onResetViewport={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    pixelInspect={pixelInspect}
                    onTogglePixelInspect={() => setPixelInspect((p) => !p)}
                    hasResult={Boolean(afterSrc)}
                    onOpenExport={() => setExportOpen(true)}
                  />
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Right Collapsible Image Info Panel (Desktop) */}
        <motion.aside
          animate={{ width: rightOpen ? 268 : 0, opacity: rightOpen ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          className="hidden lg:block shrink-0 overflow-hidden"
        >
          <div className="w-[268px] h-full rounded-2xl border border-border bg-bg-secondary/80 p-4 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-border">
              <span className="font-display text-xs font-medium uppercase tracking-[0.18em] text-text-primary">
                Information
              </span>
              <button
                type="button"
                onClick={() => setRightOpen(false)}
                aria-label="Collapse info panel"
                className="p-1 rounded-md text-text-secondary hover:text-text-primary"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>
            <InfoDashboard metrics={syntheticMetrics} filename={localImage?.file.name} />
          </div>
        </motion.aside>
      </div>

      {/* Mobile Bottom-Sheet Drawers */}
      <BottomSheet
        open={mobileSheet === 'settings'}
        title="Enhancement Settings"
        onClose={() => setMobileSheet(null)}
      >
        <SettingsPanel
          options={options}
          onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
          origWidth={origW}
          origHeight={origH}
          models={models}
          onRun={() => {
            setMobileSheet(null);
            runProcessing();
          }}
          isProcessing={Boolean(isProcessing)}
          hasImage={Boolean(localImage)}
          hasResult={Boolean(afterSrc)}
        />
      </BottomSheet>

      <BottomSheet
        open={mobileSheet === 'info'}
        title="Image Telemetry"
        onClose={() => setMobileSheet(null)}
      >
        <InfoDashboard metrics={syntheticMetrics} filename={localImage?.file.name} />
      </BottomSheet>

      <ExportModal
        open={exportOpen}
        job={job}
        options={options}
        onClose={() => setExportOpen(false)}
        onReprocessForExport={async (patch) => {
          await runProcessing(patch);
        }}
      />
    </PageTransition>
  );
};
