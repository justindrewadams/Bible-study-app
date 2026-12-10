/**
 * Plans for the Maps page: the tabernacle, Solomon's temple and Jerusalem in Old Testament times. Drawn for this
 * app (north at the top), simplified, from the measurements given in Exodus, 1 Kings and 2 Chronicles; the city
 * plan follows the usual reconstruction and is approximate. Descriptions are original writing.
 */
import type { ReactNode } from 'react';
import { Hot } from './JerusalemPage';
export { PLAN_SPOTS } from '../data/mapPlans';

type PlanProps = { sel: string | null; onPick: (id: string) => void };

const hot = (sel: string | null, onPick: (id: string) => void) => (id: string, label: string, el: ReactNode) => (
  <Hot id={id} sel={sel} onPick={onPick} label={label}>
    {el}
  </Hot>
);

const Compass = ({ x, y }: { x: number; y: number }) => (
  <g className="j-compass" transform={`translate(${x} ${y})`}>
    <path d="M0 18 L 8 -14 L 16 18 L 8 10 Z" />
    <text x="8" y="-20" textAnchor="middle">
      N
    </text>
  </g>
);

const Scale = ({ x, y, w, label }: { x: number; y: number; w: number; label: string }) => (
  <g className="j-scale" transform={`translate(${x} ${y})`}>
    <line x1="0" y1="0" x2={w} y2="0" />
    <line x1="0" y1="-5" x2="0" y2="5" />
    <line x1={w} y1="-5" x2={w} y2="5" />
    <text x={w / 2} y="-6" textAnchor="middle">
      {label}
    </text>
  </g>
);

// ======================================================================== the tabernacle

export function TabernaclePlan({ sel, onPick }: PlanProps) {
  const h = hot(sel, onPick);
  return (
    <svg viewBox="20 14 610 340" className="jplan bm-plan" role="img" aria-label="Plan of the tabernacle and its court">
      {/* the court, 100 × 50 cubits (5 px a cubit); the gate on the east */}
      {h('court', 'The court', <><rect className="j-court outer" x="40" y="60" width="500" height="250" /><text className="j-label" x="52" y="84">The court</text></>)}
      {h('gate', 'The gate', <><rect className="j-gate tab-gate" x="534" y="135" width="12" height="100" /><text className="j-small" x="556" y="190">Gate</text><text className="j-small muted" x="556" y="204">(east)</text></>)}

      {/* the tent, 30 × 10 cubits */}
      {h('most-holy', 'The Most Holy Place', <><rect className="j-court priests" x="115" y="160" width="50" height="50" /><text className="j-small" x="84" y="152">Most Holy Place</text></>)}
      {h('holy-place', 'The Holy Place', <><rect className="j-court" x="165" y="160" width="100" height="50" /><text className="j-small" x="196" y="152">Holy Place</text></>)}
      {h('veil', 'The veil', <line className="j-veil wide" x1="165" y1="160" x2="165" y2="210" />)}
      {h('ark', 'The ark and the mercy seat', <><rect className="j-altar" x="132" y="178" width="16" height="12" /><text className="j-small" x="112" y="240">ark</text><line className="j-pointer" x1="138" y1="191" x2="124" y2="228" /></>)}
      {h('table', 'The table of showbread', <><rect className="j-altar" x="208" y="165" width="16" height="9" /><text className="j-small" x="276" y="140">table</text><line className="j-pointer" x1="224" y1="168" x2="274" y2="138" /></>)}
      {h('lampstand', 'The lampstand', <><circle className="j-altar" cx="216" cy="202" r="5" /><text className="j-small" x="226" y="244">lampstand</text><line className="j-pointer" x1="218" y1="207" x2="236" y2="232" /></>)}
      {h('incense', 'The altar of incense', <><rect className="j-altar" x="176" y="180" width="9" height="9" /><text className="j-small" x="150" y="262">incense</text><line className="j-pointer" x1="180" y1="189" x2="172" y2="250" /></>)}

      {/* the basin and the altar in the court */}
      {h('laver', 'The basin (laver)', <><circle className="j-pool" cx="320" cy="185" r="11" /><text className="j-small" x="300" y="166">basin</text></>)}
      {h('altar', 'The bronze altar', <><rect className="j-altar bronze" x="390" y="172" width="25" height="25" /><text className="j-small" x="378" y="160">altar</text></>)}

      <text className="j-small muted" x="40" y="340">100 cubits (about 150 feet) east to west, 50 cubits north to south</text>
      <text className="j-small muted" x="566" y="320" textAnchor="middle">Judah camped</text>
      <text className="j-small muted" x="566" y="334" textAnchor="middle">to the east</text>
      <Compass x={590} y={50} />
      <Scale x={40} y={30} w={50} label="10 cubits" />
    </svg>
  );
}

// ======================================================================== Solomon's temple

