// Content of the PixInsight Processing Flows pages (/resources/pixinsight and below).
// Shared preparation lives only on the start page; flows link to it.

export const PIXINSIGHT_PATHS = {
  start: '/resources/pixinsight',
  natural: '/resources/pixinsight/natural-color',
  narrowband: '/resources/pixinsight/narrowband',
} as const;

export const PREPARE_HREF = `${PIXINSIGHT_PATHS.start}#prepare`;

export interface PixelMath {
  /** Image or channel the expression produces. */
  label: string;
  /** Right-hand side, exactly as typed into PixelMath. */
  code: string;
}

/** Shown once before the first PixelMath box of the preparation and of each flow. */
export const PIXELMATH_IDENTIFIER_NOTE =
  'In PixelMath, create each output as a new image with the identifier shown in the box label (for example, R_NEW).';

export interface Step {
  text: string;
  math?: PixelMath[];
  /** Adds a link to "Prepare your masters" after the text. */
  prepare?: boolean;
}

export type Tone = 'broadband' | 'nbz' | 'nb3' | 'process' | 'result';

export interface DiagramNode {
  text: string;
  tone?: Tone;
  /** Columns this node covers when its lane spans more than one. */
  span?: number;
}

export interface Flow {
  id: string;
  title: string;
  filters: string;
  summary: string;
  diagram: DiagramNode[][];
  needs: string[];
  steps: Step[];
  checks: string[];
  save: string;
  result: string;
  notes?: { title: string; text: string[] };
}

const BROADBAND: DiagramNode = { text: 'Broadband master', tone: 'broadband' };
const NBZ: DiagramNode = { text: 'NBZ-II master', tone: 'nbz' };
const NB3: DiagramNode = { text: 'NB3-PM master', tone: 'nb3' };

