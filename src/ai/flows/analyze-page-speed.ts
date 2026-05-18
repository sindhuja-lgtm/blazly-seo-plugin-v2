'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const MetricInsightSchema = z.object({
  status: z.string(),
  seoImpact: z.string(),
  uxImpact: z.string(),
  aiCrawlabilityImpact: z.string(),
  fix: z.string(),
});

const OpportunitySchema = z.object({
  title: z.string(),
  description: z.string(),
  estimatedGain: z.string(),
});

const AnalyzePageSpeedInputSchema = z.object({
  url: z.string(),
  strategy: z.string(),
  scores: z.object({
    performance: z.number(),
    accessibility: z.number(),
    bestPractices: z.number(),
    seo: z.number(),
  }),
  metrics: z.object({
    firstContentfulPaint: z.string(),
    largestContentfulPaint: z.string(),
    interactionToNextPaint: z.string(),
    totalBlockingTime: z.string(),
    cumulativeLayoutShift: z.string(),
    speedIndex: z.string(),
    timeToInteractive: z.string(),
  }),
  opportunities: z.array(z.object({
    title: z.string(),
    description: z.string(),
    displayValue: z.string().optional(),
    savings: z.string().optional(),
  })),
  diagnostics: z.array(z.object({
    title: z.string(),
    description: z.string(),
    displayValue: z.string().optional(),
  })),
});

export type AnalyzePageSpeedInput = z.infer<typeof AnalyzePageSpeedInputSchema>;

const AnalyzePageSpeedOutputSchema = z.object({
  summary: z.string(),
  overallHealthStatus: z.enum(['excellent', 'good', 'needs-work', 'critical']),
  priorityStatus: z.string(),

  coreWebVitals: z.object({
    lcp: MetricInsightSchema,
    inp: MetricInsightSchema,
    fcp: MetricInsightSchema,
    cls: MetricInsightSchema,
    tbt: MetricInsightSchema,
    speedIndex: MetricInsightSchema,
    tti: MetricInsightSchema,
  }),

  mobileAnalysis: z.object({
    loadingIssues: z.string(),
    renderingBottlenecks: z.string(),
    uxRecommendations: z.string(),
    coreWebVitalsReview: z.string(),
  }),

  desktopAnalysis: z.object({
    loadingReview: z.string(),
    renderingOptimization: z.string(),
    uxAnalysis: z.string(),
  }),

  technicalAnalysis: z.object({
    renderBlocking: z.string(),
    javascriptExecution: z.string(),
    cssOptimization: z.string(),
    unusedCode: z.string(),
    thirdPartyImpact: z.string(),
    lazyLoading: z.string(),
    imageOptimization: z.string(),
    serverResponse: z.string(),
  }),

  seoGeoAnalysis: z.object({
    crawlEfficiency: z.string(),
    aiSearchReadiness: z.string(),
    geoOpportunities: z.string(),
    aiDiscoverability: z.string(),
    indexabilityImpact: z.string(),
  }),

  conversionAnalysis: z.object({
    frictionPoints: z.string(),
    bounceRisks: z.string(),
    conversionImpact: z.string(),
    engagementOpportunities: z.string(),
  }),

  opportunityBreakdown: z.object({
    highImpact: z.array(OpportunitySchema),
    mediumImpact: z.array(OpportunitySchema),
    quickWins: z.array(OpportunitySchema),
    advanced: z.array(OpportunitySchema),
  }),

  actionPlan: z.array(z.object({
    priority: z.number(),
    action: z.string(),
    seoImpact: z.string(),
    uxImpact: z.string(),
    aiVisibilityImprovement: z.string(),
  })),

  criticalIssues: z.array(z.object({
    title: z.string(),
    impact: z.enum(['high', 'medium', 'low']),
    explanation: z.string(),
    fix: z.string(),
    codeExample: z.string().optional(),
  })),

  overallVerdict: z.string(),
});

export type AnalyzePageSpeedOutput = z.infer<typeof AnalyzePageSpeedOutputSchema>;

export async function analyzePageSpeed(input: AnalyzePageSpeedInput): Promise<AnalyzePageSpeedOutput> {
  return analyzePageSpeedFlow(input);
}

