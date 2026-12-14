import React from 'react';
import { Metadata } from 'next';
import PixInsightPage, { FlowList } from '@/components/pixinsight/PixInsightPage';
import { NATURAL_FLOWS, PIXINSIGHT_PATHS } from '@/data/pixinsight-flows';

const description =
  'Natural-color PixInsight flows: broadband RGB, then adding Hα, OIII and SII while keeping broadband as the color foundation.';

export const metadata: Metadata = {
  title: 'Natural Color - PixInsight Processing Flows',
  description,
  alternates: { canonical: PIXINSIGHT_PATHS.natural },
  openGraph: { title: 'Natural Color PixInsight Flows - Four Peaks Observatory', description, type: 'article' },
};

export default function NaturalColorPage() {
  return (
    <PixInsightPage
      title="Natural Color Flows"
      intro="Four flows, simplest first. Broadband controls the natural appearance; narrowband adds emission detail."
      current={PIXINSIGHT_PATHS.natural}
    >
      <FlowList flows={NATURAL_FLOWS} />
    </PixInsightPage>
  );
}