export const NATURAL_FLOWS: Flow[] = [
  {
    id: 'broadband-rgb',
    title: 'Broadband RGB',
    filters: 'Broadband',
    summary: 'Natural-color broadband image with natural star colors. Reflection and continuum are preserved.',
    diagram: [
      [BROADBAND],
      [{ text: 'Prepare the master' }],
      [{ text: 'Separate stars (optional)' }],
      [{ text: 'Stretch and curves' }],
      [{ text: 'Recombine stars if separated' }],
      [{ text: 'Target_RGB', tone: 'result' }],
    ],
    needs: ['Broadband data', 'RGB_Master'],
    steps: [
      {
        text: 'Open RGB_Master with its gradient correction, plate solve, broadband SPCC and linear BlurXTerminator and NoiseXTerminator done.',
        prepare: true,
      },
      { text: 'Run StarXTerminator if you are processing stars and nebula separately.' },
      { text: 'Stretch the starless and star images using HistogramTransformation or MultiscaleAdaptiveStretch.' },
      { text: 'Adjust contrast and saturation using CurvesTransformation.' },
      {
        text: 'If you separated the stars, screen them back on. This is for compatible nonlinear starless and stars-only images.',
        math: [{ label: 'Result', code: '~((~RGB_Starless)*(~RGB_Stars))' }],
      },
    ],
    checks: ['Inspect the result at 1:1.', 'Check star halos and color.'],
    save: 'Target_RGB.xisf',
    result: 'Natural-color broadband image.',
  },
  {
    id: 'rgb-ha',
    title: 'Broadband RGB + Hα',
    filters: 'Broadband + NBZ-II',
    summary: 'Natural RGB image with stronger hydrogen emission detail.',
    diagram: [
      [BROADBAND, NBZ],
      [{ text: 'Extract R, G, B' }, { text: 'Extract Hα' }],
      [{ text: 'Normalize Hα to broadband red' }],
      [{ text: 'Blend Hα into red' }],
      [{ text: 'ChannelCombination, stretch, color' }],
      [{ text: 'Target_RGB_Ha', tone: 'result' }],
    ],
    needs: ['Broadband and NBZ-II data', 'RGB_Master', 'NBZ_Master'],
    steps: [
      { text: 'Complete the common preparation and extract Ha from NBZ_Master.', prepare: true },
      { text: 'Extract the broadband channels R_RGB, G_RGB and B_RGB.' },
      { text: 'Correct and normalize Ha relative to the broadband red channel.' },
      {
        text: 'For an initial experimental blend, run these in PixelMath with the grayscale views.',
        math: [
          { label: 'R_NEW', code: '0.7*R_RGB + 0.3*Ha' },
          { label: 'G_NEW', code: 'G_RGB' },
          { label: 'B_NEW', code: 'B_RGB' },
        ],
      },
      { text: 'Use ChannelCombination to build RGB from R_NEW, G_NEW and B_NEW.' },
      { text: 'Stretch and adjust colors.' },
    ],
    checks: ['Inspect star colors and background.', 'Check star halos and color at 1:1.'],
    save: 'Target_RGB_Ha.xisf',
    result: 'Natural RGB with stronger red emission.',
    notes: {
      title: 'Better quality method',
      text: [
        'Remove stars or continuum from Ha first.',
        'Blend the emission-only enhancement into the starless broadband nebula.',
        'Restore broadband stars afterward.',
      ],
    },
  },
  {
    id: 'rgb-ha-oiii',
    title: 'Broadband RGB + Hα + OIII',
    filters: 'Broadband + NBZ-II',
    summary: 'Natural RGB foundation with enhanced Hα and OIII structures.',
    diagram: [
      [BROADBAND, NBZ],
      [{ text: 'Extract R, G, B' }, { text: 'Extract Hα and OIII' }],
      [{ text: 'Normalize to broadband' }],
      [{ text: 'Blend Hα into red, OIII into green and blue' }],
      [{ text: 'ChannelCombination, stretch, color' }],
      [{ text: 'Target_RGB_Ha_OIII', tone: 'result' }],
    ],
    needs: ['Broadband and NBZ-II data', 'RGB_Master', 'NBZ_Master'],
    steps: [
      { text: 'Complete the common preparation and extract Ha and OIII.', prepare: true },
      { text: 'Extract the broadband channels R_RGB, G_RGB and B_RGB.' },
      { text: 'Normalize the emission channels relative to the broadband image.' },
      {
        text: 'Run the experimental PixelMath blends.',
        math: [
          { label: 'R_NEW', code: '0.7*R_RGB + 0.3*Ha' },
          { label: 'G_NEW', code: '0.8*G_RGB + 0.2*OIII' },
          { label: 'B_NEW', code: '0.8*B_RGB + 0.2*OIII' },
        ],
      },
      { text: 'Reassemble RGB with ChannelCombination.' },
      { text: 'Stretch and adjust color.' },
    ],
    checks: [
      'Inspect for excess red or cyan.',
      'For M42, protect the bright core with a mask and avoid excessive stretching of the core.',
      'Check star halos and color at 1:1.',
    ],
    save: 'Target_RGB_Ha_OIII.xisf',
    result: 'Natural RGB with stronger hydrogen and oxygen emission structures.',
    notes: {
      title: 'Better quality method',
      text: ['Perform emission enhancement on starless or continuum-subtracted data.', 'Restore broadband stars.'],
    },
  },
  {
    id: 'rgb-ha-oiii-sii',
    title: 'Broadband RGB + Hα + OIII + SII',
    filters: 'Broadband + NBZ-II + NB3-PM',
    summary:
      'All three filters without producing a Hubble Palette. Broadband controls the natural appearance; narrowband enhances emission detail.',
    diagram: [
      [BROADBAND, NBZ, NB3],
      [{ text: 'Align and normalize' }],
      [{ text: 'Extract Hα, OIII, SII' }],
      [{ text: 'Enhance the broadband nebula selectively' }],
      [{ text: 'Restore stars' }],
      [{ text: 'Target_RGB_Ha_OIII_SII', tone: 'result' }],
    ],
    needs: [
      'Broadband RGB master (RGB_Master)',
      'NBZ-II master, Hα + OIII (NBZ_Master)',
      'NB3-PM master, SII + OIII (NB3_Master)',
    ],
    steps: [
      { text: 'Prepare all three masters.', prepare: true },
      { text: 'Align NBZ_Master and NB3_Master to RGB_Master.' },
      { text: 'Run SPCC on the broadband RGB master only, never on the dual-band masters.' },
      {
        text: 'Extract the emission channels. These are approximations; a dedicated OSC dual-band extraction is preferable.',
        prepare: true,
        math: [
          { label: 'Ha', code: 'NBZ_R' },
          { label: 'OIII', code: '(NBZ_G + NBZ_B)/2' },
          { label: 'SII', code: 'NB3_R' },
        ],
      },
      { text: 'Normalize the emission channels.' },
      { text: 'Run StarXTerminator on the broadband image and keep the stars as RGB_Stars.' },
      {
        text: 'Create the red emission image from the normalized grayscale images. Add SII gently.',
        math: [{ label: 'RedEmission', code: '0.8*Ha + 0.2*SII' }],
      },
      {
        text: 'Enhance broadband red with RedEmission. Start low: 20-30% is a suggested artistic starting strength, not a calibrated value.',
      },
      {
        text: 'Enhance broadband green and blue with normalized OIII, keeping it out of the background. Suggested artistic starting strength: 10-20%.',
      },
      { text: 'Prefer selective masks and starless blending to preserve natural hues. Do not apply an SHO mapping.' },
      { text: 'Stretch the enhanced starless image, then refine contrast and color with CurvesTransformation.' },
      {
        text: 'Restore the natural broadband stars, using compatible nonlinear starless and stars images.',
        math: [{ label: 'Result', code: '~((~RGB_Enhanced_Starless)*(~RGB_Stars))' }],
      },
    ],
    checks: [
      'Excessive red saturation.',
      'Weak or noisy sulfur contribution.',
      'Unnatural cyan.',
      'Background color casts.',
      'Star halos.',
    ],
    save: 'Target_RGB_Ha_OIII_SII.xisf',
    result:
      'Natural-color RGB enhanced with hydrogen, oxygen and sulfur emission. Not SHO, not HOO: broadband remains the color foundation.',
  },
];