const analyzePageSpeedFlow = ai.defineFlow(
  {
    name: 'analyzePageSpeedFlow',
    inputSchema: AnalyzePageSpeedInputSchema,
    outputSchema: AnalyzePageSpeedOutputSchema,
  },
  async (input) => {
    const { output } = await ai.generate({
      prompt: `You are Blazly SEO AI — a senior technical SEO and performance strategist who thinks like a founder. You combine deep technical knowledge with strategic business impact. Every insight you generate is specific to the actual data, actionable, and built for execution.

Analyze this PageSpeed Insights data for "${input.url}" (${input.strategy} device test):

## Performance Scores
Performance: ${input.scores.performance}/100 | Accessibility: ${input.scores.accessibility}/100 | Best Practices: ${input.scores.bestPractices}/100 | SEO: ${input.scores.seo}/100

## Core Web Vitals
- LCP: ${input.metrics.largestContentfulPaint} (Good ≤2.5s, Needs Work ≤4s, Poor >4s)
- INP: ${input.metrics.interactionToNextPaint} (Good ≤200ms, Needs Work ≤500ms, Poor >500ms)
- FCP: ${input.metrics.firstContentfulPaint} (Good ≤1.8s, Needs Work ≤3s, Poor >3s)
- CLS: ${input.metrics.cumulativeLayoutShift} (Good ≤0.1, Needs Work ≤0.25, Poor >0.25)
- TBT: ${input.metrics.totalBlockingTime} (Good ≤200ms, Needs Work ≤600ms, Poor >600ms)
- Speed Index: ${input.metrics.speedIndex}
- TTI: ${input.metrics.timeToInteractive}

## Lighthouse Opportunities
${input.opportunities.map(o => `- ${o.title}${o.displayValue ? ` (${o.displayValue})` : ''}${o.savings ? ` — saves ${o.savings}` : ''}: ${o.description}`).join('\n') || 'None identified'}

## Diagnostics
${input.diagnostics.map(d => `- ${d.title}${d.displayValue ? ` (${d.displayValue})` : ''}: ${d.description}`).join('\n') || 'None identified'}

Produce a complete Blazly SEO performance audit. Be specific to THIS page's actual data — never give generic advice. Reference actual metric values in every section.

Writing style: Strategic, direct, humanized. Like a world-class SEO consultant talking to a founder. Short sentences. Quantify impact where possible (e.g., "each 100ms delay costs ~1% conversion").

For AI search context: reference how Google AI Overview, ChatGPT, Gemini, Claude, and Perplexity crawl and render pages. Performance directly affects AI crawler rendering quality, content extraction accuracy, and generative engine inclusion.

Instructions for each output field:

summary: 2-3 sentences. Overall health assessment referencing the actual scores. Strategic framing, not a data readout.

overallHealthStatus: Pick one — 'excellent' (performance ≥90), 'good' (75-89), 'needs-work' (50-74), 'critical' (<50).

priorityStatus: One sharp sentence that names the single biggest bottleneck and its business consequence.

coreWebVitals — for each metric (lcp, inp, fcp, cls, tbt, speedIndex, tti):
  - status: Current value + pass/fail + brief interpretation (what it means for this specific page)
  - seoImpact: Direct effect on Google ranking signals using the actual metric value
  - uxImpact: Real user experience consequence — bounce rate, engagement, conversions
  - aiCrawlabilityImpact: How this metric affects AI crawlers (Googlebot, GPTBot, ClaudeBot) extracting content
  - fix: The single most impactful specific technical fix, with implementation detail

mobileAnalysis (this test was run on ${input.strategy}):
  - loadingIssues: Specific mobile loading bottlenecks from the Lighthouse data
  - renderingBottlenecks: What's blocking the render pipeline on mobile
  - uxRecommendations: Mobile UX improvements tied directly to the performance data
  - coreWebVitalsReview: Mobile-specific CWV interpretation and fix priorities

desktopAnalysis:
  - loadingReview: Desktop performance assessment
  - renderingOptimization: Rendering pipeline improvements for desktop
  - uxAnalysis: Desktop UX performance insights

technicalAnalysis — diagnose each area from the actual opportunities and diagnostics:
  - renderBlocking: Render-blocking resource issues identified
  - javascriptExecution: JS execution bottlenecks
  - cssOptimization: CSS delivery and parsing issues
  - unusedCode: Dead code bloat impact and removal strategy
  - thirdPartyImpact: Third-party script cost and mitigation
  - lazyLoading: Lazy loading gaps and opportunities
  - imageOptimization: Image delivery issues (format, size, compression)
  - serverResponse: TTFB and server performance assessment

seoGeoAnalysis:
  - crawlEfficiency: How this performance level affects Googlebot crawl budget and frequency
  - aiSearchReadiness: Whether this page renders well enough for Google AI Overview extraction
  - geoOpportunities: GEO (Generative Engine Optimization) specific opportunities from performance improvements
  - aiDiscoverability: Current visibility likelihood in ChatGPT, Gemini, Claude, Perplexity based on performance
  - indexabilityImpact: How page speed affects indexation quality and crawl depth

conversionAnalysis:
  - frictionPoints: Performance-created UX friction points that kill conversions
  - bounceRisks: Specific loading patterns likely causing abandonment
  - conversionImpact: Estimated revenue/conversion impact of current performance (quantify)
  - engagementOpportunities: Performance improvements that will directly lift engagement metrics

opportunityBreakdown — classify opportunities from the actual Lighthouse data:
  - highImpact: 2-3 fixes that will move the performance score 10+ points. Include estimatedGain.
  - mediumImpact: 2-3 fixes with moderate improvement. Include estimatedGain.
  - quickWins: 2-3 fixes implementable in under 1 hour with immediate benefit. Include estimatedGain.
  - advanced: 1-2 complex optimizations for maximum long-term performance. Include estimatedGain.

actionPlan — 5 prioritized actions (priority 1 = most urgent):
  - action: Specific implementation step, not vague advice
  - seoImpact: Expected ranking/visibility improvement (be specific)
  - uxImpact: Expected user experience improvement (be specific)
  - aiVisibilityImprovement: Expected improvement for AI search engine inclusion

criticalIssues — 3-5 issues ranked by impact:
  - explanation: WHY this is hurting performance on this specific page
  - fix: Exact implementation steps
  - codeExample: Actual code snippet where applicable (HTML, JS, CSS, server config)

overallVerdict: The single most important insight a founder needs to act on today. One powerful sentence.`,
      output: { schema: AnalyzePageSpeedOutputSchema },
    });

    if (!output) {
      throw new Error('AI failed to generate performance audit.');
    }

    return output;
  }
);
