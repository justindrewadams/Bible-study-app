/**
 * The tappable places on the Maps page's plans (components/MapPlans.tsx): the tabernacle, Solomon's temple and
 * Jerusalem in Old Testament times. Descriptions are original writing for this app.
 */

export interface PlanSpot {
  id: string;
  name: string;
  text: string;
  refs: { t: string; ref: string }[];
}

export const TABERNACLE_SPOTS: PlanSpot[] = [
  {
    id: 'court', name: 'The court',
    text: 'A courtyard 100 cubits by 50 (about 150 by 75 feet), walled with fine linen hangings on bronze posts, 5 cubits high.',
    refs: [{ t: 'The court of the tabernacle', ref: 'Exod.27.9' }, { t: 'Set up the court all around', ref: 'Exod.40.33' }],
  },
  {
    id: 'gate', name: 'The gate',
    text: 'One entrance only, on the east: a 20-cubit screen of blue, purple and scarlet. Jesus calls himself the door.',
    refs: [{ t: 'The screen for the gate', ref: 'Exod.27.16' }, { t: 'I am the door', ref: 'John.10.9' }],
  },
  {
    id: 'altar', name: 'The bronze altar',
    text: 'The altar of burnt offering, 5 cubits square, overlaid with bronze, with a horn at each corner. Every approach to God began with a sacrifice.',
    refs: [{ t: 'Make the altar', ref: 'Exod.27.1' }, { t: 'Without the shedding of blood', ref: 'Heb.9.22' }, { t: 'Once for all', ref: 'Heb.10.10' }],
  },
  {
    id: 'laver', name: 'The basin (laver)',
    text: 'A bronze basin between the altar and the tent, made from the women’s bronze mirrors. The priests washed their hands and feet before serving.',
    refs: [{ t: 'A basin of bronze for washing', ref: 'Exod.30.18' }, { t: 'Made from mirrors', ref: 'Exod.38.8' }, { t: 'Bodies washed with pure water', ref: 'Heb.10.22' }],
  },
  {
    id: 'holy-place', name: 'The Holy Place',
    text: 'The first room of the tent, 20 cubits by 10, where the priests served daily. Its walls were gold-covered frames under curtains embroidered with cherubim.',
    refs: [{ t: 'The frames and curtains', ref: 'Exod.26.1' }, { t: 'The first section', ref: 'Heb.9.2' }],
  },
  {
    id: 'lampstand', name: 'The lampstand',
    text: 'A lampstand of pure gold with seven lamps, on the south side, kept burning every night. Jesus is the light of the world.',
    refs: [{ t: 'A lampstand of pure gold', ref: 'Exod.25.31' }, { t: 'Keep the lamps burning', ref: 'Exod.27.20' }, { t: 'I am the light of the world', ref: 'John.8.12' }],
  },
  {
    id: 'table', name: 'The table of showbread',
    text: 'On the north side, a gold-covered table with twelve loaves, set out fresh every Sabbath. Jesus is the bread of life.',
    refs: [{ t: 'The bread of the Presence', ref: 'Exod.25.30' }, { t: 'Twelve loaves', ref: 'Lev.24.5' }, { t: 'I am the bread of life', ref: 'John.6.35' }],
  },
  {
    id: 'incense', name: 'The altar of incense',
    text: 'A small gold altar before the veil, where incense burned morning and evening: a picture of prayer rising to God.',
    refs: [{ t: 'An altar for burning incense', ref: 'Exod.30.1' }, { t: 'My prayer as incense', ref: 'Ps.141.2' }, { t: 'The prayers of the saints', ref: 'Rev.8.3' }],
  },
  {
    id: 'veil', name: 'The veil',
    text: 'A curtain of blue, purple and scarlet with cherubim, dividing the Holy Place from the Most Holy Place. At Jesus’ death the temple veil was torn from top to bottom.',
    refs: [{ t: 'Make a veil', ref: 'Exod.26.31' }, { t: 'The curtain torn in two', ref: 'Matt.27.51' }, { t: 'The new and living way', ref: 'Heb.10.19' }],
  },
  {
    id: 'most-holy', name: 'The Most Holy Place',
    text: 'A perfect cube, 10 cubits each way. Only the high priest entered, once a year on the Day of Atonement, with blood.',
    refs: [{ t: 'The Day of Atonement', ref: 'Lev.16.2' }, { t: 'Only the high priest, once a year', ref: 'Heb.9.7' }, { t: 'Christ entered once for all', ref: 'Heb.9.12' }],
  },
  {
    id: 'ark', name: 'The ark and the mercy seat',
    text: 'A chest of acacia wood covered with gold, holding the tablets of the covenant, with a gold lid (the mercy seat) between two cherubim. There God would meet with Moses.',
    refs: [{ t: 'Make an ark', ref: 'Exod.25.10' }, { t: 'There I will meet with you', ref: 'Exod.25.22' }, { t: 'What was inside', ref: 'Heb.9.4' }],
  },
];

