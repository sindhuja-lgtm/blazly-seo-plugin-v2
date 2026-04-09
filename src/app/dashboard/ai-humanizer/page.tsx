'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, Zap, FileText, Bot, Wand2, Sparkles, CheckCircle2 } from 'lucide-react';
import { analyzeContentAuthenticity } from '@/ai/flows/analyze-content-authenticity';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import type { AnalyzeContentAuthenticityOutput, AdvancedHumanizeTextInput } from '@/ai/types';
import { RichTextEditor } from '@/components/dashboard/rich-text-editor';
import { convertHtmlToText } from '@/lib/utils';

const AIHumanizerPage = () => {
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState<{ ai: AnalyzeContentAuthenticityOutput } | null>(null);
  const [humanizedText, setHumanizedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [humanizing, setHumanizing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('analyze');

  const handleAnalyze = async () => {
    const textContent = convertHtmlToText(text);
    if (!textContent.trim()) {
      setError("Please enter some text to analyze");
      return;
    }

    setLoading(true);
    setError('');

    try {
      const aiAnalysis = await analyzeContentAuthenticity({ textContent });
      setAnalysis({ ai: aiAnalysis });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleHumanize = async () => {
    if (!text.trim()) {
        setError("Please enter some text to humanize.");
        return;
    }
    if (!analysis) {
        setError("Please analyze the text first before humanizing.");
        return;
    }

    setHumanizing(true);
    setError('');

    try {
        const humanizeInput: AdvancedHumanizeTextInput = {
            htmlContent: text,
            aiAnalysisFeedback: analysis.ai,
            humanizationLevel: 1,
            language: 'English',
        };
        const result = await advancedHumanizeText(humanizeInput);

        if (result.error || !result.humanizedHtmlContent) {
            throw new Error(result.error || "Humanization failed to return content.");
        }

        const newText = result.humanizedHtmlContent;
        setText(newText);
        setHumanizedText(newText);

        setAnalysis({
            ai: {
                aiLikelihoodScore: 0,
                justification: 'Content has been successfully humanized.',
                flaggedSegments: [],
            },
        });

        setActiveTab('humanized');
    } catch (err: any) {
        setError(err.message);
    } finally {
        setHumanizing(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score < 30) return "text-green-600";
    if (score < 60) return "text-yellow-600";
    return "text-red-600";
  };
  
  const getScoreBg = (score: number) => {
    if (score < 30) return "bg-green-100";
    if (score < 60) return "bg-yellow-100";
    return "bg-red-100";
  };

  const aiScore = analysis?.ai.aiLikelihoodScore ?? 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl p-8 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <Bot className="w-10 h-10 text-purple-600" />
            <div>
              <h1 className="text-4xl font-bold text-purple-600">
                AI Humanizer
              </h1>
              <p className="text-gray-600 text-sm mt-1">Eliminate AI detection • Zero prohibited words • 100% human-like</p>
            </div>
          </div>

          <div className="flex gap-2 mb-6 border-b border-gray-200">
            <button
              onClick={() => setActiveTab('analyze')}
              className={`px-6 py-3 font-semibold transition flex items-center gap-2 ${
                activeTab === 'analyze'
                  ? 'text-purple-600 border-b-2 border-purple-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <FileText className="w-4 h-4" />
              Original Text
            </button>
            <button
              onClick={() => setActiveTab('humanized')}
              className={`px-6 py-3 font-semibold transition flex items-center gap-2 ${
                activeTab === 'humanized'
                  ? 'text-purple-600 border-b-2 border-purple-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
              disabled={!humanizedText}
            >
              <Sparkles className="w-4 h-4" />
              Humanized Text
            </button>
          </div>

          {activeTab === 'analyze' ? (
            <>
              <RichTextEditor value={text} onChange={setText} />

              <div className="flex gap-3 mt-4">
                <button
                  onClick={handleAnalyze}
                  disabled={loading || humanizing}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition flex items-center gap-2"
                >
                  <Zap className="w-5 h-5" />
                  {loading ? "Analyzing..." : "Analyze Text"}
                </button>

                <button
                  onClick={handleHumanize}
                  disabled={humanizing || loading || !analysis}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
                >
                  <Wand2 className={`w-5 h-5 ${humanizing ? 'animate-spin' : ''}`} />
                  {humanizing ? "Humanizing..." : "Humanize"}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6">
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="text-xl font-bold text-green-800 mb-2">Humanization Complete!</h3>
                    <p className="text-green-700">Your text has been rewritten to eliminate AI patterns and prohibited words.</p>
                  </div>
                </div>
                
                <div className="bg-white rounded-lg p-4 max-h-96 overflow-y-auto" dangerouslySetInnerHTML={{ __html: humanizedText }} />
                  
                <div className="flex flex-wrap gap-3 mt-4">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(convertHtmlToText(humanizedText));
                        alert('Copied to clipboard!');
                      }}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                    >
                      Copy Humanized Text
                    </button>
                    <button
                        onClick={() => setActiveTab('analyze')}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                    >
                        <FileText className="w-4 h-4" />
                        Edit Original
                    </button>
                </div>
              </div>

              <button
                onClick={() => setActiveTab('analyze')}
                className="text-purple-600 hover:text-purple-700 font-semibold"
              >
                ← Back to Original
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
              <p className="text-red-700">{error}</p>
            </div>
          )}
        </div>

        {analysis && (
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">AI Content Analysis</h2>
            
            <div className="space-y-4">
               <div className={`p-4 rounded-lg ${getScoreBg(aiScore)}`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-semibold text-gray-700">AI Score:</span>
                  <span className={`text-xl font-bold ${getScoreColor(aiScore)}`}>
                    {aiScore}%
                  </span>
                </div>
                 <p className="text-sm text-gray-600 mt-1">{analysis.ai.justification}</p>
              </div>

              {analysis.ai.flaggedSegments && analysis.ai.flaggedSegments.length > 0 ? (
                <div className="mt-4">
                  <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    Suggestions:
                  </h3>
                  <ul className="space-y-2">
                    {analysis.ai.flaggedSegments.map((suggestion, idx) => (
                      <li key={idx} className="text-sm text-gray-700 pl-4 border-l-2 border-blue-300">
                        <strong>{suggestion.segment}:</strong> {suggestion.suggestion}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                 <div className="text-center text-muted-foreground py-8 border rounded-md">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-green-500" />
                      <p className="mt-4">Looks great! No major AI patterns detected.</p>
                  </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIHumanizerPage;
