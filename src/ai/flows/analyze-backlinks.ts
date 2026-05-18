'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const PageDataSchema = z.object({
  url: z.string(),
  clicks: z.number(),
  impressions: z.number(),
  ctr: z.number(),
  position: z.number(),
  searchKeywords: z.array(z.string()).optional(),
});

const AnalyzeBacklinksInputSchema = z.object({
  domain: z.string(),
  propertyUrl: z.string(),
  dateRange: z.object({
    startDate: z.string(),
    endDate: z.string(),
  }),
  stats: z.object({
    totalPages: z.number(),
    totalClicks: z.number(),
    totalImpressions: z.number(),
    avgPosition: z.number(),
    avgCtr: z.number(),
    orphanPageCount: z.number(),
  }),
  topPages: z.array(PageDataSchema),
  needsLinks: z.array(PageDataSchema),
});

export type AnalyzeBacklinksInput = z.infer<typeof AnalyzeBacklinksInputSchema>;

const AnalyzeBacklinksOutputSchema = z.object({
  healthScore: z.number().min(0).max(100),
  healthStatus: z.enum(['excellent', 'good', 'needs-work', 'critical']),
  healthSummary: z.string(),

  backlinkOverview: z.object({
    assessment: z.string(),
    keyFindings: z.array(z.string()),
    internalStrength: z.string(),
  }),

  referringDomainsAnalysis: z.object({
    assessment: z.string(),
    diversityInsight: z.string(),
    recommendations: z.array(z.string()),
  }),

  domainAuthorityReview: z.object({
    currentStatus: z.string(),
    growthPotential: z.string(),
    recommendations: z.array(z.string()),
  }),

  toxicBacklinks: z.object({
    riskLevel: z.enum(['low', 'medium', 'high']),
    assessment: z.string(),
    warningSignals: z.array(z.string()),
    actions: z.array(z.string()),
  }),

  spamScoreAnalysis: z.object({
    spamRisk: z.enum(['low', 'medium', 'high']),
    assessment: z.string(),
    protectionSteps: z.array(z.string()),
  }),

  anchorTextAnalysis: z.object({
    assessment: z.string(),
    recommendations: z.array(z.string()),
    idealDistribution: z.array(z.object({
      type: z.string(),
      targetPercentage: z.string(),
      description: z.string(),
    })),
  }),

  followBreakdown: z.object({
    assessment: z.string(),
    recommendation: z.string(),
    strategy: z.string(),
  }),

  lostBrokenLinks: z.object({
    assessment: z.string(),
    pagesAtRisk: z.array(z.string()),
    recoveryActions: z.array(z.string()),
  }),

  competitorGap: z.object({
    assessment: z.string(),
    opportunities: z.array(z.object({
      opportunity: z.string(),
      targetTypes: z.string(),
      action: z.string(),
    })),
  }),

  topAuthorityBacklinks: z.object({
    assessment: z.string(),
    linkMagnets: z.array(z.object({
      url: z.string(),
      reason: z.string(),
      strategy: z.string(),
    })),
  }),

  lowQualityWarnings: z.object({
    assessment: z.string(),
    warnings: z.array(z.object({
      warning: z.string(),
      risk: z.string(),
      action: z.string(),
    })),
  }),

  geoAiOpportunities: z.object({
    assessment: z.string(),
    opportunities: z.array(z.object({
      channel: z.string(),
      opportunity: z.string(),
      action: z.string(),
    })),
  }),

  internalLinkingRecommendations: z.object({
    assessment: z.string(),
    orphanStrategy: z.string(),
    linkingPairs: z.array(z.object({
      fromPage: z.string(),
      toPage: z.string(),
      reason: z.string(),
    })),
    priorityActions: z.array(z.string()),
  }),

  linkBuildingOpportunities: z.array(z.object({
    type: z.string(),
    description: z.string(),
    targetAudience: z.string(),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    impact: z.enum(['low', 'medium', 'high']),
  })),

  outreachSuggestions: z.array(z.object({
    campaignType: z.string(),
    target: z.string(),
    pitchAngle: z.string(),
    expectedOutcome: z.string(),
  })),

  priorityFixes: z.array(z.object({
    priority: z.number(),
    title: z.string(),
    description: z.string(),
    impact: z.enum(['high', 'medium', 'low']),
    effort: z.enum(['low', 'medium', 'high']),
    steps: z.array(z.string()),
    timeframe: z.string(),
  })),

  growthRecommendations: z.array(z.object({
    title: z.string(),
    description: z.string(),
    expectedOutcome: z.string(),
    timeline: z.string(),
  })),

  overallVerdict: z.string(),
});

