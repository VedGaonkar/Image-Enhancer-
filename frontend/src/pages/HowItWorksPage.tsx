import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PageTransition } from '../components/layout/PageTransition';
import { useSettings } from '../context/SettingsContext';

gsap.registerPlugin(ScrollTrigger);

const PIPELINE_STEPS = [
  {
    num: '01',
    title: 'Analysing Image & Degradation Profile',
    detail:
      'Before running neural inference, RESOLVE inspects Laplacian sharpness, high-pass noise variance, luminance distribution, flat-gradient illustration characteristics, and facial regions so automatic mode selects the exact network and denoising threshold.',
  },
  {
    num: '02',
    title: 'Pre-Inference Signal Conditioning',
    detail:
      'Optional edge-preserving bilateral/NLM noise reduction, JPEG de-blocking, mild deconvolution blur recovery, and Lab luminance shadow lift prepare the image before upscaling so compression artifacts are not amplified.',
  },
  {
    num: '03',
    title: 'Overlap-Tiled Neural Super-Resolution',
    detail:
      'PyTorch runs genuine Real-ESRGAN (RRDBNet / SRVGGNetCompact) or SwinIR Transformer weights over overlapping tiles with 32px border padding, keeping VRAM usage bounded even when upscaling large photos to 4K UHD.',
  },
  {
    num: '04',
    title: 'Facial Restoration & Exact Dimension Fitting',
    detail:
      'When enabled, GFPGAN v1.4 restores aligned facial regions and blends them seamlessly to preserve subject identity. Non-native scaling targets (3×, 1080p, 2K, 4K) are fitted using high-precision Lanczos resampling without cropping or stretching.',
  },
  {
    num: '05',
    title: 'Chromatic Lock & Lossless Mastering',
    detail:
      'Lab colour-channel alignment preserves original colour grading, followed by subtle micro-contrast and halo-free sharpening, then clean PNG, JPG, or WebP encoding with optional EXIF/ICC metadata preservation.',
  },
];

export const HowItWorksPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { prefs } = useSettings();

  useEffect(() => {
    if (prefs.reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.from('.reveal-step', {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 80%',
        },
      });
    }, containerRef);
    return () => ctx.revert();
  }, [prefs.reducedMotion]);

  return (
    <PageTransition className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-10 py-10">
      <div className="max-w-2xl space-y-4 pb-12 border-b border-border">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          Technical Architecture
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-text-primary leading-[1.06]">
          Genuine super-resolution, engineered for photographic truth.
        </h1>
        <p className="text-base text-text-secondary leading-relaxed">
          RESOLVE separates signal restoration, neural synthesis, and optical colour
          preservation into deterministic, inspectable stages running directly on your
          local GPU or CPU.
        </p>
      </div>

      <div ref={containerRef} className="mt-10 divide-y divide-border">
        {PIPELINE_STEPS.map((step) => (
          <div
            key={step.num}
            className="reveal-step py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
          >
            <div className="md:col-span-2 font-mono text-xs text-accent tracking-widest">
              STAGE {step.num}
            </div>
            <h2 className="md:col-span-4 font-display text-xl font-medium text-text-primary">
              {step.title}
            </h2>
            <p className="md:col-span-6 text-sm text-text-secondary leading-relaxed">
              {step.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-12 pt-10 border-t border-border grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Supported Models
          </div>
          <p className="text-sm text-text-secondary leading-relaxed">
            Real-ESRGAN x4 Plus, Real-ESRGAN x2 Plus, Real-ESRGAN Anime 6B, Real-ESR
            General v3, SwinIR Real-SR x4, and GFPGAN v1.4. If a requested model is
            unavailable, RESOLVE explicitly reports the missing weights rather than
            faking AI upscaling with interpolation.
          </p>
        </div>
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
            Privacy & Security
          </div>
          <p className="text-sm text-text-secondary leading-relaxed">
            All images are validated by magic-byte inspection and pixel limits,
            processed locally with zero third-party cloud uploads, never used for
            training, and automatically purged from temporary storage.
          </p>
        </div>
      </div>
    </PageTransition>
  );
};
