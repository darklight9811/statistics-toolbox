import { createFileRoute } from '@tanstack/react-router'
import { searchSchema } from '#/features/dataset-input/search'
import { HypothesisTestPage } from '#/features/hypothesis-test/page'

export const Route = createFileRoute('/hypothesis-test')({
  validateSearch: searchSchema,
  component: HypothesisTestPage,
})
