// Batas mengikuti tag binding EvaluationRequest di backend.
export const EVALUATION_TEXT_MAX_LENGTH = 2000

export interface EvaluationPosition {
  date: string
  plannedProgress: number | null
  actualProgress: number
  budget: number
  realized: number
  absorption: number | null
}

export interface Evaluation extends EvaluationPosition {
  id: string
  findings: string
  followUp: string
}

export interface EvaluationOverview {
  current: EvaluationPosition
  items: Evaluation[]
}

export interface EvaluationFormValues {
  findings: string
  followUp: string
}

export function progressDeviation(position: Pick<EvaluationPosition, 'plannedProgress' | 'actualProgress'>): number | null {
  return position.plannedProgress === null ? null : position.actualProgress - position.plannedProgress
}
