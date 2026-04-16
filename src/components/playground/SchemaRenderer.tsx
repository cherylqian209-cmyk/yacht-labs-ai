import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { UISchema, SchemaComponent, PaletteKey } from '../../lib/playgroundSchema';
import { normalizeDesignMode } from '../../lib/design-matrix';

import {
  NavbarPreview,
  HeroPreview,
  StatsPreview,
  FeaturesPreview,
  PricingPreview,
  TestimonialsPreview,
  CTAPreview,
  FooterPreview,
} from './preview/SaasComponents';

import {
  DashboardHeaderPreview,
  MetricCardsPreview,
  DataTablePreview,
} from './preview/DashboardComponents';

import {
  LoginFormPreview,
  ContactFormPreview,
} from './preview/FormComponents';
import { AppShell } from './preview/DesignSystemComponents';

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

type ComponentRenderer = React.FC<{
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
  designMode: 'stripe' | 'linear' | 'notion';
}>;

const REGISTRY: Record<string, ComponentRenderer> = {
  Navbar: NavbarPreview,
  Hero: HeroPreview,
  Stats: StatsPreview,
  Features: FeaturesPreview,
  Pricing: PricingPreview,
  Testimonials: TestimonialsPreview,
  CTA: CTAPreview,
  Footer: FooterPreview,
  DashboardHeader: DashboardHeaderPreview,
  MetricCards: MetricCardsPreview,
  DataTable: DataTablePreview,
  LoginForm: LoginFormPreview,
  ContactForm: ContactFormPreview,
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SchemaRendererProps {
  schema: UISchema;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUpdateComponentProp: (componentId: string, path: string, value: string) => void;
  onDeleteComponent: (componentId: string) => void;
  onMoveComponent: (componentId: string, direction: 'up' | 'down') => void;
}

// ---------------------------------------------------------------------------
// Component wrapper (selection highlight + action bar)
// ---------------------------------------------------------------------------

function ComponentWrapper({
  component,
  isSelected,
  onSelect,
  children,
  onDelete,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  component: SchemaComponent;
  isSelected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
  onDelete: () => void;
  onMove: (dir: 'up' | 'down') => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  return (
    <div
      className={`relative group/comp transition-all duration-150 ${
        isSelected
          ? 'ring-2 ring-indigo-500 ring-offset-0'
          : 'hover:ring-2 hover:ring-indigo-300/50'
      }`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {children}

      {/* Floating label */}
      <div
        className={`absolute top-0 left-0 z-20 px-2 py-0.5 text-[10px] font-mono font-semibold transition-opacity duration-150 pointer-events-none select-none rounded-br-md ${
          isSelected
            ? 'opacity-100 bg-indigo-600 text-white'
            : 'opacity-0 group-hover/comp:opacity-100 bg-indigo-500/80 text-white'
        }`}
      >
        {component.type}
      </div>

      {/* Action bar (visible when selected) */}
      {isSelected && (
        <div className="absolute top-0 right-0 z-20 flex items-center gap-0.5 bg-white border border-gray-200 rounded-bl-lg shadow-md p-0.5">
          <button
            onClick={(e) => { e.stopPropagation(); onMove('up'); }}
            disabled={!canMoveUp}
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Move up"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 2L10 8H2L6 2Z" fill="#374151" />
            </svg>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onMove('down'); }}
            disabled={!canMoveDown}
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Move down"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 10L2 4H10L6 10Z" fill="#374151" />
            </svg>
          </button>
          <div className="w-px h-4 bg-gray-200 mx-0.5" />
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors"
            title="Delete"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main renderer
// ---------------------------------------------------------------------------

export default function SchemaRenderer({
  schema,
  selectedId,
  onSelect,
  onUpdateComponentProp,
  onDeleteComponent,
  onMoveComponent,
}: SchemaRendererProps) {
  const page = schema.pages[schema.activePageIndex];
  if (!page) return null;

  const isDark = schema.theme === 'dark';
  const designMode = normalizeDesignMode(schema.designMode);

  return (
    <div className={isDark ? 'bg-gray-900' : 'bg-white'}>
      <AnimatePresence mode="wait">
        <motion.div
          key={schema.activePageIndex}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
        >
          <AppShell mode={designMode}>
          {page.components.map((component, idx) => {
            const Renderer = REGISTRY[component.type];
            if (!Renderer) return null;

            return (
              <ComponentWrapper
                key={component.id}
                component={component}
                isSelected={selectedId === component.id}
                onSelect={() => onSelect(component.id)}
                onDelete={() => onDeleteComponent(component.id)}
                onMove={(dir) => onMoveComponent(component.id, dir)}
                canMoveUp={idx > 0}
                canMoveDown={idx < page.components.length - 1}
              >
                <Renderer
                  props={component.props}
                  palette={schema.palette}
                  isDark={isDark}
                  designMode={designMode}
                  onUpdateProp={(path, value) =>
                    onUpdateComponentProp(component.id, path, value)
                  }
                />
              </ComponentWrapper>
            );
          })}
          </AppShell>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