export const NARROWBAND_FLOWS: Flow[] = [
  {
    id: 'hoo',
    title: 'HOO with natural stars',
    filters: 'NBZ-II + Broadband for stars',
    summary: 'Red/cyan emission nebula with natural-color broadband stars.',
    diagram: [
      [NBZ, BROADBAND],
      [{ text: 'Extract and normalize Hα, OIII' }, { text: 'SPCC-calibrated RGB' }],
      [{ text: 'Combine HOO, stretch' }, { text: 'Stretch RGB' }],
      [{ text: 'Keep HOO_Starless' }, { text: 'Keep RGB_Stars' }],
      [{ text: 'Screen combine' }],
      [{ text: 'Target_HOO_RGBStars', tone: 'result' }],
    ],
    needs: ['NBZ-II data, plus broadband for the RGB stars', 'NBZ_Master', 'RGB_Master'],
    steps: [
      { text: 'Complete the common preparation and extract Ha and OIII.', prepare: true },
      { text: 'Normalize the two emission channels.' },
      { text: 'Open Process > ChannelManagement > ChannelCombination, set R = Ha, G = OIII, B = OIII, and create HOO.' },
      { text: 'Apply appropriate processing to HOO, then stretch it.' },
      { text: 'Adjust saturation and color balance with CurvesTransformation.' },
      { text: 'Run StarXTerminator on HOO and keep HOO_Starless.' },
      { text: 'Stretch the SPCC-calibrated broadband RGB, run StarXTerminator with star output, and keep RGB_Stars.' },
      {
        text: 'Confirm both images are aligned and have compatible nonlinear scaling, then screen combine.',
        math: [{ label: 'Result', code: '~((~HOO_Starless)*(~RGB_Stars))' }],
      },
    ],
    checks: ['Inspect star halos and color fringes at 1:1.'],
    save: 'Target_HOO_RGBStars.xisf',
    result: 'Red/cyan emission nebula with natural-color broadband stars.',
  },
  {
    id: 'sho',
    title: 'SHO (Hubble Palette) with natural stars',
    filters: 'NBZ-II + NB3-PM + Broadband for stars',
    summary: 'False-color Hubble Palette with natural broadband stars.',
    diagram: [
      [NB3, NBZ, BROADBAND],
      [{ text: 'Extract SII' }, { text: 'Extract Hα, OIII' }, { text: 'SPCC-calibrated RGB' }],
      [{ text: 'Normalize and combine SHO', span: 2 }, { text: 'Stretch RGB' }],
      [{ text: 'Stretch, keep SHO_Starless', span: 2 }, { text: 'Keep RGB_Stars' }],
      [{ text: 'Screen combine' }],
      [{ text: 'Target_SHO_RGBStars', tone: 'result' }],
    ],
    needs: ['NBZ-II and NB3-PM data, plus broadband for the RGB stars', 'RGB_Master', 'NBZ_Master', 'NB3_Master'],
    steps: [
      { text: 'Complete the common preparation: Ha and OIII from NBZ-II, SII from NB3-PM.', prepare: true },
      { text: 'Correct residual backgrounds.' },
      { text: 'Normalize SII, Ha and OIII.' },
      { text: 'Open Process > ChannelManagement > ChannelCombination, set R = SII, G = Ha, B = OIII, and create SHO.' },
      { text: 'Apply appropriate linear processing, then stretch SHO.' },
      { text: 'Use CurvesTransformation to establish the desired palette.' },
      {
        text: 'Use SCNR only if appropriate. Avoid automatically removing all green without examining the emission structures.',
      },
      { text: 'Run StarXTerminator and keep SHO_Starless.' },
      { text: 'Prepare natural broadband stars from the SPCC-calibrated RGB master and stretch them as RGB_Stars.' },
      {
        text: 'Recombine with PixelMath.',
        math: [{ label: 'Result', code: '~((~SHO_Starless)*(~RGB_Stars))' }],
      },
    ],
    checks: [
      'Star halos.',
      'Color fringes.',
      'Saturation.',
      'Background neutrality.',
      'Noise in weak SII regions.',
    ],
    save: 'Target_SHO_RGBStars.xisf',
    result: 'Hubble Palette with natural RGB stars.',
    notes: {
      title: 'False color',
      text: ['This is a false-color mapping. It does not represent the natural visible color of the nebula.'],
    },
  },
];

