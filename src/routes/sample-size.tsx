import { createFileRoute } from '@tanstack/react-router'
import { searchSchema } from '#/features/dataset-input/search'
import { SampleSizePage } from '#/features/sample-size/page'

export const Route = createFileRoute('/sample-size')({
  validateSearch: searchSchema,
  component: SampleSizePage,
})