export function SolomonTemplePlan({ sel, onPick }: PlanProps) {
  const h = hot(sel, onPick);
  return (
    <svg viewBox="0 0 700 420" className="jplan bm-plan" role="img" aria-label="Plan of Solomon’s temple and its inner court">
      {/* 5 px a cubit; the temple faces east (right) */}
      {h('inner-court', 'The inner court', <><rect className="j-court outer" x="30" y="40" width="650" height="340" /><text className="j-label" x="44" y="64">Inner court</text></>)}
      {h('chambers', 'The side rooms', <><path className="j-stoa" d="M75 135 H400 V160 H100 V260 H400 V285 H75 Z" /><text className="j-small" x="84" y="128">side rooms (three stories)</text></>)}
      {h('sol-most-holy', 'The Most Holy Place', <><rect className="j-court priests" x="100" y="160" width="100" height="100" /><text className="j-small" x="106" y="300">Most Holy Place</text></>)}
      {h('cherubim', 'The ark and the great cherubim', <><path className="j-wing" d="M100 210 Q 125 180 150 210 Q 175 180 200 210 M100 210 Q 125 240 150 210 Q 175 240 200 210" /><rect className="j-altar" x="142" y="203" width="16" height="14" /><text className="j-small" x="128" y="196">ark</text></>)}
      {h('sol-holy', 'The Holy Place', <><rect className="j-court" x="200" y="160" width="200" height="100" /><text className="j-small" x="262" y="214">Holy Place</text></>)}
      {h('sol-incense', 'The altar of incense', <><rect className="j-altar" x="208" y="204" width="11" height="11" /><text className="j-small" x="206" y="236">incense</text></>)}
      {h('lamps-tables', 'Lampstands and tables', <>{[0, 1, 2, 3, 4].map((i) => (<g key={i}><circle className="j-altar" cx={250 + i * 30} cy={170} r={4} /><circle className="j-altar" cx={250 + i * 30} cy={250} r={4} /><rect className="j-altar" x={244 + i * 30} y={180} width={12} height={6} /><rect className="j-altar" x={244 + i * 30} y={234} width={12} height={6} /></g>))}</>)}
      {h('porch', 'The porch', <><rect className="j-building" x="400" y="160" width="50" height="100" /><text className="j-small" x="404" y="214">porch</text></>)}
      {h('pillars', 'Jachin and Boaz', <><circle className="j-pinnacle" cx="462" cy="172" r="8" /><circle className="j-pinnacle" cx="462" cy="248" r="8" /><text className="j-small" x="458" y="152">Boaz</text><text className="j-small" x="452" y="276">Jachin</text></>)}
      {h('sol-altar', 'The bronze altar', <><rect className="j-altar bronze" x="530" y="160" width="100" height="100" /><text className="j-label light" x="548" y="215">altar</text></>)}
      {h('sea', 'The bronze sea', <><circle className="j-pool" cx="610" cy="330" r="25" /><text className="j-small" x="520" y="352">bronze sea</text></>)}
      {h('basins', 'The ten basins', <>{[0, 1, 2, 3, 4].map((i) => (<g key={i}><circle className="j-pool" cx={170 + i * 50} cy={95} r={9} /><circle className="j-pool" cx={170 + i * 50} cy={325} r={9} /></g>))}<text className="j-small" x="160" y="78">five basins</text><text className="j-small" x="160" y="356">five basins</text></>)}
      <text className="j-small muted" x="30" y="404">The temple: 60 cubits by 20 inside (about 90 by 30 feet), 30 cubits high</text>
      <Compass x={650} y={20} />
      <Scale x={540} y={402} w={100} label="20 cubits" />
    </svg>
  );
}

// ======================================================================== Jerusalem in Old Testament times