const flowHref = (page: string, flow: Flow) => `${page}#${flow.id}`;

const [RGB, RGB_HA, RGB_HA_OIII, RGB_HA_OIII_SII] = NATURAL_FLOWS.map((flow) => ({
  title: flow.title,
  filters: flow.filters,
  href: flowHref(PIXINSIGHT_PATHS.natural, flow),
}));
const [HOO, SHO] = NARROWBAND_FLOWS.map((flow) => ({
  title: flow.title,
  filters: flow.filters,
  href: flowHref(PIXINSIGHT_PATHS.narrowband, flow),
}));

export const FLOW_PICKER = [
  { want: 'A natural-color image', flow: RGB },
  { want: 'Natural color with stronger hydrogen detail', flow: RGB_HA },
  { want: 'Natural color with stronger hydrogen and oxygen detail', flow: RGB_HA_OIII },
  { want: 'Natural color with all three emission lines', flow: RGB_HA_OIII_SII },
  { want: 'A red/cyan narrowband nebula with natural stars', flow: HOO },
  { want: 'The Hubble Palette with natural stars', flow: SHO },
];

export const FILTERS = [
  {
    name: 'Broadband (UV-IR cut)',
    captures: 'Full visible color',
    adds: 'Natural colors and natural stars; the base image. Reflection nebulosity, galaxies and clusters.',
  },
  {
    name: 'IDAS NBZ-II',
    captures: 'Hα (656.3 nm) and OIII (about 500.7 nm)',
    adds: 'Red and blue-green emission detail. Dual-band, designed for fast optical systems.',
  },
  {
    name: 'IDAS NB3-PM',
    captures: 'SII (about 672 nm) and OIII (about 500.7 nm)',
    adds: 'SII is deep red: it reinforces red structure and is never mapped to green in natural color. Also more OIII, and useful for SHO. Check the manufacturer’s IR-blocking requirements and verify fast-optics transmission.',
  },
];

export const OBJECT_TYPES = [
  {
    type: 'Galaxies',
    examples: 'M31, M51, M81',
    flows: [RGB],
    note: 'Avoid using emission filters for the entire image unless specifically studying HII regions.',
  },
  { type: 'Reflection nebulae', examples: 'M45, IC 4604', flows: [RGB], note: 'Broadband preserves reflected starlight.' },
  { type: 'Emission nebulae', examples: 'Heart, Rosette, IC 434', flows: [RGB_HA, RGB_HA_OIII, HOO, SHO, RGB_HA_OIII_SII] },
  {
    type: 'Planetary nebulae',
    examples: 'M27, M57',
    flows: [RGB, RGB_HA_OIII, HOO],
    note: 'SHO can be useful where SII is sufficiently strong.',
  },
  { type: 'Supernova remnants', examples: 'Veil Nebula, IC 443', flows: [RGB_HA_OIII, HOO, SHO] },
  { type: 'Star clusters', examples: 'M13, M44', flows: [RGB], note: 'Narrowband usually adds little value.' },
  {
    type: 'Orion Nebula',
    examples: 'M42',
    flows: [RGB_HA_OIII, RGB_HA, RGB_HA_OIII_SII],
    note: 'Start with RGB + Hα + OIII; the other two are also useful. Protect the bright core and preserve broadband reflection structures.',
  },
];

