/**
 * Bible maps: the kind of maps found at the back of a Bible, drawn on the app's own map (shaded lands,
 * routes and labelled places) or, for the tabernacle, the temple and Old Testament Jerusalem, as plans on
 * the Maps page (#maps). Every outline here was drawn for this app and is approximate: borders in the
 * ancient world were rarely fixed lines, and several (the tribal allotments, the Exodus route) are debated.
 * Descriptions are original writing for this app.
 */
import type { BaseLayerId } from '../components/MapView';

export type LatLon = [number, number];

export interface MapArea {
  name: string;
  color: string;
  outlines: LatLon[][];
  /** where to write the name (defaults to the middle of the first outline) */
  label?: LatLon;
  note?: string;
  ref?: string;
  /** a lighter shade (lands paying tribute, allies) */
  faint?: boolean;
  /** leave the name off the map (it is still in the key) */
  noLabel?: boolean;
}

export interface MapRoute {
  name: string;
  color: string;
  /** drawn through these points… */
  path?: LatLon[];
  /** …or through the stops of one of the app's journeys */
  journey?: string;
  dashed?: boolean;
  note?: string;
}

export interface MapPoint {
  name: string;
  lat: number;
  lon: number;
  note?: string;
  ref?: string;
  /** capital: a larger square; mount: a triangle; water/region: a name only, in italics/capitals */
  kind?: 'capital' | 'city' | 'mount' | 'water' | 'region';
  /** the name to look up in the place data, when it differs ('' = not a Bible place) */
  place?: string;
  /** which side of the dot the name goes */
  side?: 'right' | 'left' | 'top' | 'bottom';
}

export interface MapLink {
  k: 'journey' | 'list' | 'map' | 'jerusalem';
  id: string;
  label: string;
}

export type MapSection = 'OT' | 'NT' | 'More';

export interface BibleMap {
  id: string;
  title: string;
  section: MapSection;
  era: string;
  summary: string;
  /** map: drawn on the app's map; plan: a drawing on the Maps page; page: another page of the app */
  kind: 'map' | 'plan' | 'page';
  areas?: MapArea[];
  routes?: MapRoute[];
  points?: MapPoint[];
  /** the view to frame (south-west, north-east); defaults to everything drawn */
  view?: [LatLon, LatLon];
  /** the base map that suits it (shown while the map is open) */
  base?: BaseLayerId;
  /** turn the modern borders and names on while it is open */
  modern?: boolean;
  /** an extra drawing in the panel */
  extra?: 'profile';
  refs: { t: string; ref: string }[];
  links?: MapLink[];
  /** a short caution shown under the key */
  caution?: string;
}

// ---------------------------------------------------------------- shared shapes

const EGYPT_NILE: LatLon[] = [
  [31.35, 29.9], [31.55, 31.0], [31.3, 32.3], [30.6, 32.3], [30.0, 31.45], [29.0, 31.25], [27.6, 31.0], [26.5, 31.9],
  [25.7, 32.85], [25.45, 32.6], [26.3, 31.6], [27.4, 30.75], [29.0, 30.85], [30.0, 31.0], [30.7, 30.1],
];

/** The land west of the Jordan and the Dead Sea, coast to river (for maps that shade "Israel" whole). */
const COAST = {
  gaza: [31.45, 34.38] as LatLon,
  ashkelon: [31.67, 34.55] as LatLon,
  jabneel: [31.86, 34.7] as LatLon,
  joppa: [32.05, 34.75] as LatLon,
  yarkon: [32.12, 34.79] as LatLon,
  kanah: [32.17, 34.81] as LatLon,
  dor: [32.62, 34.92] as LatLon,
  carmel: [32.83, 34.97] as LatLon,
  acco: [32.92, 35.07] as LatLon,
  achzib: [33.05, 35.1] as LatLon,
  tyre: [33.27, 35.19] as LatLon,
  sidon: [33.56, 35.36] as LatLon,
};

// Colors used for kingdoms across the Old Testament maps
const ISRAEL = '#1d4e89';
const JUDAH = '#b5651d';
const NEIGHBOR = '#7a6a58';
const PHILISTIA = '#8e2443';

