export type IllustrationKind =
  | 'middle-east-map'
  | 'roman-telescope'
  | 'markets-oil'
  | 'un-geneva'
  | 'reko-diq-mine'
  | 'africa-map';

export interface Story {
  readonly id: string;
  readonly kicker: string;
  readonly headline: string;
  readonly body: string;
  readonly source: string;
  readonly dateLabel: string;
  readonly illustration: IllustrationKind;
  readonly caption?: string;
}

export interface WireBrief {
  readonly region: string;
  readonly dateTag: string;
  readonly text: string;
  readonly source: string;
}

export interface FrontPageEdition {
  readonly paperName: string;
  readonly volume: string;
  readonly editionDate: string;
  readonly editionTag: string;
  readonly leftEarTop: string;
  readonly leftEarBottom: string;
  readonly rightEarTop: string;
  readonly rightEarBottom: string;
  readonly lead: Story;
  readonly leadBullets: readonly string[];
  readonly feature: Story;
  readonly worldDesk: readonly [Story, Story, Story, Story];
  readonly bottomWire: readonly [WireBrief, WireBrief];
}

export const MONDAY_7_DEC_2026_EDITION: FrontPageEdition = {
  paperName: 'THE WORLD DISPATCH',
  volume: 'VOL. CXIV · NO. 341',
  editionDate: 'MONDAY, 7 DECEMBER 2026 (UTC)',
  editionTag: 'INTERNATIONAL FRONT PAGE · SOURCED & DATED',
  leftEarTop: 'MONDAY EDITION',
  leftEarBottom: '7 DEC 2026 · UTC',
  rightEarTop: 'SIX WORLD DESKS',
  rightEarBottom: 'ALL SOURCES NAMED',
  lead: {
    id: 'jordan-ihl-summit',
    kicker: 'LEAD REPORT · MIDDLE EAST & DIPLOMACY',
    headline: '100+ Nations Convene in Jordan on War Laws Amid Gaza & Gulf Surge',
    body:
      'King Abdullah II and the ICRC open the High-Level Conference on Humanity in War at the Dead Sea today, pressing over 100 states to adopt a declaration shielding civilians and medics. Talks begin hours after an Israeli strike killed Hamas military chief Nafez Sbeih in Gaza and tanker fires hit the Strait of Hormuz (Background: 6 Dec 2026).',
    source: 'ICRC / Reuters / AP',
    dateLabel: 'Mon 7 Dec 2026',
    illustration: 'middle-east-map',
    caption: 'Dead Sea IHL summit convenes alongside Gulf shipping alerts.',
  },
  leadBullets: [
    'ISRAEL (BG 6 DEC): Gadi Eisenkot reaches midnight mandate deadline to form a coalition (AP / Times of Israel).',
    'U.S. SENATE (BG 6 DEC): Democratic Leader Chuck Schumer says he will not run again in 2028 (AP / CBS News).',
  ],
  feature: {
    id: 'nasa-roman-images',
    kicker: 'SCIENCE & SPACE · AMERICAS',
    headline: 'NASA Unveils First Roman Space Telescope Views',
    body:
      'NASA releases the debut infrared views from the Nancy Grace Roman Space Telescope today at 20:30 UTC during the AGU Fall Meeting in San Francisco after its August 2026 launch. Capturing 100 times Hubble\'s field of view, Roman begins surveying dark energy, dark matter and distant exoplanets.',
    source: 'NASA / AGU',
    dateLabel: 'Mon 7 Dec 2026',
    illustration: 'roman-telescope',
    caption: 'Roman surveys 100x Hubble sky area in one infrared frame.',
  },
  worldDesk: [
    {
      id: 'markets-fed-sebi',
      kicker: 'ECONOMY · GLOBAL & ASIA',
      headline: 'Global Markets Eye Fed Call as India Resets Trading',
      body:
        'Traders weigh a 25 bps Fed hike ahead of its Dec 8-9 meeting as Brent holds near $91 on Hormuz risks. In Mumbai, SEBI\'s new rules begin today, cutting closing auctions to 10 minutes.',
      source: 'Reuters / Livemint',
      dateLabel: '7 Dec 2026',
      illustration: 'markets-oil',
    },
    {
      id: 'un-hrc-rohingya',
      kicker: 'UN GENEVA · EUROPE & ASIA',
      headline: 'UN Rights Council Opens Emergency Rohingya Session',
      body:
        'The UN Human Rights Council opens its 40th Special Session in Geneva today after the ICJ found Myanmar breached the Genocide Convention (BG: 19 Nov 2026). 25 states and the EU back reparations.',
      source: 'UN OHCHR / Anadolu',
      dateLabel: '7 Dec 2026',
      illustration: 'un-geneva',
    },
    {
      id: 'reko-diq-india',
      kicker: 'SOUTH ASIA · SECURITY',
      headline: 'Reko Diq Mine Stays Shut; India Briefs on West Asia',
      body:
        'Barrick keeps Pakistan\'s Reko Diq copper-gold mine shut Monday after a BLF siege killed eight workers (BG: 5-6 Dec 2026). Today in New Delhi, Foreign Secretary Vikram Misri briefs parliament on West Asia.',
      source: 'Reuters / The Hindu',
      dateLabel: '7 Dec 2026',
      illustration: 'reko-diq-mine',
    },
    {
      id: 'africa-congo-gambia',
      kicker: 'AFRICA · HEALTH & VOTE',
      headline: 'Congo Fighting Hits Ebola Drive as Gambia Awaits Vote',
      body:
        'WHO warns eastern DR Congo clashes near Uvira make curbing the 12,500-case Ebola outbreak "nearly impossible" (BG: 6 Dec 2026). In Banjul, The Gambia awaits final results Monday with Barrow ahead.',
      source: 'WHO / UN / Africanews',
      dateLabel: '7 Dec 2026',
      illustration: 'africa-map',
    },
  ],
  bottomWire: [
    {
      region: 'AMERICAS',
      dateTag: 'MON 7 DEC 2026',
      text: 'U.S. marks the 85th Pearl Harbor Remembrance Day today; federal and state flags fly at half-staff honoring WWII veterans.',
      source: 'White House',
    },
    {
      region: 'EUROPE / UKRAINE',
      dateTag: 'BG 6 DEC 2026',
      text: 'EU, UK, NATO and Ukraine urge Russia to set peace talks as the IMF reaches a $1.6B staff-level review deal for Kyiv.',
      source: 'EU / IMF',
    },
  ],
};
