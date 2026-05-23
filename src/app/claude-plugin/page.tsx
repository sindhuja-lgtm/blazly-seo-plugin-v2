import type { Metadata } from 'next';
import { ArrowRight, CheckCircle2, FileText, Globe2, LayoutDashboard, Rocket, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Blazly SEO for Claude',
  description: 'AI-powered SEO optimization for content teams with a focused Claude plugin landing experience.',
};

const features = [
  {
    title: 'AI SEO Suggestions',
    description: 'Generate optimized copy, headings, and keyword tips instantly.',
    icon: Sparkles,
  },
  {
    title: 'Auto Meta Title & Description',
    description: 'Create search-ready metadata without leaving the editor.',
    icon: FileText,
  },
  {
    title: 'Blog Generation',
    description: 'Produce full post drafts with SEO structure and source references.',
    icon: LayoutDashboard,
  },
  {
    title: 'One-click Publishing',
    description: 'Send content to WordPress fast with built-in publishing flow.',
    icon: Rocket,
  },
  {
    title: 'GEO Optimization',
    description: 'Localize content and meta data for regional search visibility.',
    icon: Globe2,
  },
  {
    title: 'Secure WordPress Integration',
    description: 'Connect safely using application passwords or API credentials.',
    icon: ShieldCheck,
  },
];

const steps = [
  {
    label: '1',
    title: 'Connect Blazly',
    description: 'Link your website and Claude plugin for seamless SEO workflows.',
  },
  {
    label: '2',
    title: 'Generate optimized content',
    description: 'Use the plugin to produce titles, descriptions, and blog drafts.',
  },
  {
    label: '3',
    title: 'Publish instantly',
    description: 'Send your post live with WordPress publishing in one click.',
  },
];

const docs = [
  {
    title: 'Installation guide',
    description: 'Step-by-step plugin setup for Claude and WordPress workflows.',
    href: '#documentation',
  },
  {
    title: 'API & setup',
    description: 'Configuration details for secure integration and publishing.',
    href: '#documentation',
  },
  {
    title: 'GitHub repo',
    description: 'Explore the plugin source, releases, and contribution notes.',
    href: 'https://github.com/blazly-ai',
  },
  {
    title: 'Frequently asked questions',
    description: 'Answers for common setup and compatibility questions.',
    href: '#documentation',
  },
];

