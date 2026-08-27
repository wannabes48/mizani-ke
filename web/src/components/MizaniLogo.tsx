"use client"

import React from 'react'

export type LoopStep = 0 | 1 | 2 | 3 | 4

interface MizaniLogoProps {
  className?: string
  activeStep?: LoopStep
  // 0: Neutral (Logo Mode)
  // 1: Collect (Top Arrow)
  // 2: Score (Right Arrow)
  // 3: Comply (Bottom Arrow)
  // 4: Resell (Left Arrow)
}

export function MizaniLogo({ className = "w-12 h-12", activeStep = 0 }: MizaniLogoProps) {
  // We determine the style of each arrow based on the active step.
  // If activeStep is 0, it acts as a neutral brand logo (all arrows take the current text color).
  // If activeStep > 0, it acts as a live progress indicator.
  
  const getStyle = (step: number) => {
    if (activeStep === 0) {
      return { fill: "currentColor", opacity: 1 }
    }
    if (activeStep === step) {
      return { fill: "currentColor", opacity: 1 }
    }
    if (step < activeStep) {
      return { fill: "currentColor", opacity: 0.4 } // Completed steps are dimmed but visible
    }
    return { fill: "currentColor", opacity: 0.1 } // Future steps are ghosted out
  }

  // The shape is a single dynamic arrow path that forms a continuous 4-step loop when rotated.
  // It uses a modern geometric design with rounded stroke joins for a premium feel.
  const arrowPath = "M 25 32 L 25 16 L 44 16 L 44 4 L 64 24 L 44 44 L 44 32 Z"

  return (
    <svg 
      viewBox="0 0 100 100" 
      className={className} 
      xmlns="http://www.w3.org/2000/svg"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      {/* Step 1: Collect (Top) */}
      <path 
        d={arrowPath}
        style={getStyle(1)}
        className="transition-all duration-700 ease-in-out"
      />
      {/* Step 2: Score (Right) */}
      <path 
        d={arrowPath}
        style={getStyle(2)}
        transform="rotate(90 50 50)"
        className="transition-all duration-700 ease-in-out"
      />
      {/* Step 3: Comply (Bottom) */}
      <path 
        d={arrowPath}
        style={getStyle(3)}
        transform="rotate(180 50 50)"
        className="transition-all duration-700 ease-in-out"
      />
      {/* Step 4: Resell (Left) */}
      <path 
        d={arrowPath}
        style={getStyle(4)}
        transform="rotate(270 50 50)"
        className="transition-all duration-700 ease-in-out"
      />
    </svg>
  )
}
