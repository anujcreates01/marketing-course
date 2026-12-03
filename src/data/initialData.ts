import { Profile, Post, Chapter, Snapshot } from '../types/journal';

export const DEFAULT_SNAPSHOTS: Snapshot[] = [
  { id: 'default-0', image: '', caption: 'the little adventures ✿', tilt: '-3deg', delay: '0s', isCustom: false },
  { id: 'default-1', image: '', caption: 'golden hour days ♡', tilt: '2deg', delay: '-1.3s', isCustom: false },
  { id: 'default-2', image: '', caption: 'a thousand memories ☼', tilt: '-1.5deg', delay: '-2.4s', isCustom: false },
];

export const INITIAL_PROFILES: Profile[] = [
  {
    id: 0,
    name: 'Nomita',
    bio: 'A little collection of everyday adventures.',
    avatar: '/assets/nomita.png'
  },
  {
    id: 1,
    name: 'Shizuka',
    bio: 'Stories, pictures and good conversations.',
    avatar: '/assets/aistudio/Cartoon_Girl_Making_a_Heart_Gesture_8b35819b.png'
  }
];

export const INITIAL_CHAPTERS: Chapter[] = [
  {
    id: 1,
    title: 'The day we met',
    subtitle: 'Funny how an ordinary hello can turn into a story you never want to end.',
    body: 'Maybe it was a simple hello, a shared laugh, or just being in the right place at the right time. Some memories begin so quietly that we only realize how special they were much later. This is the beginning of our story.'
  },
  {
    id: 2,
    title: 'Our first trip',
    subtitle: 'A winding road, a camera full of blurry photos, and laughter all the way home.',
    body: 'A little adventure, a long road, an unexpected view. We took the scenic route, gathered little stories, and learned that the best part of any trip is who you share it with.'
  },
  {
    id: 3,
    title: 'Through it all',
    subtitle: 'New chapters come and go. The familiar company makes every season brighter.',
    body: 'There have been sunny afternoons and rainy evenings, easy conversations and quiet pauses. Through every changing season, the best stories are the ones we get to tell each other.'
  }
];

export const INITIAL_POSTS: Post[] = [
  {
    id: 1,
    owner: 0,
    authorProfileId: 0,
    title: 'A sunset worth remembering',
    body: `Some evenings feel like they were painted just for us. The sky turned ==lavender and gold==, and for a moment everything felt quiet.

We walked the longer road, took photographs, and collected another small story for this journal.

# The little things
The best memories are often the ones we never planned.`,
    date: '2026-10-31T18:00:00Z',
    status: 'published',
    media: [
      {
        src: 'sakura',
        caption: 'That golden-hour walk',
        authorProfileId: 0
      }
    ],
    likedBy: [1],
    bookmarks: [1],
    comments: [
      {
        id: 8,
        owner: 1,
        authorProfileId: 1,
        text: 'This looks like a storybook afternoon!',
        date: '2026-11-01T19:12:00Z',
        media: null,
        replies: [
          {
            id: 9,
            owner: 0,
            authorProfileId: 0,
            text: 'We should take the scenic route again next time.',
            date: '2026-11-01T19:20:00Z',
            media: null,
            replies: []
          }
        ]
      }
    ]
  },
  {
    id: 2,
    owner: 1,
    authorProfileId: 1,
    title: 'Coffee, conversations and little plans',
    body: `An ordinary afternoon, a warm cup of coffee and a conversation that kept going longer than expected.

**Note to self:** ==make more time for days like this==.`,
    date: '2026-10-24T16:30:00Z',
    status: 'published',
    media: [],
    likedBy: [0],
    bookmarks: [],
    comments: []
  },
  {
    id: 3,
    owner: 0,
    authorProfileId: 0,
    title: 'The long way home',
    body: `A quiet road, some favorite songs and the comfort of a familiar conversation.

A good day does not have to be a big day.`,
    date: '2026-09-15T17:40:00Z',
    status: 'published',
    media: [
      {
        src: 'sakura',
        caption: 'The winding path',
        authorProfileId: 0
      }
    ],
    likedBy: [],
    bookmarks: [],
    comments: []
  },
  {
    id: 4,
    owner: 1,
    authorProfileId: 1,
    title: 'A small note for tomorrow',
    body: 'Sometimes the most interesting chapters are the ones we are yet to write.',
    date: '2026-08-11T09:00:00Z',
    status: 'published',
    media: [],
    likedBy: [],
    bookmarks: [],
    comments: []
  }
];
