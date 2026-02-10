'use client';

import { useEffect, useState } from 'react';

interface PipelineProgressProps {
  pending: boolean;
}

const stages = [
  { label: 'Extracting insights from transcript...', icon: '1' },
  { label: 'Generating AI use cases...', icon: '2' },
  { label: 'Evaluating feasibility and impact...', icon: '3' },
  { label: 'Ranking and selecting Top 5...', icon: '4' },
];

export function PipelineProgress({ pending }: PipelineProgressProps) {
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    if (!pending) {
      setActiveStage(0);
      return;
    }

    const interval = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % stages.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [pending]);

  if (!pending) return null;

  return (
    <div className="flex flex-col items-center py-8 gap-6">
      <div className="relative w-12 h-12">
        <svg
          className="animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      </div>

      <div className="space-y-3 w-full max-w-md">
        {stages.map((stage, index) => (
          <div
            key={index}
            className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-500 ${
              index === activeStage
                ? 'bg-blue-50 border border-blue-200'
                : index < activeStage
                  ? 'opacity-50'
                  : 'opacity-30'
            }`}
          >
            <span
              className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                index === activeStage
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}
            >
              {stage.icon}
            </span>
            <span
              className={`text-sm ${
                index === activeStage
                  ? 'text-blue-800 font-medium'
                  : 'text-gray-500'
              }`}
            >
              {stage.label}
            </span>
            {index === activeStage && (
              <span className="ml-auto w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            )}
          </div>
        ))}
      </div>

      <p className="text-muted-foreground text-xs">
        This may take 30-60 seconds. Please wait.
      </p>
    </div>
  );
}