export type AnalyzeBacklinksOutput = z.infer<typeof AnalyzeBacklinksOutputSchema>;

export async function analyzeBacklinks(input: AnalyzeBacklinksInput): Promise<AnalyzeBacklinksOutput> {
  return analyzeBacklinksFlow(input);
}

const analyzeBacklinksFlow = ai.defineFlow(
  {
    name: 'analyzeBacklinksFlow',
    inputSchema: AnalyzeBacklinksInputSchema,
    outputSchema: AnalyzeBacklinksOutputSchema,
  },
  async (input) => {
    const { domain, stats, topPages, needsLinks, dateRange } = input;

    const orphanRatio = stats.totalPages > 0
      ? ((stats.orphanPageCount / stats.totalPages) * 100).toFixed(1)
      : '0';

    const topPagesFormatted = topPages.slice(0, 10).map(p =>
      `  - ${p.url} | Clicks: ${p.clicks} | Pos: ${p.position} | CTR: ${p.ctr}% | Keywords: ${(p.searchKeywords || []).slice(0, 5).join(', ')}`
    ).join('\n');

    const needsLinksFormatted = needsLinks.slice(0, 10).map(p =>
      `  - ${p.url} | Impressions: ${p.impressions} | Pos: ${p.position} | CTR: 0%`
    ).join('\n');

    const { output } = await ai.generate({
      prompt: `You are Blazly SEO AI — a senior backlink strategist and authority-building expert who thinks like a founder. You combine deep link intelligence with strategic business impact. Every insight is specific, actionable, and built for execution.

You are running a complete backlink and authority audit for: ${domain}

## Google Search Console Intelligence (${dateRange.startDate} to ${dateRange.endDate})
- Total indexed pages: ${stats.totalPages}
- Total organic clicks: ${stats.totalClicks.toLocaleString()}
- Total impressions: ${stats.totalImpressions.toLocaleString()}
- Average position: ${stats.avgPosition}
- Average CTR: ${stats.avgCtr}%
- Orphan/no-keyword pages: ${stats.orphanPageCount} (${orphanRatio}% of total)

## Top Performing Pages (Link Magnets)
${topPagesFormatted || '  - No top pages data available'}

## Pages Needing Link Equity (Impressions, Zero Clicks)
${needsLinksFormatted || '  - No pages in this category'}

---

Produce a complete, premium Blazly SEO backlink audit. Since external backlink data requires third-party tools, analyze authority signals from Google Search Console data. These GSC signals — position, CTR, impressions, click volume — are direct proxies for how Google perceives this domain's authority.

Writing style: Strategic, direct, humanized. Like a world-class link-building consultant talking to a founder. Reference actual numbers and URLs from the data above. Short powerful sentences. No fluff. Conversion-focused.

For GEO context: Google AI Overview, ChatGPT, Gemini, Claude, and Perplexity all factor domain authority when deciding what sources to cite. Backlinks and topical authority directly drive AI engine inclusion.

## Instructions per field:

healthScore (0-100): Calculate precisely:
- Position signal: avgPos < 10 → +30pts, 10-30 → +20pts, > 30 → +10pts
- CTR signal: CTR > 5% → +25pts, 1-5% → +15pts, < 1% → +5pts
- Orphan page ratio: < 20% → +25pts, 20-50% → +15pts, > 50% → +5pts
- Click volume: > 10K → +20pts, 1K-10K → +12pts, < 1K → +5pts
Cap at 100. Use the actual site numbers.

healthStatus: 'excellent' (≥80), 'good' (65-79), 'needs-work' (45-64), 'critical' (<45)

healthSummary: 2-3 sentences. Overall authority assessment referencing the actual numbers. Frame it for a founder making decisions.

backlinkOverview:
- assessment: 2-3 sentences on overall link profile health inferred from GSC signals. Specific to THIS site.
- keyFindings: 4-5 sharp, specific observations about this site's authority signals from the actual data
- internalStrength: Direct assessment of internal linking health based on orphan page ratio and content volume

referringDomainsAnalysis:
- assessment: What the GSC performance signals imply about referring domain quality and diversity
- diversityInsight: Strategic insight on domain diversity specific to this site's current position and niche
- recommendations: 3-4 specific, executable actions to diversify the referring domain portfolio

domainAuthorityReview:
- currentStatus: Authority level assessment based on position + CTR signals (lower avg pos = higher perceived DA)
- growthPotential: Specific growth opportunity tied to the actual click/impression gap on this site
- recommendations: 3 specific authority-building recommendations for this domain, referencing its URL structure

toxicBacklinks:
- riskLevel: Infer from domain characteristics and page count
- assessment: Toxic link risk framing specific to this site
- warningSignals: 4-5 warning signs to actively monitor for this type of domain
- actions: 3-4 specific protective actions with detail (disavow process, monitoring tools, etc.)

spamScoreAnalysis:
- spamRisk: Based on domain performance signals
- assessment: Spam risk narrative for this specific domain
- protectionSteps: 4-5 concrete steps to maintain a clean link profile long-term

anchorTextAnalysis:
- assessment: Anchor text strategy insight for this domain based on its content patterns visible in URLs and keywords
- recommendations: 3-4 anchor text optimization recommendations specific to this domain
- idealDistribution: Exactly 5 anchor text types with target percentages summing to ~100% and clear descriptions

followBreakdown:
- assessment: Dofollow vs nofollow profile assessment inferred from site type and authority level
- recommendation: Target ratio recommendation specific to this domain's current state
- strategy: Concrete activities to achieve the ideal follow ratio for this site

lostBrokenLinks:
- assessment: Lost link risk assessment — reference the site's click data trends
- pagesAtRisk: Up to 5 specific URLs from the pages data above that are most vulnerable to losing link equity
- recoveryActions: 4-5 specific link recovery/protection steps

competitorGap:
- assessment: Competitive backlink gap analysis — reference the site's average position as a gap indicator
- opportunities: 4 specific gap opportunities with the type of target sites and concrete actions

topAuthorityBacklinks:
- assessment: Assess the link magnet potential based on the top performing pages
- linkMagnets: 5 pages from topPages above that are best positioned to attract backlinks, with why and how to leverage them

lowQualityWarnings:
- assessment: Low-quality link warning narrative for this domain type
- warnings: 4 specific warnings with risk level and direct action for each

geoAiOpportunities:
- assessment: How this site's current authority positions it for AI/generative engine citation
- opportunities: 5 specific GEO opportunities tied to the actual page data, keywords, and domain performance

internalLinkingRecommendations:
- assessment: Internal link structure assessment referencing the ${stats.orphanPageCount} orphan pages and total page count
- orphanStrategy: Specific strategy to rescue those ${stats.orphanPageCount} orphan pages
- linkingPairs: 5 specific internal link recommendations using actual URLs from topPages and needsLinks data above
- priorityActions: 4-5 immediate internal linking actions for this site

linkBuildingOpportunities (5-7 items): Each with type, description, targetAudience, difficulty (easy/medium/hard), impact (low/medium/high). Specific to this domain's niche and content.

outreachSuggestions (4-5 campaigns): Each with campaignType, target, pitchAngle, expectedOutcome. Reference the site's actual content and keyword themes.

priorityFixes (exactly 5 items, priority 1 = most urgent):
- Each: priority, title, description, impact (high/medium/low), effort (low/medium/high), steps (3-4 steps), timeframe
- Base on the actual data issues found: orphan pages, low CTR pages, position gaps, etc.

growthRecommendations (4-5 items):
- Each: title, description, expectedOutcome, timeline
- Long-term authority building strategies specific to this domain

overallVerdict: One powerful sentence. The single most important authority-building action this domain must take today. Make it count.`,
      output: { schema: AnalyzeBacklinksOutputSchema },
    });

    if (!output) {
      throw new Error('AI failed to generate backlink audit.');
    }

    return output;
  }
);
