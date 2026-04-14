import { NextResponse } from 'next/server';
import { analyzeSeoAudit } from '@/ai/flows/analyze-seo-audit';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { propertyUrl, stats, issue } = body;

    if (!propertyUrl || !stats || !issue) {
      return NextResponse.json({ error: 'propertyUrl, stats, and issue are required' }, { status: 400 });
    }

    const result = await analyzeSeoAudit({
      propertyUrl,
      stats,
      issues: [issue],
    });

    const fix = result.fixes?.[0] || null;

    return NextResponse.json({
      fix,
      quickWins: result.quickWins || [],
      overallScore: result.overallScore,
      overallVerdict: result.overallVerdict,
    });
  } catch (error: any) {
    console.error('Error in audit-analyze:', error);
    return NextResponse.json({ error: error.message || 'AI analysis failed' }, { status: 500 });
  }
}
