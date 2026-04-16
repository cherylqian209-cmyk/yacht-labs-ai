import React from 'react';
import EditableText from '../EditableText';
import {
  Zap, Shield, BarChart3, Globe, Code2, Layers,
  ArrowRight, Check, Star, Menu,
} from 'lucide-react';
import type { PaletteKey } from '../../../lib/playgroundSchema';
import type { DesignMode } from '../../../lib/design-matrix';

// ---------------------------------------------------------------------------
// Palette utilities
// ---------------------------------------------------------------------------

const PALETTE: Record<PaletteKey, { primary: string; ring: string; light: string; gradient: string }> = {
  indigo: {
    primary: 'bg-indigo-600 hover:bg-indigo-700',
    ring: 'ring-indigo-500',
    light: 'bg-indigo-50 text-indigo-700',
    gradient: 'from-indigo-50 via-white to-purple-50',
  },
  violet: {
    primary: 'bg-violet-600 hover:bg-violet-700',
    ring: 'ring-violet-500',
    light: 'bg-violet-50 text-violet-700',
    gradient: 'from-violet-50 via-white to-fuchsia-50',
  },
  emerald: {
    primary: 'bg-emerald-600 hover:bg-emerald-700',
    ring: 'ring-emerald-500',
    light: 'bg-emerald-50 text-emerald-700',
    gradient: 'from-emerald-50 via-white to-teal-50',
  },
  rose: {
    primary: 'bg-rose-600 hover:bg-rose-700',
    ring: 'ring-rose-500',
    light: 'bg-rose-50 text-rose-700',
    gradient: 'from-rose-50 via-white to-pink-50',
  },
  amber: {
    primary: 'bg-amber-500 hover:bg-amber-600',
    ring: 'ring-amber-500',
    light: 'bg-amber-50 text-amber-700',
    gradient: 'from-amber-50 via-white to-orange-50',
  },
};

const ICON_MAP: Record<string, React.FC<{ size?: number; className?: string }>> = {
  Zap, Shield, BarChart3, Globe, Code2, Layers,
};

export interface PreviewProps {
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
  designMode: DesignMode;
}

