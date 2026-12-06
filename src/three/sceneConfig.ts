export interface SceneChapter {
  id: string;
  index: number;
  label: string;
  eyebrow: string;
  headline: string;
  body: string;
  highlights: string[];
  /** Scroll range center in [0, 1] along the CatmullRomCurve3 */
  progress: number;
  /** Desktop camera position [x, y, z] */
  camPos: [number, number, number];
  /** Desktop camera look-at target [x, y, z] */
  lookAt: [number, number, number];
  /** Mobile portrait adjusted camera position */
  mobileCamPos: [number, number, number];
  /** Mobile portrait adjusted look-at target */
  mobileLookAt: [number, number, number];
}

export const SCENE_CHAPTERS: SceneChapter[] = [
  {
    id: 'campus-overview',
    index: 0,
    label: 'Campus Arrival',
    eyebrow: 'The Morning Rush',
    headline: 'Never hunt for a bike spot again.',
    body: 'Book tomorrow’s slot tonight. Replace chaotic morning circling at the campus gate with a numbered, guaranteed bay.',
    highlights: ['Bikes only', 'Next-day booking', 'Zero circling'],
    progress: 0.0,
    camPos: [30, 26, 30],
    lookAt: [0, 1.5, 4],
    mobileCamPos: [34, 30, 34],
    mobileLookAt: [0, 1.0, 4],
  },
  {
    id: 'phone-booking',
    index: 1,
    label: 'Book Tonight',
    eyebrow: 'One-Tap Selection',
    headline: 'Pick any open slot from a live grid.',
    body: 'Sign in with your student ID and registered bike plate. Choose one numbered slot for tomorrow—locked in with no cancellations.',
    highlights: ['Student ID login', 'One booking per day', 'Visual slot grid'],
    progress: 0.167,
    camPos: [14, 15, 22],
    lookAt: [-6, 6.2, 11],
    mobileCamPos: [15, 16, 26],
    mobileLookAt: [-6, 6.0, 11],
  },
  {
    id: 'parking-interior',
    index: 2,
    label: 'Reserved Bay',
    eyebrow: 'Numbered Precision',
    headline: 'Your bay waits under the canopy.',
    body: 'Every bike slot is individually numbered and tracked. Reserved bay B-07 stays held for your plate until the morning cutoff.',
    highlights: ['Numbered bays', 'Live occupancy', 'Guaranteed hold'],
    progress: 0.333,
    camPos: [12, 11, 7],
    lookAt: [-1, 1.2, -1],
    mobileCamPos: [15, 13, 10],
    mobileLookAt: [-1, 1.2, -1],
  },
  {
    id: 'gate-qr',
    index: 3,
    label: 'Gate Check-In',
    eyebrow: 'Instant Verification',
    headline: 'Show your QR pass at the gate.',
    body: 'Security scans your smartphone QR code or looks up your bike plate in seconds and marks you arrived.',
    highlights: ['QR scan verification', 'Bike number lookup', 'Marked arrived'],
    progress: 0.5,
    camPos: [13, 7.5, 18.5],
    lookAt: [5.5, 2.2, 11.5],
    mobileCamPos: [15, 8.5, 21],
    mobileLookAt: [5.5, 2.2, 11.5],
  },
  {
    id: 'parked-report',
    index: 4,
    label: 'Slot Protection',
    eyebrow: 'Conflict Resolution',
    headline: 'Someone in your bay? Report in one tap.',
    body: 'Park cleanly in your assigned bay. If another bike occupies your slot, report it immediately so admin can reassign you and penalize the offender.',
    highlights: ['Report occupied', 'Instant reassignment', 'Offender accountability'],
    progress: 0.667,
    camPos: [-11, 8.5, 5],
    lookAt: [-3.2, 1.1, -2.5],
    mobileCamPos: [-13, 10, 7.5],
    mobileLookAt: [-3.2, 1.1, -2.5],
  },
  {
    id: 'admin-room',
    index: 5,
    label: 'Admin Control',
    eyebrow: 'Campus Operations',
    headline: 'Full control over capacity, cutoffs, and rules.',
    body: 'Administrators set total slot count, automate daily no-show release times, block holiday dates, issue warnings, and resolve reports.',
    highlights: ['Admin slot count', 'Auto no-show release', 'Penalty workflow'],
    progress: 0.833,
    camPos: [-1.5, 10.5, 3.5],
    lookAt: [-7, 5.2, -8.5],
    mobileCamPos: [-0.5, 12.0, 6.5],
    mobileLookAt: [-7, 5.0, -8.5],
  },
  {
    id: 'calm-cta',
    index: 6,
    label: 'Book Now',
    eyebrow: 'Calm Campus Mornings',
    headline: 'Orderly parking starts tonight.',
    body: 'Built for students, gate guards, and campus operations. Sign in to reserve tomorrow’s bike bay in under ten seconds.',
    highlights: ['Student portal', 'Guard scanner', 'Admin console'],
    progress: 1.0,
    camPos: [-22, 22, 24],
    lookAt: [0, 1.5, 0],
    mobileCamPos: [-26, 26, 28],
    mobileLookAt: [0, 1.2, 0],
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Sign in & register bike',
    description: 'Log in with your college student ID and link your bike registration plate once.',
  },
  {
    step: '02',
    title: 'Pick tomorrow’s bay',
    description: 'Choose any open numbered bay from the live grid for the next day. One booking per student.',
  },
  {
    step: '03',
    title: 'Scan QR at the gate',
    description: 'Gate security verifies your QR code or bike plate on arrival and marks your slot occupied.',
  },
  {
    step: '04',
    title: 'Park or report issues',
    description: 'Ride straight to your bay. Unclaimed slots release automatically after the admin cutoff.',
  },
];

