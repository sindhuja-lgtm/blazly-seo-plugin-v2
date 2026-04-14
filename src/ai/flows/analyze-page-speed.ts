'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';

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
  criticalIssues: z.array(z.object({
    title: z.string(),
    impact: z.enum(['high', 'medium', 'low']),
    explanation: z.string(),
    fix: z.string(),
    codeExample: z.string().optional(),
  })),
  quickWins: z.array(z.object({
    title: z.string(),
    description: z.string(),
    estimatedImprovement: z.string(),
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
      prompt: `You are an expert web performance engineer. Analyze the following PageSpeed Insights data for "${input.url}" (${input.strategy} test) and provide actionable, personalized recommendations.

## Scores
- Performance: ${input.scores.performance}/100
- Accessibility: ${input.scores.accessibility}/100
- Best Practices: ${input.scores.bestPractices}/100
- SEO: ${input.scores.seo}/100

## Core Web Vitals
- First Contentful Paint (FCP): ${input.metrics.firstContentfulPaint}
- Largest Contentful Paint (LCP): ${input.metrics.largestContentfulPaint}
- Total Blocking Time (TBT): ${input.metrics.totalBlockingTime}
- Cumulative Layout Shift (CLS): ${input.metrics.cumulativeLayoutShift}
- Speed Index: ${input.metrics.speedIndex}
- Time to Interactive (TTI): ${input.metrics.timeToInteractive}

## Lighthouse Opportunities
${input.opportunities.map(o => `- ${o.title}${o.displayValue ? ` (${o.displayValue})` : ''}${o.savings ? ` — Potential savings: ${o.savings}` : ''}\n  ${o.description}`).join('\n')}

## Diagnostics
${input.diagnostics.map(d => `- ${d.title}${d.displayValue ? ` (${d.displayValue})` : ''}\n  ${d.description}`).join('\n')}

Based on this data, provide:
1. A brief 2-3 sentence summary of the page's overall health
2. Critical issues ranked by impact (high/medium/low) with specific explanations of WHY it's slow and exact steps to FIX it, including code examples where applicable (e.g., HTML meta tags, CSS snippets, server config, lazy loading attributes, image optimization commands)
3. Quick wins that can be implemented immediately with estimated improvement
4. An overall verdict with the single most impactful thing to fix first

Be specific to THIS page. Don't give generic advice. Reference the actual metrics and opportunities.`,
      output: { schema: AnalyzePageSpeedOutputSchema },
    });

    if (!output) {
      throw new Error('AI failed to generate recommendations.');
    }

    return output;
  }
);
