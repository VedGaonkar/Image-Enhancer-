import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, ScanSearch, SlidersHorizontal } from 'lucide-react';
import { ParticleField } from '../components/layout/ParticleField';
import { MagneticButton } from '../components/ui/MagneticButton';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { SliderCompare } from '../components/comparison/SliderCompare';
import { MagnifierCompare } from '../components/comparison/MagnifierCompare';
import { useSettings } from '../context/SettingsContext';
import { PageTransition } from '../components/layout/PageTransition';

interface HeroSpecimen {
  id: string;
  label: string;
  beforeSrc: string;
  afterSrc: string;
  origW: number;
  origH: number;
  outW: number;
  outH: number;
  model: string;
}

const SPECIMENS: HeroSpecimen[] = [
  {
    id: 'architecture',
    label: 'Travertine & Olive',
    beforeSrc: '/samples/hero_architecture_before.jpg',
    afterSrc: '/samples/hero_architecture_after.png',
    origW: 320,
    origH: 320,
    outW: 1280,
    outH: 1280,
    model: 'Real-ESRGAN x4 Plus',
  },
  {
    id: 'portrait',
    label: 'Studio Portrait',
    beforeSrc: '/samples/hero_portrait_before.jpg',
    afterSrc: '/samples/hero_portrait_after.png',
    origW: 320,
    origH: 320,
    outW: 1280,
    outH: 1280,
    model: 'Real-ESRGAN x4 Plus',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { prefs } = useSettings();
  const [specimenIdx, setSpecimenIdx] = useState(0);
  const [heroMode, setHeroMode] = useState<'slider' | 'magnifier'>('slider');
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [deblurReady, setDeblurReady] = useState(false);

  const specimen = SPECIMENS[specimenIdx];

  useEffect(() => {
    setDeblurReady(false);
    const t = window.setTimeout(() => setDeblurReady(true), 120);
    return () => window.clearTimeout(t);
  }, [specimenIdx]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (prefs.reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 14, y: ny * 10 });
  };

  const scrollToShowcase = () => {
    document
      .getElementById('hero-specimen')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHeroMode((m) => (m === 'slider' ? 'magnifier' : 'slider'));
  };

  return (
    <PageTransition className="relative">
      {/* Immersive Asymmetrical Hero */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={() => setParallax({ x: 0, y: 0 })}
        className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 pt-8 pb-16 lg:pt-12 lg:pb-24"
      >
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <ParticleField />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Typography */}
          <div className="lg:col-span-5 space-y-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 border border-border rounded-full px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-text-secondary"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              Local Neural Super-Resolution · Up to 4K UHD
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-5xl sm:text-6xl xl:text-[68px] font-medium tracking-[-0.03em] leading-[1.02] text-text-primary"
            >
              Every pixel.
              <br />
              <span className="text-accent">Reimagined.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16 }}
              className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-md"
            >
              Transform low-resolution images into extraordinary detail with
              AI-powered image enhancement.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <MagneticButton
                type="button"
                onClick={() => navigate('/studio')}
                className="px-6 py-3.5 rounded-full bg-accent text-accent-ink text-sm font-medium tracking-wide flex items-center gap-2 hover:opacity-92 shadow-[0_14px_34px_-14px_rgba(212,232,181,0.5)]"
              >
                <span>Enhance your image.</span>
                <ArrowUpRight className="w-4 h-4" />
              </MagneticButton>

              <button
                type="button"
                onClick={scrollToShowcase}
                className="px-6 py-3.5 rounded-full border border-border text-text-primary text-sm font-medium hover:border-text-secondary transition-colors"
              >
                Explore the difference.
              </button>
            </motion.div>

            {/* Specimen Switcher & Mode */}
            <div className="pt-6 border-t border-border/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {SPECIMENS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSpecimenIdx(idx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-mono transition-colors border ${
                      specimenIdx === idx
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-full border border-border p-1 bg-bg-secondary/60">
                <button
                  type="button"
                  onClick={() => setHeroMode('slider')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono flex items-center gap-1 transition-colors ${
                    heroMode === 'slider'
                      ? 'bg-accent text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Slider
                </button>
                <button
                  type="button"
                  onClick={() => setHeroMode('magnifier')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono flex items-center gap-1 transition-colors ${
                    heroMode === 'magnifier'
                      ? 'bg-accent text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <ScanSearch className="w-3 h-3" />
                  Loupe
                </button>
              </div>
            </div>
          </div>

          {/* Right Interactive Specimen Frame */}
          <div id="hero-specimen" className="lg:col-span-7 relative">
            <motion.div
              animate={{
                x: parallax.x,
                y: parallax.y,
                filter: deblurReady ? 'blur(0px)' : 'blur(10px)',
                scale: deblurReady ? 1 : 0.985,
              }}
              transition={{
                x: { type: 'spring', stiffness: 120, damping: 24 },
                y: { type: 'spring', stiffness: 120, damping: 24 },
                filter: { duration: 0.75, ease: 'easeOut' },
                scale: { duration: 0.75, ease: 'easeOut' },
              }}
              className="relative mx-auto w-full max-w-[660px] aspect-square rounded-2xl border border-border bg-bg-secondary/40 overflow-hidden shadow-[0_32px_90px_-30px_rgba(0,0,0,0.75)]"
            >
              {heroMode === 'slider' ? (
                <SliderCompare
                  beforeSrc={specimen.beforeSrc}
                  afterSrc={specimen.afterSrc}
                  zoom={1}
                  pan={{ x: 0, y: 0 }}
                  onPanChange={() => {}}
                  pixelInspect={false}
                  frameWidth={620}
                  frameHeight={620}
                  beforeLabel={`${specimen.origW}×${specimen.origH}`}
                  afterLabel={`${specimen.outW}×${specimen.outH} AI`}
                />
              ) : (
                <MagnifierCompare
                  beforeSrc={specimen.beforeSrc}
                  afterSrc={specimen.afterSrc}
                  zoom={1}
                  pan={{ x: 0, y: 0 }}
                  onPanChange={() => {}}
                  pixelInspect={false}
                  frameWidth={620}
                  frameHeight={620}
                  lensMagnification={2.4}
                />
              )}

              {/* Floating Resolution HUD */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="liquid-glass rounded-full px-3.5 py-1.5 flex items-center gap-2 text-[11px] font-mono">
                  <span className="text-text-secondary">
                    {specimen.origW} × {specimen.origH}
                  </span>
                  <span className="text-text-secondary">→</span>
                  <span className="text-accent font-medium">
                    <AnimatedCounter value={specimen.outW} /> ×{' '}
                    <AnimatedCounter value={specimen.outH} />
                  </span>
                  <span className="text-text-secondary">· 4.0×</span>
                </div>

                <div className="liquid-glass rounded-full px-3 py-1.5 text-[11px] font-mono text-text-primary">
                  {specimen.model}
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Concise Editorial Pillars */}
        <div className="mt-16 lg:mt-20 pt-10 border-t border-border grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
              01 / Neural Fidelity
            </div>
            <h2 className="mt-2 font-display text-lg font-medium text-text-primary">
              Real-ESRGAN, SwinIR & GFPGAN
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary leading-relaxed">
              True PyTorch super-resolution architectures with tiled inference up
              to 4K UHD — never simple interpolation.
            </p>
          </div>

          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
              02 / Editorial Precision
            </div>
            <h2 className="mt-2 font-display text-lg font-medium text-text-primary">
              Optical Colour & Identity Lock
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary leading-relaxed">
              Luminance-guided texture recovery and chromatic matching preserve
              film tones, natural skin, and subject identity.
            </p>
          </div>

          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-accent">
              03 / Local Darkroom
            </div>
            <h2 className="mt-2 font-display text-lg font-medium text-text-primary">
              Zero Accounts. Zero Training.
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary leading-relaxed">
              GPU-accelerated locally with automatic CPU fallback and automatic
              temporary file cleanup.
            </p>
          </div>
        </div>
      </section>
    </PageTransition>
  );
};
