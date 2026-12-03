import { createFileRoute } from '@tanstack/react-router'
import { AnovaPage } from '#/features/anova/page'
import { searchSchema } from '#/features/dataset-input/search'

export const Route = createFileRoute('/anova')({
  validateSearch: searchSchema,
  component: AnovaPage,
})