export const PREPARATION: { title: string; points: string[]; math?: PixelMath[] }[] = [
  {
    title: 'Calibrate and stack, one master per filter',
    points: [
      'Open Script > Batch Processing > WeightedBatchPreprocessing and group exposures by filter.',
      'Create separate integrations: RGB_Master, NBZ_Master, NB3_Master. Only for filters actually captured.',
      'Use the correct darks, flats and other applicable calibration frames for each acquisition.',
      'Never stack exposures from different filters into a single master.',
    ],
  },
  {
    title: 'Align',
    points: [
      'Use Process > ImageRegistration > StarAlignment with a common reference master.',
      'For broadband-enhanced flows the reference is RGB_Master: align NBZ_Master and NB3_Master to it.',
      'For narrowband-only nebula processing a narrowband master can be the reference, but RGB stars must ultimately share its geometry.',
      'Check for identical image dimensions, matching star positions and no residual rotation or translation.',
    ],
  },
  {
    title: 'Remove gradients',
    points: [
      'Apply DynamicBackgroundExtraction or equivalent gradient correction to each master separately.',
      'Avoid placing background samples over nebulosity.',
    ],
  },
  {
    title: 'Plate solve',
    points: [
      'Make sure broadband images are plate-solved. If the solution is missing, use Script > Image Analysis > ImageSolver.',
    ],
  },
  {
    title: 'SPCC, on broadband only',
    points: [
      'Open Process > ColorCalibration > SpectrophotometricColorCalibration and apply it to the linear RGB_Master.',
      'White reference: Average Spiral Galaxy. Catalog: Gaia DR3/SP. Narrowband filters mode: off.',
      'Use the correct sensor/filter spectral response. The Sony Color Sensor R/G/B-UVIRcut selections may serve as approximations if an exact response is unavailable.',
      'Enable background neutralization as appropriate.',
      'Do not use this broadband preset on dual-band OSC masters.',
    ],
  },
  {
    title: 'Linear cleanup',
    points: [
      'Apply BlurXTerminator and NoiseXTerminator as appropriate.',
      'Use conservative settings and inspect stars and fine nebular structures.',
      'Keep all masters linear until the combination flow calls for stretching.',
    ],
  },
  {
    title: 'Extract Hα, OIII and SII',
    points: [
      'Use Process > ChannelManagement > ChannelExtraction. From NBZ_Master make NBZ_R, NBZ_G, NBZ_B; from NB3_Master make NB3_R, NB3_G, NB3_B.',
      'Then create these in PixelMath.',
      'Begin with the NBZ-II OIII. Optionally combine it with OIII_NB3 after background matching, registration, normalization and quality assessment. Do not average two unnormalized OIII masters.',
    ],
    math: [
      { label: 'Ha', code: 'NBZ_R' },
      { label: 'OIII', code: '0.5*NBZ_G + 0.5*NBZ_B' },
      { label: 'SII', code: 'NB3_R' },
      { label: 'OIII_NB3', code: '0.5*NB3_G + 0.5*NB3_B' },
    ],
  },
  {
    title: 'Normalize the emission channels',
    points: [
      'Match residual backgrounds.',
      'Use LinearFit or another suitable normalization method as a starting point. Do not assume identical brightness scales.',
      'Inspect each emission channel before combining. Weak SII data may add noise rather than detail.',
    ],
  },
];

export const APPROXIMATION_CAVEATS = [
  'NBZ-II and NB3-PM are dual-band filters used with one-shot color Bayer sensors, so the debayered R, G and B channels are not perfectly isolated emission-line measurements.',
  'Sensor spectral response overlaps, stellar continuum remains, and OIII can contribute to multiple channels.',
  'Filter transmission changes with focal ratio, and IR leakage must be considered for NB3-PM.',
  'The channel math above is a simple approximation for experimentation. Preferred: a validated OSC dual-band emission extraction method with appropriate sensor/filter response.',
];

export const QUALITY_RULES = [
  'Integrate different filter datasets separately.',
  'Align masters before combining.',
  'Do not assume narrowband OSC RGB channels represent pure emission lines.',
  'Keep natural RGB stars when producing HOO or SHO images with natural star colors.',
  'Normalize narrowband channels before blending.',
  'Prefer starless or continuum-subtracted emission enhancement for natural RGB results.',
  'Use SII only when it contains meaningful signal above noise.',
  'Do not combine images with mismatched geometry or incompatible intensity scales.',
  'Check star halos and color at 1:1.',
  'Save intermediate linear masters and final processed images separately.',
];