export const TEMPLE_SPOTS: PlanSpot[] = [
  {
    id: 'inner-court', name: 'The inner court',
    text: 'The court of the priests around the temple, walled with three rows of cut stone and a row of cedar beams. A great outer court lay beyond it.',
    refs: [{ t: 'The inner court', ref: '1Kgs.6.36' }, { t: 'The court of the priests', ref: '2Chr.4.9' }],
  },
  {
    id: 'sol-altar', name: 'The bronze altar',
    text: 'Far larger than the tabernacle’s: 20 cubits square and 10 high. At the dedication even it was too small for all the offerings.',
    refs: [{ t: 'An altar of bronze, twenty cubits', ref: '2Chr.4.1' }, { t: 'Too small for the offerings', ref: '1Kgs.8.64' }, { t: 'Fire from heaven', ref: '2Chr.7.1' }],
  },
  {
    id: 'sea', name: 'The bronze sea',
    text: 'A huge cast basin, 10 cubits across, standing on twelve bronze oxen facing out in fours, at the southeast corner. The priests washed in it.',
    refs: [{ t: 'The sea of cast metal', ref: '1Kgs.7.23' }, { t: 'For the priests to wash in', ref: '2Chr.4.6' }],
  },
  {
    id: 'basins', name: 'The ten basins',
    text: 'Ten smaller bronze basins on wheeled stands, five on each side, for washing the offerings.',
    refs: [{ t: 'Ten basins of bronze', ref: '1Kgs.7.38' }, { t: 'To rinse what was offered', ref: '2Chr.4.6' }],
  },
  {
    id: 'pillars', name: 'Jachin and Boaz',
    text: 'Two bronze pillars, 18 cubits high, at the porch. Jachin (“he establishes”) on the south, Boaz (“in him is strength”) on the north.',
    refs: [{ t: 'He set up the pillars', ref: '1Kgs.7.21' }, { t: 'Broken up by Babylon', ref: '2Kgs.25.13' }],
  },
  {
    id: 'porch', name: 'The porch',
    text: 'The entrance hall across the front of the temple, 20 cubits wide and 10 deep.',
    refs: [{ t: 'The vestibule', ref: '1Kgs.6.3' }, { t: 'Weep between the porch and the altar', ref: 'Joel.2.17' }],
  },
  {
    id: 'sol-holy', name: 'The Holy Place',
    text: 'The main hall, 40 cubits by 20 and 30 high, panelled in cedar carved with gourds and flowers and overlaid with gold, so that no stone was seen.',
    refs: [{ t: 'The house was forty cubits long', ref: '1Kgs.6.17' }, { t: 'All overlaid with gold', ref: '1Kgs.6.21' }],
  },
  {
    id: 'lamps-tables', name: 'Lampstands and tables',
    text: 'Ten gold lampstands and ten tables for the bread of the Presence, five on the south side and five on the north.',
    refs: [{ t: 'Ten lampstands', ref: '2Chr.4.7' }, { t: 'Ten tables', ref: '2Chr.4.8' }, { t: 'The golden things', ref: '1Kgs.7.48' }],
  },
  {
    id: 'sol-incense', name: 'The altar of incense',
    text: 'A cedar altar covered with gold, standing before the doors of the inner sanctuary, where incense was burned morning and evening.',
    refs: [{ t: 'The altar of cedar, overlaid with gold', ref: '1Kgs.6.20' }, { t: 'The whole altar overlaid', ref: '1Kgs.6.22' }],
  },
  {
    id: 'sol-most-holy', name: 'The Most Holy Place',
    text: 'The inner sanctuary: a cube of 20 cubits, all overlaid with pure gold, with olivewood doors. Here the cloud of the LORD’s glory came down.',
    refs: [{ t: 'The inner sanctuary', ref: '1Kgs.6.19' }, { t: 'Twenty cubits each way', ref: '1Kgs.6.20' }, { t: 'The glory filled the house', ref: '1Kgs.8.11' }],
  },
  {
    id: 'cherubim', name: 'The ark and the great cherubim',
    text: 'Two olivewood cherubim, 10 cubits high and covered with gold, whose wings stretched wall to wall over the ark brought up from the City of David.',
    refs: [{ t: 'Two cherubim of olivewood', ref: '1Kgs.6.23' }, { t: 'The ark brought in', ref: '1Kgs.8.6' }, { t: 'Nothing in the ark but the two tablets', ref: '1Kgs.8.9' }],
  },
  {
    id: 'chambers', name: 'The side rooms',
    text: 'Three stories of storerooms around the north, west and south walls, each story a cubit wider than the one below, resting on ledges so that no beam was set into the temple wall.',
    refs: [{ t: 'Side chambers all around', ref: '1Kgs.6.5' }, { t: 'Stone prepared at the quarry', ref: '1Kgs.6.7' }],
  },
];

