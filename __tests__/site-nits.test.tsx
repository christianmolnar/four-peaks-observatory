/**
 * @jest-environment jsdom
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, cleanup } from '@testing-library/react';
import type { Metadata } from 'next';
import { resolveAlternates } from 'next/dist/lib/metadata/resolvers/resolve-basics';
import { metadata as rootMetadata } from '@/app/layout';
import SiteLayout from '@/components/SiteLayout';
import { generateMetadata as seoMetadata } from '@/lib/seo';
import { globalConfig } from '@/config/global';

let pathname = '/';
jest.mock('next/navigation', () => ({ usePathname: () => pathname, notFound: () => null }));

// The home page reads its images with webpack's require.context, which Jest has no equivalent for.
jest.mock('@/components/LatestCapturesCarousel', () => ({ __esModule: true, default: () => null, getFeaturedImages: () => [] }));
// ESM-only packages the layout and planner import; none affects metadata.
jest.mock('next-auth/react', () => ({ signIn: () => null, signOut: () => null }));
jest.mock('@vercel/speed-insights/next', () => ({ SpeedInsights: () => null }));
jest.mock('@vercel/analytics/next', () => ({ Analytics: () => null }));

afterEach(cleanup);

const APP = path.join(__dirname, '../src/app');
const SITE = 'https://www.fourpeaksobservatory.com';

/** Every public page.tsx as a route pattern; /admin is redirected to 404 in production. */
function routePatterns(dir = APP): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return entry.name === 'admin' ? [] : routePatterns(path.join(dir, entry.name));
    return entry.name === 'page.tsx' ? [path.relative(APP, dir)] : [];
  });
}

/** The canonical Next emits: a page's `alternates`, when it sets one, replaces the root layout's. */
async function canonicalOf(route: string, page: Metadata) {
  const alternates = 'alternates' in page ? page.alternates : rootMetadata.alternates;
  const resolved = await resolveAlternates(alternates, rootMetadata.metadataBase as URL, Promise.resolve(route), {
    trailingSlash: false,
    isStaticMetadataRouteFile: false,
  } as never);
  return resolved?.canonical?.url.toString();
}

describe('canonical URLs', () => {
  it('every public page declares its own URL, the home page the site root', async () => {
    const actual: Record<string, string | undefined> = {};
    const expected: Record<string, string> = {};

    for (const pattern of routePatterns()) {
      const page = await import(path.join(APP, pattern, 'page'));
      const params: Record<string, string>[] = page.generateStaticParams ? await page.generateStaticParams() : [{}];
      for (const set of params) {
        const route = '/' + pattern.replace(/\[(\w+)\]/g, (_, key: string) => set[key]);
        const meta: Metadata = page.generateMetadata
          ? await page.generateMetadata({ params: Promise.resolve(set) })
          : (page.metadata ?? {});
        actual[route] = await canonicalOf(route, meta);
        expected[route] = route === '/' ? SITE : SITE + route;
      }
    }

    expect(Object.keys(expected)).toEqual(expect.arrayContaining(['/', '/resources', '/resources/pixinsight', '/about']));
    expect(actual).toEqual(expected);
  });
});

describe('location keywords', () => {
  it.each([
    ['root layout', rootMetadata.keywords],
    ['page metadata helper', seoMetadata({ title: 't', description: 'd' }).keywords],
  ])('%s says Arizona, not Washington', (_, keywords) => {
    expect(keywords).toContain('Arizona');
    expect(keywords).not.toContain('Washington');
  });
});

describe('Resources submenu', () => {
  const items = globalConfig.subNavigation['/resources'];
  const strip = () => screen.queryByRole('link', { name: 'Mindfulness & Wellbeing' });

  it.each([
    '/resources/astronomy-astrophotography',
    '/resources/mindfulness',
    '/resources/pixinsight',
    '/resources/pixinsight/natural-color',
    '/resources/pixinsight/narrowband',
    '/resources/the-machine-does-not-need-to-wake-up',
  ])('shows on %s with every configured link', (route) => {
    pathname = route;
    render(<SiteLayout>page</SiteLayout>);
    for (const item of items) {
      expect(screen.getByRole('link', { name: item.label }).getAttribute('href')).toBe(item.href);
    }
  });

  // jsdom has no layout: plain centering would push the first link off a phone screen, where no scroll reaches it.
  // Resources and Deep Sky (six items) get safe centering; the other sections' strips are design-protected.
  it.each([
    ['/resources/mindfulness', true],
    ['/astrophotography/deep-sky/galaxies', true],
    ['/astrophotography/deep-sky/messier', true],
    ['/astrophotography/solar-system/lunar', false],
    ['/terrestrial/yellowstone', false],
    ['/smart-telescopes/zwo-seestar-s50', false],
  ])('on %s safe centering is %s', (route, safe) => {
    pathname = route;
    render(<SiteLayout>page</SiteLayout>);
    const list = document.querySelector('ul.overflow-x-auto')!;
    expect(list.classList.contains('[justify-content:safe_center]')).toBe(safe);
    expect(list.classList.contains('justify-center')).toBe(!safe);
  });

  it('stays off the /resources category page, like the other sections', () => {
    pathname = '/resources';
    render(<SiteLayout>page</SiteLayout>);
    expect(strip()).toBeNull();
  });
});