export function OtCityPlan({ sel, onPick }: PlanProps) {
  const h = hot(sel, onPick);
  return (
    <svg viewBox="0 0 640 560" className="jplan bm-plan" role="img" aria-label="Plan of Jerusalem in Old Testament times">
      {/* valleys */}
      {h('ot-hinnom', 'The Hinnom Valley', <path className="j-valley" d="M118 110 C 96 220 104 360 150 450 C 210 530 340 540 436 516" />)}
      {h('ot-kidron', 'The Kidron Valley', <path className="j-valley" d="M486 30 C 482 160 476 300 466 380 C 458 450 450 490 436 516" />)}
      <path className="j-valley minor" d="M300 70 C 320 220 340 380 400 500" />
      <text className="j-small" x="318" y="230" transform="rotate(80 318 230)">Tyropoeon Valley</text>

      {/* Mount of Olives */}
      {h('ot-olives', 'The Mount of Olives', <><path className="j-hill" d="M548 60 C 600 150 606 330 560 470 L 640 470 L 640 60 Z" /><path className="j-contour" d="M572 100 C 612 190 614 320 582 430" /><text className="j-label" x="594" y="250" transform="rotate(90 594 250)">Mount of Olives</text></>)}

      {/* the western hill, walled by Hezekiah */}
      {h('mishneh', 'The western hill', <><path className="j-district" d="M330 90 L 240 128 L 176 172 L 158 280 L 182 384 L 252 448 L 360 470 L 346 380 L 334 260 L 326 205 Z" /><text className="j-district-name" x="200" y="290">WESTERN HILL</text><text className="j-small muted" x="208" y="308">(the Second Quarter)</text></>)}
      <path className="j-wall second" d="M330 82 L 240 120 L 170 165 L 150 280 L 175 390 L 250 455 L 370 480" />
      {h('broad-wall', 'The Broad Wall', <><path className="j-broad" d="M300 95 L 240 120 L 205 142" /><text className="j-small" x="180" y="112">Broad Wall</text></>)}

      {/* David's city and Solomon's additions */}
      <path className="j-wall" d="M330 70 L 440 64 L 444 205 L 438 300 L 426 410 L 404 476 L 372 480 L 356 380 L 346 262 L 332 205 Z" />
      {h('ot-temple', 'Solomon’s temple', <><path className="j-temple" d="M336 76 L 436 70 L 438 196 L 340 200 Z" /><rect className="j-sanctuary" x="372" y="112" width="20" height="44" /><text className="j-label" x="350" y="186">Temple</text></>)}
      {h('palace', 'Solomon’s palace', <><rect className="j-building" x="350" y="206" width="78" height="40" /><text className="j-small" x="360" y="230">Palace</text></>)}
      {h('ophel', 'The Ophel', <><path className="j-district" d="M352 250 L 432 250 L 430 276 L 356 278 Z" /><text className="j-small muted" x="368" y="270">Ophel</text></>)}
      {h('city-of-david', 'The City of David', <><path className="j-district strong" d="M356 282 L 430 280 L 420 400 L 400 466 L 376 466 L 364 380 Z" /><text className="j-district-name" x="366" y="330">CITY OF</text><text className="j-district-name" x="372" y="346">DAVID</text></>)}
      {h('millo', 'The Millo', <><path className="j-terrace" d="M424 284 l 10 6 M 422 296 l 12 6 M 420 308 l 12 6" /><text className="j-small" x="446" y="300">Millo</text></>)}

      {/* water */}
      {h('gihon', 'The Gihon spring', <><circle className="j-pool" cx="452" cy="330" r="8" /><text className="j-small" x="464" y="334">Gihon</text></>)}
      {h('tunnel', 'Hezekiah’s tunnel', <><path className="j-tunnel" d="M450 336 C 436 366 426 392 418 414 C 410 436 400 450 386 462" /><text className="j-small" x="426" y="440">tunnel</text></>)}
      {h('ot-siloam', 'The Pool of Siloam', <><rect className="j-pool" x="368" y="464" width="28" height="16" /><text className="j-small" x="322" y="500">Siloam</text></>)}
      {h('en-rogel', 'En-rogel', <><circle className="j-pool" cx="440" cy="528" r="7" /><text className="j-small" x="452" y="532">En-rogel</text></>)}

      {/* gates */}
      {h('sheep-gate', 'The Sheep Gate', <><rect className="j-gate" x="430" y="58" width="18" height="10" /><text className="j-small" x="452" y="56">Sheep Gate</text></>)}
      {h('fish-gate', 'The Fish Gate', <><rect className="j-gate" x="270" y="104" width="16" height="10" transform="rotate(-22 278 109)" /><text className="j-small" x="248" y="94">Fish Gate</text></>)}
      {h('valley-gate', 'The Valley Gate', <><rect className="j-gate" x="353" y="350" width="10" height="16" /><text className="j-small" x="270" y="362">Valley Gate</text></>)}
      {h('water-gate', 'The Water Gate', <><rect className="j-gate" x="436" y="256" width="10" height="16" /><text className="j-small" x="454" y="266">Water Gate</text></>)}
      {h('dung-gate', 'The Dung Gate and Fountain Gate', <><rect className="j-gate" x="378" y="476" width="16" height="10" /><rect className="j-gate" x="404" y="466" width="16" height="10" /><text className="j-small" x="400" y="500">Dung &amp; Fountain Gates</text></>)}

      <text className="j-small" x="150" y="490" transform="rotate(28 150 490)">Hinnom Valley</text>
      <text className="j-small" x="478" y="450" transform="rotate(-84 478 450)">Kidron Valley</text>
      <g className="tab-legend" transform="translate(76 34)">
        <line className="j-wall" x1="0" y1="0" x2="26" y2="0" />
        <text className="j-small" x="32" y="4">David &amp; Solomon</text>
        <line className="j-wall second" x1="0" y1="18" x2="26" y2="18" />
        <text className="j-small" x="32" y="22">Hezekiah</text>
      </g>
      <Compass x={40} y={50} />
      <Scale x={470} y={20} w={150} label="about ¼ mile" />
    </svg>
  );
}

export const PLAN_DRAWINGS: Record<string, (p: PlanProps) => JSX.Element> = {
  tabernacle: TabernaclePlan,
  'solomon-temple': SolomonTemplePlan,
  'jerusalem-ot': OtCityPlan,
};