// ---------------------------------------------------------------------------
// NavbarPreview
// ---------------------------------------------------------------------------
export function NavbarPreview({ props, onUpdateProp, palette }: PreviewProps) {
  const p = PALETTE[palette];
  const brand = props.brand as string;
  const links = (props.links as string[]) ?? [];
  const ctaText = props.ctaText as string;

  return (
    <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-gray-100 px-6 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center">
            <Zap size={14} className="text-white" />
          </div>
          <EditableText
            value={brand}
            onChange={(v) => onUpdateProp('brand', v)}
            tag="span"
            className="font-semibold text-gray-900 text-[15px]"
          />
        </div>

        {/* Links */}
        <div className="hidden md:flex items-center gap-6">
          {links.map((link, i) => (
            <EditableText
              key={i}
              value={link}
              onChange={(v) => {
                const updated = [...links];
                updated[i] = v;
                onUpdateProp('links', JSON.stringify(updated));
              }}
              tag="span"
              className="text-sm text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
            />
          ))}
        </div>

        {/* CTA */}
        <button className={`hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors ${p.primary}`}>
          <EditableText
            value={ctaText}
            onChange={(v) => onUpdateProp('ctaText', v)}
            tag="span"
            className="text-white"
          />
          <ArrowRight size={14} />
        </button>

        {/* Mobile menu icon */}
        <button className="md:hidden text-gray-500">
          <Menu size={20} />
        </button>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// HeroPreview
// ---------------------------------------------------------------------------
export function HeroPreview({ props, onUpdateProp, palette }: PreviewProps) {
  const p = PALETTE[palette];
  const badge = props.badge as string | undefined;
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const ctaSecondaryText = props.ctaSecondaryText as string | undefined;

  return (
    <section className={`relative overflow-hidden bg-gradient-to-br ${p.gradient} px-6 py-20 sm:py-28`}>
      {/* Decorative blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-purple-200/20 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-3xl mx-auto text-center">
        {badge && (
          <div className="inline-flex items-center gap-2 mb-6">
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${p.light}`}>
              <EditableText
                value={badge}
                onChange={(v) => onUpdateProp('badge', v)}
                tag="span"
              />
            </span>
          </div>
        )}

        <EditableText
          value={headline}
          onChange={(v) => onUpdateProp('headline', v)}
          tag="h1"
          multiline
          className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-gray-900 leading-tight whitespace-pre-line"
        />

        <EditableText
          value={subheadline}
          onChange={(v) => onUpdateProp('subheadline', v)}
          tag="p"
          multiline
          className="mt-5 text-lg sm:text-xl text-gray-500 max-w-2xl mx-auto leading-relaxed"
        />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button className={`px-6 py-3 rounded-xl text-white text-sm font-semibold shadow-lg shadow-indigo-200 transition-all hover:shadow-indigo-300 hover:scale-[1.02] ${p.primary}`}>
            <EditableText
              value={ctaText}
              onChange={(v) => onUpdateProp('ctaText', v)}
              tag="span"
              className="text-white"
            />
          </button>
          {ctaSecondaryText && (
            <button className="px-6 py-3 rounded-xl text-gray-700 text-sm font-medium border border-gray-200 hover:border-gray-300 hover:bg-white transition-all">
              <EditableText
                value={ctaSecondaryText}
                onChange={(v) => onUpdateProp('ctaSecondaryText', v)}
                tag="span"
              />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// StatsPreview
// ---------------------------------------------------------------------------
export function StatsPreview({ props, onUpdateProp }: PreviewProps) {
  const items = (props.items as Array<{ value: string; label: string }>) ?? [];

  return (
    <section className="bg-white border-y border-gray-100 px-6 py-10">
      <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-8">
        {items.map((item, i) => (
          <div key={i} className="text-center">
            <EditableText
              value={item.value}
              onChange={(v) => onUpdateProp(`items.${i}.value`, v)}
              tag="div"
              className="text-3xl sm:text-4xl font-bold text-gray-900"
            />
            <EditableText
              value={item.label}
              onChange={(v) => onUpdateProp(`items.${i}.label`, v)}
              tag="div"
              className="mt-1 text-sm text-gray-400 font-medium"
            />
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// FeaturesPreview
// ---------------------------------------------------------------------------
export function FeaturesPreview({ props, onUpdateProp, palette }: PreviewProps) {
  const p = PALETTE[palette];
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const items = (props.items as Array<{ icon: string; title: string; description: string }>) ?? [];

  return (
    <section className="bg-white px-6 py-20">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <EditableText
            value={headline}
            onChange={(v) => onUpdateProp('headline', v)}
            tag="h2"
            className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"
          />
          <EditableText
            value={subheadline}
            onChange={(v) => onUpdateProp('subheadline', v)}
            tag="p"
            multiline
            className="mt-3 text-lg text-gray-500 max-w-xl mx-auto"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item, i) => {
            const Icon = ICON_MAP[item.icon] ?? Zap;
            return (
              <div
                key={i}
                className="group rounded-2xl border border-gray-100 bg-white p-6 shadow-sm hover:shadow-md hover:border-gray-200 transition-all duration-200"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${p.light}`}>
                  <Icon size={18} />
                </div>
                <EditableText
                  value={item.title}
                  onChange={(v) => onUpdateProp(`items.${i}.title`, v)}
                  tag="h3"
                  className="font-semibold text-gray-900 mb-2"
                />
                <EditableText
                  value={item.description}
                  onChange={(v) => onUpdateProp(`items.${i}.description`, v)}
                  tag="p"
                  multiline
                  className="text-sm text-gray-500 leading-relaxed"
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// PricingPreview
// ---------------------------------------------------------------------------
export function PricingPreview({ props, onUpdateProp, palette }: PreviewProps) {
  const p = PALETTE[palette];
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const tiers = (props.tiers as Array<{
    name: string;
    price: string;
    period: string;
    description: string;
    features: string[];
    ctaText: string;
    highlighted: boolean;
  }>) ?? [];

  return (
    <section className="bg-gray-50 px-6 py-20">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <EditableText
            value={headline}
            onChange={(v) => onUpdateProp('headline', v)}
            tag="h2"
            className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight"
          />
          <EditableText
            value={subheadline}
            onChange={(v) => onUpdateProp('subheadline', v)}
            tag="p"
            className="mt-3 text-lg text-gray-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-start">
          {tiers.map((tier, i) => (
            <div
              key={i}
              className={`rounded-2xl p-6 flex flex-col ${
                tier.highlighted
                  ? 'bg-white border-2 border-indigo-600 shadow-xl shadow-indigo-100 relative'
                  : 'bg-white border border-gray-200 shadow-sm'
              }`}
            >
              {tier.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold text-white ${p.primary.split(' ')[0]}`}>
                    Most Popular
                  </span>
                </div>
              )}

              <EditableText
                value={tier.name}
                onChange={(v) => onUpdateProp(`tiers.${i}.name`, v)}
                tag="h3"
                className="font-semibold text-gray-900"
              />
              <EditableText
                value={tier.description}
                onChange={(v) => onUpdateProp(`tiers.${i}.description`, v)}
                tag="p"
                className="mt-1 text-sm text-gray-400"
              />

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-bold text-gray-900">$</span>
                <EditableText
                  value={tier.price}
                  onChange={(v) => onUpdateProp(`tiers.${i}.price`, v)}
                  tag="span"
                  className="text-4xl font-bold text-gray-900"
                />
                <span className="text-gray-400 text-sm">/{tier.period}</span>
              </div>

              <ul className="mt-6 space-y-3 flex-1">
                {tier.features.map((feature, fi) => (
                  <li key={fi} className="flex items-start gap-2">
                    <Check size={16} className="text-emerald-500 mt-0.5 shrink-0" />
                    <EditableText
                      value={feature}
                      onChange={(v) => {
                        const updated = [...tier.features];
                        updated[fi] = v;
                        onUpdateProp(`tiers.${i}.features`, JSON.stringify(updated));
                      }}
                      tag="span"
                      className="text-sm text-gray-600"
                    />
                  </li>
                ))}
              </ul>

              <button
                className={`mt-6 w-full py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  tier.highlighted
                    ? `text-white ${p.primary}`
                    : 'text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                <EditableText
                  value={tier.ctaText}
                  onChange={(v) => onUpdateProp(`tiers.${i}.ctaText`, v)}
                  tag="span"
                  className={tier.highlighted ? 'text-white' : 'text-gray-700'}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// TestimonialsPreview
// ---------------------------------------------------------------------------
export function TestimonialsPreview({ props, onUpdateProp }: PreviewProps) {
  const headline = props.headline as string;
  const items = (props.items as Array<{
    quote: string;
    name: string;
    role: string;
    avatar: string;
  }>) ?? [];

  return (
    <section className="bg-white px-6 py-20">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <EditableText
            value={headline}
            onChange={(v) => onUpdateProp('headline', v)}
            tag="h2"
            className="text-3xl font-bold text-gray-900 tracking-tight"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {items.map((item, i) => (
            <div key={i} className="rounded-2xl border border-gray-100 bg-gray-50 p-6">
              <div className="flex gap-0.5 mb-4">
                {[...Array(5)].map((_, si) => (
                  <Star key={si} size={14} className="text-amber-400 fill-amber-400" />
                ))}
              </div>
              <EditableText
                value={item.quote}
                onChange={(v) => onUpdateProp(`items.${i}.quote`, v)}
                tag="p"
                multiline
                className="text-sm text-gray-700 leading-relaxed"
              />
              <div className="mt-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold">
                  {item.avatar}
                </div>
                <div>
                  <EditableText
                    value={item.name}
                    onChange={(v) => onUpdateProp(`items.${i}.name`, v)}
                    tag="div"
                    className="text-sm font-semibold text-gray-900"
                  />
                  <EditableText
                    value={item.role}
                    onChange={(v) => onUpdateProp(`items.${i}.role`, v)}
                    tag="div"
                    className="text-xs text-gray-400"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// CTAPreview
// ---------------------------------------------------------------------------
export function CTAPreview({ props, onUpdateProp, palette }: PreviewProps) {
  const p = PALETTE[palette];
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const ctaSecondaryText = props.ctaSecondaryText as string | undefined;

  return (
    <section className="bg-gray-900 px-6 py-20 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-600/20 rounded-full blur-3xl" />
      </div>
      <div className="relative max-w-3xl mx-auto text-center">
        <EditableText
          value={headline}
          onChange={(v) => onUpdateProp('headline', v)}
          tag="h2"
          className="text-3xl sm:text-4xl font-bold text-white tracking-tight"
        />
        <EditableText
          value={subheadline}
          onChange={(v) => onUpdateProp('subheadline', v)}
          tag="p"
          className="mt-4 text-lg text-gray-400"
        />
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button className={`px-6 py-3 rounded-xl text-white text-sm font-semibold transition-all ${p.primary}`}>
            <EditableText
              value={ctaText}
              onChange={(v) => onUpdateProp('ctaText', v)}
              tag="span"
              className="text-white"
            />
          </button>
          {ctaSecondaryText && (
            <button className="px-6 py-3 rounded-xl text-gray-300 text-sm font-medium border border-gray-700 hover:border-gray-500 transition-colors">
              <EditableText
                value={ctaSecondaryText}
                onChange={(v) => onUpdateProp('ctaSecondaryText', v)}
                tag="span"
              />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// FooterPreview
// ---------------------------------------------------------------------------
export function FooterPreview({ props, onUpdateProp }: PreviewProps) {
  const brand = props.brand as string;
  const tagline = props.tagline as string;
  const copyright = props.copyright as string;
  const columns = (props.columns as Array<{ title: string; links: string[] }>) ?? [];

  return (
    <footer className="bg-gray-950 text-gray-400 px-6 py-14">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-8 pb-10 border-b border-gray-800">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-1">
            <EditableText
              value={brand}
              onChange={(v) => onUpdateProp('brand', v)}
              tag="div"
              className="font-semibold text-white text-sm mb-2"
            />
            <EditableText
              value={tagline}
              onChange={(v) => onUpdateProp('tagline', v)}
              tag="p"
              multiline
              className="text-xs leading-relaxed"
            />
          </div>
          {/* Columns */}
          {columns.map((col, ci) => (
            <div key={ci}>
              <EditableText
                value={col.title}
                onChange={(v) => onUpdateProp(`columns.${ci}.title`, v)}
                tag="div"
                className="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-3"
              />
              <ul className="space-y-2">
                {col.links.map((link, li) => (
                  <li key={li}>
                    <EditableText
                      value={link}
                      onChange={(v) => {
                        const cols = JSON.parse(JSON.stringify(columns));
                        cols[ci].links[li] = v;
                        onUpdateProp('columns', JSON.stringify(cols));
                      }}
                      tag="span"
                      className="text-xs hover:text-white transition-colors cursor-pointer"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pt-6">
          <EditableText
            value={copyright}
            onChange={(v) => onUpdateProp('copyright', v)}
            tag="p"
            className="text-xs"
          />
        </div>
      </div>
    </footer>
  );
}
