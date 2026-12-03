import { createFileRoute } from '@tanstack/react-router'
import { searchSchema } from '#/features/dataset-input/search'
import { ConfidenceIntervalPage } from '#/features/confidence-interval/page'

export const Route = createFileRoute('/confidence-interval')({
  validateSearch: searchSchema,
  component: ConfidenceIntervalPage,
})
