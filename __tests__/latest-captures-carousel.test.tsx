/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import LatestCapturesCarousel from '@/components/LatestCapturesCarousel';
import type { LatestCapture } from '@/lib/latest-captures';

jest.mock('next/image', () => ({
  __esModule: true,
  // eslint-disable-next-line @next/next/no-img-element, @typescript-eslint/no-explicit-any
  default: ({ src, alt }: any) => <img src={src} alt={alt} />,
}));

const cap = (name: string, objectName: string, location: string): LatestCapture => ({
  src: `/images/astrophotography/deep-sky/${name}`, alt: objectName, filename: name, catalogDesignation: '', objectName, location,
  ota: 'Scope', camera: '', mount: '', equipment: '', exposure: '', description: '', dateTaken: 'July, 2026',
});
const images = [cap('a.jpg', 'Alpha', 'Here, AZ'), cap('b.jpg', 'Beta', 'There, WA')];

describe('LatestCapturesCarousel', () => {
  it('renders the slides it is given, with dots and a caption from the shown photo in the modal', () => {
    render(<LatestCapturesCarousel images={images} />);
    expect(screen.getAllByRole('button', { name: /Go to image/ })).toHaveLength(2);
    expect(screen.getAllByAltText('Alpha').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByAltText('Alpha')[0]);
    expect(screen.getByText(/Here, AZ/)).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
  });
});