export default function ClaudePluginPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(166,62,175,0.2),_transparent_35%),linear-gradient(180deg,_#09020f_0%,_#120523_45%,_#0b081e_100%)] text-white">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8 lg:py-24">
        <section className="grid gap-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-700/40 bg-[#15031f]/80 px-4 py-2 text-sm text-slate-300 shadow-sm shadow-fuchsia-500/20">
              <Sparkles className="h-4 w-4 text-fuchsia-400" />
              Claude plugin landing page for Blazly SEO
            </div>
            <div className="space-y-6">
              <h1 className="max-w-3xl text-4xl font-semibold text-white sm:text-5xl lg:text-6xl">
                AI-Powered SEO Optimization for Content Teams
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
                Generate, optimize, and publish SEO-ready content directly with Blazly — built for Claude and modern WordPress workflows.
              </p>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <a
                href="https://blazly.ai/plugin"
                className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-fuchsia-500 via-purple-600 to-pink-500 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-fuchsia-500/20 transition hover:from-fuchsia-400 hover:via-purple-500 hover:to-pink-400"
              >
                Install Plugin
              </a>
              <a
                href="#documentation"
                className="inline-flex items-center justify-center rounded-full border border-fuchsia-600/40 bg-[#13021d]/90 px-6 py-3 text-sm font-semibold text-fuchsia-200 transition hover:border-fuchsia-400 hover:text-fuchsia-100"
              >
                View Documentation
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl shadow-fuchsia-500/5">
                <p className="text-sm uppercase tracking-[0.24em] text-fuchsia-300">Trusted flow</p>
                <p className="mt-3 text-3xl font-semibold text-white">Claude + Blazly</p>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Structured SEO editing, metadata automation, and one-click publishing from a single plugin experience.
                </p>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl shadow-slate-900/20">
                <p className="text-sm uppercase tracking-[0.24em] text-violet-300">Ready for review</p>
                <p className="mt-3 text-3xl font-semibold text-white">Built for approval</p>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Clear purpose, simple setup, and documented integrations for Claude and WordPress reviewers.
                </p>
              </div>
            </div>
          </div>

          <div className="relative isolate overflow-hidden rounded-[2rem] border border-fuchsia-500/20 bg-[#14001e] p-6 shadow-2xl shadow-fuchsia-500/20 sm:p-8">
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-fuchsia-500/25 to-transparent blur-3xl" />
            <div className="relative space-y-6">
              <div className="flex items-center justify-between rounded-3xl bg-[#1b042c]/90 p-4 ring-1 ring-fuchsia-500/15">
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-fuchsia-300">Plugin preview</p>
                  <p className="mt-2 text-lg font-semibold text-white">Claude plugin on blazly.ai</p>
                </div>
                <div className="rounded-2xl bg-slate-950 px-3 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">
                  Live-ready
                </div>
              </div>

              <div className="grid gap-4 rounded-[2rem] border border-slate-800 bg-slate-950/80 p-6 shadow-inner shadow-slate-950/50">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-sm text-slate-400">SEO score</p>
                    <p className="text-3xl font-semibold text-white">92%</p>
                  </div>
                  <div className="rounded-3xl bg-fuchsia-500/10 px-3 py-1 text-sm text-fuchsia-300">AI optimization</div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#1c0730]">
                  <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-fuchsia-400 via-purple-500 to-pink-500" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-3xl bg-slate-900 p-4 text-sm text-slate-300">
                    <p className="font-semibold text-white">Meta title</p>
                    <p className="mt-1 text-slate-400">AI optimized headline</p>
                  </div>
                  <div className="rounded-3xl bg-slate-900 p-4 text-sm text-slate-300">
                    <p className="font-semibold text-white">Publishing</p>
                    <p className="mt-1 text-slate-400">WordPress ready</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-24 space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-sm uppercase tracking-[0.28em] text-fuchsia-300">Features</p>
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">Everything your SEO workflow needs.</h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-slate-400">
              A focused Claude plugin experience that brings keyword guidance, publishing automation, and content insights together in one interface.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="group rounded-3xl border border-[#2a133d] bg-[#14011f]/90 p-6 transition hover:-translate-y-1 hover:border-fuchsia-400/40 hover:bg-[#1d052f]">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-fuchsia-500/10 text-fuchsia-300 transition group-hover:bg-fuchsia-500/15">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-white">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-400">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-24 rounded-[2rem] border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div className="space-y-5">
              <p className="text-sm uppercase tracking-[0.25em] text-fuchsia-300">How it works</p>
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">A simple 3-step flow for faster SEO operations.</h2>
              <p className="max-w-xl text-base leading-7 text-slate-400">
                Keep the plugin page clean and trustable with a workflow that reviewers can follow in seconds: connect, create, publish.
              </p>
            </div>

            <div className="space-y-4">
              {steps.map((step) => (
                <div key={step.label} className="flex items-start gap-5 rounded-3xl border border-[#2a133d] bg-[#15031f]/90 p-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-fuchsia-500/10 text-fuchsia-300 ring-1 ring-fuchsia-400/10">
                    <span className="text-lg font-semibold">{step.label}</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-24 space-y-10">
          <div className="space-y-3 text-center">
            <p className="text-sm uppercase tracking-[0.28em] text-fuchsia-300">Demo snapshots</p>
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">Visual proof of the workflow.</h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[2rem] border border-slate-800 bg-slate-900/90 p-6 shadow-xl shadow-slate-950/20">
              <div className="flex items-center justify-between gap-4">
                <div>
                    <p className="text-sm uppercase tracking-[0.24em] text-fuchsia-300">Content editor</p>
                  <p className="mt-2 text-xl font-semibold text-white">SEO-first editor</p>
                </div>
                <div className="rounded-3xl bg-slate-950 px-3 py-1 text-xs uppercase tracking-[0.24em] text-slate-400">
                  Editor
                </div>
              </div>
              <div className="mt-6 grid gap-3 rounded-3xl border border-slate-800 bg-slate-950 p-4">
                <div className="h-48 rounded-3xl bg-slate-900/90" />
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-fuchsia-400" />
                  Live keyword guidance
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-fuchsia-400" />
                  Meta and snippet preview
                </div>
              </div>
            </div>

            <div className="rounded-[2rem] border border-[#2a133d] bg-[#15031f]/90 p-6 shadow-xl shadow-fuchsia-500/10">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-fuchsia-300">Publishing workflow</p>
                  <p className="mt-2 text-xl font-semibold text-white">WordPress publish</p>
                </div>
                <div className="rounded-3xl bg-[#19072f] px-3 py-1 text-xs uppercase tracking-[0.24em] text-fuchsia-200">
                  Publish
                </div>
              </div>
              <div className="mt-6 grid gap-3 rounded-3xl border border-[#2a133d] bg-[#170224] p-4">
                <div className="h-48 rounded-3xl bg-[#1d042b]/90" />
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-fuchsia-400" />
                  One-click live deployment
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-fuchsia-400" />
                  Post status and summary
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-24 rounded-[2rem] border border-slate-800 bg-slate-900/80 p-8 shadow-xl shadow-slate-950/10">
          <div className="space-y-6 text-center">
            <p className="text-sm uppercase tracking-[0.28em] text-fuchsia-300">Why Blazly</p>
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">Modern SEO vs. Blazly workflow</h2>
          </div>

          <div className="mt-10 overflow-hidden rounded-3xl border border-slate-800 bg-slate-950">
            <table className="w-full border-collapse text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-6 py-4">Traditional SEO</th>
                  <th className="px-6 py-4">Blazly</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Manual optimization', 'AI automated'],
                  ['Slow publishing', 'One-click publishing'],
                  ['Multiple tools', 'All-in-one workflow'],
                  ['Static content plans', 'Dynamic SEO recommendations'],
                ].map(([left, right]) => (
                  <tr key={left} className="border-t border-slate-800 hover:bg-slate-900/70">
                    <td className="px-6 py-5">{left}</td>
                    <td className="px-6 py-5 text-fuchsia-300">{right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="documentation" className="mt-24 space-y-8">
          <div className="space-y-3 text-center">
            <p className="text-sm uppercase tracking-[0.28em] text-fuchsia-300">Documentation</p>
            <h2 className="text-3xl font-semibold text-white sm:text-4xl">Everything reviewers need to verify and launch.</h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-slate-400">
              Public docs, install references, GitHub source, and support details for a polished plugin submission.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {docs.map((item) => (
              <a
                key={item.title}
                href={item.href}
                className="group rounded-3xl border border-slate-800 bg-slate-900/90 p-6 transition hover:border-fuchsia-400/40 hover:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{item.description}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-fuchsia-400 transition group-hover:translate-x-1" />
                </div>
              </a>
            ))}
          </div>
        </section>

        <footer className="mt-24 border-t border-slate-800 pt-10 text-slate-500">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-300">Blazly SEO Claude Plugin</p>
              <p className="mt-2 text-sm text-slate-400">Focused landing page for plugin review and branding.</p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <a href="mailto:support@blazly.ai" className="transition hover:text-white">support@blazly.ai</a>
              <a href="/privacy" className="transition hover:text-white">Privacy policy</a>
              <a href="/terms" className="transition hover:text-white">Terms</a>
              <a href="https://github.com/blazly-ai" className="transition hover:text-white">GitHub</a>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
