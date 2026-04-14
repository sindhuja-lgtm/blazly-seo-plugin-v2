'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const AnalyzeSeoAuditInputSchema = z.object({
  propertyUrl: z.string(),
  stats: z.object({
    totalPages: z.number(),
    totalClicks: z.number(),
    totalImpressions: z.number(),
    avgPosition: z.number(),
    avgCtr: z.number(),
  }),
  issues: z.array(z.object({
    id: z.string(),
    category: z.string(),
    severity: z.string(),
    title: z.string(),
    description: z.string(),
    affectedUrls: z.array(z.any()).optional(),
  })),
});

export type AnalyzeSeoAuditInput = z.infer<typeof AnalyzeSeoAuditInputSchema>;

const AnalyzeSeoAuditOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  overallVerdict: z.string(),
  fixes: z.array(z.object({
    issueId: z.string(),
    priority: z.enum(['critical', 'high', 'medium', 'low']),
    title: z.string(),
    explanation: z.string(),
    steps: z.array(z.string()),
    codeExample: z.string().optional(),
    estimatedImpact: z.string(),
  })),
  quickWins: z.array(z.object({
    title: z.string(),
    description: z.string(),
    timeToFix: z.string(),
  })),
  strategicRecommendations: z.array(z.string()),
});

export type AnalyzeSeoAuditOutput = z.infer<typeof AnalyzeSeoAuditOutputSchema>;

export async function analyzeSeoAudit(input: AnalyzeSeoAuditInput): Promise<AnalyzeSeoAuditOutput> {
  return analyzeSeoAuditFlow(input);
}

const analyzeSeoAuditFlow = ai.defineFlow(
  {
    name: 'analyzeSeoAuditFlow',
    inputSchema: AnalyzeSeoAuditInputSchema,
    outputSchema: AnalyzeSeoAuditOutputSchema,
  },
  async (input) => {
    const issuesSummary = input.issues.map(issue => {
      let detail = `- [${issue.severity.toUpperCase()}] ${issue.title}: ${issue.description}`;
      if (issue.affectedUrls && issue.affectedUrls.length > 0) {
        const urlExamples = issue.affectedUrls.slice(0, 5).map((u: any) => {
          const parts = [];
          if (u.url) parts.push(u.url);
          if (u.position) parts.push(`pos: ${u.position}`);
          if (u.ctr !== undefined) parts.push(`CTR: ${u.ctr}%`);
          if (u.impressions) parts.push(`imp: ${u.impressions}`);
          if (u.errors) parts.push(`errors: ${u.errors}`);
          return `  * ${parts.join(', ')}`;
        }).join('\n');
        detail += `\n  Affected URLs:\n${urlExamples}`;
      }
      return detail;
    }).join('\n\n');

    const { output } = await ai.generate({
      prompt: `You are a senior SEO consultant analyzing a technical SEO audit report for "${input.propertyUrl}".

## Site Performance Summary (Last 28 Days)
- Total pages in search results: ${input.stats.totalPages}
- Total clicks: ${input.stats.totalClicks}
- Total impressions: ${input.stats.totalImpressions}
- Average position: ${input.stats.avgPosition}
- Average CTR: ${input.stats.avgCtr}%

## Issues Found (${input.issues.length} total)
${issuesSummary || 'No major issues detected.'}

Based on this audit data, provide:

1. **Overall SEO health score** (0-100) based on the severity and quantity of issues
2. **Overall verdict** — a 2-3 sentence assessment of the site's SEO health
3. **Specific fixes for each issue** — For every issue listed above, provide:
   - The issueId (matching the id from the issues list)
   - Priority level (critical/high/medium/low)
   - A clear title
   - A detailed explanation of WHY this is hurting SEO
   - Step-by-step fix instructions that a developer or site owner can follow
   - A code example where applicable (HTML meta tags, robots.txt rules, schema markup, .htaccess rules, etc.)
   - Estimated traffic impact if fixed
4. **Quick wins** — 3-5 things that can be fixed in under 30 minutes with immediate impact
5. **Strategic recommendations** — 3-5 long-term SEO strategies based on the data

Be specific to THIS site. Reference actual URLs and metrics from the audit data. Do not give generic advice.`,
      output: { schema: AnalyzeSeoAuditOutputSchema },
    });

    if (!output) {
      throw new Error('AI failed to generate SEO audit analysis.');
    }

    return output;
  }
);