export const CORE_FEATURES = [
  {
    title: 'One booking per day',
    description: 'Strict database uniqueness ensures fair access across the entire campus every morning.',
  },
  {
    title: 'Numbered slot grid',
    description: 'Visual bay map showing free, reserved, and your assigned bay across shaded campus zones.',
  },
  {
    title: 'QR gate verification',
    description: 'Fast smartphone QR scanning with instant bike-number fallback for security guards.',
  },
  {
    title: 'Automated no-show release',
    description: 'Unused bookings release at the admin-configured cutoff time and record a no-show warning.',
  },
  {
    title: 'Report occupied slot',
    description: 'Students flag unauthorized bikes in one tap; admins fine, escalate to college, and reassign.',
  },
  {
    title: 'Central admin control',
    description: 'Adjust total active bays, block holiday dates, manage warnings, and resolve incidents.',
  },
];

export const PARKING_RULES = [
  'Bikes and two-wheelers only. Four-wheelers are not permitted in Parksmart zones.',
  'Bookings open exclusively for the next calendar day — one active slot per student per day.',
  'All reservations are final. Cancellations are disabled to prevent slot hoarding.',
  'Arrive before the daily release cutoff time or your slot is released and a no-show warning is logged.',
  'Parking in someone else’s reserved bay results in a fine or college disciplinary report.',
];

/**
 * Pure helper to determine active scene index and per-scene opacity from scroll progress [0..1].
 * Holds full opacity on a generous plateau around each scene center so copy stays crisp while reading.
 */
export function getActiveSceneState(progress: number): {
  activeIndex: number;
  opacities: number[];
} {
  const clamped = Math.max(0, Math.min(1, progress));
  const count = SCENE_CHAPTERS.length;
  const step = 1 / (count - 1);

  let activeIndex = 0;
  let minDist = Infinity;

  const plateauHalf = step * 0.34;
  const fadeEnd = step * 0.52;

  const opacities = SCENE_CHAPTERS.map((scene, i) => {
    const dist = Math.abs(clamped - scene.progress);
    if (dist < minDist) {
      minDist = dist;
      activeIndex = i;
    }
    if (dist <= plateauHalf) return 1;
    if (dist >= fadeEnd) return 0;
    const t = 1 - (dist - plateauHalf) / (fadeEnd - plateauHalf);
    return t * t * (3 - 2 * t);
  });

  return { activeIndex, opacities };
}
