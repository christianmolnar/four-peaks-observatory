/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, within, cleanup, fireEvent, act } from '@testing-library/react';
import StartHerePage, { metadata as startMeta } from '@/app/resources/pixinsight/page';
import NaturalColorPage, { metadata as naturalMeta } from '@/app/resources/pixinsight/natural-color/page';
import NarrowbandPage, { metadata as narrowMeta } from '@/app/resources/pixinsight/narrowband/page';
import sitemap from '@/app/sitemap';
import { globalConfig } from '@/config/global';

jest.mock('next/navigation', () => ({ usePathname: () => '/resources/pixinsight' }));

afterEach(cleanup);

const ROUTES = ['/resources/pixinsight', '/resources/pixinsight/natural-color', '/resources/pixinsight/narrowband'];

const FLOWS = [
  {
    Page: NaturalColorPage,
    id: 'broadband-rgb',
    save: 'Target_RGB.xisf',
    code: ['~((~RGB_Starless)*(~RGB_Stars))'],
  },
  {
    Page: NaturalColorPage,
    id: 'rgb-ha',
    save: 'Target_RGB_Ha.xisf',
    code: ['0.7*R_RGB + 0.3*Ha', 'G_RGB', 'B_RGB'],
  },
  {
    Page: NaturalColorPage,
    id: 'rgb-ha-oiii',
    save: 'Target_RGB_Ha_OIII.xisf',
    code: ['0.7*R_RGB + 0.3*Ha', '0.8*G_RGB + 0.2*OIII', '0.8*B_RGB + 0.2*OIII'],
  },
  {
    Page: NaturalColorPage,
    id: 'rgb-ha-oiii-sii',
    save: 'Target_RGB_Ha_OIII_SII.xisf',
    code: [
      'NBZ_R',
      '(NBZ_G + NBZ_B)/2',
      'NB3_R',
      '0.8*Ha + 0.2*SII',
      '~((~RGB_Enhanced_Starless)*(~RGB_Stars))',
    ],
  },
  { Page: NarrowbandPage, id: 'hoo', save: 'Target_HOO_RGBStars.xisf', code: ['~((~HOO_Starless)*(~RGB_Stars))'] },
  { Page: NarrowbandPage, id: 'sho', save: 'Target_SHO_RGBStars.xisf', code: ['~((~SHO_Starless)*(~RGB_Stars))'] },
];

const codeIn = (el: Element) => Array.from(el.querySelectorAll('pre code')).map((c) => c.textContent);
const hrefs = (el: Element) => Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));