export const BIBLE_MAPS: BibleMap[] = [
  // ================================================================ OLD TESTAMENT
  {
    id: 'patriarchs',
    title: 'The World of the Patriarchs',
    section: 'OT',
    kind: 'map',
    era: 'About 2000–1800 BC',
    summary:
      'Abraham’s family lived along the Fertile Crescent, the arc of watered land from the Persian Gulf up the Tigris and Euphrates and down to Canaan. God called Abraham from Ur, by way of Haran, to a land he would show him. Egypt lay beyond, where Abraham went in a famine and where Jacob’s family would later settle.',
    areas: [
      {
        name: 'The Fertile Crescent',
        color: '#5b8c3a',
        label: [35.9, 41.2],
        note: 'Rivers and rain made farming possible in this arc; the desert lay inside it.',
        outlines: [[
          [30.0, 48.3], [31.0, 46.5], [32.3, 44.5], [33.4, 42.5], [34.5, 40.8], [35.4, 39.0], [35.3, 37.4], [34.2, 36.9],
          [33.3, 36.5], [32.3, 36.2], [31.2, 35.8], [30.8, 35.2], [31.3, 34.3], [32.8, 34.95], [33.9, 35.48], [35.0, 35.85],
          [36.2, 35.9], [36.8, 36.2], [37.3, 37.6], [37.6, 39.5], [37.5, 41.5], [37.2, 43.0], [36.3, 44.4], [35.0, 45.6],
          [33.8, 46.5], [32.5, 47.6], [31.0, 48.6],
        ]],
      },
      { name: 'Egypt (the Nile valley)', color: '#c9a227', label: [27.6, 30.2], outlines: [EGYPT_NILE], note: 'Abraham went down to Egypt in a famine (Genesis 12:10).' },
    ],
    routes: [{ name: 'Abraham’s journey', color: '#8b5e34', journey: 'abraham', note: 'Ur → Haran → Canaan → Egypt and back.' }],
    points: [
      { name: 'Ur', lat: 30.9622, lon: 46.1044, kind: 'city', ref: 'Gen.11.31', note: 'Ur of the Chaldeans, Abraham’s first home.', side: 'bottom' },
      { name: 'Babylon', lat: 32.5433, lon: 44.4222, side: 'left' },
      { name: 'Mari', lat: 34.55, lon: 40.89, place: '', note: 'A great city on the Euphrates in Abraham’s day.' },
      { name: 'Haran', lat: 36.8644, lon: 39.0328, kind: 'city', ref: 'Gen.11.31', note: 'Terah settled and died here; Abraham left at 75.', side: 'top' },
      { name: 'Nineveh', lat: 36.36, lon: 43.15, side: 'right' },
      { name: 'Damascus', lat: 33.51, lon: 36.29, side: 'right' },
      { name: 'Shechem', lat: 32.2136, lon: 35.2819, ref: 'Gen.12.6', side: 'right' },
      { name: 'Hebron', lat: 31.5251, lon: 35.1022, ref: 'Gen.13.18', side: 'right' },
      { name: 'Beersheba', lat: 31.2447, lon: 34.8408, side: 'left' },
      { name: 'Memphis', lat: 29.85, lon: 31.25, side: 'left' },
      { name: 'Euphrates', lat: 35.0, lon: 40.0, kind: 'water' },
      { name: 'Tigris', lat: 34.6, lon: 43.75, kind: 'water' },
      { name: 'Persian Gulf', lat: 29.4, lon: 49.2, kind: 'water' },
      { name: 'Great Sea', lat: 33.5, lon: 31.8, kind: 'water' },
      { name: 'Canaan', lat: 31.7, lon: 34.95, kind: 'region' },
      { name: 'Arabian Desert', lat: 31.6, lon: 40.2, kind: 'region' },
    ],
    view: [[28.5, 30.5], [38.2, 48.6]],
    refs: [
      { t: 'Terah’s family leaves Ur for Canaan', ref: 'Gen.11.31' },
      { t: 'Go to the land I will show you', ref: 'Gen.12.1' },
      { t: 'They came to the land of Canaan', ref: 'Gen.12.5' },
      { t: 'Down to Egypt in the famine', ref: 'Gen.12.10' },
      { t: 'Stephen tells the story', ref: 'Acts.7.2' },
      { t: 'He went out, not knowing where', ref: 'Heb.11.8' },
    ],
    links: [
      { k: 'journey', id: 'abraham', label: 'Follow Abraham’s journey stop by stop' },
      { k: 'journey', id: 'jacob', label: 'Jacob’s journeys' },
      { k: 'journey', id: 'joseph', label: 'Joseph: from the pit to the palace' },
    ],
  },
  {
    id: 'exodus',
    title: 'The Exodus',
    section: 'OT',
    kind: 'map',
    era: 'About 1446–1406 BC (dates debated)',
    summary:
      'Israel left Egypt from Rameses in the land of Goshen. God led them not by the short coastal road through Philistine land but by the wilderness toward the Red Sea, to Mount Sinai, where he gave the law. After forty years they came around Edom and Moab to the plains across the Jordan from Jericho.',
    areas: [
      { name: 'Goshen', color: '#5b8c3a', label: [30.72, 31.55], note: 'Where Jacob’s family settled; Israel lived here until the Exodus.', ref: 'Gen.47.27', outlines: [[[30.95, 31.45], [30.95, 32.0], [30.45, 32.1], [30.4, 31.6]]] },
      { name: 'Egypt', color: '#c9a227', faint: true, label: [29.2, 31.1], outlines: [EGYPT_NILE] },
      { name: 'Wilderness of Sinai', color: '#a08a68', faint: true, label: [29.6, 33.6], noLabel: true, outlines: [[[31.1, 32.4], [31.2, 34.2], [30.6, 34.5], [29.55, 34.9], [28.0, 34.4], [27.75, 34.25], [28.9, 33.15], [29.9, 32.55]]] },
      { name: 'Midian', color: NEIGHBOR, faint: true, label: [28.4, 35.4], note: 'Moses kept Jethro’s flocks here for forty years.', ref: 'Exod.3.1', outlines: [[[29.55, 34.95], [29.4, 35.7], [27.6, 36.2], [27.0, 35.6], [28.1, 34.6]]] },
      { name: 'Edom', color: NEIGHBOR, label: [30.4, 35.55], note: 'Edom refused Israel passage, so they went around it.', ref: 'Num.20.21', outlines: [[[31.05, 35.45], [31.0, 35.8], [30.3, 35.8], [29.6, 35.15], [29.55, 34.97], [30.3, 35.2]]] },
      { name: 'Moab', color: NEIGHBOR, label: [31.28, 35.85], outlines: [[[31.47, 35.58], [31.47, 36.1], [31.05, 36.1], [31.05, 35.55]]] },
      { name: 'Canaan', color: ISRAEL, faint: true, label: [31.95, 35.0], note: 'The land promised to Abraham’s descendants.', outlines: [[[31.45, 34.38], [32.05, 34.75], [32.83, 34.97], [33.27, 35.19], [33.3, 35.6], [32.7, 35.57], [31.77, 35.52], [31.05, 35.4], [30.85, 35.1], [30.6, 34.45], [31.1, 34.25]]] },
    ],
    routes: [{ name: 'The route of the Exodus', color: '#b5651d', journey: 'exodus', note: 'The traditional southern route; where the sea was crossed and where Sinai stands are debated.' }],
    points: [
      { name: 'Way of the Philistines', lat: 31.25, lon: 33.3, kind: 'region', note: 'The coast road God did not lead them by.', ref: 'Exod.13.17' },
      { name: 'Red Sea', lat: 27.2, lon: 34.1, kind: 'water' },
      { name: 'Gulf of Suez', lat: 28.7, lon: 32.75, kind: 'water' },
      { name: 'Gulf of Aqaba', lat: 28.9, lon: 34.75, kind: 'water' },
      { name: 'Great Sea', lat: 32.6, lon: 32.6, kind: 'water' },
      { name: 'Nile', lat: 28.2, lon: 30.75, kind: 'water' },
    ],
    view: [[27.4, 30.6], [32.2, 36.4]],
    refs: [
      { t: 'From Rameses to Succoth', ref: 'Exod.12.37' },
      { t: 'Not by the way of the Philistines', ref: 'Exod.13.17' },
      { t: 'The sea divided', ref: 'Exod.14.21' },
      { t: 'They came to the wilderness of Sinai', ref: 'Exod.19.1' },
      { t: 'Spies sent from Kadesh', ref: 'Num.13.26' },
      { t: 'Edom refuses passage', ref: 'Num.20.21' },
      { t: 'Moses wrote down their stages', ref: 'Num.33.1' },
      { t: 'Moses sees the land from Nebo', ref: 'Deut.34.1' },
    ],
    links: [
      { k: 'journey', id: 'exodus', label: 'Follow the Exodus stop by stop' },
      { k: 'list', id: 'plagues', label: 'The ten plagues of Egypt' },
      { k: 'list', id: 'commandments', label: 'The Ten Commandments' },
      { k: 'journey', id: 'conquest', label: 'The conquest of Canaan' },
    ],
    caution: 'The route is the traditional one. Other routes (a northern crossing, Sinai in Arabia) have their defenders.',
  },
  {
    id: 'tribes',
    title: 'Canaan Divided Among the Twelve Tribes',
    section: 'OT',
    kind: 'map',
    era: 'After the conquest under Joshua',
    summary:
      'Joshua divided the land by lot at Gilgal and Shiloh. Reuben, Gad and half of Manasseh had asked for land east of the Jordan. Levi received no territory but 48 towns among the others, six of them cities of refuge. Dan later moved north to Laish. The Philistine coast was promised but not taken.',
    areas: [
      { name: 'Asher', color: '#2a9d8f', ref: 'Josh.19.24', label: [33.15, 35.2], outlines: [[COAST.dor, COAST.carmel, COAST.acco, COAST.achzib, COAST.tyre, COAST.sidon, [33.56, 35.5], [33.27, 35.38], [33.0, 35.3], [32.85, 35.25], [32.8, 35.12], [32.7, 35.1], [32.6, 35.2], [32.55, 35.1]]] },
      { name: 'Naphtali', color: '#e9c46a', ref: 'Josh.19.32', label: [33.05, 35.45], outlines: [[[33.56, 35.5], [33.4, 35.62], [33.22, 35.62], [33.05, 35.61], [32.88, 35.57], [32.8, 35.52], [32.72, 35.52], [32.72, 35.42], [32.8, 35.4], [32.85, 35.25], [33.0, 35.3], [33.27, 35.38]]] },
      { name: 'Zebulun', color: '#f4a261', ref: 'Josh.19.10', label: [32.75, 35.26], outlines: [[[32.6, 35.2], [32.68, 35.3], [32.72, 35.42], [32.8, 35.4], [32.85, 35.25], [32.8, 35.12], [32.7, 35.1]]] },
      { name: 'Issachar', color: '#8ab17d', ref: 'Josh.19.17', label: [32.6, 35.42], outlines: [[[32.53, 35.2], [32.52, 35.25], [32.47, 35.4], [32.45, 35.56], [32.7, 35.57], [32.72, 35.42], [32.68, 35.3], [32.6, 35.2]]] },
      { name: 'Manasseh', color: '#6a4c93', ref: 'Josh.17.7', label: [32.33, 35.18], note: 'Half the tribe west of the Jordan, half east of it.', outlines: [
        [COAST.kanah, COAST.dor, [32.55, 35.1], [32.53, 35.2], [32.52, 35.25], [32.47, 35.4], [32.45, 35.56], [32.12, 35.55], [32.15, 35.35], [32.13, 35.2]],
        [[32.7, 35.59], [32.8, 35.65], [32.9, 35.63], [33.05, 35.65], [33.25, 35.75], [33.35, 35.95], [33.2, 36.5], [32.6, 36.6], [32.3, 35.95], [32.45, 35.8], [32.65, 35.72]],
      ] },
      { name: 'Ephraim', color: '#e76f51', ref: 'Josh.16.5', label: [32.04, 35.2], outlines: [[COAST.yarkon, [32.0, 35.0], [31.95, 35.13], [31.93, 35.3], [31.93, 35.53], [32.12, 35.55], [32.15, 35.35], [32.13, 35.2], COAST.kanah]] },
      { name: 'Dan', color: '#457b9d', ref: 'Josh.19.40', label: [31.93, 34.86], note: 'Its first lot was by the coast; the tribe later took Laish in the far north and named it Dan (Judges 18).', outlines: [
        [COAST.jabneel, [31.78, 34.85], [31.75, 34.99], [31.76, 35.1], [31.84, 35.1], [31.95, 35.13], [32.0, 35.0], COAST.yarkon, COAST.joppa],
        [[33.3, 35.62], [33.3, 35.7], [33.2, 35.7], [33.2, 35.62]],
      ] },
      { name: 'Benjamin', color: '#d62828', ref: 'Josh.18.11', label: [31.86, 35.32], outlines: [[[31.84, 35.1], [31.95, 35.13], [31.93, 35.3], [31.93, 35.53], [31.77, 35.55], [31.77, 35.47], [31.8, 35.38], [31.77, 35.22], [31.76, 35.1]]] },
      { name: 'Judah', color: '#b5651d', ref: 'Josh.15.1', label: [31.25, 35.22], outlines: [[
        COAST.jabneel, [31.78, 34.85], [31.75, 34.99], [31.76, 35.1], [31.77, 35.22], [31.8, 35.38], [31.77, 35.47], [31.4, 35.38], [31.0, 35.38],
        [30.85, 35.15], [30.6, 34.45], [31.05, 34.42], [31.05, 35.0], [31.42, 35.0], [31.42, 34.42], COAST.ashkelon,
      ]] },
      { name: 'Simeon', color: '#9c6644', ref: 'Josh.19.1', label: [31.22, 34.72], note: 'Simeon’s towns lay within Judah’s land.', outlines: [[[31.42, 34.42], [31.42, 35.0], [31.05, 35.0], [31.05, 34.42]]] },
      { name: 'Reuben', color: '#2b9348', ref: 'Josh.13.15', label: [31.63, 35.78], outlines: [[[31.77, 35.56], [31.8, 35.57], [31.85, 35.62], [31.88, 35.8], [31.75, 35.95], [31.47, 35.95], [31.47, 35.58], [31.65, 35.58]]] },
      { name: 'Gad', color: '#bc6c25', ref: 'Josh.13.24', label: [32.12, 35.75], outlines: [[[31.8, 35.57], [32.1, 35.57], [32.4, 35.58], [32.7, 35.59], [32.65, 35.72], [32.45, 35.8], [32.3, 35.95], [32.05, 35.85], [31.88, 35.8], [31.85, 35.62]]] },
      { name: 'Philistines (not taken)', color: PHILISTIA, faint: true, label: [31.55, 34.45], noLabel: true, note: 'Gaza, Ashkelon, Ashdod, Ekron and Gath remained Philistine.', ref: 'Josh.13.2', outlines: [[[31.2, 34.25], COAST.gaza, COAST.ashkelon, COAST.jabneel, [31.42, 34.42]]] },
    ],
    points: [
      { name: 'Shiloh', lat: 32.0557, lon: 35.2895, kind: 'capital', ref: 'Josh.18.1', note: 'The tabernacle stood here; the last lots were cast here.', side: 'right' },
      { name: 'Gilgal', lat: 31.8819, lon: 35.46, ref: 'Josh.14.6', side: 'right' },
      { name: 'Jebus (Jerusalem)', lat: 31.7767, lon: 35.2342, place: 'Jerusalem', note: 'Still held by the Jebusites until David.', ref: 'Josh.15.63', side: 'left' },
      { name: 'Kedesh', lat: 33.11, lon: 35.53, note: 'City of refuge.', ref: 'Josh.20.7', side: 'left' },
      { name: 'Shechem', lat: 32.2136, lon: 35.2819, note: 'City of refuge.', ref: 'Josh.20.7', side: 'right' },
      { name: 'Hebron', lat: 31.5251, lon: 35.1022, note: 'City of refuge.', ref: 'Josh.20.7', side: 'left' },
      { name: 'Bezer', lat: 31.7, lon: 35.85, note: 'City of refuge (site uncertain).', ref: 'Josh.20.8', side: 'right' },
      { name: 'Ramoth-gilead', lat: 32.55, lon: 35.98, note: 'City of refuge.', ref: 'Josh.20.8', side: 'right' },
      { name: 'Golan', lat: 32.8, lon: 35.94, note: 'City of refuge.', ref: 'Josh.20.8', side: 'right' },
      { name: 'Great Sea', lat: 32.3, lon: 34.4, kind: 'water' },
      { name: 'Sea of Chinnereth', lat: 32.82, lon: 35.6, kind: 'water', place: '' },
      { name: 'Salt Sea', lat: 31.35, lon: 35.48, kind: 'water', place: '' },
    ],
    view: [[30.95, 34.3], [33.4, 36.3]],
    refs: [
      { t: 'Divide this land as an inheritance', ref: 'Josh.13.7' },
      { t: 'Allotted by lot', ref: 'Josh.14.2' },
      { t: 'The tent of meeting set up at Shiloh', ref: 'Josh.18.1' },
      { t: 'Cities of refuge', ref: 'Josh.20.7' },
      { t: 'Forty-eight cities for the Levites', ref: 'Josh.21.41' },
      { t: 'Not one good promise failed', ref: 'Josh.21.45' },
      { t: 'Dan takes Laish', ref: 'Judg.18.29' },
    ],
    links: [
      { k: 'list', id: 'sons-of-jacob', label: 'The twelve sons of Jacob' },
      { k: 'journey', id: 'conquest', label: 'The conquest of Canaan' },
      { k: 'list', id: 'judges', label: 'The judges of Israel' },
    ],
    caution: 'Tribal borders are approximate; Joshua 13–19 lists boundary towns, many of them unidentified.',
  },
  {
    id: 'united-kingdom',
    title: 'The United Kingdom',
    section: 'OT',
    kind: 'map',
    era: 'Saul, David and Solomon · about 1050–930 BC',
    summary:
      'Saul ruled from Gibeah. David reigned seven years in Hebron, then took Jerusalem and made it his capital, defeating the Philistines, Moab, Ammon, Edom and the Arameans. Under Solomon the kingdom was at peace “from Dan to Beersheba,” with lands paying tribute up to the Euphrates and ships sailing from Ezion-geber.',
    areas: [
      { name: 'Israel (the twelve tribes)', color: ISRAEL, label: [32.1, 35.25], outlines: [[
        [30.6, 34.45], [31.42, 34.42], COAST.jabneel, COAST.joppa, COAST.dor, COAST.carmel, COAST.acco, [33.1, 35.2], [33.3, 35.5], [33.3, 35.72],
        [33.35, 35.95], [33.2, 36.5], [32.6, 36.6], [32.3, 35.95], [32.05, 35.85], [31.88, 35.8], [31.75, 35.95], [31.47, 35.95], [31.47, 35.58], [31.0, 35.38], [30.85, 35.15],
      ]] },
      { name: 'Philistia', color: PHILISTIA, faint: true, label: [31.4, 34.15], note: 'Subdued by David; its cities paid tribute.', ref: '2Sam.8.1', outlines: [[[31.2, 34.25], COAST.gaza, COAST.ashkelon, COAST.jabneel, [31.42, 34.42]]] },
      { name: 'Ammon', color: NEIGHBOR, faint: true, label: [31.97, 36.25], ref: '2Sam.12.29', outlines: [[[31.88, 35.8], [32.05, 35.85], [32.3, 35.95], [32.25, 36.3], [31.9, 36.45], [31.65, 36.2], [31.75, 35.95]]] },
      { name: 'Moab', color: NEIGHBOR, faint: true, label: [31.28, 35.85], ref: '2Sam.8.2', outlines: [[[31.47, 35.58], [31.47, 36.15], [31.05, 36.15], [31.05, 35.55]]] },
      { name: 'Edom', color: NEIGHBOR, faint: true, label: [30.45, 35.55], ref: '2Sam.8.14', outlines: [[[31.05, 35.45], [31.05, 35.85], [30.3, 35.85], [29.6, 35.15], [29.55, 34.97], [30.3, 35.2]]] },
      { name: 'Aram (Zobah and Damascus)', color: NEIGHBOR, faint: true, label: [34.6, 37.6], note: 'David defeated Hadadezer of Zobah and put garrisons in Damascus.', ref: '2Sam.8.6', outlines: [[
        [33.3, 35.72], [33.7, 35.85], [34.4, 36.3], [35.3, 36.7], [36.0, 38.2], [35.6, 38.7], [34.5, 38.1], [33.5, 37.2], [33.2, 36.5], [33.35, 35.95],
      ]] },
      { name: 'Phoenicia (Hiram of Tyre, an ally)', color: '#2a9d8f', faint: true, label: [33.95, 35.6], noLabel: true, note: 'Hiram sent cedar and craftsmen for the palace and temple.', ref: '1Kgs.5.1', outlines: [[COAST.acco, COAST.tyre, COAST.sidon, [34.1, 35.64], [34.45, 35.85], [34.4, 36.15], [33.7, 35.85], [33.3, 35.5], [33.1, 35.2]]] },
    ],
    points: [
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'capital', ref: '2Sam.5.7', note: 'David took the stronghold of Zion; Solomon built the temple.', side: 'right' },
      { name: 'Gibeah', lat: 31.8233, lon: 35.2317, ref: '1Sam.10.26', note: 'Saul’s home and capital.', side: 'left' },
      { name: 'Hebron', lat: 31.5251, lon: 35.1022, ref: '2Sam.5.5', note: 'David reigned here seven and a half years.', side: 'left' },
      { name: 'Dan', lat: 33.2486, lon: 35.6522, ref: '1Kgs.4.25', side: 'right' },
      { name: 'Beersheba', lat: 31.2447, lon: 34.8408, ref: '1Kgs.4.25', side: 'left' },
      { name: 'Hazor', lat: 33.0183, lon: 35.5692, ref: '1Kgs.9.15', note: 'Fortified by Solomon.', side: 'left' },
      { name: 'Megiddo', lat: 32.5853, lon: 35.1847, ref: '1Kgs.9.15', note: 'Fortified by Solomon.', side: 'left' },
      { name: 'Gezer', lat: 31.8592, lon: 34.92, ref: '1Kgs.9.16', note: 'Pharaoh’s wedding gift to Solomon’s wife.', side: 'left' },
      { name: 'Damascus', lat: 33.51, lon: 36.29, side: 'right' },
      { name: 'Tyre', lat: 33.2708, lon: 35.1961, ref: '1Kgs.5.1', side: 'left' },
      { name: 'Tiphsah', lat: 35.95, lon: 38.4, ref: '1Kgs.4.24', note: 'On the Euphrates: the far edge of Solomon’s rule (site uncertain).', side: 'right' },
      { name: 'Ezion-geber', lat: 29.53, lon: 34.98, ref: '1Kgs.9.26', note: 'Solomon’s port on the Red Sea.', side: 'right' },
      { name: 'Great Sea', lat: 32.6, lon: 33.6, kind: 'water' },
      { name: 'Euphrates', lat: 35.4, lon: 39.6, kind: 'water' },
    ],
    view: [[29.3, 33.4], [36.4, 39.4]],
    refs: [
      { t: 'Samuel anoints Saul', ref: '1Sam.10.1' },
      { t: 'David king over all Israel', ref: '2Sam.5.3' },
      { t: 'The stronghold of Zion', ref: '2Sam.5.7' },
      { t: 'David’s victories', ref: '2Sam.8.1' },
      { t: 'Solomon ruled from the Euphrates to Egypt', ref: '1Kgs.4.21' },
      { t: 'Dan to Beersheba, each under his vine', ref: '1Kgs.4.25' },
      { t: 'Ships at Ezion-geber', ref: '1Kgs.9.26' },
    ],
    links: [
      { k: 'list', id: 'kings-united', label: 'Kings of the united kingdom' },
      { k: 'journey', id: 'david', label: 'David flees from Saul' },
      { k: 'journey', id: 'ark', label: 'The travels of the ark' },
      { k: 'map', id: 'jerusalem-ot', label: 'Jerusalem in Old Testament times' },
    ],
  },
  {
    id: 'divided-kingdom',
    title: 'The Divided Kingdom',
    section: 'OT',
    kind: 'map',
    era: 'About 930–722 BC',
    summary:
      'When Solomon’s son Rehoboam refused to lighten the people’s load, ten tribes made Jeroboam king. Israel in the north set up golden calves at Dan and Bethel and later made Samaria its capital; Judah in the south, with Benjamin, kept Jerusalem and David’s line. Israel fell to Assyria in 722 BC; Judah lasted until Babylon took Jerusalem in 586 BC.',
    areas: [
      { name: 'Israel (the northern kingdom)', color: ISRAEL, label: [32.4, 35.35], ref: '1Kgs.12.20', outlines: [[
        [31.9, 34.72], [31.85, 34.88], [31.88, 35.0], [31.9, 35.25], [31.9, 35.53], [31.77, 35.56], [31.85, 35.8], [32.3, 36.0], [32.65, 36.1], [32.9, 35.75],
        [33.3, 35.72], [33.3, 35.5], [33.1, 35.2], COAST.acco, COAST.carmel, COAST.dor, COAST.kanah, COAST.joppa,
      ]] },
      { name: 'Judah (the southern kingdom)', color: JUDAH, label: [31.4, 35.05], ref: '1Kgs.12.21', outlines: [[
        [30.6, 34.45], [31.3, 34.55], [31.55, 34.85], [31.78, 34.85], [31.85, 34.88], [31.88, 35.0], [31.9, 35.25], [31.9, 35.53], [31.77, 35.56],
        [31.77, 35.47], [31.4, 35.38], [31.0, 35.38], [30.85, 35.15],
      ]] },
      { name: 'Philistia', color: PHILISTIA, label: [31.55, 34.35], outlines: [[[31.2, 34.25], COAST.gaza, COAST.ashkelon, COAST.jabneel, [31.9, 34.72], [31.85, 34.88], [31.78, 34.85], [31.55, 34.85], [31.3, 34.55]]] },
      { name: 'Phoenicia', color: '#2a9d8f', faint: true, label: [33.6, 35.55], outlines: [[COAST.acco, COAST.tyre, COAST.sidon, [34.1, 35.64], [34.3, 35.95], [33.7, 35.85], [33.3, 35.5], [33.1, 35.2]]] },
      { name: 'Aram-Damascus', color: NEIGHBOR, label: [33.4, 36.6], note: 'Israel’s great rival in Elijah and Elisha’s day.', ref: '1Kgs.20.1', outlines: [[[33.3, 35.72], [33.7, 35.85], [34.3, 35.95], [34.0, 36.9], [33.3, 37.0], [32.75, 36.7], [32.65, 36.1], [32.9, 35.75]]] },
      { name: 'Ammon', color: NEIGHBOR, faint: true, label: [31.97, 36.15], outlines: [[[31.85, 35.8], [32.3, 36.0], [32.2, 36.35], [31.85, 36.45], [31.62, 36.15]]] },
      { name: 'Moab', color: NEIGHBOR, faint: true, label: [31.28, 35.85], note: 'Paid tribute to Israel until King Mesha rebelled.', ref: '2Kgs.3.4', outlines: [[[31.77, 35.56], [31.85, 35.8], [31.62, 36.15], [31.05, 36.15], [31.05, 35.55], [31.47, 35.58]]] },
      { name: 'Edom', color: NEIGHBOR, faint: true, label: [30.45, 35.55], outlines: [[[31.05, 35.45], [31.05, 35.85], [30.3, 35.85], [29.6, 35.15], [29.55, 34.97], [30.3, 35.2]]] },
    ],
    points: [
      { name: 'Samaria', lat: 32.2803, lon: 35.1972, kind: 'capital', ref: '1Kgs.16.24', note: 'Built by Omri as Israel’s capital.', side: 'left' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'capital', ref: '1Kgs.14.21', side: 'left' },
      { name: 'Shechem', lat: 32.2136, lon: 35.2819, ref: '1Kgs.12.1', note: 'Where the kingdom split; Jeroboam’s first capital.', side: 'right' },
      { name: 'Tirzah', lat: 32.2667, lon: 35.3833, ref: '1Kgs.15.33', side: 'right' },
      { name: 'Bethel', lat: 31.9228, lon: 35.2414, ref: '1Kgs.12.29', note: 'One of Jeroboam’s golden calves.', side: 'right' },
      { name: 'Dan', lat: 33.2486, lon: 35.6522, ref: '1Kgs.12.29', note: 'The other golden calf.', side: 'right' },
      { name: 'Jezreel', lat: 32.5567, lon: 35.3283, ref: '1Kgs.21.1', note: 'Ahab’s palace; Naboth’s vineyard.', side: 'right' },
      { name: 'Mount Carmel', lat: 32.7333, lon: 35.05, kind: 'mount', ref: '1Kgs.18.19', note: 'Elijah and the prophets of Baal.', side: 'left' },
      { name: 'Ramoth-gilead', lat: 32.55, lon: 35.98, ref: '1Kgs.22.29', note: 'Ahab died fighting the Arameans here.', side: 'right' },
      { name: 'Lachish', lat: 31.5653, lon: 34.8492, side: 'left' },
      { name: 'Damascus', lat: 33.51, lon: 36.29, kind: 'capital', side: 'right' },
      { name: 'Great Sea', lat: 32.2, lon: 34.3, kind: 'water' },
    ],
    view: [[30.4, 33.9], [33.75, 37.0]],
    refs: [
      { t: 'To your tents, O Israel', ref: '1Kgs.12.16' },
      { t: 'Golden calves at Bethel and Dan', ref: '1Kgs.12.28' },
      { t: 'Omri builds Samaria', ref: '1Kgs.16.24' },
      { t: 'Elijah on Mount Carmel', ref: '1Kgs.18.19' },
      { t: 'Samaria falls; Israel carried away', ref: '2Kgs.17.6' },
      { t: 'Why it happened', ref: '2Kgs.17.7' },
    ],
    links: [
      { k: 'list', id: 'kings-israel', label: 'Kings of Israel' },
      { k: 'list', id: 'kings-judah', label: 'Kings of Judah' },
      { k: 'journey', id: 'elijah', label: 'The ministry of Elijah' },
      { k: 'list', id: 'prophets', label: 'The writing prophets' },
    ],
  },
  {
    id: 'assyria',
    title: 'The Assyrian Empire',
    section: 'OT',
    kind: 'map',
    era: 'At its height, about 650 BC',
    summary:
      'From Nineveh on the Tigris, Assyria’s kings conquered the Near East. Tiglath-pileser took Galilee and Gilead; in 722 BC Samaria fell and the people of Israel were carried off to Halah, the Habor and the cities of the Medes. Sennacherib took Lachish but could not take Jerusalem in Hezekiah’s day. Jonah preached in Nineveh; Nahum foretold its fall, which came in 612 BC.',
    areas: [
      { name: 'The Assyrian Empire', color: '#9b2226', label: [35.3, 41.3], outlines: [
        [
          [31.3, 34.3], [32.8, 34.95], [33.9, 35.48], [34.9, 35.88], [35.6, 35.75], [36.2, 35.9], [36.6, 36.15], [36.75, 35.5], [36.55, 34.6], [36.3, 33.7],
          [37.2, 33.6], [37.6, 35.2], [38.2, 37.5], [38.4, 39.0], [37.8, 41.5], [37.4, 43.5], [36.8, 45.2], [35.5, 46.0], [34.2, 46.6], [32.6, 47.6], [30.6, 48.1],
          [30.2, 47.4], [31.2, 45.5], [32.5, 43.5], [33.6, 40.8], [32.6, 38.6], [31.2, 37.0], [30.0, 36.0], [29.55, 34.97], [30.6, 34.45],
        ],
        EGYPT_NILE,
      ] },
      { name: 'Urartu', color: NEIGHBOR, faint: true, label: [39.2, 43.5], outlines: [[[38.4, 39.0], [39.5, 39.5], [40.6, 42.5], [40.0, 45.5], [38.8, 46.0], [37.4, 43.5], [37.8, 41.5]]] },
      { name: 'Media', color: NEIGHBOR, faint: true, label: [35.3, 48.6], outlines: [[[36.8, 45.2], [37.6, 47.5], [36.6, 50.5], [34.2, 50.5], [33.4, 48.2], [34.2, 46.6], [35.5, 46.0]]] },
    ],
    routes: [
      { name: 'Israel carried into exile (722 BC)', color: ISRAEL, dashed: true, path: [[32.2803, 35.1972], [33.51, 36.29], [34.75, 36.72], [36.2, 37.16], [36.84, 40.07], [36.36, 43.15]], note: 'To Halah, the Habor river of Gozan, and the cities of the Medes (2 Kings 17:6).' },
    ],
    points: [
      { name: 'Nineveh', lat: 36.36, lon: 43.15, kind: 'capital', ref: 'Jonah.3.3', note: 'Capital under Sennacherib; fell in 612 BC.', side: 'right' },
      { name: 'Asshur', lat: 35.46, lon: 43.26, ref: 'Gen.10.11', place: '', note: 'The old capital and the god Ashur’s city.', side: 'right' },
      { name: 'Calah', lat: 36.1, lon: 43.33, ref: 'Gen.10.11', side: 'right' },
      { name: 'Gozan', lat: 36.84, lon: 40.07, ref: '2Kgs.17.6', note: 'On the Habor river: Israelites were settled here.', side: 'top' },
      { name: 'Haran', lat: 36.8644, lon: 39.0328, side: 'left' },
      { name: 'Carchemish', lat: 36.83, lon: 38.01, ref: 'Isa.10.9', side: 'left' },
      { name: 'Samaria', lat: 32.2803, lon: 35.1972, ref: '2Kgs.17.5', note: 'Besieged three years and taken in 722 BC.', side: 'right' },
      { name: 'Damascus', lat: 33.51, lon: 36.29, ref: '2Kgs.16.9', note: 'Taken by Tiglath-pileser in 732 BC.', side: 'right' },
      { name: 'Lachish', lat: 31.5653, lon: 34.8492, ref: '2Kgs.18.14', note: 'Taken by Sennacherib in 701 BC.', side: 'left' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, ref: '2Kgs.19.35', note: 'Spared: the angel of the LORD struck the Assyrian camp.', side: 'right' },
      { name: 'Babylon', lat: 32.5433, lon: 44.4222, side: 'right' },
      { name: 'Memphis', lat: 29.85, lon: 31.25, side: 'left' },
      { name: 'Thebes (No-Amon)', lat: 25.7, lon: 32.64, place: 'Thebes', ref: 'Nah.3.8', note: 'Sacked by Ashurbanipal in 663 BC.', side: 'right' },
      { name: 'Joppa', lat: 32.05, lon: 34.75, ref: 'Jonah.1.3', note: 'Jonah sailed from here the other way.', side: 'left' },
      { name: 'Great Sea', lat: 33.6, lon: 31.6, kind: 'water' },
      { name: 'Euphrates', lat: 34.3, lon: 41.3, kind: 'water' },
      { name: 'Tigris', lat: 34.4, lon: 44.2, kind: 'water' },
      { name: 'Persian Gulf', lat: 29.4, lon: 49.2, kind: 'water' },
    ],
    view: [[25.2, 30.0], [40.0, 50.0]],
    refs: [
      { t: 'Jonah sent to Nineveh', ref: 'Jonah.1.2' },
      { t: 'Galilee and Gilead taken', ref: '2Kgs.15.29' },
      { t: 'Samaria falls (722 BC)', ref: '2Kgs.17.6' },
      { t: 'Assyria, the rod of my anger', ref: 'Isa.10.5' },
      { t: 'Sennacherib comes against Judah', ref: '2Kgs.18.13' },
      { t: 'The Assyrian camp struck', ref: '2Kgs.19.35' },
      { t: 'Nahum: woe to the bloody city', ref: 'Nah.3.1' },
    ],
    links: [
      { k: 'list', id: 'kings-israel', label: 'Kings of Israel' },
      { k: 'list', id: 'prophets', label: 'The writing prophets' },
      { k: 'map', id: 'divided-kingdom', label: 'The divided kingdom' },
    ],
  },
  {
    id: 'babylon',
    title: 'The Babylonian Empire',
    section: 'OT',
    kind: 'map',
    era: 'About 605–539 BC',
    summary:
      'After defeating Egypt at Carchemish in 605 BC, Nebuchadnezzar ruled from the Persian Gulf to the border of Egypt. He took captives from Jerusalem in three waves, among them Daniel and Ezekiel, and in 586 BC burned the city and the temple. The exiles settled by the rivers of Babylon; a remnant fled to Egypt, taking Jeremiah with them.',
    areas: [
      { name: 'The Babylonian Empire', color: '#3d405b', label: [33.6, 42.2], outlines: [[
        [31.15, 34.2], [32.8, 34.95], [33.9, 35.48], [34.9, 35.88], [35.6, 35.75], [36.2, 35.9], [36.6, 36.2], [37.0, 37.0], [37.2, 38.4], [37.0, 39.6],
        [36.0, 41.5], [34.6, 43.6], [33.6, 45.6], [32.0, 47.6], [30.6, 48.1], [30.0, 47.2], [30.6, 44.5], [31.6, 41.5], [32.6, 38.8], [31.2, 37.2],
        [30.0, 36.0], [29.55, 34.97], [30.6, 34.45],
      ]] },
      { name: 'Media', color: NEIGHBOR, faint: true, label: [36.3, 46.2], outlines: [[[37.0, 39.6], [38.5, 40.5], [40.0, 45.5], [37.6, 48.5], [34.2, 50.5], [33.6, 45.6], [34.6, 43.6], [36.0, 41.5]]] },
      { name: 'Egypt', color: '#c9a227', faint: true, label: [27.6, 30.2], outlines: [EGYPT_NILE] },
    ],
    routes: [
      { name: 'Judah carried to Babylon', color: '#3d405b', dashed: true, path: [[31.7767, 35.2342], [33.51, 36.29], [34.4595, 36.5726], [36.2, 37.16], [36.83, 38.01], [35.95, 39.5], [34.55, 40.89], [33.5, 42.8], [32.5433, 44.4222]], note: 'By Riblah and the Euphrates, about 900 miles.' },
      { name: 'The flight to Egypt', color: '#9b2226', dashed: true, path: [[31.7767, 35.2342], [31.4, 34.4], [31.05, 33.2], [30.8606, 32.1714]], note: 'Johanan’s company took Jeremiah to Tahpanhes.' },
    ],
    points: [
      { name: 'Babylon', lat: 32.5433, lon: 44.4222, kind: 'capital', ref: 'Dan.4.30', note: '“Is not this great Babylon, which I have built?”', side: 'left' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, ref: '2Kgs.25.9', note: 'Burned in 586 BC.', side: 'right' },
      { name: 'Riblah', lat: 34.4595, lon: 36.5726, ref: '2Kgs.25.6', note: 'Nebuchadnezzar’s headquarters; Zedekiah judged here.', side: 'right' },
      { name: 'Carchemish', lat: 36.83, lon: 38.01, ref: 'Jer.46.2', note: 'Egypt defeated here in 605 BC.', side: 'top' },
      { name: 'Chebar', lat: 32.1269, lon: 45.2308, ref: 'Ezek.1.1', note: 'Ezekiel’s visions among the exiles.', side: 'right' },
      { name: 'Ur', lat: 30.9622, lon: 46.1044, side: 'right' },
      { name: 'Susa', lat: 32.1892, lon: 48.2578, ref: 'Dan.8.2', side: 'right' },
      { name: 'Tyre', lat: 33.2708, lon: 35.1961, ref: 'Ezek.26.7', note: 'Besieged by Nebuchadnezzar for thirteen years.', side: 'left' },
      { name: 'Tahpanhes', lat: 30.8606, lon: 32.1714, ref: 'Jer.43.7', side: 'bottom' },
      { name: 'Tema', lat: 27.63, lon: 38.55, place: '', note: 'King Nabonidus lived here for ten years; Belshazzar ruled in Babylon.', side: 'right' },
      { name: 'Great Sea', lat: 33.6, lon: 31.6, kind: 'water' },
      { name: 'Euphrates', lat: 34.1, lon: 41.4, kind: 'water' },
      { name: 'Tigris', lat: 34.6, lon: 44.0, kind: 'water' },
      { name: 'Arabian Desert', lat: 30.0, lon: 40.5, kind: 'region' },
    ],
    view: [[27.0, 30.5], [38.3, 49.2]],
    refs: [
      { t: 'Nebuchadnezzar besieges Jerusalem', ref: 'Dan.1.1' },
      { t: 'The first captives (597 BC)', ref: '2Kgs.24.14' },
      { t: 'Jerusalem burned (586 BC)', ref: '2Kgs.25.9' },
      { t: 'By the rivers of Babylon', ref: 'Ps.137.1' },
      { t: 'Seek the welfare of the city', ref: 'Jer.29.7' },
      { t: 'Ezekiel by the river Chebar', ref: 'Ezek.1.1' },
      { t: 'The writing on the wall', ref: 'Dan.5.25' },
    ],
    links: [
      { k: 'journey', id: 'exile', label: 'The exile to Babylon and the return' },
      { k: 'list', id: 'kings-judah', label: 'Kings of Judah' },
      { k: 'list', id: 'prophets', label: 'The writing prophets' },
    ],
  },
  {
    id: 'persia',
    title: 'The Persian Empire',
    section: 'OT',
    kind: 'map',
    era: 'About 539–330 BC (shown about 500 BC)',
    summary:
      'Cyrus took Babylon in 539 BC and let the Jews go home to rebuild the temple. Under Darius and Xerxes (Ahasuerus) the empire reached “from India to Cush.” Zerubbabel led the first return; Ezra came in 458 BC to teach the law, and Nehemiah, cupbearer at Susa, came in 445 BC to rebuild Jerusalem’s walls. Esther’s story is set at Susa.',
    areas: [
      { name: 'The Persian Empire', color: '#6a4c93', label: [33.6, 58.5], outlines: [[
        [32.9, 20.0], [32.8, 23.0], [31.6, 25.0], [31.2, 29.9], [31.3, 32.3], [31.45, 34.38], [32.8, 34.95], [33.9, 35.48], [36.6, 36.2], [36.8, 34.6],
        [36.2, 32.5], [36.5, 30.5], [36.7, 28.0], [37.5, 27.2], [38.4, 26.6], [39.5, 26.1], [40.1, 26.4], [40.6, 26.0], [40.85, 23.8], [42.0, 25.5],
        [42.5, 27.6], [41.2, 29.1], [41.1, 31.0], [42.0, 33.5], [41.6, 36.0], [41.0, 39.7], [41.6, 41.6], [42.0, 44.5], [41.0, 47.5], [40.3, 49.9],
        [38.5, 48.9], [37.5, 49.5], [36.8, 51.0], [36.8, 53.9], [38.5, 54.0], [42.0, 59.5], [40.8, 64.0], [41.0, 67.5], [40.5, 70.5], [38.5, 71.5],
        [36.5, 71.5], [34.5, 72.5], [33.0, 74.0], [30.5, 73.5], [28.0, 71.0], [25.0, 68.6], [24.6, 67.0], [25.3, 63.0], [25.6, 59.0], [26.8, 56.5],
        [27.2, 54.0], [28.5, 51.0], [30.0, 49.5], [30.0, 48.0], [30.2, 44.5], [30.8, 41.0], [29.6, 38.0], [29.3, 35.0], [28.0, 34.4], [27.0, 33.9],
        [25.0, 34.8], [23.8, 35.5], [23.8, 32.6], [25.4, 30.4], [29.2, 26.0], [30.6, 24.6], [31.2, 21.5],
      ]] },
    ],
    routes: [
      { name: 'The return from exile', color: '#2a9d8f', dashed: true, path: [[32.5433, 44.4222], [33.5, 42.8], [34.55, 40.89], [35.95, 39.5], [36.2, 37.16], [34.75, 36.72], [33.51, 36.29], [31.7767, 35.2342]], note: 'About 900 miles; Ezra’s company took four months (Ezra 7:9).' },
    ],
    points: [
      { name: 'Susa', lat: 32.1892, lon: 48.2578, kind: 'capital', ref: 'Neh.1.1', note: 'The winter palace: Nehemiah and Esther.', side: 'bottom' },
      { name: 'Persepolis', lat: 29.93, lon: 52.89, kind: 'capital', place: '', note: 'Darius’ great ceremonial capital.', side: 'right' },
      { name: 'Ecbatana', lat: 34.8, lon: 48.52, ref: 'Ezra.6.2', note: 'Cyrus’s decree was found in the archives here.', side: 'right' },
      { name: 'Babylon', lat: 32.5433, lon: 44.4222, ref: 'Ezra.1.1', note: 'Taken by Cyrus in 539 BC.', side: 'left' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, ref: 'Ezra.3.10', note: 'The temple rebuilt (516 BC); the walls (445 BC).', side: 'left' },
      { name: 'Sardis', lat: 38.49, lon: 28.04, place: '', note: 'Capital of the western province of Lydia.', side: 'right' },
      { name: 'Memphis', lat: 29.85, lon: 31.25, side: 'left' },
      { name: 'Pasargadae', lat: 30.2, lon: 53.17, place: '', note: 'Cyrus’s capital and tomb.', side: 'top' },
      { name: 'India', lat: 28.6, lon: 69.8, kind: 'region', ref: 'Esth.1.1' },
      { name: 'Cush', lat: 22.7, lon: 33.2, kind: 'region', ref: 'Esth.1.1' },
      { name: 'Greece', lat: 38.6, lon: 22.4, kind: 'region' },
      { name: 'Great Sea', lat: 34.2, lon: 24.5, kind: 'water' },
      { name: 'Caspian Sea', lat: 41.8, lon: 50.8, kind: 'water' },
      { name: 'Persian Gulf', lat: 27.3, lon: 51.6, kind: 'water' },
    ],
    view: [[22.0, 19.0], [44.5, 75.0]],
    refs: [
      { t: 'Isaiah names Cyrus', ref: 'Isa.45.1' },
      { t: 'Cyrus’s decree', ref: 'Ezra.1.1' },
      { t: 'The temple finished', ref: 'Ezra.6.15' },
      { t: 'Ezra comes to Jerusalem', ref: 'Ezra.7.8' },
      { t: 'From India to Cush, 127 provinces', ref: 'Esth.1.1' },
      { t: 'Nehemiah in Susa', ref: 'Neh.1.1' },
      { t: 'The wall finished in 52 days', ref: 'Neh.6.15' },
    ],
    links: [
      { k: 'journey', id: 'exile', label: 'The exile and the return, stop by stop' },
      { k: 'map', id: 'babylon', label: 'The Babylonian Empire' },
    ],
  },
  {
    id: 'jerusalem-ot',
    title: 'Jerusalem in Old Testament Times',
    section: 'OT',
    kind: 'plan',
    era: 'David to Nehemiah',
    summary:
      'David took the small Jebusite city on the ridge above the Gihon spring. Solomon built the temple and his palace on the higher ground to the north. Hezekiah cut a tunnel to bring the spring inside the walls and enclosed the western hill. Babylon left the city in ruins; Nehemiah rebuilt the walls.',
    refs: [
      { t: 'David takes the stronghold of Zion', ref: '2Sam.5.7' },
      { t: 'Solomon builds on Mount Moriah', ref: '2Chr.3.1' },
      { t: 'Hezekiah’s tunnel', ref: '2Kgs.20.20' },
      { t: 'Nehemiah inspects the walls', ref: 'Neh.2.13' },
    ],
    links: [{ k: 'jerusalem', id: '', label: 'Jerusalem in Jesus’ day' }],
  },

  // ================================================================ NEW TESTAMENT
  {
    id: 'palestine-nt',
    title: 'Palestine in the Time of Jesus',
    section: 'NT',
    kind: 'map',
    era: 'About 4 BC – AD 30',
    summary:
      'When Herod the Great died, Rome divided his kingdom among his sons. Archelaus took Judea, Samaria and Idumea (from AD 6 under Roman governors like Pilate); Herod Antipas ruled Galilee and Perea; Philip the lands northeast of the Sea of Galilee. The Decapolis was a league of Greek cities. Jews travelling between Galilee and Judea often went by Perea to avoid Samaria.',
    areas: [
      { name: 'Galilee', color: '#2a9d8f', ref: 'Luke.3.1', note: 'Ruled by Herod Antipas.', label: [32.88, 35.32], outlines: [[[33.1, 35.18], [33.07, 35.6], [32.88, 35.55], [32.7, 35.55], [32.55, 35.33], [32.72, 35.08]]] },
      { name: 'Samaria', color: '#e9c46a', ref: 'John.4.4', note: 'Under the Roman governor; Jews and Samaritans had no dealings.', label: [32.25, 35.18], outlines: [[[32.72, 35.08], [32.55, 35.33], [32.48, 35.56], [32.05, 35.55], [32.05, 35.15], [32.15, 34.81], COAST.dor, COAST.carmel]] },
      { name: 'Judea', color: '#e76f51', ref: 'Luke.3.1', note: 'Under the Roman governor (Pilate, AD 26–36).', label: [31.7, 35.0], outlines: [[[32.05, 35.15], [32.05, 35.55], [31.77, 35.55], [31.5, 35.45], [31.4, 35.38], [31.4, 34.92], [31.45, 34.55], COAST.ashkelon, COAST.jabneel, COAST.joppa, [32.15, 34.81]]] },
      { name: 'Idumea', color: '#bc6c25', ref: 'Mark.3.8', label: [31.15, 34.95], outlines: [[[31.4, 35.38], [31.05, 35.42], [31.0, 34.85], [31.2, 34.5], [31.45, 34.55], [31.4, 34.92]]] },
      { name: 'Perea', color: '#6a4c93', ref: 'Matt.19.1', note: 'Ruled by Herod Antipas; “beyond the Jordan.”', label: [31.98, 35.72], outlines: [[[32.48, 35.58], [32.42, 35.85], [31.75, 35.86], [31.53, 35.62], [31.82, 35.56]]] },
      { name: 'Decapolis', color: '#457b9d', ref: 'Mark.5.20', note: 'Ten Greek cities, among them Scythopolis, Gadara, Hippos and Gerasa.', label: [32.45, 36.05], outlines: [[[32.75, 35.62], [32.72, 35.95], [32.6, 36.35], [32.2, 36.25], [32.0, 35.92], [32.42, 35.85], [32.48, 35.58], [32.55, 35.5], [32.7, 35.57]]] },
      { name: 'Philip’s tetrarchy', color: '#8ab17d', ref: 'Luke.3.1', note: 'Iturea, Trachonitis, Gaulanitis and Batanea.', label: [33.0, 36.25], outlines: [[[33.35, 35.65], [33.28, 36.15], [33.0, 36.75], [32.6, 36.68], [32.72, 35.95], [32.75, 35.62], [32.88, 35.63], [33.07, 35.6]]] },
      { name: 'Phoenicia (Syria)', color: NEIGHBOR, faint: true, label: [33.38, 35.3], noLabel: true, outlines: [[COAST.carmel, COAST.acco, COAST.tyre, COAST.sidon, [33.6, 35.55], [33.35, 35.65], [33.1, 35.18], [32.72, 35.08]]] },
      { name: 'Nabatea', color: NEIGHBOR, faint: true, label: [31.0, 35.95], outlines: [[[31.53, 35.62], [31.75, 35.86], [31.8, 36.3], [30.4, 36.2], [30.3, 35.4], [31.05, 35.42], [31.5, 35.45]]] },
    ],
    points: [
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'capital', side: 'left' },
      { name: 'Bethlehem', lat: 31.7043, lon: 35.2076, ref: 'Luke.2.4', side: 'left' },
      { name: 'Nazareth', lat: 32.7021, lon: 35.2977, ref: 'Luke.2.39', side: 'left' },
      { name: 'Capernaum', lat: 32.8811, lon: 35.575, ref: 'Matt.4.13', side: 'top' },
      { name: 'Tiberias', lat: 32.7736, lon: 35.5442, ref: 'John.6.23', note: 'Herod Antipas’s new capital.', side: 'left' },
      { name: 'Caesarea', lat: 32.5, lon: 34.8917, kind: 'capital', note: 'Seat of the Roman governor.', ref: 'Acts.23.33', side: 'left' },
      { name: 'Sychar', lat: 32.2178, lon: 35.289, ref: 'John.4.5', side: 'right' },
      { name: 'Jericho', lat: 31.8519, lon: 35.4362, ref: 'Luke.19.1', side: 'right' },
      { name: 'Caesarea Philippi', lat: 33.2461, lon: 35.6933, ref: 'Matt.16.13', note: 'Philip’s capital.', side: 'right' },
      { name: 'Machaerus', lat: 31.56, lon: 35.63, place: '', note: 'Herod’s fortress where, says Josephus, John the Baptist was beheaded.', side: 'right' },
      { name: 'Scythopolis', lat: 32.5, lon: 35.5, place: 'Beth-shan', note: 'The one Decapolis city west of the Jordan.', side: 'left' },
      { name: 'Gadara', lat: 32.65, lon: 35.68, place: '', ref: 'Matt.8.28', side: 'right' },
      { name: 'Gerasa', lat: 32.28, lon: 35.89, place: '', ref: 'Mark.5.1', side: 'right' },
      { name: 'Sea of Galilee', lat: 32.82, lon: 35.59, kind: 'water' },
      { name: 'Dead Sea', lat: 31.45, lon: 35.48, kind: 'water' },
      { name: 'Great Sea', lat: 32.25, lon: 34.4, kind: 'water' },
    ],
    view: [[31.15, 34.55], [33.3, 36.45]],
    refs: [
      { t: 'Luke’s list of rulers', ref: 'Luke.3.1' },
      { t: 'Crowds from Galilee, the Decapolis, Jerusalem, Judea and beyond the Jordan', ref: 'Matt.4.25' },
      { t: 'He had to pass through Samaria', ref: 'John.4.4' },
      { t: 'Archelaus reigns over Judea', ref: 'Matt.2.22' },
      { t: 'The healed man tells the Decapolis', ref: 'Mark.5.20' },
    ],
    links: [
      { k: 'list', id: 'luke3-rulers', label: 'Rulers in Luke 3:1–2' },
      { k: 'map', id: 'ministry', label: 'The ministry of Jesus' },
    ],
  },
  {
    id: 'ministry',
    title: 'The Ministry of Jesus',
    section: 'NT',
    kind: 'map',
    era: 'About AD 27–30',
    summary:
      'Jesus grew up in Nazareth and made Capernaum, on the north shore of the Sea of Galilee, his home base. Most of his miracles and teaching were in the towns around the lake. He went north to the region of Tyre and Sidon and to Caesarea Philippi, and south to Jerusalem for the feasts, staying with friends at Bethany.',
    areas: [
      { name: 'Galilee', color: '#2a9d8f', faint: true, label: [32.95, 35.32], outlines: [[[33.1, 35.18], [33.07, 35.6], [32.88, 35.55], [32.7, 35.55], [32.55, 35.33], [32.72, 35.08]]] },
      { name: 'Samaria', color: '#e9c46a', faint: true, label: [32.25, 35.12], outlines: [[[32.72, 35.08], [32.55, 35.33], [32.48, 35.56], [32.05, 35.55], [32.05, 35.15], [32.15, 34.81], COAST.dor, COAST.carmel]] },
      { name: 'Judea', color: '#e76f51', faint: true, label: [31.62, 34.98], outlines: [[[32.05, 35.15], [32.05, 35.55], [31.77, 35.55], [31.5, 35.45], [31.4, 35.38], [31.4, 34.92], [31.45, 34.55], COAST.ashkelon, COAST.jabneel, COAST.joppa, [32.15, 34.81]]] },
      { name: 'Perea', color: '#6a4c93', faint: true, label: [32.0, 35.72], outlines: [[[32.48, 35.58], [32.42, 35.85], [31.75, 35.86], [31.53, 35.62], [31.82, 35.56]]] },
      { name: 'Decapolis', color: '#457b9d', faint: true, label: [32.5, 35.95], outlines: [[[32.75, 35.62], [32.72, 35.95], [32.6, 36.25], [32.2, 36.15], [32.0, 35.92], [32.42, 35.85], [32.48, 35.58], [32.55, 35.5], [32.7, 35.57]]] },
    ],
    points: [
      { name: 'Nazareth', lat: 32.7021, lon: 35.2977, kind: 'city', ref: 'Luke.4.16', note: 'His hometown, where he was rejected.', side: 'left' },
      { name: 'Capernaum', lat: 32.8811, lon: 35.575, kind: 'capital', ref: 'Matt.4.13', note: 'His home base: Peter’s house, the synagogue, the paralytic let down through the roof.', side: 'top' },
      { name: 'Cana', lat: 32.8222, lon: 35.3027, ref: 'John.2.1', note: 'Water into wine; the official’s son healed.', side: 'left' },
      { name: 'Nain', lat: 32.6307, lon: 35.3501, ref: 'Luke.7.11', note: 'A widow’s son raised.', side: 'right' },
      { name: 'Bethsaida', lat: 32.9104, lon: 35.631, ref: 'John.1.44', note: 'Home of Peter, Andrew and Philip; the 5,000 fed nearby.', side: 'right' },
      { name: 'Chorazin', lat: 32.911, lon: 35.564, ref: 'Matt.11.21', side: 'left' },
      { name: 'Magdala', lat: 32.825, lon: 35.515, place: '', ref: 'Luke.8.2', note: 'Mary Magdalene’s town.', side: 'left' },
      { name: 'Gennesaret', lat: 32.8606, lon: 35.5072, ref: 'Matt.14.34', side: 'left' },
      { name: 'Region of the Gerasenes', lat: 32.826, lon: 35.65, ref: 'Mark.5.1', note: 'The demons sent into the pigs.', side: 'right' },
      { name: 'Tyre', lat: 33.2708, lon: 35.1961, ref: 'Mark.7.24', note: 'The Syrophoenician woman’s faith.', side: 'left' },
      { name: 'Caesarea Philippi', lat: 33.2461, lon: 35.6933, ref: 'Matt.16.16', note: '“You are the Christ.”', side: 'right' },
      { name: 'Mount Tabor', lat: 32.6869, lon: 35.39, kind: 'mount', place: '', note: 'One traditional site of the transfiguration (others say Mount Hermon).', ref: 'Matt.17.1', side: 'right' },
      { name: 'Sychar', lat: 32.2178, lon: 35.289, ref: 'John.4.5', note: 'The woman at the well.', side: 'right' },
      { name: 'Bethany beyond the Jordan', lat: 31.8371, lon: 35.5503, place: 'Bethany', ref: 'John.1.28', note: 'Where John baptized.', side: 'right' },
      { name: 'Jericho', lat: 31.8519, lon: 35.4362, ref: 'Luke.19.1', note: 'Zacchaeus; blind Bartimaeus.', side: 'right' },
      { name: 'Bethany', lat: 31.7717, lon: 35.2559, ref: 'John.11.1', note: 'Lazarus raised; the home of Mary and Martha.', side: 'right' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'capital', ref: 'John.2.13', side: 'left' },
      { name: 'Bethlehem', lat: 31.7043, lon: 35.2076, ref: 'Luke.2.4', side: 'left' },
      { name: 'Emmaus', lat: 31.7929, lon: 35.1642, ref: 'Luke.24.13', side: 'left' },
      { name: 'Sea of Galilee', lat: 32.8, lon: 35.6, kind: 'water' },
      { name: 'Jordan', lat: 32.25, lon: 35.6, kind: 'water' },
      { name: 'Dead Sea', lat: 31.5, lon: 35.48, kind: 'water' },
    ],
    view: [[31.55, 34.75], [33.35, 36.1]],
    refs: [
      { t: 'He went and lived in Capernaum', ref: 'Matt.4.13' },
      { t: 'Throughout all Galilee', ref: 'Matt.4.23' },
      { t: 'Woe to Chorazin and Bethsaida', ref: 'Matt.11.21' },
      { t: 'He set his face to go to Jerusalem', ref: 'Luke.9.51' },
      { t: 'Through towns and villages', ref: 'Luke.13.22' },
    ],
    links: [
      { k: 'journey', id: 'jesus', label: 'The life and ministry of Jesus, stop by stop' },
      { k: 'list', id: 'miracles', label: 'Miracles of Jesus' },
      { k: 'list', id: 'parables', label: 'Parables of Jesus' },
      { k: 'journey', id: 'passion', label: 'Passion Week' },
    ],
  },
  {
    id: 'jerusalem-nt',
    title: 'Jerusalem in New Testament Times',
    section: 'NT',
    kind: 'page',
    era: 'Herod’s temple, Golgotha, Gethsemane',
    summary: 'The city of Jesus’ last week and the temple courts where he taught, with every place tappable. This plan is on the Jerusalem page.',
    refs: [],
    links: [{ k: 'jerusalem', id: '', label: 'Open Jerusalem in Jesus’ day' }],
  },
  {
    id: 'paul',
    title: 'Paul’s Missionary Journeys',
    section: 'NT',
    kind: 'map',
    era: 'About AD 46–57',
    summary:
      'Sent out from the church at Antioch, Paul and Barnabas took the gospel to Cyprus and Galatia. On the second journey Paul crossed to Europe after the vision of the man of Macedonia, founding churches at Philippi, Thessalonica and Corinth. The third centred on nearly three years at Ephesus and ended with his arrest in Jerusalem.',
    routes: [
      { name: 'First journey (Acts 13–14)', color: '#2a9d8f', journey: 'paul1' },
      { name: 'Second journey (Acts 15:36–18:22)', color: '#e76f51', journey: 'paul2' },
      { name: 'Third journey (Acts 18:23–21:17)', color: '#6a4c93', journey: 'paul3' },
    ],
    points: [
      { name: 'Antioch', lat: 36.2267, lon: 36.1717, kind: 'capital', note: 'The sending church.', ref: 'Acts.13.1', side: 'right' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'capital', side: 'right' },
      { name: 'Tarsus', lat: 36.9167, lon: 34.8933, note: 'Paul’s hometown.', ref: 'Acts.22.3', side: 'top' },
      { name: 'Salamis', lat: 35.1849, lon: 33.9019, side: 'right' },
      { name: 'Paphos', lat: 34.7557, lon: 32.4042, side: 'left' },
      { name: 'Perga', lat: 36.9604, lon: 30.8537, side: 'bottom' },
      { name: 'Pisidian Antioch', lat: 38.3061, lon: 31.1892, place: 'Antioch', side: 'top' },
      { name: 'Iconium', lat: 37.8722, lon: 32.4923, side: 'right' },
      { name: 'Lystra', lat: 37.6017, lon: 32.3384, side: 'left' },
      { name: 'Derbe', lat: 37.3486, lon: 33.3615, side: 'right' },
      { name: 'Troas', lat: 39.7519, lon: 26.1586, side: 'left' },
      { name: 'Philippi', lat: 41.0121, lon: 24.2846, side: 'top' },
      { name: 'Thessalonica', lat: 40.6378, lon: 22.9458, side: 'left' },
      { name: 'Berea', lat: 40.5183, lon: 22.2, side: 'left' },
      { name: 'Athens', lat: 37.9719, lon: 23.7267, side: 'bottom' },
      { name: 'Corinth', lat: 37.9058, lon: 22.8787, side: 'left' },
      { name: 'Ephesus', lat: 37.9391, lon: 27.3407, side: 'right' },
      { name: 'Miletus', lat: 37.5311, lon: 27.2756, side: 'right' },
      { name: 'Caesarea', lat: 32.5, lon: 34.8917, side: 'left' },
      { name: 'Great Sea', lat: 34.6, lon: 27.5, kind: 'water' },
      { name: 'Aegean Sea', lat: 38.9, lon: 25.0, kind: 'water' },
      { name: 'Galatia', lat: 39.3, lon: 32.9, kind: 'region' },
      { name: 'Asia', lat: 38.8, lon: 28.6, kind: 'region' },
      { name: 'Macedonia', lat: 41.3, lon: 22.4, kind: 'region' },
      { name: 'Achaia', lat: 38.3, lon: 22.0, kind: 'region' },
      { name: 'Cilicia', lat: 37.3, lon: 35.3, kind: 'region' },
    ],
    view: [[31.4, 21.4], [41.8, 37.0]],
    refs: [
      { t: 'Set apart Barnabas and Saul', ref: 'Acts.13.2' },
      { t: 'Come over to Macedonia and help us', ref: 'Acts.16.9' },
      { t: 'Paul at the Areopagus', ref: 'Acts.17.22' },
      { t: 'Two years at Ephesus', ref: 'Acts.19.10' },
      { t: 'Farewell to the Ephesian elders', ref: 'Acts.20.17' },
    ],
    links: [
      { k: 'journey', id: 'paul1', label: 'First journey, stop by stop' },
      { k: 'journey', id: 'paul2', label: 'Second journey, stop by stop' },
      { k: 'journey', id: 'paul3', label: 'Third journey, stop by stop' },
      { k: 'journey', id: 'saul', label: 'Saul’s conversion and early years' },
      { k: 'list', id: 'pauls-letters', label: 'Paul’s letters' },
    ],
  },
  {
    id: 'rome-voyage',
    title: 'Paul’s Voyage to Rome',
    section: 'NT',
    kind: 'map',
    era: 'About AD 59–60',
    summary:
      'Having appealed to Caesar, Paul sailed from Caesarea as a prisoner. Late in the sailing season the ship was caught by a northeaster off Crete and driven for fourteen days before running aground on Malta. Everyone reached land safely. After the winter Paul sailed on to Puteoli and walked the Appian Way to Rome, where he lived two years under guard, teaching freely.',
    routes: [{ name: 'The voyage', color: '#264653', journey: 'rome' }],
    points: [
      { name: 'Caesarea', lat: 32.5, lon: 34.8917, ref: 'Acts.27.1', side: 'right' },
      { name: 'Sidon', lat: 33.561, lon: 35.3719, ref: 'Acts.27.3', side: 'right' },
      { name: 'Myra', lat: 36.2592, lon: 29.9853, ref: 'Acts.27.5', note: 'They changed to an Alexandrian grain ship.', side: 'top' },
      { name: 'Cnidus', lat: 36.6858, lon: 27.375, ref: 'Acts.27.7', side: 'top' },
      { name: 'Fair Havens', lat: 34.9297, lon: 24.8003, ref: 'Acts.27.8', note: 'Paul advised them to winter here.', side: 'bottom' },
      { name: 'Malta', lat: 35.9335, lon: 14.4117, kind: 'capital', ref: 'Acts.28.1', note: 'The shipwreck; three months on the island.', side: 'bottom' },
      { name: 'Syracuse', lat: 37.0639, lon: 15.2931, ref: 'Acts.28.12', side: 'right' },
      { name: 'Rhegium', lat: 38.1088, lon: 15.6441, ref: 'Acts.28.13', side: 'right' },
      { name: 'Puteoli', lat: 40.8261, lon: 14.1206, ref: 'Acts.28.13', side: 'right' },
      { name: 'Rome', lat: 41.8922, lon: 12.4852, kind: 'capital', ref: 'Acts.28.16', side: 'left' },
      { name: 'Crete', lat: 35.3, lon: 24.9, kind: 'region' },
      { name: 'Cyprus', lat: 35.1, lon: 33.2, kind: 'region' },
      { name: 'Adriatic Sea', lat: 36.5, lon: 19.0, kind: 'water', place: '', ref: 'Acts.27.27' },
      { name: 'Great Sea', lat: 33.6, lon: 29.0, kind: 'water' },
    ],
    view: [[31.5, 11.5], [42.5, 36.0]],
    refs: [
      { t: 'I appeal to Caesar', ref: 'Acts.25.11' },
      { t: 'They set sail for Italy', ref: 'Acts.27.1' },
      { t: 'The northeaster', ref: 'Acts.27.14' },
      { t: 'Take heart: no loss of life', ref: 'Acts.27.22' },
      { t: 'All brought safely to land', ref: 'Acts.27.44' },
      { t: 'The viper on Malta', ref: 'Acts.28.3' },
      { t: 'And so we came to Rome', ref: 'Acts.28.14' },
      { t: 'Two whole years, teaching boldly', ref: 'Acts.28.30' },
    ],
    links: [{ k: 'journey', id: 'rome', label: 'Follow the voyage stop by stop' }],
  },
  {
    id: 'roman-empire',
    title: 'The Roman Empire and the Early Churches',
    section: 'NT',
    kind: 'map',
    base: 'roman',
    era: 'First century AD',
    summary:
      'The gospel spread along Rome’s roads and sea lanes. Shown here are the churches and places that New Testament letters were written to, from Rome to Galatia, with the provinces Peter wrote to across Asia Minor. The base map is the Digital Atlas of the Roman Empire, with Roman roads and ancient names.',
    points: [
      { name: 'Rome', lat: 41.8922, lon: 12.4852, kind: 'capital', ref: 'Rom.1.7', note: 'Romans; Paul’s prison letters may have been written here.', side: 'right' },
      { name: 'Corinth', lat: 37.9058, lon: 22.8787, kind: 'city', ref: '1Cor.1.2', note: '1 and 2 Corinthians.', side: 'left' },
      { name: 'Cenchreae', lat: 37.8843, lon: 22.9968, ref: 'Rom.16.1', note: 'Phoebe’s church.', side: 'bottom' },
      { name: 'Philippi', lat: 41.0121, lon: 24.2846, kind: 'city', ref: 'Phil.1.1', note: 'Philippians.', side: 'top' },
      { name: 'Thessalonica', lat: 40.6378, lon: 22.9458, kind: 'city', ref: '1Thess.1.1', note: '1 and 2 Thessalonians.', side: 'left' },
      { name: 'Ephesus', lat: 37.9391, lon: 27.3407, kind: 'city', ref: 'Eph.1.1', note: 'Ephesians; Timothy was left here (1 Timothy 1:3).', side: 'left' },
      { name: 'Colossae', lat: 37.79, lon: 29.26, kind: 'city', ref: 'Col.1.2', note: 'Colossians and Philemon.', side: 'bottom' },
      { name: 'Laodicea', lat: 37.84, lon: 29.11, ref: 'Col.4.16', side: 'top' },
      { name: 'Galatia', lat: 39.3, lon: 32.9, kind: 'region', ref: 'Gal.1.2', note: 'Galatians: to the churches of the region.' },
      { name: 'Pontus', lat: 40.9, lon: 36.5, kind: 'region', ref: '1Pet.1.1' },
      { name: 'Cappadocia', lat: 38.5, lon: 35.4, kind: 'region', ref: '1Pet.1.1' },
      { name: 'Bithynia', lat: 40.5, lon: 30.6, kind: 'region', ref: '1Pet.1.1' },
      { name: 'Asia', lat: 38.6, lon: 28.2, kind: 'region', ref: '1Pet.1.1' },
      { name: 'Crete', lat: 35.2, lon: 24.9, kind: 'city', ref: 'Titus.1.5', note: 'Titus was left here to appoint elders.', side: 'bottom' },
      { name: 'Antioch', lat: 36.2267, lon: 36.1717, kind: 'city', ref: 'Acts.11.26', note: 'Disciples first called Christians here.', side: 'right' },
      { name: 'Jerusalem', lat: 31.7767, lon: 35.2342, kind: 'city', ref: 'Acts.2.41', side: 'right' },
      { name: 'Alexandria', lat: 31.2, lon: 29.92, ref: 'Acts.18.24', note: 'Apollos’s home city.', side: 'left' },
      { name: 'Spain', lat: 40.0, lon: -4.0, kind: 'region', ref: 'Rom.15.24', note: 'Where Paul hoped to go.' },
    ],
    view: [[30.0, -6.0], [46.0, 40.0]],
    refs: [
      { t: 'Called Christians first at Antioch', ref: 'Acts.11.26' },
      { t: 'To all in Rome', ref: 'Rom.1.7' },
      { t: 'To the churches of Galatia', ref: 'Gal.1.2' },
      { t: 'To the exiles of the dispersion', ref: '1Pet.1.1' },
      { t: 'When I go to Spain', ref: 'Rom.15.24' },
    ],
    links: [
      { k: 'list', id: 'pauls-letters', label: 'Paul’s letters' },
      { k: 'map', id: 'seven-churches', label: 'The seven churches of Revelation' },
      { k: 'map', id: 'paul', label: 'Paul’s missionary journeys' },
    ],
  },
  {
    id: 'seven-churches',
    title: 'The Seven Churches of Revelation',
    section: 'NT',
    kind: 'map',
    era: 'About AD 95',
    summary:
      'Exiled on Patmos, John wrote to seven churches in the province of Asia. They lie in order along a loop of Roman road, the way a messenger landing at Ephesus would have carried the letter: north to Smyrna and Pergamum, then southeast through Thyatira, Sardis and Philadelphia to Laodicea.',
    routes: [{ name: 'The order of the letters', color: '#8e2443', path: [[37.31, 26.55], [37.9391, 27.3407], [38.42, 27.14], [39.12, 27.18], [38.92, 27.84], [38.49, 28.04], [38.35, 28.52], [37.84, 29.11]], dashed: true }],
    points: [
      { name: 'Patmos', lat: 37.31, lon: 26.55, kind: 'mount', ref: 'Rev.1.9', note: 'Where John saw the revelation.', side: 'left' },
      { name: 'Ephesus', lat: 37.9391, lon: 27.3407, kind: 'capital', ref: 'Rev.2.1', note: 'You have abandoned the love you had at first.', side: 'left' },
      { name: 'Smyrna', lat: 38.42, lon: 27.14, kind: 'capital', ref: 'Rev.2.8', note: 'Be faithful unto death.', side: 'left' },
      { name: 'Pergamum', lat: 39.12, lon: 27.18, kind: 'capital', ref: 'Rev.2.12', note: 'Where Satan’s throne is.', side: 'left' },
      { name: 'Thyatira', lat: 38.92, lon: 27.84, kind: 'capital', ref: 'Rev.2.18', note: 'You tolerate that woman Jezebel.', side: 'right' },
      { name: 'Sardis', lat: 38.49, lon: 28.04, kind: 'capital', ref: 'Rev.3.1', note: 'You have the name of being alive, but you are dead.', side: 'right' },
      { name: 'Philadelphia', lat: 38.35, lon: 28.52, kind: 'capital', ref: 'Rev.3.7', note: 'I have set before you an open door.', side: 'right' },
      { name: 'Laodicea', lat: 37.84, lon: 29.11, kind: 'capital', ref: 'Rev.3.14', note: 'Neither cold nor hot.', side: 'right' },
      { name: 'Colossae', lat: 37.79, lon: 29.26, ref: 'Col.1.2', side: 'bottom' },
      { name: 'Hierapolis', lat: 37.93, lon: 29.13, ref: 'Col.4.13', side: 'top' },
      { name: 'Aegean Sea', lat: 38.4, lon: 25.9, kind: 'water' },
    ],
    view: [[37.1, 25.9], [39.4, 29.6]],
    refs: [
      { t: 'On the island called Patmos', ref: 'Rev.1.9' },
      { t: 'Write to the seven churches', ref: 'Rev.1.11' },
      { t: 'He who has an ear, let him hear', ref: 'Rev.2.7' },
      { t: 'I stand at the door and knock', ref: 'Rev.3.20' },
    ],
    links: [{ k: 'list', id: 'seven-churches', label: 'Study the seven letters one by one' }],
  },

  // ================================================================ MORE
  {
    id: 'modern',
    title: 'Bible Lands and Today’s Countries',
    section: 'More',
    kind: 'map',
    modern: true,
    era: 'The Middle East today',
    summary:
      'Today’s borders and names are drawn over the ancient terrain. The names in capitals are the Bible’s; tap one to see which country it lies in now.',
    points: [
      { name: 'Egypt', lat: 27.0, lon: 30.6, kind: 'region', note: 'Today: Egypt.' },
      { name: 'Canaan / Israel', lat: 31.0, lon: 35.0, kind: 'region', note: 'Today: Israel, the West Bank and Gaza, with parts of Lebanon, Syria and Jordan.' },
      { name: 'Phoenicia', lat: 34.0, lon: 35.75, kind: 'region', note: 'Today: Lebanon.' },
      { name: 'Aram', lat: 34.9, lon: 37.8, kind: 'region', note: 'Today: Syria.' },
      { name: 'Moab, Ammon & Edom', lat: 30.9, lon: 36.4, kind: 'region', note: 'Today: Jordan.' },
      { name: 'Assyria', lat: 36.4, lon: 43.9, kind: 'region', note: 'Today: northern Iraq (Nineveh is at Mosul).' },
      { name: 'Babylonia', lat: 32.0, lon: 45.2, kind: 'region', note: 'Today: southern Iraq.' },
      { name: 'Elam & Persia', lat: 31.0, lon: 51.0, kind: 'region', note: 'Today: Iran.' },
      { name: 'Media', lat: 35.4, lon: 48.4, kind: 'region', note: 'Today: northwestern Iran.' },
      { name: 'Ararat (Urartu)', lat: 39.4, lon: 43.6, kind: 'region', note: 'Today: eastern Turkey and Armenia.' },
      { name: 'Asia Minor', lat: 39.0, lon: 32.0, kind: 'region', note: 'Galatia, Asia, Cilicia, Cappadocia: today Turkey.' },
      { name: 'Macedonia & Achaia', lat: 39.8, lon: 22.0, kind: 'region', note: 'Today: Greece and North Macedonia.' },
      { name: 'Cyprus', lat: 35.1, lon: 33.3, kind: 'region', note: 'Today: Cyprus.' },
      { name: 'Arabia (Sheba)', lat: 25.0, lon: 42.0, kind: 'region', note: 'Today: Saudi Arabia; Sheba was probably in Yemen.' },
      { name: 'Cush', lat: 22.4, lon: 32.0, kind: 'region', note: 'Today: Sudan.' },
    ],
    view: [[21.0, 21.0], [41.5, 53.0]],
    refs: [
      { t: 'The table of nations', ref: 'Gen.10.1' },
      { t: 'Parthians, Medes, Elamites… at Pentecost', ref: 'Acts.2.9' },
    ],
    links: [{ k: 'map', id: 'patriarchs', label: 'The world of the patriarchs' }],
  },
  {
    id: 'physical',
    title: 'The Land: Hills, Valleys and Rivers',
    section: 'More',
    kind: 'map',
    base: 'physical',
    extra: 'profile',
    era: 'Physical features',
    summary:
      'A small land with sharp contrasts. From the coast you climb through the low Shephelah to the central hill country, where Jerusalem stands at about 2,500 feet, then drop steeply into the Jordan Rift, the lowest land on earth, and climb again to the plateau of Transjordan. That is why the Bible speaks of going “up” to Jerusalem and “down” to Jericho.',
    areas: [
      { name: 'Coastal Plain', color: '#e9c46a', label: [31.95, 34.78], note: 'Flat and fertile, with the main international road; the Philistines held its south.', outlines: [[COAST.gaza, COAST.ashkelon, COAST.jabneel, COAST.joppa, COAST.yarkon, COAST.kanah, COAST.dor, [32.6, 35.02], [32.15, 34.95], [31.8, 34.85], [31.5, 34.62], [31.35, 34.45]]] },
      { name: 'Shephelah', color: '#8ab17d', label: [31.6, 34.88], note: 'Low rolling hills between the coast and the mountains: Israel and the Philistines clashed here (David and Goliath in the Valley of Elah).', ref: '1Sam.17.2', outlines: [[[31.35, 34.45], [31.5, 34.62], [31.8, 34.85], [31.85, 35.0], [31.65, 35.0], [31.35, 34.85]]] },
      { name: 'Hill Country', color: '#bc6c25', label: [32.05, 35.22], note: 'The spine of the land, 2,000–3,300 feet: Hebron, Bethlehem, Jerusalem, Bethel, Shechem and Samaria all stand on it.', outlines: [[[31.35, 34.85], [31.65, 35.0], [31.85, 35.0], [32.15, 34.95], [32.6, 35.02], [32.5, 35.25], [32.4, 35.45], [32.0, 35.45], [31.75, 35.38], [31.45, 35.3], [31.3, 35.2]]] },
      { name: 'Jezreel Valley', color: '#2a9d8f', label: [32.58, 35.3], note: 'The great valley across the land: farmland, battlefield (Megiddo, Gilboa) and road.', outlines: [[[32.6, 35.02], [32.72, 35.15], [32.66, 35.35], [32.55, 35.5], [32.45, 35.5], [32.5, 35.25]]] },
      { name: 'Galilee hills', color: '#a3b18a', label: [32.92, 35.32], outlines: [[[32.72, 35.15], [32.95, 35.12], [33.25, 35.25], [33.25, 35.55], [32.9, 35.5], [32.75, 35.45], [32.66, 35.35]]] },
      { name: 'Jordan Rift Valley', color: '#457b9d', label: [32.1, 35.55], noLabel: true, note: 'A deep trench from the Sea of Galilee (690 feet below sea level) to the Dead Sea (1,400 feet below).', outlines: [[[33.25, 35.55], [33.25, 35.68], [32.9, 35.66], [32.7, 35.65], [32.3, 35.62], [31.8, 35.62], [31.0, 35.6], [30.5, 35.35], [30.5, 35.15], [31.0, 35.35], [31.45, 35.35], [31.75, 35.4], [32.0, 35.45], [32.4, 35.45], [32.55, 35.5], [32.75, 35.45], [32.9, 35.5]]] },
      { name: 'Transjordan Plateau', color: '#9c6644', label: [31.7, 35.95], note: 'High tableland east of the rift: Bashan, Gilead, Ammon, Moab and Edom, good for grain and flocks.', outlines: [[[33.25, 35.68], [33.2, 36.3], [32.4, 36.3], [31.5, 36.2], [30.5, 35.85], [30.5, 35.35], [31.0, 35.6], [31.8, 35.62], [32.3, 35.62], [32.7, 35.65], [32.9, 35.66]]] },
      { name: 'Negev', color: '#d4a373', label: [30.95, 34.75], note: 'The dry south around Beersheba, where Abraham and Isaac kept their flocks.', outlines: [[[31.35, 34.45], [31.35, 34.85], [31.3, 35.2], [31.0, 35.35], [30.5, 35.15], [30.5, 34.4], [31.2, 34.25]]] },
    ],
    points: [
      { name: 'Mount Hermon · 9,230 ft', lat: 33.4167, lon: 35.8572, kind: 'mount', place: 'Mount Hermon', ref: 'Ps.133.3', side: 'right' },
      { name: 'Mount Carmel', lat: 32.7333, lon: 35.05, kind: 'mount', ref: '1Kgs.18.19', side: 'left' },
      { name: 'Mount Tabor', lat: 32.6869, lon: 35.39, kind: 'mount', place: '', ref: 'Judg.4.6', side: 'right' },
      { name: 'Mount Gilboa', lat: 32.48, lon: 35.42, kind: 'mount', place: '', ref: '1Sam.31.1', side: 'right' },
      { name: 'Ebal & Gerizim', lat: 32.21, lon: 35.28, kind: 'mount', place: 'Mount Gerizim', ref: 'Deut.11.29', side: 'left' },
      { name: 'Jerusalem · 2,500 ft', lat: 31.7767, lon: 35.2342, kind: 'city', place: 'Jerusalem', side: 'left' },
      { name: 'Jericho · −850 ft', lat: 31.8717, lon: 35.4446, kind: 'city', place: 'Jericho', side: 'right' },
      { name: 'Mount Nebo', lat: 31.7667, lon: 35.75, kind: 'mount', ref: 'Deut.34.1', side: 'right' },
      { name: 'Sea of Galilee · −690 ft', lat: 32.82, lon: 35.59, kind: 'water' },
      { name: 'Dead Sea · −1,400 ft', lat: 31.45, lon: 35.48, kind: 'water' },
      { name: 'Jordan River', lat: 32.25, lon: 35.6, kind: 'water' },
      { name: 'Jabbok', lat: 32.17, lon: 35.8, kind: 'water' },
      { name: 'Arnon', lat: 31.45, lon: 35.75, kind: 'water' },
      { name: 'Yarmuk', lat: 32.7, lon: 35.82, kind: 'water' },
      { name: 'Kishon', lat: 32.72, lon: 35.12, kind: 'water' },
      { name: 'Great Sea', lat: 32.3, lon: 34.35, kind: 'water' },
    ],
    view: [[30.95, 34.3], [33.45, 36.3]],
    refs: [
      { t: 'A land of hills and valleys', ref: 'Deut.11.11' },
      { t: 'A man going down from Jerusalem to Jericho', ref: 'Luke.10.30' },
      { t: 'Let us go up to the house of the LORD', ref: 'Ps.122.1' },
      { t: 'As the mountains surround Jerusalem', ref: 'Ps.125.2' },
    ],
    links: [{ k: 'map', id: 'tribes', label: 'The twelve tribes' }],
  },
  {
    id: 'tabernacle',
    title: 'The Tabernacle',
    section: 'More',
    kind: 'plan',
    era: 'Built at Mount Sinai',
    summary:
      'The tent where God dwelt among Israel in the wilderness, made after the pattern shown to Moses. A court of linen curtains 100 by 50 cubits enclosed the altar and the basin; the tent itself had the Holy Place and, behind the veil, the Most Holy Place with the ark.',
    refs: [
      { t: 'Let them make me a sanctuary', ref: 'Exod.25.8' },
      { t: 'After the pattern shown you', ref: 'Exod.25.40' },
      { t: 'The glory filled the tabernacle', ref: 'Exod.40.34' },
      { t: 'A copy and shadow of the heavenly things', ref: 'Heb.8.5' },
      { t: 'The tabernacle explained', ref: 'Heb.9.1' },
    ],
    links: [{ k: 'map', id: 'solomon-temple', label: 'Solomon’s temple' }],
  },
  {
    id: 'solomon-temple',
    title: 'Solomon’s Temple',
    section: 'More',
    kind: 'plan',
    era: 'Built about 966–959 BC',
    summary:
      'Solomon built the temple on Mount Moriah to the tabernacle’s plan, twice its size and in stone, cedar and gold. Seven years in the building, it stood until the Babylonians burned it in 586 BC.',
    refs: [
      { t: 'Solomon began to build', ref: '1Kgs.6.1' },
      { t: 'On Mount Moriah', ref: '2Chr.3.1' },
      { t: 'The cloud filled the house', ref: '1Kgs.8.10' },
      { t: 'Will God indeed dwell on the earth?', ref: '1Kgs.8.27' },
      { t: 'Burned by Nebuzaradan', ref: '2Kgs.25.9' },
    ],
    links: [
      { k: 'map', id: 'tabernacle', label: 'The tabernacle' },
      { k: 'jerusalem', id: 'sanctuary', label: 'Herod’s temple (Jesus’ day)' },
    ],
  },
];

export const MAP_SECTIONS: { id: MapSection; title: string }[] = [
  { id: 'OT', title: 'Old Testament' },
  { id: 'NT', title: 'New Testament' },
  { id: 'More', title: 'Land, lands today, tabernacle and temple' },
];

export const bibleMapById = (id: string | null | undefined) => (id ? BIBLE_MAPS.find((m) => m.id === id) : undefined);
