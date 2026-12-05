import { parseClearSkyChartUrl } from '@/lib/clear-sky-parser';

describe('parseClearSkyChartUrl', () => {
  it('parses a chart image (.gif) URL into chartId, imageUrl and dataUrl', () => {
    const result = parseClearSkyChartUrl(
      'https://www.cleardarksky.com/c/FourPeaksAZcsk.gif?force=1'
    );

    expect(result.chartId).toBe('FourPeaksAZ');
    expect(result.imageUrl).toBe('https://www.cleardarksky.com/c/FourPeaksAZcsk.gif');
    expect(result.dataUrl).toBe('https://www.cleardarksky.com/c/FourPeaksAZkey.html');
  });

  it('parses a chart image URL with no query string', () => {
    const result = parseClearSkyChartUrl('https://www.cleardarksky.com/c/FourPeaksAZcsk.gif');

    expect(result.chartId).toBe('FourPeaksAZ');
    expect(result.imageUrl).toBe('https://www.cleardarksky.com/c/FourPeaksAZcsk.gif');
  });

  it('parses a chart key (.html) URL back into the matching image URL', () => {
    const url = 'https://www.cleardarksky.com/c/FourPeaksAZkey.html';
    const result = parseClearSkyChartUrl(url);

    expect(result.chartId).toBe('FourPeaksAZ');
    expect(result.imageUrl).toBe('https://www.cleardarksky.com/c/FourPeaksAZcsk.gif');
    expect(result.dataUrl).toBe(url);
  });

  it('parses an .html URL that has no trailing "key" segment', () => {
    const url = 'https://www.cleardarksky.com/c/FourPeaksAZ.html';
    const result = parseClearSkyChartUrl(url);

    expect(result.chartId).toBe('FourPeaksAZ');
    expect(result.dataUrl).toBe(url);
  });

  it('throws on a URL that matches neither the gif nor the html pattern', () => {
    expect(() => parseClearSkyChartUrl('https://example.com/not-a-chart')).toThrow(
      'Invalid Clear Sky Chart URL format'
    );
  });
});
