import { createFileRoute } from '@tanstack/react-router'
import { ChiSquarePage } from '#/features/chi-square/page'
import { searchSchema } from '#/features/dataset-input/search'

export const Route = createFileRoute('/chi-square')({
  validateSearch: searchSchema,
  component: ChiSquarePage,
})