export const OT_CITY_SPOTS: PlanSpot[] = [
  {
    id: 'city-of-david', name: 'The City of David',
    text: 'The old Jebusite city on a narrow ridge, only about 12 acres, chosen for its spring and its steep sides. David took it and lived in the stronghold.',
    refs: [{ t: 'David took the stronghold of Zion', ref: '2Sam.5.7' }, { t: 'David lived in the stronghold', ref: '2Sam.5.9' }],
  },
  {
    id: 'millo', name: 'The Millo',
    text: '“The filling”: probably the great stone terraces on the ridge’s northeast slope that held up buildings above. David and Solomon both built it up.',
    refs: [{ t: 'David built from the Millo inward', ref: '2Sam.5.9' }, { t: 'Solomon built the Millo', ref: '1Kgs.9.24' }],
  },
  {
    id: 'gihon', name: 'The Gihon spring',
    text: 'The city’s only spring, in the Kidron Valley below the east wall. Solomon was anointed king here.',
    refs: [{ t: 'Solomon anointed at Gihon', ref: '1Kgs.1.38' }, { t: 'Hezekiah closed the upper outlet', ref: '2Chr.32.30' }],
  },
  {
    id: 'tunnel', name: 'Hezekiah’s tunnel',
    text: 'About 1,750 feet cut through solid rock to bring the spring’s water inside the walls before the Assyrians came. An inscription found in it describes the two crews meeting.',
    refs: [{ t: 'He brought water into the city', ref: '2Kgs.20.20' }, { t: 'Why should the kings of Assyria find much water?', ref: '2Chr.32.4' }],
  },
  {
    id: 'ot-siloam', name: 'The Pool of Siloam',
    text: 'Where the tunnel brought the water, at the south end of the city, beside the King’s Garden.',
    refs: [{ t: 'The Pool of Shelah by the King’s Garden', ref: 'Neh.3.15' }, { t: 'The waters of Shiloah that flow gently', ref: 'Isa.8.6' }],
  },
  {
    id: 'ot-temple', name: 'Solomon’s temple',
    text: 'Built on Mount Moriah, on the threshing floor David bought from Araunah, where the plague stopped. See the temple plan on this page.',
    refs: [{ t: 'On Mount Moriah', ref: '2Chr.3.1' }, { t: 'The threshing floor of Araunah', ref: '2Sam.24.18' }, { t: 'Burned by Babylon', ref: '2Kgs.25.9' }],
  },
  {
    id: 'palace', name: 'Solomon’s palace',
    text: 'South of the temple: the House of the Forest of Lebanon, the Hall of Pillars, the Hall of Judgment with its ivory throne, and his own house. Thirteen years in building.',
    refs: [{ t: 'Thirteen years building his house', ref: '1Kgs.7.1' }, { t: 'The House of the Forest of Lebanon', ref: '1Kgs.7.2' }, { t: 'The great ivory throne', ref: '1Kgs.10.18' }],
  },
  {
    id: 'ophel', name: 'The Ophel',
    text: 'The rise between the City of David and the temple, built up and walled by later kings.',
    refs: [{ t: 'Jotham built on the wall of Ophel', ref: '2Chr.27.3' }, { t: 'Manasseh encircled the Ophel', ref: '2Chr.33.14' }],
  },
  {
    id: 'mishneh', name: 'The western hill (the Second Quarter)',
    text: 'As refugees came south after Israel fell, the city spread over the western hill. Hezekiah walled it in. Huldah the prophetess lived in this “Second Quarter.”',
    refs: [{ t: 'Huldah lived in the Second Quarter', ref: '2Kgs.22.14' }, { t: 'He built another wall outside', ref: '2Chr.32.5' }],
  },
  {
    id: 'broad-wall', name: 'The Broad Wall',
    text: 'Part of Hezekiah’s wall, about 23 feet thick; a stretch of it can be seen in the Jewish Quarter today. Houses were torn down to build it.',
    refs: [{ t: 'You broke down the houses to fortify the wall', ref: 'Isa.22.10' }, { t: 'As far as the Broad Wall', ref: 'Neh.3.8' }],
  },
  {
    id: 'sheep-gate', name: 'The Sheep Gate',
    text: 'In the north wall near the temple. The high priest Eliashib and the priests rebuilt it first in Nehemiah’s day.',
    refs: [{ t: 'They built the Sheep Gate', ref: 'Neh.3.1' }],
  },
  {
    id: 'fish-gate', name: 'The Fish Gate',
    text: 'In the north wall, probably where merchants from the coast and Tyre sold fish.',
    refs: [{ t: 'The sons of Hassenaah built the Fish Gate', ref: 'Neh.3.3' }, { t: 'Men of Tyre sold fish', ref: 'Neh.13.16' }],
  },
  {
    id: 'valley-gate', name: 'The Valley Gate',
    text: 'On the west side of the City of David. Nehemiah rode out through it by night to inspect the broken walls.',
    refs: [{ t: 'I went out by night by the Valley Gate', ref: 'Neh.2.13' }, { t: 'Uzziah built towers at the Valley Gate', ref: '2Chr.26.9' }],
  },
  {
    id: 'dung-gate', name: 'The Dung Gate and Fountain Gate',
    text: 'At the southern tip of the city, leading out to the Hinnom Valley and to the pool and the King’s Garden.',
    refs: [{ t: 'Repaired the Dung Gate', ref: 'Neh.3.14' }, { t: 'The Fountain Gate', ref: 'Neh.3.15' }, { t: 'Two choirs on the walls', ref: 'Neh.12.31' }],
  },
  {
    id: 'water-gate', name: 'The Water Gate',
    text: 'On the east, above the Gihon spring. The people gathered in the square before it to hear Ezra read the law.',
    refs: [{ t: 'The square before the Water Gate', ref: 'Neh.8.1' }, { t: 'They read from the book', ref: 'Neh.8.8' }],
  },
  {
    id: 'ot-kidron', name: 'The Kidron Valley',
    text: 'East of the city. David crossed it weeping when Absalom rebelled; reforming kings burned idols here.',
    refs: [{ t: 'The king crossed the brook Kidron', ref: '2Sam.15.23' }, { t: 'Asa burned the image at the Kidron', ref: '1Kgs.15.13' }, { t: 'Josiah burned the Asherah there', ref: '2Kgs.23.6' }],
  },
  {
    id: 'ot-hinnom', name: 'The Hinnom Valley',
    text: 'West and south of the city, the border between Judah and Benjamin. Children were sacrificed to Molech at Topheth here; Josiah defiled it. Its name became “Gehenna.”',
    refs: [{ t: 'Topheth in the Valley of Hinnom', ref: 'Jer.7.31' }, { t: 'Josiah defiled Topheth', ref: '2Kgs.23.10' }, { t: 'The border of Judah', ref: 'Josh.15.8' }],
  },
  {
    id: 'en-rogel', name: 'En-rogel',
    text: 'A spring where the Kidron and Hinnom valleys meet. Adonijah held his feast here trying to make himself king.',
    refs: [{ t: 'Jonathan and Ahimaaz waited at En-rogel', ref: '2Sam.17.17' }, { t: 'Adonijah’s feast', ref: '1Kgs.1.9' }],
  },
  {
    id: 'ot-olives', name: 'The Mount of Olives',
    text: 'East across the Kidron. David went up it weeping, barefoot; Solomon later built shrines to foreign gods on its southern end.',
    refs: [{ t: 'David went up the ascent of the Mount of Olives', ref: '2Sam.15.30' }, { t: 'Shrines on the mount east of Jerusalem', ref: '1Kgs.11.7' }, { t: 'His feet shall stand on the Mount of Olives', ref: 'Zech.14.4' }],
  },
];

export const PLAN_SPOTS: Record<string, PlanSpot[]> = {
  tabernacle: TABERNACLE_SPOTS,
  'solomon-temple': TEMPLE_SPOTS,
  'jerusalem-ot': OT_CITY_SPOTS,
};

/** Every place name on a plan, by map id (for the site search). */
export const PLAN_NAMES: Record<string, string[]> = Object.fromEntries(Object.entries(PLAN_SPOTS).map(([id, ss]) => [id, ss.map((x) => x.name)]));
