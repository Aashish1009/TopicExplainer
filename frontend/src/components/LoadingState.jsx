import React, { useState, useEffect } from 'react'

const STEPS = [
  'Parsing document...',
  'Extracting key concepts...',
  'Building explanation structure...',
  'Generating deep-dive content...',
  'Compiling resources...',
]

export default function LoadingState({ charCount = 0 }) {
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    const intervals = STEPS.map((_, i) =>
      setTimeout(() => setActiveStep(i), i * 3500)
    )
    return () => intervals.forEach(clearTimeout)
  }, [])

  return (
    <div className="flex flex-col items-center justify-center h-full gap-8 px-8">
      {/* Animated background orb */}
      <div className="relative">
        <div className="w-20 h-20 rounded-full bg-amber-500/10 pulse-glow flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-amber-500/20 pulse-glow flex items-center justify-center">
            <svg className="w-6 h-6 text-amber-400 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        </div>
      </div>

      <div className="text-center">
        <h2 className="text-2xl font-semibold text-white mb-1">Generating Explanation</h2>
        <p className="text-slate-400 text-sm">This may take 30–60 seconds for long documents</p>
      </div>

      {/* Steps */}
      <div className="flex flex-col gap-3 w-full max-w-sm">
        {STEPS.map((step, i) => (
          <div
            key={step}
            className={`flex items-center gap-3 transition-all duration-500 ${
              i <= activeStep ? 'opacity-100' : 'opacity-30'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-colors duration-300 ${
                i < activeStep
                  ? 'bg-amber-500'
                  : i === activeStep
                  ? 'bg-amber-500/30 border border-amber-500'
                  : 'bg-slate-700'
              }`}
            >
              {i < activeStep ? (
                <svg className="w-3 h-3 text-black" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              ) : i === activeStep ? (
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              ) : null}
            </div>
            <span className={`text-sm ${i === activeStep ? 'text-amber-400' : i < activeStep ? 'text-slate-300' : 'text-slate-500'}`}>
              {step}
            </span>
          </div>
        ))}
      </div>

      {/* Live char count */}
      {charCount > 0 && (
        <div className="text-center fade-in-up">
          <span className="text-amber-400 font-mono font-semibold">{charCount.toLocaleString()}</span>
          <span className="text-slate-500 text-sm ml-1">characters generated</span>
        </div>
      )}
    </div>
  )
}
