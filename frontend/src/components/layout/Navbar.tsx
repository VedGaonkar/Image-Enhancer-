import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/studio', label: 'Studio' },
  { to: '/batch', label: 'Batch' },
  { to: '/history', label: 'History' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/settings', label: 'Settings' },
];

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full px-4 sm:px-6 lg:px-10 pt-3 pb-2 pointer-events-none">
      <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-4">
        <Link
          to="/"
          className="pointer-events-auto liquid-glass rounded-full px-4 py-2 flex items-center gap-2.5 group"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-accent transition-transform duration-300 group-hover:scale-125" />
          <span className="font-display text-sm font-semibold tracking-[0.2em] uppercase text-text-primary">
            RESOLVE
          </span>
        </Link>

        {/* Desktop floating liquid-glass nav */}
        <nav
          aria-label="Primary"
          className="pointer-events-auto hidden md:flex items-center gap-1 liquid-glass rounded-full px-2 py-1.5"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className="relative px-3.5 py-1.5 text-xs font-medium tracking-wide rounded-full"
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-accent"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      isActive
                        ? 'text-accent-ink font-semibold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="liquid-glass rounded-full p-2.5 text-text-secondary hover:text-text-primary transition-colors"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -25, opacity: 0, scale: 0.85 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 25, opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.18 }}
                className="block"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden liquid-glass rounded-full p-2.5 text-text-primary"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="pointer-events-auto md:hidden mt-2 liquid-glass rounded-2xl p-2 flex flex-col gap-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
