"use client"

import React from 'react'

export type ProgressStep = 0 | 1 | 2 | 3 | 4

interface MizaniProgressIndicatorProps {
  className?: string
  activeStep?: ProgressStep
}

export function MizaniProgressIndicator({ className = "w-full max-w-2xl", activeStep = 0 }: MizaniProgressIndicatorProps) {
  
  // Colors defined by the brand spec
  const COLORS = {
    blue: "#1F4E8C",
    rust: "#A3512B",
    muted: "#B7AC8F"
  }

  const getStepState = (stepIndex: number) => {
    if (activeStep > stepIndex) return 'completed'
    if (activeStep === stepIndex) return 'in-progress'
    return 'upcoming'
  }

  const getStrokeColor = (state: string) => {
    if (state === 'completed') return COLORS.blue
    if (state === 'in-progress') return COLORS.rust
    return COLORS.muted
  }

  const getStrokeWidth = (state: string) => {
    if (state === 'completed') return 15
    if (state === 'in-progress') return 19
    return 13
  }
  
  const getTextColor = (state: string) => {
    if (state === 'completed') return COLORS.blue
    if (state === 'in-progress') return COLORS.rust
    return "#8a8570" // Muted text color from the original SVG
  }

  const getFontWeight = (state: string) => {
    if (state === 'completed') return 500
    if (state === 'in-progress') return 600
    return 400
  }

  const steps = [
    { name: "Collect", index: 0, rotation: 0, textX: 452, textY: 292, textAnchor: "start" },
    { name: "Score", index: 1, rotation: 90, textX: 228, textY: 292, textAnchor: "end" },
    { name: "Comply", index: 2, rotation: 180, textX: 228, textY: 76, textAnchor: "end" },
    { name: "Resell", index: 3, rotation: 270, textX: 452, textY: 76, textAnchor: "start" },
  ] as const

  return (
    <svg 
      className={className}
      viewBox="0 0 680 380" 
      role="img" 
      xmlns="http://www.w3.org/2000/svg"
      style={{ fontFamily: "var(--font-sans), system-ui, sans-serif" }}
    >
      <title>Mizani Progress Indicator</title>
      
      <defs>
        <marker id="ah-completed" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" fill="none" stroke={COLORS.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
        <marker id="ah-in-progress" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" fill="none" stroke={COLORS.rust} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
        <marker id="ah-upcoming" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" fill="none" stroke={COLORS.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
      </defs>

      <g transform="translate(0,-10)">
        {steps.map((step) => {
          const state = getStepState(step.index)
          return (
            <g key={step.name} transform={`rotate(${step.rotation} 340 200)`} className="transition-all duration-700 ease-in-out">
              <path 
                d="M434.08,213.22 A95,95 0 0 1 353.22,294.08" 
                fill="none" 
                stroke={getStrokeColor(state)} 
                strokeWidth={getStrokeWidth(state)} 
                strokeLinecap="round" 
                markerEnd={`url(#ah-${state})`} 
                className="transition-all duration-700 ease-in-out"
              />
            </g>
          )
        })}
      </g>

      {steps.map((step) => {
        const state = getStepState(step.index)
        return (
          <text 
            key={`${step.name}-text`}
            x={step.textX} 
            y={step.textY} 
            textAnchor={step.textAnchor as "start" | "end" | "middle"} 
            fontSize="15" 
            fontWeight={getFontWeight(state)} 
            fill={getTextColor(state)}
            className="transition-all duration-700 ease-in-out"
          >
            {step.name}
          </text>
        )
      })}
    </svg>
  )
}