describe('PixInsight flow pages', () => {
  it.each(FLOWS)('flow $id has a diagram, needs, numbered steps, checks, save name and exact PixelMath', (flow) => {
    const { container } = render(<flow.Page />);
    const section = container.querySelector(`#${flow.id}`) as HTMLElement;
    expect(section).not.toBeNull();
    const s = within(section);
    expect(s.getByRole('figure', { name: /flow diagram/i })).toBeTruthy();
    expect(s.getByRole('heading', { name: 'What you need' })).toBeTruthy();
    expect(s.getByRole('heading', { name: 'Steps' })).toBeTruthy();
    expect(section.querySelectorAll('ol[data-steps] > li').length).toBeGreaterThan(1);
    expect(s.getByRole('heading', { name: 'What to check' })).toBeTruthy();
    expect(s.getByRole('heading', { name: 'What you save' })).toBeTruthy();
    expect(section.textContent).toContain(flow.save);
    expect(codeIn(section)).toEqual(flow.code);
    expect(hrefs(section).some((h) => h?.startsWith('/resources/pixinsight#prepare'))).toBe(true);
  });

  it('gives the three-filter natural colour flow 12 steps', () => {
    const { container } = render(<NaturalColorPage />);
    expect(container.querySelectorAll('#rgb-ha-oiii-sii ol[data-steps] > li')).toHaveLength(12);
  });

  it('shows the shared preparation, with its PixelMath, on the start page only', () => {
    const { container } = render(<StartHerePage />);
    const prep = container.querySelector('#prepare') as HTMLElement;
    expect(codeIn(prep)).toEqual(['NBZ_R', '0.5*NBZ_G + 0.5*NBZ_B', 'NB3_R', '0.5*NB3_G + 0.5*NB3_B']);
    for (const name of ['WeightedBatchPreprocessing', 'StarAlignment', 'DynamicBackgroundExtraction', 'ImageSolver', 'SpectrophotometricColorCalibration', 'LinearFit']) {
      expect(prep.textContent).toContain(name);
    }
    cleanup();
    for (const Page of [NaturalColorPage, NarrowbandPage]) {
      const other = render(<Page />);
      expect(other.container.textContent).not.toContain('WeightedBatchPreprocessing');
      cleanup();
    }
  });

  it('links every flow from the start page', () => {
    const { container } = render(<StartHerePage />);
    const links = hrefs(container);
    for (const flow of FLOWS) {
      const base = flow.Page === NarrowbandPage ? ROUTES[2] : ROUTES[1];
      expect(links).toContain(`${base}#${flow.id}`);
    }
  });

  it.each([StartHerePage, NaturalColorPage, NarrowbandPage])('links to all three pages', (Page) => {
    render(<Page />);
    const nav = screen.getByRole('navigation', { name: 'PixInsight pages' });
    expect(hrefs(nav)).toEqual(ROUTES);
  });

  it.each([
    [NaturalColorPage, FLOWS.slice(0, 4)],
    [NarrowbandPage, FLOWS.slice(4)],
  ])('has in-page navigation between its flows', (Page, flows) => {
    render(<Page />);
    const nav = screen.getByRole('navigation', { name: 'Flows on this page' });
    expect(hrefs(nav)).toEqual(flows.map((f) => `#${f.id}`));
  });

  const IDENTIFIER = /identifier shown in the box label \(for example, R_NEW\)/g;
  const mentions = (el: Element) => (el.textContent ?? '').match(IDENTIFIER)?.length ?? 0;
  const precedesFirstBox = (el: Element) => {
    const text = el.textContent ?? '';
    return text.search(IDENTIFIER) < text.indexOf('PixelMath: ');
  };

  it.each(FLOWS)('flow $id says once, before its first PixelMath box, which identifier to give the output', (flow) => {
    const { container } = render(<flow.Page />);
    const section = container.querySelector(`#${flow.id}`) as HTMLElement;
    expect(mentions(section)).toBe(1);
    expect(precedesFirstBox(section)).toBe(true);
  });

  it('says the identifier sentence once in the shared preparation, before its first PixelMath box', () => {
    const { container } = render(<StartHerePage />);
    const prep = container.querySelector('#prepare') as HTMLElement;
    expect(mentions(prep)).toBe(1);
    expect(precedesFirstBox(prep)).toBe(true);
  });

  it('wraps a long expression instead of cutting it off, leaving the text unchanged', () => {
    const { container } = render(<NaturalColorPage />);
    for (const pre of Array.from(container.querySelectorAll('pre'))) {
      expect(pre.className).toContain('whitespace-pre-wrap');
      expect(pre.className).toContain('[overflow-wrap:anywhere]');
    }
    expect(codeIn(container.querySelector('#rgb-ha-oiii-sii') as Element)).toContain('~((~RGB_Enhanced_Starless)*(~RGB_Stars))');
  });

  it('copies exactly the shown expression', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const { container } = render(<NarrowbandPage />);
    const block = container.querySelector('#hoo pre') as HTMLElement;
    const button = within(block.parentElement as HTMLElement).getByRole('button');
    await act(async () => {
      fireEvent.click(button);
    });
    expect(writeText).toHaveBeenCalledWith('~((~HOO_Starless)*(~RGB_Stars))');
    expect(button.textContent).toBe('Copied');
  });

  it('says so when copying fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(navigator, { clipboard: { writeText: jest.fn().mockRejectedValue(new Error('denied')) } });
    const { container } = render(<NarrowbandPage />);
    const button = container.querySelector('#hoo button') as HTMLButtonElement;
    await act(async () => {
      fireEvent.click(button);
    });
    expect(button.textContent).toBe('Copy failed');
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('has page metadata with its own canonical URL', () => {
    [startMeta, naturalMeta, narrowMeta].forEach((meta, i) => {
      expect(meta.title).toEqual(expect.stringContaining('PixInsight'));
      expect(meta.description).toBeTruthy();
      expect(meta.alternates?.canonical).toBe(ROUTES[i]);
    });
  });

  it('is listed under Resources and in the sitemap', () => {
    const category = globalConfig.resources.categories.find((c) => c.href === ROUTES[0]);
    expect(category?.title).toBe('PixInsight Processing Flows');
    expect(globalConfig.subNavigation['/resources'].map((i) => i.href)).toContain(ROUTES[0]);
    const urls = sitemap().map((e) => e.url);
    for (const route of ROUTES) expect(urls).toContain(`https://www.fourpeaksobservatory.com${route}`);
  });
});
