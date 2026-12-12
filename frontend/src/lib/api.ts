import {
  EnhancementOptions,
  HealthResponse,
  JobProgressEvent,
  JobResponse,
  ModelInfo,
} from '../types/resolve';

const API_BASE = '/api';

async function parseError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (data?.detail?.message) return data.detail.message;
    if (data?.message) return data.message;
  } catch {
    // ignore JSON error
  }
  return `Request failed (${res.status})`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchModels(): Promise<ModelInfo[]> {
  const res = await fetch(`${API_BASE}/models`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function downloadModelWeights(modelId: string): Promise<ModelInfo> {
  const res = await fetch(`${API_BASE}/models/${modelId}/download`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function cleanupTempFiles(): Promise<{ removed: number }> {
  const res = await fetch(`${API_BASE}/health/cleanup`, { method: 'POST' });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createSingleJob(
  file: File,
  options: EnhancementOptions
): Promise<JobResponse> {
  const form = new FormData();
  form.append('file', file);
  form.append('options', JSON.stringify(options));
  const res = await fetch(`${API_BASE}/jobs`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function reprocessJob(
  jobId: string,
  options: EnhancementOptions
): Promise<JobResponse> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/reprocess`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchJob(jobId: string): Promise<JobResponse> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createBatchJobs(
  files: File[],
  options: EnhancementOptions,
  batchId?: string
): Promise<{ batch_id: string; jobs: JobResponse[] }> {
  const form = new FormData();
  for (const file of files) {
    form.append('files', file);
  }
  form.append('options', JSON.stringify(options));
  if (batchId) form.append('batch_id', batchId);
  const res = await fetch(`${API_BASE}/batch`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchBatchJobs(batchId: string): Promise<JobResponse[]> {
  const res = await fetch(`${API_BASE}/batch/${batchId}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function controlJob(
  jobId: string,
  action: 'pause' | 'resume' | 'cancel' | 'retry'
): Promise<JobResponse> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/${action}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function deleteJob(jobId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await parseError(res));
}

export function getBatchZipUrl(jobIds: string[]): string {
  const params = new URLSearchParams();
  for (const id of jobIds) params.append('job_ids', id);
  return `${API_BASE}/batch/download-zip?${params.toString()}`;
}

export function subscribeJobEvents(
  jobId: string,
  onEvent: (ev: JobProgressEvent) => void,
  onError?: () => void
): () => void {
  const es = new EventSource(`${API_BASE}/jobs/${jobId}/events`);
  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data) as JobProgressEvent;
      onEvent(parsed);
      if (
        parsed.status === 'completed' ||
        parsed.status === 'failed' ||
        parsed.status === 'cancelled'
      ) {
        es.close();
      }
    } catch {
      // ignore malformed event
    }
  };
  es.onerror = () => {
    es.close();
    onError?.();
  };
  return () => es.close();
}
