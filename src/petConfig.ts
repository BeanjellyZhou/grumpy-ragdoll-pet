export type PetState =
  | 'main'
  | 'idle'
  | 'dragged'
  | 'typing'
  | 'petting'
  | 'furious'
  | 'treats'
  | 'belly'
  | 'nap';

export interface EyeBox {
  cx: number;
  cy: number;
  left: number;
  top: number;
  w: number;
  h: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  maxDx: number;
  maxDy: number;
}

export interface StateMeta {
  image: string;
  maskImage?: string;
  irisL?: string;
  irisR?: string;
  eyes?: [EyeBox, EyeBox];
  lines: string[];
  animClass: string;
}

const EYE_META: Record<'main' | 'idle' | 'typing', [EyeBox, EyeBox]> = {
  "main": [
    {
      "cx": 40.723,
      "cy": 34.961,
      "left": 36.328,
      "top": 29.586,
      "w": 8.789,
      "h": 8.594,
      "sx": 35.742,
      "sy": 31.25,
      "sw": 10.156,
      "sh": 7.617,
      "maxDx": 1.5,
      "maxDy": 0.957
    },
    {
      "cx": 61.23,
      "cy": 34.961,
      "left": 57.031,
      "top": 29.586,
      "w": 8.398,
      "h": 8.594,
      "sx": 56.445,
      "sy": 31.25,
      "sw": 9.766,
      "sh": 7.617,
      "maxDx": 1.438,
      "maxDy": 0.957
    }
  ],
  "idle": [
    {
      "cx": 48.145,
      "cy": 34.668,
      "left": 43.359,
      "top": 29.391,
      "w": 9.57,
      "h": 8.398,
      "sx": 42.773,
      "sy": 31.055,
      "sw": 10.938,
      "sh": 7.422,
      "maxDx": 1.625,
      "maxDy": 0.93
    },
    {
      "cx": 68.945,
      "cy": 34.375,
      "left": 65.137,
      "top": 29.195,
      "w": 7.617,
      "h": 8.203,
      "sx": 64.648,
      "sy": 30.859,
      "sw": 8.789,
      "sh": 7.422,
      "maxDx": 1.281,
      "maxDy": 0.93
    }
  ],
  "typing": [
    {
      "cx": 41.211,
      "cy": 48.535,
      "left": 37.988,
      "top": 43.746,
      "w": 6.445,
      "h": 7.422,
      "sx": 37.5,
      "sy": 45.508,
      "sw": 7.617,
      "sh": 6.25,
      "maxDx": 1.094,
      "maxDy": 0.766
    },
    {
      "cx": 57.715,
      "cy": 48.535,
      "left": 54.004,
      "top": 43.746,
      "w": 7.422,
      "h": 7.422,
      "sx": 53.516,
      "sy": 45.508,
      "sw": 8.594,
      "sh": 6.25,
      "maxDx": 1.25,
      "maxDy": 0.766
    }
  ]
};

export const PET_STATES: Record<PetState, StateMeta> = {
  main: {
    image: '/pet/main.png',
    maskImage: '/pet/main_mask.png',
    irisL: '/pet/main_iris_l.png',
    irisR: '/pet/main_iris_r.png',
    eyes: EYE_META.main,
    lines: ['Watching you. No slacking.', 'Hmph. Stop waving that cursor.'],
    animClass: 'anim-breathe',
  },
  idle: {
    image: '/pet/idle.png',
    maskImage: '/pet/idle_mask.png',
    irisL: '/pet/idle_iris_l.png',
    irisR: '/pet/idle_iris_r.png',
    eyes: EYE_META.idle,
    lines: ['So bored...', 'Aren\'t you gonna pet me?', 'Tch.'],
    animClass: 'anim-breathe',
  },
  dragged: {
    image: '/pet/dragged.png',
    lines: ['Put me down!', 'How dare you pick me up!'],
    animClass: 'anim-swing',
  },
  typing: {
    image: '/pet/typing.png',
    maskImage: '/pet/typing_mask.png',
    irisL: '/pet/typing_iris_l.png',
    irisR: '/pet/typing_iris_r.png',
    eyes: EYE_META.typing,
    lines: ['Typing faster than you!', 'Clack clack clack!', 'Don\'t stop, keep going!'],
    animClass: 'anim-typing',
  },
  petting: {
    image: '/pet/petting.png',
    lines: ['Hmph... not bad.', 'Acceptable petting technique...'],
    animClass: 'anim-purr',
  },
  furious: {
    image: '/pet/furious.png',
    lines: ['Stop poking me!', 'One more poke and I bite!', 'Leave me alone!'],
    animClass: 'anim-shake',
  },
  treats: {
    image: '/pet/treats.png',
    lines: ['Gimme another one!', 'I forgive you for the treats.'],
    animClass: 'anim-bounce',
  },
  belly: {
    image: '/pet/belly.png',
    lines: ['Just ONE quick rub.', '3 seconds max, hooman.'],
    animClass: 'anim-purr',
  },
  nap: {
    image: '/pet/nap.png',
    lines: ['Purrr...', 'Zzz... fishies...'],
    animClass: 'anim-nap',
  },
};
