import React from 'react';
import { Metadata } from 'next';
import PixInsightPage, { FlowList } from '@/components/pixinsight/PixInsightPage';
import { NARROWBAND_FLOWS, PIXINSIGHT_PATHS } from '@/data/pixinsight-flows';

const description = 'HOO and SHO (Hubble Palette) PixInsight flows with natural broadband RGB stars.';

export const metadata: Metadata = {
  title: 'Narrowband - PixInsight Processing Flows',
  description,
  alternates: { canonical: PIXINSIGHT_PATHS.narrowband },
  openGraph: { title: 'Narrowband PixInsight Flows - Four Peaks Observatory', description, type: 'article' },
};

export default function NarrowbandPage() {
  return (
    <PixInsightPage
      title="Narrowband Flows"
      intro="HOO and the Hubble Palette, each finished with natural-color stars from the broadband master."
      current={PIXINSIGHT_PATHS.narrowband}
    >
      <FlowList flows={NARROWBAND_FLOWS} />
    </PixInsightPage>
  );
}
