/**
 * The battery box: the pack (four EVE LF280K cells, each in a printed cassette, clamped between
 * two end plates, printed or aluminium, see ./pack.ts) stood upright in the lower bay of a
 * two-bay Rigframe box, with a Daly smart BMS lying in the bay above it and an Anderson SB175
 * hung under the lid.
 * Each of the BMS bay's side panels carries a hand grab to lift it by (./grab.ts).
 *
 * The pack seats in pockets cut into the bottom plate's top face and the middle
 * plate's underside, so once the box is bolted up it is captive on every axis with
 * no cradle of its own: its cassettes and end plates stand on the bottom pocket's floor, and the
 * middle plate bears down on their tops through rubber pads. The middle plate is drilled for the BMS's mounting pattern
 * and for its cables to drop into the pack bay; the top plate for the SB175's bolts, the
 * BMS bay's end panel notched for its nose. The heavy cables between the pack, the BMS and
 * the SB175 are routed through the box and checked clear of it (./wiring.ts). The pack's main fuse
 * is in a holder on its positive terminal, the SB175's + cable bolted to it (./fuse.ts).
 *
 * The box is sized from the pack: `boxWidth` clears every post either side of it,
 * `boxDepth` is its length end to end, its stack made up to `stackLenMax`, and a margin at each
 * end, the pack bay its height and its pads less what seats in the two pockets. It is the same
 * box for either end plate.
 *
 * Each column is fastened with a cap bolt in from each outer plate, the two meeting in a
 * hex joiner (coupling nut) that floats in the column's hex channel: up the posts' hex
 * cuts and through the middle plate's hex hole; a narrower joiner goes in a printed cover that
 * fills the channel round it (./column.ts). Rigframe stacks bays only on one tie rod
 * per column, so this is one frame of the pack bay's height, the BMS bay's posts stood
 * at their own height from a second frame of the same layout, and its middle plate taken
 * from the frame's own specification.
 *
 * Each post's ends seat in rebates in the plates, but for the BMS bay's posts' feet. Each
 * plate prints with its rebates up: the bottom plate as it sits, the other two turned over.
 *
 * `design(overrides)` builds the whole box from its parameters and checks every
 * placement first: a cut that would break into the frame, or a part that would not
 * fit, throws a `DesignError` naming the parameter to change. Nothing is built until
 * a part is asked for, and each part once.
 *
 * Units: millimetres, in the frame's coordinates: the box from the origin, z = 0 on
 * the bottom plate's underside. Each plate is built in its own frame,
 * z = 0..plateThickness.
 */
import { compound, cylinder, getBounds, rotate, translate, type Shape3D, type ValidSolid } from 'brepjs';
import {
  boxBetween,
  check,
  common,
  cornerAngle,
  cutTools,
  defaults as rigframeDefaults,
  DesignError,
  fuseSolids,
  isoNut,
  isoScrew,
  lipBoxes,
  Outline,
  panelBoxes,
  plate as rigframePlate,
  platePocket,
  prism,
  rigframe,
  type BayPanel,
  type BomRow,
  type PanelBox,
  type Placement,
  type Rect,
  type RigframeParams,
  type Vec2,
} from 'rigframe';

import { bmsChecks, bmsFootprint, bmsHoleYs, bmsUnit, BRACKET_T, type BmsSpec } from './bms.js';
import { btAdapter, btCap, btChecks, btLayout, btTools, type BtSpec } from './bluetooth.js';
import { cableLength, cableSolid, type Cable, type Obstacle, type Point } from './cables.js';
import { capBolt, coverChecks, hexPrism, joiner, joinerCover, type CoverSpec } from './column.js';
import { fuseBolt, fuseChecks, fuseHolder, fuseLayout, fuseLid, fuseNuts, fuseSolid, fuseSpacer, type FuseRoom, type FuseSpec } from './fuse.js';
import { grabBack, grabBottom, grabTools, type GrabSpec } from './grab.js';
import { letteringSolid, ratingPlate, sb175Marks, setLettering, type Lettering, type Ratings } from './lettering.js';
import {
  aluminiumEndPlate,
  capPrinted,
  cassette,
  cassettePrinted,
  clearHole,
  endPlate,
  endPlateCap,
  EPS,
  hexNut,
  isoWasher,
  packChecks,
  packDefaults,
  packDims,
  packParts,
  rodPreload,
  stackLayout,
  type PackParams,
} from './pack.js';
import { sb175Checks, sb175HoleYs, sb175Housing, sb175LobeX, sb175NutSeat, type Sb175Spec } from './sb175.js';
import { packEnds, wiring } from './wiring.js';

// ---------------------------------------------------------------------------
// The frame
// ---------------------------------------------------------------------------

/** The frame's parameters the box sets for itself: its size, from the pack. */
type Derived = 'boxWidth' | 'boxDepth' | 'boxHeight' | 'levels' | 'bayHeights';
export type FrameParams = Partial<Omit<RigframeParams, Derived>>;

/**
 * The frame. Its size is the pack's (see `design()`); these are its plates, posts and
 * fastening.
 */
export const frameParams: FrameParams = {
  // The stock 8 mm plate and the pack pocket's depth again, so a full plate stays under
  // each pocket floor.
  plateThickness: 16,
  // The plates' corners, rounded: the posts at them follow the curve.
  plateCornerRadius: 20,
  // The plates' edge chamfer left off where a post stands, so each post seats on the full face
  // out to its edge.
  plateChamferAtPosts: false,
  // At least plateCornerRadius: the rounded corner post follows the plate's corner.
  postSize: 25,
  // A mid-span post on each long side: the pack is heavy, its cells alone over 20 kg.
  postsAlongDepth: 1,
  // Each a square block: the corner posts, beside the end plates, set the box's width, so a thin
  // post would free no room, and the box's own checks and closed forms take a square footprint.
  intermediatePostStyle: 'block',
  // Each post's ends seated in rebates in the plates, cut to its own outline; but for the BMS bay's
  // posts' feet, which stand on the middle plate's top face: it prints on the bed, where a rebate's
  // roof would print over nothing.
  postRebate: 'both',
  // A hex joiner (coupling nut) captured in each post, cap bolts in from both outer plates:
  // round head counterbores on the outer faces, no nut pockets.
  postFastening: 'joiner',
  // The outer plates print with their counterbores on the bed: each one's roof steps in to its hole
  // over this many print layers, each bridging the last, so none of it prints over nothing. The
  // counterbores are cut as much deeper, so the heads still sit flush.
  bridgeLayers: 2,
  // The layer height the outer plates are printed at.
  bridgeLayerHeight: 0.2,
  // A panel in every wall, seated in grooves in the posts and plates.
  panelSeatsInPosts: true,
  // Each panel locked into its posts: a lip down each end drops into a recess at its groove's
  // floor, so it cannot be pulled out along its length.
  panelLip: true,
  grooveFront: true,
  grooveBack: true,
  grooveLeft: true,
  grooveRight: true,
  // The gap between parts in the exploded views.
  explodeGap: 30,
};

// ---------------------------------------------------------------------------
// The box's own parameters
// ---------------------------------------------------------------------------

export interface BatteryBoxParams extends PackParams {
  /**
   * Air between the pack's end plates and the posts either side: sets boxWidth. At
   * packPocketClearance, the least the pocket allows, the pocket's edge meets the posts' faces.
   */
  readonly postPackGap: number;
  /** The least air between a rod's nut or washer and the posts, the pack pushed against its pocket wall toward them. */
  readonly postNutGap: number;
  /** The least air between a rod and the posts, the same way. */
  readonly postRodGap: number;
  /**
   * Box end to the furthest the pack reaches at each end, the printed end plate's ribs or the
   * rods' tips: sets boxDepth, and the pocket's end walls. Small enough that the plates fit the
   * print bed (`bed`, src/parts.ts).
   */
  readonly packMarginLow: number;
  readonly packMarginHigh: number;
  /** The pack pocket cut into the bottom plate's top face and the middle plate's underside. */
  readonly packPocketDepth: number;
  /** Fit clearance round the pack in its pockets, per side, and between the printed end plate's ribs and the plates over and under them. */
  readonly packPocketClearance: number;
  /**
   * The rubber pads on the pack's top, on each cassette's blocks and along each end plate's top,
   * that the middle plate bears down on: their thickness, as it squeezes them. Sets the pack
   * bay's height.
   */
  readonly packPocketPadT: number;
  /** The foam the pads are cut from: its thickness as bought, before the middle plate squeezes it. Only the bill of materials takes it. */
  readonly packPocketPadFoamT: number;

  /**
   * ⚠ The Daly BMS (LiFePO4 4S 250 A, 1 A active balance, BT, no fan), measured off photographs
   * of the unit: its width over the B- and P- terminal boots standing out from its sides.
   */
  readonly bmsWidth: number;
  /** ⚠ Its case: across, and end to end, fins and all. */
  readonly bmsBodyWidth: number;
  readonly bmsBodyLength: number;
  /** ⚠ Its thickness, the undersides of its brackets to the tops of its fins. */
  readonly bmsThickness: number;
  /** ⚠ Its four mounting holes, two in each bracket across its underside, beside its case: across its width, along its length, and the near pair in from its connector end. */
  readonly bmsHoleSpacingW: number;
  readonly bmsHoleSpacingL: number;
  readonly bmsHoleEndOffset: number;
  /** Each one's diameter, and its hole's in the middle plate: clears an M3 bolt. */
  readonly bmsBoltHoleD: number;
  /** ⚠ Its bolts, M3 cap screws down through its brackets and the middle plate into nuts under it: their length, under the head. */
  readonly bmsBoltLength: number;
  /** How deep each nut's hex pocket is cut into the middle plate, up from the pack pocket's ceiling: it keeps the nut from turning. */
  readonly bmsNutPocketDepth: number;
  /** ⚠ Its B- (at -x) and P- (at +x) cables, out of the boots along its sides: each one's centre off its centreline, and its diameter. */
  readonly bmsCableXOff: number;
  readonly bmsCableD: number;
  /**
   * ⚠ Each one's reach, laid straight on along the case from its connector end to the middle of
   * its lug's hole; and turned round on its stud in its boot, laid straight back along the case,
   * from its far end. In the box both are turned round.
   */
  readonly bmsCableReach: number;
  readonly bmsCableReachBack: number;
  /** ⚠ The tightest bend each is taken round, at its centreline. */
  readonly bmsCableBendR: number;
  /** ⚠ Each one's lug: its hole's centre to the end of its barrel, where the cable can start to bend. */
  readonly bmsLugLen: number;
  /** The most each may be longer than its route: what it takes up lying a little looser than its tightest bends. */
  readonly bmsCableSlack: number;
  /** ⚠ Its balance socket, in its far end: its centre's offset from the centreline to the B- side, -x. */
  readonly bmsBalanceSocketXOff: number;
  /**
   * The BMS bay's clear height: the BMS, and room over it for its P-, the SB175's cables, and the
   * SB175's housing over its connector end with its bolts' nuts under it, the bolts a stock length.
   */
  readonly bmsBayHeight: number;
  /** The BMS's continuous charge and discharge current, in A, from Daly's specification: the pack's rating is the least of it, sb175Current and fuseCurrent. */
  readonly bmsCurrent: number;
  /**
   * The power holes in the middle plate: the B+ hole past the BMS's connector end, where the
   * SB175's + cable, turned back across the BMS, drops through it over that end; and the B-'s slot beside
   * the case, as long as the B-'s slant through the plate needs. Their width, and the connector end
   * to the B+ hole's centre.
   */
  readonly bmsPowerHoleD: number;
  readonly bmsPowerHoleSetback: number;
  /** The balance lead hole past its far end, in line with its balance socket, the temperature sensor's lead down it too: diameter, and body end to hole centre. */
  readonly bmsBalanceHoleD: number;
  readonly bmsBalanceHoleSetback: number;

  /** The Anderson SB175 hung under the top plate, from Anderson's DS-SB175 datasheet: the housing's length, width and height. */
  readonly sb175BodyLen: number;
  readonly sb175BodyW: number;
  readonly sb175BodyH: number;
  /** Its nose, at the mating end, from QuickCable's drawing of the housing: its length, and its height, flush with the housing's top. */
  readonly sb175NoseLen: number;
  readonly sb175NoseH: number;
  /** Its two mounting holes, on the housing's centreline: diameter, spacing, and the nearer one's distance from its rear (wire) end. */
  readonly sb175HoleD: number;
  readonly sb175HoleSpacing: number;
  readonly sb175RearOffset: number;
  /**
   * ⚠ How far the web between its lobes stands in from its underside, where its bolts' nuts bear, and
   * from its top: from the thickness Anderson's drawing gives inside the housing's height.
   */
  readonly sb175WebInset: number;
  /** ⚠ Its bolts, M6 cap screws down through the top plate and through it into nuts under it: their length, under the head. */
  readonly sb175BoltLength: number;
  /**
   * How deep the top plate is counterbored for their heads, each on a washer, to the washer's seat:
   * the layers that bridge to its hole are past it. Deeper than flush, so a stock length reaches
   * through its nut; too deep, and it comes down onto the BMS.
   */
  readonly sb175CounterboreDepth: number;
  /** Its mating face, back from the box's end: negative stands its nose out past it. Its nose passes out through the BMS bay's end panel. */
  readonly sb175EdgeMargin: number;
  /** The gap round its nose in the notch the BMS bay's end panel is cut with for it. */
  readonly sb175PanelClearance: number;
  /** Its continuous current rating, in A: the pack's rating is the least of it, bmsCurrent and fuseCurrent. */
  readonly sb175Current: number;
  /** Its two cables: their outer diameter (1/0, the datasheet's largest insulation), and the tightest bend each is taken round, at its centreline. */
  readonly sb175CableD: number;
  readonly sb175CableBendR: number;
  /** The lug crimped on the other end of each of its cables: its hole's centre to the end of its barrel. */
  readonly sb175LugLen: number;
  /** ⚠ That lug's palm: its width and its thickness. */
  readonly sb175LugWidth: number;
  readonly sb175LugThickness: number;

  /**
   * The pack's main fuse, a Littelfuse MEGA (298 series, the M6 version), in its holder on the +
   * terminal: the rating marked on it, in A.
   */
  readonly fuseRating: number;
  /** What it carries continuously, in A, warm in the box: at 65 °C, from Littelfuse's derating. The pack's rating is the least of it, bmsCurrent and sb175Current. */
  readonly fuseCurrent: number;
  /** Its size, from Littelfuse's drawing: end to end, and its two holes' spacing and diameter. */
  readonly fuseLength: number;
  readonly fuseHoleSpacing: number;
  readonly fuseHoleD: number;
  /** Its tabs' width and thickness. */
  readonly fuseTabWidth: number;
  readonly fuseTabT: number;
  /** Its body's length, width and thickness, its tabs halfway up it. */
  readonly fuseBodyLength: number;
  readonly fuseBodyWidth: number;
  readonly fuseBodyT: number;
  /** The copper spacer under its near tab, on the terminal's pole and as wide: its height, lifting the fuse's body clear of the plastic round the pole. */
  readonly fuseSpacerT: number;
  /** The way it runs across the cell from the terminal: degrees off square across the box, towards the end plate, between it and the cell's vent. */
  readonly fuseAngle: number;
  /** The M6 bolt up through its far tab, its head in the holder: its length under the head. */
  readonly fuseBoltLength: number;
  /** The fuse holder: the gap round what it holds and what it stands beside, and the least it leaves the cell's vent. */
  readonly fuseClearance: number;
  readonly fuseVentGap: number;
  /** Its walls, its floor over the cell, and the double-sided tape it is bedded on. */
  readonly fuseWall: number;
  readonly fuseFloor: number;
  readonly fuseTapeT: number;
  /** Its lid's thickness, which is how deep it drops into the walls; and how far under the middle plate the lid's hood and peg stop, so the plate keeps it on. */
  readonly fuseLidT: number;
  readonly fuseLidGap: number;

  /**
   * ⚠ The BMS's Bluetooth adapter, held in a cup behind the BMS bay's end panel at the BMS's far
   * end, a cap screwed down onto it: a puck, across and thick. Daly lists it as 37 × 6.5.
   */
  readonly btDiameter: number;
  readonly btThickness: number;
  /** ⚠ The plug on the BMS's lead, in the adapter's rim: across, thick, and out from the rim to the end of its strain relief. */
  readonly btPlugWidth: number;
  readonly btPlugThickness: number;
  readonly btPlugLength: number;
  /** The fit round the adapter in its cup, to the crest of the cup's thread, and round its plug in the slot through the cup's wall, each side. */
  readonly btClearance: number;
  /** The cup's wall outside its thread's root, and the walls either side of the plug's slot. */
  readonly btWall: number;
  /** The window through the panel over the adapter's face, to press its button through; the adapter's face rests on the panel round it. */
  readonly btWindowD: number;
  /**
   * The thread the cap screws into the cup on: its pitch and its depth, its flanks at 45° so it
   * prints without supports, and its crest and root flat; and the clearance between the cap's
   * thread and the cup's, each side.
   */
  readonly btThreadPitch: number;
  readonly btThreadDepth: number;
  readonly btThreadClearance: number;
  /** The cap's thread's length, screwed down onto the adapter's back: a grip stands across its top to turn it by. */
  readonly btCapHeight: number;
  /** The adapter's centre along its panel, off the panel's middle towards the BMS's B- side. */
  readonly btOffset: number;

  /**
   * ⚠ The stack's busbars and the studs and nuts that hold them: their height over the cells'
   * terminals, for a cable crossing them to clear. At least cellStudHeight, and the busbars' loops.
   */
  readonly stackBusbarHeight: number;

  /**
   * ⚠ Each column's two cap bolts, under the head: one up from the bottom plate, one down from the
   * top plate, meeting in a hex joiner. Any pair will do whose tips miss each other and that
   * each thread a nut's thickness into the joiner, wherever it lands up the column.
   */
  readonly columnBoltLength: number;
  readonly bmsColumnBoltLength: number;
  /** ⚠ The hex joiner's length. */
  readonly joinerLength: number;
  /**
   * Joiners narrower than the column's hex channel is cut for (joinerAcrossFlats), each in a printed
   * cover that fills the channel round it, so it cannot turn as its bolts are done up.
   */
  readonly joinerCover: boolean;
  /** ⚠ A covered joiner's width across the flats. */
  readonly joinerCoveredAf: number;
  /** The cover's fit round its joiner, each side: pushed on by hand before it goes in the column. */
  readonly joinerCoverFit: number;
  /** The cover's fit in the column's hex channel, each side: the snuggest that still slides down it. */
  readonly joinerCoverClearance: number;
  /** The thickness of the cover's cap, over the joiner's top end: it keeps the cover from sliding down off the joiner. */
  readonly joinerCoverCap: number;

  /**
   * The hand grab in the middle of each of the BMS bay's side panels, to lift the battery by:
   * its pocket's opening, along the panel and up it, and how far in its ceiling runs. Its floor
   * rises from the opening at 45°, and past the ceiling a roof falls at 45° to meet it at a
   * ridge, so the panel prints on its outer face without supports and nothing bridges.
   */
  readonly grabLength: number;
  readonly grabHeight: number;
  readonly grabDepth: number;
  /** The top plate's underside down to the pocket's ceiling, which the fingers pull on. */
  readonly grabTop: number;
  /** The 45° chamfer along the ceiling's edge on the panel's outer face, where the fingers bear. */
  readonly grabEdge: number;
  /** The walls of the cup the panel stands off its inner face behind the pocket, and the ribs across its top. */
  readonly grabWall: number;
  /**
   * The ribs across the cup's top, up to the top plate's underside, short of it by
   * panelGrooveClearance as the panel's top edge is of its groove's floor: a lift bears on the
   * plate through them. One at each end of the cup, the rest evenly between.
   */
  readonly grabRibCount: number;

  /**
   * How deep the lettering is inlaid in the outer faces of the pack bay's end panel under the
   * SB175 (the rating plate) and the BMS bay's end panel round its nose: the first layers of each
   * panel, printed in a second colour. A whole number of layers.
   */
  readonly letteringDepth: number;
}

export const defaults: BatteryBoxParams = {
  ...packDefaults,
  postPackGap: 0.5,
  postNutGap: 1,
  postRodGap: 2,
  packMarginLow: 5.5,
  packMarginHigh: 5.5,
  packPocketDepth: 8,
  packPocketClearance: 0.5,
  packPocketPadT: 2,
  packPocketPadFoamT: 3,
  bmsWidth: 150,
  bmsBodyWidth: 100,
  bmsBodyLength: 219,
  bmsThickness: 32,
  bmsHoleSpacingW: 112,
  bmsHoleSpacingL: 183.5,
  bmsHoleEndOffset: 6,
  bmsBoltHoleD: 3.7,
  bmsBoltLength: 12,
  bmsNutPocketDepth: 3,
  bmsCableXOff: 67.5,
  bmsCableD: 12,
  bmsCableReach: 205,
  bmsCableReachBack: 103,
  bmsCableBendR: 34,
  bmsLugLen: 35,
  bmsCableSlack: 10,
  bmsBalanceSocketXOff: 32,
  bmsBayHeight: 66,
  bmsPowerHoleD: 22,
  bmsPowerHoleSetback: 23,
  bmsBalanceHoleD: 22,
  bmsBalanceHoleSetback: 15,
  bmsCurrent: 250,
  sb175BodyLen: 79.6,
  sb175BodyW: 55.6,
  sb175BodyH: 25.4,
  sb175NoseLen: 25.4,
  sb175NoseH: 21.4,
  sb175HoleD: 6.5,
  sb175HoleSpacing: 28.6,
  sb175RearOffset: 11.3,
  sb175WebInset: 3,
  sb175BoltLength: 40,
  sb175CounterboreDepth: 9,
  sb175EdgeMargin: 0,
  sb175PanelClearance: 0.5,
  sb175Current: 175,
  sb175CableD: 15.24,
  sb175CableBendR: 25,
  sb175LugLen: 40,
  sb175LugWidth: 21,
  sb175LugThickness: 3.5,
  fuseRating: 250,
  fuseCurrent: 175,
  fuseLength: 68.6,
  fuseHoleSpacing: 50.8,
  fuseHoleD: 6.6,
  fuseTabWidth: 16.3,
  fuseTabT: 1.02,
  fuseBodyLength: 29.2,
  fuseBodyWidth: 19,
  fuseBodyT: 9.9,
  fuseSpacerT: 5,
  fuseAngle: 24,
  fuseBoltLength: 16,
  fuseClearance: 0.4,
  fuseVentGap: 1.5,
  fuseWall: 2,
  fuseFloor: 0.8,
  fuseTapeT: 0.3,
  fuseLidT: 1.6,
  fuseLidGap: 1,
  btDiameter: 37.5,
  btThickness: 6.5,
  btPlugWidth: 11,
  btPlugThickness: 5.5,
  btPlugLength: 15,
  btClearance: 0.3,
  btWall: 1.8,
  btWindowD: 31,
  btThreadPitch: 3,
  btThreadDepth: 1.1,
  btThreadClearance: 0.35,
  btCapHeight: 4.5,
  btOffset: 0,
  stackBusbarHeight: 14,
  columnBoltLength: 160,
  bmsColumnBoltLength: 160,
  joinerLength: 20,
  joinerCover: false,
  joinerCoveredAf: 7,
  joinerCoverFit: 0.05,
  joinerCoverClearance: 0.1,
  joinerCoverCap: 1.2,
  grabLength: 115,
  grabHeight: 38,
  grabDepth: 18,
  grabTop: 12,
  grabEdge: 2,
  grabWall: 3,
  grabRibCount: 5,
  letteringDepth: 0.6,
};

/**
 * A part in place, coloured by kind in the previews: a printed `plate`, `post` or
 * `panel`, and the `lettering` inlaid in a panel; the pack's `cell`s, `separator`s, `rod`s, its
 * `aluminium` end plates and its rubber `pad`s; a bought-in `device` (the BMS, the SB175, the
 * fuse); a heavy `cable` on its route.
 */
export interface BatteryBoxPart {
  readonly name: string;
  readonly kind:
    | 'plate'
    | 'post'
    | 'panel'
    | 'lettering'
    | 'cell'
    | 'separator'
    | 'rod'
    | 'fastener'
    | 'busbar'
    | 'aluminium'
    | 'pad'
    | 'device'
    | 'cable';
  readonly shape: Shape3D;
}

/** A bill of materials row; a screw's carries its length under the head. */
export interface BatteryBoxBomRow extends BomRow {
  readonly length?: number;
}

/** A hole through a plate, in the plate's frame: its centre and diameter, and, for a slot along the box, its length end to end. */
export interface Hole {
  readonly at: Vec2;
  readonly d: number;
  readonly len?: number;
}

const rectsOverlap = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const rectInside = (a: Rect, b: Rect) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
/** How far a slot's ends' centres are from its centre: none for a round hole. */
const holeRun = (h: Hole) => Math.max(0, ((h.len ?? h.d) - h.d) / 2);
/** A hole's bounds, grown by `margin`. */
const holeRect = (h: Hole, margin = 0): Rect => {
  const r = h.d / 2 + margin;
  return [h.at[0] - r, h.at[1] - r - holeRun(h), h.at[0] + r, h.at[1] + r + holeRun(h)];
};
const holesApart = (a: Hole, b: Hole) =>
  Math.hypot(a.at[0] - b.at[0], Math.max(0, Math.abs(a.at[1] - b.at[1]) - holeRun(a) - holeRun(b))) > (a.d + b.d) / 2;
/** Whether a circle of radius `r` at `c` reaches into rect `q`. */
const circleMeetsRect = (c: Vec2, r: number, q: Rect) =>
  Math.hypot(Math.max(q[0] - c[0], 0, c[0] - q[2]), Math.max(q[1] - c[1], 0, c[1] - q[3])) < r;
/** Whether a hole, round or a slot, opens into rect `q`. */
const holeMeetsRect = (h: Hole, q: Rect) => circleMeetsRect(h.at, h.d / 2, [q[0], q[1] - holeRun(h), q[2], q[3] + holeRun(h)]);
const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
/** The SB175's bolts: their thread, and the washer under each one's head and under its nut. */
const SB175_BOLT_D = 6;
const SB175_WASHER = isoWasher(SB175_BOLT_D);
/** The BMS's bolts: their thread, and their nut. */
const BMS_BOLT_D = 3;
const BMS_NUT = isoNut(BMS_BOLT_D);
/** The room kept round them, which a cable and the fuse's lid must clear: as wide as the nut round its corners, down to this far under the pocket's ceiling for the bolt's tail; and the head over its bracket. */
const BMS_NUT_R = 3.2;
const BMS_NUT_DROP = 10;
const BMS_HEAD_R = 2.75;

/**
 * The battery box from its parameters: `overrides` over `defaults`, and
 * `frameOverrides` over `frameParams`. Every placement is checked first, throwing a
 * `DesignError`.
 */
export function design(overrides: Partial<BatteryBoxParams> = {}, frameOverrides: FrameParams = {}) {
  const g: BatteryBoxParams = { ...defaults, ...overrides };
  const pd = packDims(g, { depth: g.packPocketDepth, clearance: g.packPocketClearance, padT: g.packPocketPadT });

  // --- the box's size, from the pack ----------------------------------------------------------

  const chosen: FrameParams = { ...frameParams, ...frameOverrides };
  const base: FrameParams = {
    ...chosen,
    // A column bolt's head, and the bridging layers it seats on: flush.
    counterboreDepth:
      chosen.counterboreDepth ??
      isoScrew(chosen.boltDiameter ?? rigframeDefaults.boltDiameter).headHeight +
        (chosen.bridgeLayers ?? rigframeDefaults.bridgeLayers) * (chosen.bridgeLayerHeight ?? rigframeDefaults.bridgeLayerHeight),
  };
  const t = base.plateThickness ?? rigframeDefaults.plateThickness;
  const s = base.postSize ?? rigframeDefaults.postSize;
  check(g.packPocketDepth > 0 && g.packPocketDepth < t, 'packPocketDepth must be positive and less than plateThickness');
  check(g.packPocketClearance >= 0, 'packPocketClearance must be non-negative');
  check(g.packPocketPadT > 0, 'packPocketPadT must be positive');
  check(g.packPocketPadFoamT > g.packPocketPadT, 'packPocketPadFoamT must be more than packPocketPadT, or nothing squeezes the pads');
  check(g.postPackGap >= 0, 'postPackGap must be non-negative');
  check(g.packMarginLow >= 0 && g.packMarginHigh >= 0, 'packMarginLow and packMarginHigh must be non-negative');
  check(g.bmsBayHeight > 0, 'bmsBayHeight must be positive');
  /** The pack bay's clear height: the pack and its pads, less what seats in the two pockets. */
  const packBayHeight = pd.top + g.packPocketPadT - 2 * g.packPocketDepth;
  check(packBayHeight > 0, 'the pack pockets are deeper than the pack is tall');
  // The pack's own, once the pocket it stands in is.
  packChecks(g, pd);
  // The cables are routed over the busbars as stackBusbarHeight has them: the pack's own, their
  // loops and the studs up through them, must stand no taller.
  check(
    Math.max(g.cellStudHeight, g.stackBusbarLoopR + g.stackBusbarThickness) <= g.stackBusbarHeight,
    'the busbars, their loops or the studs through them stand taller over the terminals than stackBusbarHeight, which the cables are routed over (stackBusbarThickness, stackBusbarLoopR, cellStudHeight)',
  );

  const size = {
    // The pack's end plates clear every post's x-range, corner and mid-span alike, so the
    // posts need no room along the depth: it is the pack's length and its margins.
    boxWidth: pd.epWidth + 2 * (s + g.postPackGap),
    // The pack, its stack always made up to stackLenMax, as long whichever end plates it has.
    boxDepth: pd.packLen + g.packMarginLow + g.packMarginHigh,
    // One bay: the pack's. The BMS bay stands on it.
    boxHeight: packBayHeight + 2 * t,
  };
  const frame = rigframe({ ...base, ...size });
  // The BMS bay's posts are another frame's of the same layout, their feet not rebated: they stand
  // on the middle plate's top face.
  const bmsFrame = rigframe({ ...base, ...size, postRebate: frame.flags.rebateTip ? 'top' : 'none' });
  const bayFrames = [frame, bmsFrame] as const;
  const p = frame.params;
  const [W, D] = [p.boxWidth, p.boxDepth];

  /** The middle plate's underside, its top face (the BMS bay's floor), the top plate's underside. */
  const midZ = t + packBayHeight;
  const bmsFloorZ = midZ + t;
  const topZ = bmsFloorZ + g.bmsBayHeight;
  /** The whole box, outer face to outer face. */
  const boxHeight = topZ + t;
  const bayHeights = [packBayHeight, g.bmsBayHeight] as const;
  const bayZ = [0, midZ] as const;

  // --- the pack, and its pockets --------------------------------------------------------------

  /**
   * The pack's frame origin in the box: its first end plate's inner face, the stack's start, the
   * pack centred across the box and standing on the bottom pocket's floor.
   */
  const packAt: [number, number, number] = [(W - pd.epWidth) / 2, g.packMarginLow + pd.reach, t - g.packPocketDepth];
  // Each pocket holds each end plate in a slot of its own, with the clearance all round, and
  // between them is a channel for the cassettes: each end plate is held by the slot's end wall
  // and the step to the channel, each cassette by the channel's sides. The bottom plate's slots
  // take the end plates' feet, epThickness thick; the middle plate's their top bands, as thick
  // as the cap over an aluminium plate's makes them, its wall standing past the inner face too.
  // The pack is the same length whatever its cells or end plates, so the pockets are the same.
  const c = g.packPocketClearance;
  /** The end plates' inner faces along the box, and their side edges across it. */
  const [y0, y1] = [packAt[1], packAt[1] + g.stackLenMax];
  const [x0, x1] = [packAt[0], packAt[0] + pd.epWidth];
  const pocketPlan = (out: number, inside: number) => {
    const slots: [Rect, Rect] = [
      [x0 - c, y0 - out - c, x1 + c, y0 + inside + c],
      [x0 - c, y1 - inside - c, x1 + c, y1 + out + c],
    ];
    const channel: Rect = [x0 + pd.cassette.flange - c, slots[0][3], x1 - pd.cassette.flange + c, slots[1][1]];
    return { slots, channel };
  };
  const bottomPocket = pocketPlan(g.epThickness, 0);
  const middlePocket = pocketPlan(g.epThickness + g.epCapThickness, g.epCapThickness);
  /** The middle plate's pocket, the one the BMS's holes and the cables open into: its slots, its channel, its bounds (the larger pocket's), and the plate left either side of the channel inside them. */
  const { slots: slotRects, channel: channelRect } = middlePocket;
  const pocketRect: Rect = [slotRects[0][0], slotRects[0][1], slotRects[1][2], slotRects[1][3]];
  const shoulderRects: Rect[] = [
    [pocketRect[0], channelRect[1], channelRect[0], channelRect[3]],
    [channelRect[2], channelRect[1], pocketRect[2], channelRect[3]],
  ];
  /** Whether a rect lies wholly in the middle plate's pocket. */
  const inPocket = (r: Rect) => rectInside(r, pocketRect) && !shoulderRects.some((q) => rectsOverlap(q, r));
  const postRects: Rect[] = frame.placements.map((pl) => [
    pl.x - (s * pl.spanX) / 2,
    pl.y - (s * pl.spanY) / 2,
    pl.x + (s * pl.spanX) / 2,
    pl.y + (s * pl.spanY) / 2,
  ]);
  check(
    rectInside(pocketRect, [0, 0, W, D]) && !postRects.some((r) => rectsOverlap(r, pocketRect)),
    'the pack pocket reaches a post or the plate edge (raise postPackGap, packMarginLow or packMarginHigh)',
  );
  // The pack's ends, its printed end plates' ribs or its rods' tips, and its pocket clear of the panels.
  const packRect: Rect = [x0, y0 - pd.reach, x1, y1 + pd.reach];
  check(
    !frame.wallRects.some((r) => rectsOverlap(r, pocketRect) || rectsOverlap(r, packRect)),
    'the pack or its pocket reaches a panel groove (raise packMarginLow or packMarginHigh)',
  );
  // Each rod and its nut, washer and disc springs beside the posts, a corner of the nut turned to
  // them, the pack pushed against its pocket wall toward them.
  const rodToPost = g.postPackGap + pd.rodInset - g.packPocketClearance;
  check(
    rodToPost - Math.max(pd.rodNutR, g.rodWasherD / 2, g.rodDiscD / 2) >= g.postNutGap,
    "a rod's nut, washer or disc springs come within postNutGap of the posts (raise postPackGap or rodNutWall)",
  );
  check(rodToPost - g.rodDiameter / 2 >= g.postRodGap, 'a rod comes within postRodGap of the posts (raise postPackGap or rodNutWall)');
  // Rigframe checks this only for a stack of its own; the middle plate here is one too.
  check(
    2 * p.panelGrooveDepth < t,
    'panel grooves on both faces of the middle plate would meet through it (need 2 * panelGrooveDepth < plateThickness)',
  );

  // --- the hand grabs --------------------------------------------------------------------------

  /**
   * A bay's panels, in the box: each tongue sized from its groove and the bay's height, and its
   * lips from their recesses, as Rigframe sizes its own.
   */
  const bayPanels = (bay: 0 | 1): BayPanel[] => {
    const spec = { clearance: p.panelGrooveClearance, plateThickness: t, bayHeight: bayHeights[bay] + 2 * t };
    const lift = (b: PanelBox): PanelBox => ({ ...b, centre: [b.centre[0], b.centre[1], b.centre[2] + bayZ[bay]] });
    const tongues = panelBoxes(frame.wallRects, { ...spec, grooveWidth: p.panelGrooveWidth, grooveDepth: p.panelGrooveDepth }).map(lift);
    const lips = lipBoxes(frame.wallLipRects, frame.wallRects, spec).map(lift);
    // wallRects and wallLipRects run in step, two lips to a panel.
    return tongues.map((tongue, i) => ({ tongue, lips: lips.length > 0 ? lips.slice(2 * i, 2 * i + 2) : undefined }));
  };

  // One in the middle of each of the BMS bay's side panels (./grab.ts), so the four are alike.
  check(
    g.grabLength > 0 && g.grabHeight > 0 && g.grabWall > 0 && Number.isInteger(g.grabRibCount) && g.grabRibCount >= 2,
    'grabLength, grabHeight and grabWall must be positive, and grabRibCount a whole number, at least 2',
  );
  /** Whether a bay's panel carries a hand grab: the BMS bay's side panels. */
  const isGrabPanel = (bay: 0 | 1, bp: BayPanel) => bay === 1 && !bp.tongue.alongX;
  /** A side panel's inner face's direction across the box: toward its middle. */
  const inwardOf = (bp: BayPanel): 1 | -1 => (bp.tongue.centre[0] < W / 2 ? 1 : -1);
  const grab: GrabSpec = {
    len: g.grabLength,
    h: g.grabHeight,
    depth: g.grabDepth,
    ceiling: topZ - g.grabTop,
    edge: g.grabEdge,
    wall: g.grabWall,
    ribCount: g.grabRibCount,
    ribTop: topZ - p.panelGrooveClearance,
    // A panel's thickness: its groove's, less the clearance either side.
    panelT: p.panelGrooveWidth - 2 * p.panelGrooveClearance,
  };
  check(
    g.grabDepth > grab.panelT && g.grabDepth < g.grabHeight,
    "the hand grab's ceiling ends inside the panel, or its floor, risen at 45°, meets it before its roof (grabDepth must be more than the panel's thickness and less than grabHeight)",
  );
  check(g.grabEdge >= 0 && g.grabEdge <= g.grabWall && g.grabEdge < g.grabDepth, 'grabEdge must be non-negative, at most grabWall and less than grabDepth');
  check((g.grabRibCount - 2) * g.grabWall < g.grabLength, "the hand grab's ribs run into each other (grabRibCount, grabWall)");
  /** Each grab panel's outer face across the box, its inward direction, and its middle along the box. */
  const grabPanels = bayPanels(1)
    .filter((bp) => isGrabPanel(1, bp))
    .map((bp) => {
      const inward = inwardOf(bp);
      const [x, y] = bp.tongue.centre;
      return { outer: x - (inward * bp.tongue.size[0]) / 2, inward, y };
    });
  /** Each grab's plan, from its panel's outer face `depth` in, along its cup's length. */
  const grabPlans = (depth: number): Rect[] =>
    grabPanels.map(({ outer, inward, y }) => {
      const back = outer + inward * depth;
      const half = g.grabLength / 2 + g.grabWall;
      return [Math.min(outer, back), y - half, Math.max(outer, back), y + half];
    });
  /** Each grab's plan, to its cup's ridge. */
  const grabRects = grabPlans(grabBack(grab));
  check(!grabRects.some((r) => postRects.some((q) => rectsOverlap(q, r))), 'a hand grab runs into a post (grabLength, grabWall)');
  check(
    grab.ribTop - grab.ceiling > g.grabWall,
    "the hand grab's cup comes up to the top plate, leaving no room for its ribs (grabTop, grabWall)",
  );
  check(grabBottom(grab) > bmsFloorZ, 'the hand grab runs down into the middle plate (grabTop, grabHeight)');

  // --- the BMS bay ----------------------------------------------------------------------------

  const bms: BmsSpec = {
    len: g.bmsBodyLength,
    bodyW: g.bmsBodyWidth,
    w: g.bmsWidth,
    h: g.bmsThickness,
    holeSpacingW: g.bmsHoleSpacingW,
    holeSpacingL: g.bmsHoleSpacingL,
    holeEndOffset: g.bmsHoleEndOffset,
    holeD: g.bmsBoltHoleD,
    cableXOff: g.bmsCableXOff,
    cableD: g.bmsCableD,
    reach: g.bmsCableReach,
    reachBack: g.bmsCableReachBack,
    balanceSocketXOff: g.bmsBalanceSocketXOff,
  };
  bmsChecks(bms);
  // The BMS lies flat on the middle plate, its long axis along the box, centred both ways, its
  // connector end towards y = 0: its P- then on the SB175's - side, at +x. Its body does not fit
  // across between the mid-span posts.
  const centreX = W / 2;
  const bmsAt: Vec2 = [centreX - g.bmsWidth / 2, (D - g.bmsBodyLength) / 2];
  const bmsRect: Rect = [bmsAt[0], bmsAt[1], bmsAt[0] + g.bmsWidth, bmsAt[1] + g.bmsBodyLength];
  check(g.bmsThickness <= g.bmsBayHeight, 'the BMS is thicker than its bay is tall (raise bmsBayHeight)');
  check(
    !postRects.some((r) => rectsOverlap(r, bmsRect)) && g.bmsWidth <= W - 2 * s,
    'the BMS runs into the posts across the box (it does not fit; check bmsWidth)',
  );
  check(
    g.bmsPowerHoleD > Math.max(g.bmsCableD, g.sb175CableD),
    "the BMS's power holes are narrower than its B- or the SB175's + (bmsPowerHoleD)",
  );
  /** What the BMS stands on or over the plate with, in plan: no hole may open under it. */
  const bmsFoot: Rect[] = bmsFootprint(bms).map((q) => [centreX + q[0], bmsAt[1] + q[1], centreX + q[2], bmsAt[1] + q[3]]);
  const bmsBoltHoles: Hole[] = [-1, 1].flatMap((side) =>
    bmsHoleYs(bms).map((y): Hole => ({ at: [centreX + (side * g.bmsHoleSpacingW) / 2, bmsAt[1] + y], d: g.bmsBoltHoleD })),
  );
  /** The hex pocket under each for its nut: across its flats, and as a hole round its corners. */
  const bmsNutPocketAf = BMS_NUT.acrossFlats + p.boltClearance;
  const bmsNutPockets: Hole[] = bmsBoltHoles.map((h) => ({ at: h.at, d: (2 * bmsNutPocketAf) / Math.sqrt(3) }));
  // Each opens into the pack pocket's channel, over the cells' terminal band, clear of the pocket's walls.
  check(
    bmsNutPockets.every((h) => inPocket(holeRect(h))),
    "the BMS's mounting holes fall outside the pack pocket (they must open into the pack bay)",
  );
  check(
    g.bmsBoltHoleD >= BMS_BOLT_D && g.bmsBoltHoleD < BMS_NUT.acrossFlats,
    `the BMS's mounting holes do not pass an M${BMS_BOLT_D} bolt, or pass its nut too (bmsBoltHoleD)`,
  );
  /** What the pack pocket leaves of the middle plate, the BMS on top of it. */
  const overPocket = t - g.packPocketDepth;
  check(
    g.bmsNutPocketDepth >= BMS_NUT.thickness && g.bmsNutPocketDepth < overPocket,
    "the BMS's bolts' nuts stand out of their pockets in the middle plate, or the pockets go through it (bmsNutPocketDepth)",
  );
  /**
   * Each of its bolts under the head, at least and at most: its bracket and what the nut's pocket
   * leaves of the plate, then the nut and two threads past it; and no further into the pack bay
   * than the room kept for it.
   */
  const bmsBoltLen: [number, number] = [
    BRACKET_T + overPocket - g.bmsNutPocketDepth + BMS_NUT.thickness + 2 * isoScrew(BMS_BOLT_D).pitch,
    BRACKET_T + overPocket + BMS_NUT_DROP,
  ];
  check(g.bmsBoltLength >= bmsBoltLen[0], "the BMS's bolts stop short of two threads past their nuts (bmsBoltLength, bmsNutPocketDepth)");
  check(g.bmsBoltLength <= bmsBoltLen[1], "the BMS's bolts reach too far into the pack bay (bmsBoltLength)");

  // --- the SB175 under the top plate ----------------------------------------------------------

  // Hung upright from the top plate's underside in the BMS bay, centred across the box, its
  // mating face towards y = 0, `sb175EdgeMargin` back from the box's end. Its nose passes out
  // through a notch in the BMS bay's end panel; behind the panel its housing reaches back over
  // the BMS's connector end. Its bolts come down through the top plate, their heads in counterbores
  // in it, and right through the housing into nuts under it: it is bolted to the top plate before
  // the plate goes on, and comes off with it.
  const sb175: Sb175Spec = {
    len: g.sb175BodyLen,
    w: g.sb175BodyW,
    h: g.sb175BodyH,
    noseLen: g.sb175NoseLen,
    noseH: g.sb175NoseH,
    holeD: g.sb175HoleD,
    holeSpacing: g.sb175HoleSpacing,
    rearOffset: g.sb175RearOffset,
    webInset: g.sb175WebInset,
  };
  sb175Checks(sb175);
  /** Its mating face's place along the box. */
  const sb175Y = g.sb175EdgeMargin;
  const sb175Rect: Rect = [centreX - g.sb175BodyW / 2, sb175Y, centreX + g.sb175BodyW / 2, sb175Y + g.sb175BodyLen];
  /** The housing behind its nose, its full height. */
  const sb175BodyRect: Rect = [sb175Rect[0], sb175Y + g.sb175NoseLen, sb175Rect[2], sb175Rect[3]];
  const sb175Holes: Hole[] = sb175HoleYs(sb175).map((y) => ({ at: [centreX, sb175Y + y], d: g.sb175HoleD }));
  /** The counterbore over each in the top plate, its bolt's washer and head in it. */
  const sb175Counterbores: Hole[] = sb175Holes.map((h) => ({ at: h.at, d: SB175_WASHER.d + p.counterboreClearance }));
  /** The groove the BMS bay's end panel stands in at the end the SB175 faces. */
  const sb175Wall = frame.wallRects.find((q) => q[2] - q[0] >= q[3] - q[1] && q[1] < D / 2);
  if (sb175Wall === undefined) throw new DesignError("the box has no end panel for the SB175's nose to pass through");
  /** Every column's counterbore in the top plate, and its post below. */
  const columnKeepOut = (h: Hole) =>
    frame.fastenerCenters.some(([x, y]) => Math.hypot(x - h.at[0], y - h.at[1]) < (p.counterboreDiameter + h.d) / 2) ||
    postRects.some((r) => circleMeetsRect(h.at, h.d / 2, r));
  check(
    !postRects.some((q) => rectsOverlap(q, sb175Rect)) &&
      !frame.wallRects.some((q) => q !== sb175Wall && rectsOverlap(q, sb175Rect)) &&
      !sb175Counterbores.some(columnKeepOut),
    'the SB175 runs into a post, a side panel or a column (sb175BodyW, sb175EdgeMargin)',
  );
  // Its nose out past the panel's groove, and the housing behind it.
  check(
    sb175Y < sb175Wall[1] && sb175BodyRect[1] >= sb175Wall[3],
    "the SB175's nose does not pass out through the BMS bay's end panel, or its housing runs into the panel (sb175EdgeMargin, sb175NoseLen)",
  );
  check(
    g.sb175PanelClearance >= 0 && g.sb175NoseH + g.sb175PanelClearance < g.bmsBayHeight,
    "the notch for the SB175's nose cuts the BMS bay's end panel through (sb175PanelClearance must be non-negative and less than what the nose leaves of the bay)",
  );
  // Its housing clears the middle plate, and the BMS's top wherever it is over it.
  check(
    g.sb175BodyH < g.bmsBayHeight && (!rectsOverlap(sb175BodyRect, bmsRect) || g.bmsBayHeight - g.sb175BodyH >= g.bmsThickness),
    "the SB175's housing comes down onto the BMS (raise bmsBayHeight, or bring the SB175 forward with sb175EdgeMargin)",
  );
  /** How much deeper each counterbore in the outer plates is than its seat: the layers that bridge to its hole. */
  const bridging = p.bridgeLayers * p.bridgeLayerHeight;
  check(
    g.sb175CounterboreDepth >= SB175_WASHER.t + isoScrew(SB175_BOLT_D).headHeight && g.sb175CounterboreDepth + bridging < t,
    "the SB175's bolts' heads stand out of the top plate, or their counterbores go through it (sb175CounterboreDepth)",
  );
  /** How far into the top plate each of its bolts' heads seats, on its washer. */
  const sb175HeadSeat = g.sb175CounterboreDepth - SB175_WASHER.t;
  /**
   * Each of its bolts under the head, at least and at most: what the counterbore leaves of the top
   * plate, then down through the housing, the washer and the nut under its web and two threads past
   * them; and short of the BMS, or of the middle plate if the housing is not over it.
   */
  const sb175BoltLen: [number, number] = [
    t - sb175HeadSeat + sb175NutSeat(sb175) + SB175_WASHER.t + isoNut(SB175_BOLT_D).thickness + 2 * isoScrew(SB175_BOLT_D).pitch,
    t - sb175HeadSeat + g.bmsBayHeight - (rectsOverlap(sb175BodyRect, bmsRect) ? g.bmsThickness : 0),
  ];
  check(
    g.sb175BoltLength >= sb175BoltLen[0],
    "the SB175's bolts stop short of two threads past their nuts under the housing (sb175BoltLength, sb175CounterboreDepth, sb175WebInset)",
  );
  check(
    g.sb175BoltLength <= sb175BoltLen[1],
    "the SB175's bolts come down onto the BMS (sb175BoltLength, sb175CounterboreDepth, bmsBayHeight)",
  );

  // --- the lettering, on the end panels at the SB175's end (./lettering.ts) --------------------

  // The pack's ratings, from its cells and what it is wired through.
  check(
    [g.cellVoltage, g.cellCapacityAh, g.cellChargeVoltage, g.cellCutoffVoltage, g.bmsCurrent, g.sb175Current, g.fuseCurrent].every((v) => v > 0) &&
      g.fuseRating >= g.fuseCurrent &&
      g.cellCutoffVoltage < g.cellVoltage &&
      g.cellVoltage < g.cellChargeVoltage,
    'the ratings must be positive, a cell cut off below its nominal voltage and charged above it, and the fuse to carry no more than it is marked (cellCutoffVoltage, cellVoltage, cellChargeVoltage, fuseCurrent, fuseRating)',
  );
  const voltage = g.stackCellCount * g.cellVoltage;
  const ratings: Ratings = {
    cells: g.stackCellCount,
    cellModel: 'EVE LF280K',
    voltage,
    capacity: g.cellCapacityAh,
    energy: voltage * g.cellCapacityAh,
    charge: g.stackCellCount * g.cellChargeVoltage,
    cutoff: g.stackCellCount * g.cellCutoffVoltage,
    current: Math.min(g.bmsCurrent, g.sb175Current, g.fuseCurrent),
    chargeTempMin: g.cellChargeTempMin,
  };
  // Inlaid in each panel's outer face, the panel's first layers; it leaves at least half the panel behind it.
  const panelThickness = p.panelGrooveWidth - 2 * p.panelGrooveClearance;
  check(
    g.letteringDepth > 0 && g.letteringDepth <= panelThickness / 2,
    `letteringDepth must be positive and at most half the panels' thickness (${mm(panelThickness)})`,
  );
  /** Each lettered panel's visible window: between its posts, and its bay's plates. */
  const windowW = W - 2 * s;
  /** The SB175 panel's notch and nose, up its face from the middle of its window; its + contact's side, as read from outside. */
  const bmsBayMid = bmsFloorZ + g.bmsBayHeight / 2;
  const notchHalf = g.sb175BodyW / 2 + g.sb175PanelClearance;
  const notchBottom = topZ - g.sb175NoseH - g.sb175PanelClearance - bmsBayMid;
  const noseV = topZ - g.sb175NoseH / 2 - bmsBayMid;
  const plusSide = Math.sign(sb175LobeX(sb175, -1)) as -1 | 1;
  const plans = {
    rating: ratingPlate(ratings, windowW, packBayHeight),
    sb175: sb175Marks(ratings, windowW, g.bmsBayHeight, notchHalf, notchBottom, noseV, plusSide),
  } as const;
  type Lettered = keyof typeof plans;
  const letteringNames: Record<Lettered, string> = { rating: 'rating plate', sb175: "SB175's marks" };

  // --- the Bluetooth adapter, in the BMS bay's far end panel ----------------------------------

  // Held in a cup standing into the bay behind the panel, a cap screwed down into the cup onto
  // it, its button under a window through the panel (./bluetooth.ts). Its lead leaves the BMS's
  // B- side near the far end, so its plug's slot runs that way, to -x, open at its end for the lead.
  const bt: BtSpec = {
    d: g.btDiameter,
    t: g.btThickness,
    plugW: g.btPlugWidth,
    plugT: g.btPlugThickness,
    plugLen: g.btPlugLength,
    c: g.btClearance,
    windowD: g.btWindowD,
    wall: g.btWall,
    pitch: g.btThreadPitch,
    depth: g.btThreadDepth,
    threadC: g.btThreadClearance,
    capH: g.btCapHeight,
    panelT: p.panelGrooveWidth - 2 * p.panelGrooveClearance,
  };
  btChecks(bt);
  const btLay = btLayout(bt);
  /** Whether a bay's panel is the one that holds the adapter: the BMS bay's end panel at the far end. */
  const isBtPanel = (bay: 0 | 1, bp: BayPanel) => bay === 1 && bp.tongue.alongX && bp.tongue.centre[1] > D / 2;
  const btPanel = bayPanels(1).find((bp) => isBtPanel(1, bp));
  if (btPanel === undefined) throw new DesignError("the box has no end panel at the BMS's far end for the Bluetooth adapter");
  /** The holder's origin in the box: the adapter's centre, on its panel's outer face, halfway up the bay. */
  const btAt: [number, number, number] = [
    centreX - g.btOffset,
    btPanel.tongue.centre[1] + btPanel.tongue.size[1] / 2,
    bmsFloorZ + g.bmsBayHeight / 2,
  ];
  /** The cup in plan, beyond the panel's inner face, its cap's grip with it, and its bottom and top: the holder's frame turned, its slot to -x. */
  const btCupRect: Rect = [btAt[0] - btLay.outline[2], btAt[1] - btLay.reach, btAt[0] - btLay.outline[0], btAt[1] - bt.panelT];
  const btCupZ = [btAt[2] - btLay.outline[3], btAt[2] - btLay.outline[1]] as const;
  check(
    btCupZ[0] > bmsFloorZ && btCupZ[1] < topZ,
    "the Bluetooth adapter's cup is taller than the BMS bay (btDiameter, btClearance, btThreadDepth, btWall, bmsBayHeight)",
  );
  const [panelX0, panelX1] = [btPanel.tongue.centre[0] - btPanel.tongue.size[0] / 2, btPanel.tongue.centre[0] + btPanel.tongue.size[0] / 2];
  check(
    btCupRect[0] > panelX0 &&
      btCupRect[2] < panelX1 &&
      ![...postRects, ...frame.wallLipRects].some((q) => rectsOverlap(q, btCupRect)),
    "the Bluetooth adapter's cup runs into a post or a lip, or off its panel (btOffset)",
  );
  check(!rectsOverlap(btCupRect, bmsRect), "the Bluetooth adapter's cup or its cap runs into the BMS (btThickness, btCapHeight)");
  // The hand grabs' cups reach past the posts at their ridges, into the bay: clear of the BMS, the
  // SB175 and the Bluetooth adapter's cup, each of which stands across the cups' heights. The
  // cables are routed round them.
  check(
    !grabRects.some((r) => [bmsRect, sb175Rect, btCupRect].some((q) => rectsOverlap(q, r))),
    "a hand grab's cup runs into the BMS, the SB175 or the Bluetooth adapter's cup (grabLength, grabDepth, grabHeight, grabWall)",
  );

  // --- the heavy cables, and the BMS's cable holes ---------------------------------------------

  // The B+ hole past the BMS's connector end, where the SB175's + comes down to the pack's
  // positive: out of the housing's rear onto the BMS's top, turned back across it to the B- side,
  // a bend each way, and over that end. The balance hole past the far end, in line with the
  // balance socket. The B-'s slot beside the case is where its route takes it through the plate
  // (./wiring.ts).
  const bPlusHole: Hole = {
    at: [centreX + sb175LobeX(sb175, -1) - 2 * g.sb175CableBendR, bmsAt[1] - g.bmsPowerHoleSetback],
    d: g.bmsPowerHoleD,
  };
  const bmsBalanceHole: Hole = {
    at: [centreX - g.bmsBalanceSocketXOff, bmsRect[3] + g.bmsBalanceHoleSetback],
    d: g.bmsBalanceHoleD,
  };
  // Each opens into the pocket's channel, so its cable drops onto the terminal band; and no hole
  // in the middle plate opens onto an end plate, under the BMS or into another.
  check(
    [bPlusHole, bmsBalanceHole].every((h) => inPocket(holeRect(h))),
    'a BMS cable hole falls outside the pack pocket (bmsPowerHoleSetback, bmsBalanceHoleSetback)',
  );
  check(
    [...bmsNutPockets, bPlusHole, bmsBalanceHole].every((h) => !slotRects.some((q) => holeMeetsRect(h, q))),
    "a hole in the middle plate opens onto an end plate (reduce bmsPowerHoleSetback or bmsBalanceHoleSetback, or check the BMS's mounting pattern)",
  );
  check(
    [bPlusHole, bmsBalanceHole].every((h) => !bmsFoot.some((q) => holeMeetsRect(h, q))),
    'a BMS cable hole opens under the BMS (raise bmsPowerHoleSetback or bmsBalanceHoleSetback)',
  );

  // The cells' centres along the box, and their terminals across it, the B- side first.
  const cellY = stackLayout(g).cells.map((y) => packAt[1] + y + g.cellThickness / 2);
  const cellX = packAt[0] + pd.epMargin;
  const terminalX = (side: -1 | 1) => cellX + g.cellWidth / 2 + (side * g.cellTabDistance) / 2;
  const last = stackLayout(g).cells[g.stackCellCount - 1]!;
  /** What the cables must clear in the box besides the BMS and the pack: the end plates, the posts, the panels and their hand grabs. */
  const upTo = (q: Rect, z0: number, z1: number, name: string): Obstacle => ({ name, block: [[q[0], q[1], z0], [q[2], q[3], z1]] });
  const cs = pd.cassette;
  /** The cassettes along the box, first to last. */
  const cassetteYs = [y0 + stackLayout(g).cells[0]! + g.cassetteEnd, y0 + last + g.cassetteEnd + cs.len];
  /** The middle plate's underside over the pack, its pocket's ceiling: the pads' tops. */
  const padTop = packAt[2] + pd.top + g.packPocketPadT;

  // --- the fuse, on the pack's positive ---------------------------------------------------------

  const fuse: FuseSpec = {
    len: g.fuseLength,
    holeSpacing: g.fuseHoleSpacing,
    holeD: g.fuseHoleD,
    tabW: g.fuseTabWidth,
    tabT: g.fuseTabT,
    bodyLen: g.fuseBodyLength,
    bodyW: g.fuseBodyWidth,
    bodyT: g.fuseBodyT,
    angle: g.fuseAngle,
    spacerT: g.fuseSpacerT,
    boltLen: g.fuseBoltLength,
    lugW: g.sb175LugWidth,
    lugT: g.sb175LugThickness,
    c: g.fuseClearance,
    wall: g.fuseWall,
    floor: g.fuseFloor,
    tapeT: g.fuseTapeT,
    ventGap: g.fuseVentGap,
    lidT: g.fuseLidT,
    lidGap: g.fuseLidGap,
  };
  /** The cells' terminals' tops, and where the pack's positive is: the fuse's frame's origin (./fuse.ts). */
  const terminalTop = packAt[2] + pd.cellTop;
  const terminalXs: [number, number] = [terminalX(-1), terminalX(1)];
  const fuseAt: Point = packEnds(g.stackCellCount, terminalXs, cellY, terminalTop).positive.at;
  const fuseRoom: FuseRoom = {
    terminalD: g.cellTerminalD,
    terminalLen: g.cellTerminalLen,
    poleD: g.cellPoleD,
    studD: g.cellStudD,
    studH: g.cellStudHeight,
    terminalH: g.cellHeightTotal - g.cellHeightBody,
    vent: { at: [cellX + g.cellWidth / 2 - fuseAt[0], 0], w: g.cellVentW, len: g.cellVentLen },
    // Beside the block over the cell's shoulder; and past an aluminium end plate's cap, whichever end plates it has.
    blockX: x1 - cs.lip - fuseAt[0],
    endY: y0 + g.epCapThickness - fuseAt[1],
    ceiling: midZ + g.packPocketDepth - fuseAt[2],
    nuts: bmsBoltHoles.map((h): Vec2 => [h.at[0] - fuseAt[0], h.at[1] - fuseAt[1]]),
    nutR: BMS_NUT_R,
    nutDrop: BMS_NUT_DROP,
    rise: g.packPocketClearance,
  };
  fuseChecks(fuse, fuseRoom);
  const fuseLay = fuseLayout(fuse, fuseRoom);
  const fromFuse = (x: number, y: number, z: number): Point => [fuseAt[0] + x, fuseAt[1] + y, fuseAt[2] + z];

  // --- the heavy cables' routes -----------------------------------------------------------------

  /** Where each of the SB175's cables comes out of its housing's rear, + then -. */
  const sbEntry = (side: -1 | 1): Point => [centreX + sb175LobeX(sb175, side), sb175Rect[3], topZ - g.sb175BodyH / 2];
  const wired = wiring({
    bms,
    bmsAt: [centreX, bmsAt[1], bmsFloorZ],
    leadBendR: g.bmsCableBendR,
    leadLug: g.bmsLugLen,
    leadSlack: g.bmsCableSlack,
    sbD: g.sb175CableD,
    sbBendR: g.sb175CableBendR,
    sbLug: g.sb175LugLen,
    sbLugW: g.sb175LugWidth,
    sbLugT: g.sb175LugThickness,
    sbEntries: [sbEntry(-1), sbEntry(1)],
    sbHousing: [
      [sb175Rect[0], sb175Rect[1], topZ - g.sb175BodyH],
      [sb175Rect[2], sb175Rect[3], topZ],
    ],
    topFace: boxHeight,
    topZ,
    midTop: bmsFloorZ,
    midZ,
    ceiling: midZ + g.packPocketDepth,
    pocket: (x, y) => [...slotRects, channelRect].some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]),
    bPlusHole,
    midHoles: [bmsBalanceHole],
    cellYs: cellY,
    terminalXs,
    terminalR: g.cellTerminalD / 2,
    terminalTop,
    cells: [
      [cellX, packAt[1] + stackLayout(g).cells[0]!, packAt[2] + pd.cellZ],
      [cellX + g.cellWidth, packAt[1] + last + g.cellThickness, packAt[2] + pd.cellZ + g.cellHeightBody],
    ],
    stackBusbarHeight: g.stackBusbarHeight,
    lugHole: clearHole(g.cellStudD),
    fuseLug: fromFuse(fuseLay.bolt[0], fuseLay.bolt[1], fuseLay.lugZ),
    fuseHolder: [fromFuse(fuseLay.bounds[0], fuseLay.bounds[1], fuseLay.z0), fromFuse(fuseLay.bounds[2], fuseLay.bounds[3], fuseLay.top)],
    blocks: [
      // Each end plate, its ribs and rods' hardware standing off its outer face, an aluminium
      // one's cap past its inner face, up to its pad.
      ...[
        [y0 - pd.reach, y0 + g.epCapThickness],
        [y1 - g.epCapThickness, y1 + pd.reach],
      ].map(([a, b]) => upTo([x0, a!, x1, b!], packAt[2], padTop, 'an end plate')),
      ...postRects.map((q) => upTo(q, 0, boxHeight, 'a post')),
      ...frame.wallRects.map((q) => upTo(q, 0, boxHeight, 'a wall panel')),
      ...grabRects.map((q) => upTo(q, grabBottom(grab), topZ, 'a hand grab')),
      upTo(btCupRect, btCupZ[0], btCupZ[1], "the Bluetooth adapter's cup"),
      // The cassettes each side: beside the cells, and over their shoulders up to their pads.
      ...[1, -1].flatMap((side) => {
        const X = (u: number) => (side > 0 ? x0 + u : x1 - u);
        const along = (u0: number, u1: number): Rect => [Math.min(X(u0), X(u1)), cassetteYs[0]!, Math.max(X(u0), X(u1)), cassetteYs[1]!];
        return [
          upTo(along(cs.flange, cs.inner), packAt[2], padTop, 'a cassette'),
          upTo(along(cs.inner, cs.lip), packAt[2] + cs.lipZ, padTop, 'a cassette'),
        ];
      }),
    ],
    bolts: bmsBoltHoles.map((h) => h.at),
    nutR: BMS_NUT_R,
    nutDrop: BMS_NUT_DROP,
    headR: BMS_HEAD_R,
  });
  /** The B-'s slot, beside the case where its route crosses the plate. */
  const bMinusSlot: Hole = wired.bMinusSlot;
  check(
    inPocket(holeRect(bMinusSlot)) &&
      !slotRects.some((q) => holeMeetsRect(bMinusSlot, q)) &&
      !bmsFoot.some((q) => holeMeetsRect(bMinusSlot, q)),
    "the BMS's B- crosses the middle plate outside the pack pocket, over an end plate or under the BMS (bmsCableReachBack, bmsCableBendR)",
  );
  const bmsCableHoles: Hole[] = [bPlusHole, bMinusSlot, bmsBalanceHole];
  check(
    bmsCableHoles.every((h, i) => [...bmsNutPockets, ...bmsCableHoles.slice(i + 1)].every((o) => holesApart(h, o))),
    'two holes in the middle plate run into each other (move the BMS cable holes)',
  );

  // --- the column hardware --------------------------------------------------------------------

  /** How far into its plate each column bolt's head seats: where the counterbore's full width stops, on its bridging layers. */
  const headSeat = p.counterboreDepth - bridging;
  /** The column, head seat to head seat: what the two bolts share. */
  const columnRun = boxHeight - 2 * headSeat;
  /** The least each bolt threads into the joiner: a nut's thickness, as strong as the bolt. */
  const joinerThread = isoNut(p.boltDiameter).thickness;
  /** The bolts' tips: the bottom plate's bolt's, the top plate's. */
  const boltTips = [headSeat + g.columnBoltLength, boxHeight - headSeat - g.bmsColumnBoltLength] as const;
  const L = g.joinerLength;
  /** The printed cover over a joiner narrower than the channel, and what its cap adds over the joiner's top end. */
  const coverSpec: CoverSpec = {
    channelAf: frame.dims.joinerHexAf,
    joinerAf: g.joinerCoveredAf,
    clearance: g.joinerCoverClearance,
    fit: g.joinerCoverFit,
    len: L,
    cap: g.joinerCoverCap,
    holeD: frame.dims.boltHoleD,
  };
  if (g.joinerCover) coverChecks(coverSpec);
  const [joinerAf, joinerCap] = g.joinerCover ? [g.joinerCoveredAf, g.joinerCoverCap] : [p.joinerAcrossFlats, 0];
  check(L > 0 && L + joinerCap <= topZ - t, 'joinerLength must be positive and fit in the column, bottom plate to top plate');
  check(
    boltTips[0] <= boltTips[1],
    'the column bolts run into each other: together they are longer than the column between their heads (columnBoltLength, bmsColumnBoltLength)',
  );
  check(
    boltTips[0] >= t + joinerThread && boltTips[1] <= topZ - joinerCap - joinerThread,
    "a column bolt stops short of a nut's thickness past its plate, where the joiner could take it (columnBoltLength, bmsColumnBoltLength)",
  );
  check(
    boltTips[1] - boltTips[0] <= L - 2 * joinerThread,
    "the column bolts are too short to meet in the joiner, each a nut's thickness into it (columnBoltLength, bmsColumnBoltLength, joinerLength)",
  );
  /** The joiner's foot: centred between the bolts' tips, or as near as the column's hex channel, bottom plate to top plate, lets it. */
  const joinerZ = Math.min(Math.max((boltTips[0] + boltTips[1] - L) / 2, t), topZ - joinerCap - L);
  /** Each column's axis, and the turn of its posts' hex cut: a corner post's, turned to face its corner, as Rigframe turns it. */
  const columns = frame.fastenerCenters.map(([x, y]) => {
    const pl = frame.placements.find((q) => Math.abs(q.x - x) <= (s * q.spanX) / 2 && Math.abs(q.y - y) <= (s * q.spanY) / 2)!;
    return { x, y, turn: pl.kind === 'edge' ? 0 : cornerAngle(pl.x, pl.y, W, D) };
  });

  // ---------------------------------------------------------------------------------------------

  const cache = new Map<string, unknown>();
  function cached<T>(key: string, build: () => T): T {
    if (!cache.has(key)) cache.set(key, build());
    return cache.get(key) as T;
  }
  const at = (shape: Shape3D, [x, y, z]: readonly [number, number, number]) => translate(shape, [x, y, z]);
  /** A hole through a plate, z = 0..t: a slot is its two round ends and the run between them. */
  const drill = (h: Hole): Shape3D[] => {
    const run = holeRun(h);
    const end = (dy: number) => cylinder(h.d / 2, t + 2 * EPS, { at: [h.at[0], h.at[1] + dy, -EPS] });
    if (run === 0) return [end(0)];
    return [end(-run), end(run), boxBetween(h.at[0] - h.d / 2, h.at[1] - run, -EPS, h.at[0] + h.d / 2, h.at[1] + run, t + EPS)];
  };
  /** A pack pocket's negative, `z0` up by its depth: its outline round both slots and the channel. */
  const pocket = ({ slots: [s0, s1], channel: channelRect }: typeof bottomPocket, z0: number) => {
    const outline = Outline.polygon([
      [s0[0], s0[1]],
      [s0[2], s0[1]],
      [s0[2], s0[3]],
      [channelRect[2], s0[3]],
      [channelRect[2], s1[1]],
      [s1[2], s1[1]],
      [s1[2], s1[3]],
      [s1[0], s1[3]],
      [s1[0], s1[1]],
      [channelRect[0], s1[1]],
      [channelRect[0], s0[3]],
      [s0[0], s0[3]],
    ]);
    return prism(outline.drawing(), z0, g.packPocketDepth + EPS);
  };

  // --- the parts ------------------------------------------------------------------------------

  /**
   * The pack's own parts (./pack.ts): the printed end plate as it prints, the aluminium one as it
   * is cut, and the cap over it, in its frame; a cassette in the pack's frame.
   */
  const theEndPlate = () => cached('end-plate', () => endPlate(g, pd));
  const theAluminiumEndPlate = () => cached('aluminium-end-plate', () => aluminiumEndPlate(g, pd));
  const theCap = () => cached('end-plate-cap', () => endPlateCap(g, pd));
  const theCassette = () => cached('cassette', () => cassette(g, pd));

  /** A plate turned over side to side, as it prints. */
  const turnedOver = (plate: ValidSolid): ValidSolid => translate(rotate(plate, 180, { axis: [0, 1, 0] }), [W, 0, t]);

  /** The bottom plate: the stock plate (round counterbores underneath, their roofs bridged, and the posts' rebates on top), and the pack pocket in its top face. */
  const bottomPlate = (): ValidSolid => cached('bottom-plate', () => cutTools(frame.plate('bottom'), [pocket(bottomPocket, t - g.packPocketDepth)]));

  /**
   * The middle plate, as it sits in the box: the frame's middle plate (grooved both faces, the
   * posts' rebates in its underside only: its top face prints on the bed), its column holes cut
   * hex for the joiners to pass, the pack pocket in its underside, the BMS's mounting holes, a hex
   * pocket under each for its nut, and its cable holes.
   */
  const middlePlate = (): ValidSolid =>
    cached('middle-plate', () => {
      const spec = frame.plateSpec('middle');
      return cutTools(rigframePlate({ ...spec, rebates: spec.rebates && { ...spec.rebates, top: false } }), [
        pocket(middlePocket, -EPS),
        ...columns.map(({ x, y, turn }) => at(hexPrism(frame.dims.joinerHexAf, t + 2 * EPS, turn), [x, y, -EPS])),
        ...bmsBoltHoles.flatMap(drill),
        ...bmsNutPockets.map((h) => at(hexPrism(bmsNutPocketAf, g.bmsNutPocketDepth + EPS, 0), [...h.at, g.packPocketDepth - EPS])),
        ...bmsCableHoles.flatMap(drill),
      ]);
    });

  /** The middle plate as it prints: its pocket and its posts' rebates up. */
  const printedMiddlePlate = (): ValidSolid => cached('middle-plate:printed', () => turnedOver(middlePlate()));

  /**
   * The top plate, as it sits in the box: the stock plate (round counterbores on top, the posts'
   * rebates underneath), and the SB175's mounting holes, counterbored on top too. It prints turned
   * over, its rebates up, so its counterbores' roofs are bridged as the bottom plate's are.
   */
  const topPlate = (): ValidSolid =>
    cached('top-plate', () =>
      cutTools(
        rigframePlate({ ...frame.plateSpec('top'), bridgeLayers: p.bridgeLayers }),
        sb175Counterbores.flatMap((h, i) =>
          platePocket({
            thickness: t,
            holeD: sb175Holes[i]!.d,
            recess: { kind: 'counterbore', diameter: h.d, depth: g.sb175CounterboreDepth + bridging },
            face: 'top',
            bridgeLayers: p.bridgeLayers,
            bridgeLayerHeight: p.bridgeLayerHeight,
          }).map((tool) => at(tool, [...h.at, 0])),
        ),
      ),
    );

  /** The top plate as it prints: its counterbores on the bed, its posts' rebates up. */
  const printedTopPlate = (): ValidSolid => cached('top-plate:printed', () => turnedOver(topPlate()));

  /** A placement of each kind: a corner post, a mid-span post. */
  const placementOf = (kind: Placement['kind']) => {
    const pl = frame.placements.find((q) => q.kind === kind);
    if (!pl) throw new Error(`the frame has no ${kind} post`);
    return pl;
  };
  /** How long a bay's post is: the bay's height, and what of its ends seats in rebates. */
  const postLength = (kind: Placement['kind'], bay: 0 | 1) => bayFrames[bay].postPartHeight(kind !== 'edge', bayHeights[bay]);
  /**
   * A bay's post as it prints, with the grooves the panels cut into it, standing on its end in its
   * footprint frame: a corner post turned back so its round is at the origin.
   */
  const printedPost = (kind: Placement['kind'], bay: 0 | 1): ValidSolid =>
    cached(`post:${kind}:${bay}`, () => {
      const pl = placementOf(kind);
      const foot = bayFrames[bay].postBaseExtension(kind !== 'edge');
      const local = translate(bayFrames[bay].placedPost(pl, bayHeights[bay]), [s / 2 - pl.x, s / 2 - pl.y, foot]);
      const angle = kind === 'edge' ? 0 : cornerAngle(pl.x, pl.y, W, D);
      return angle === 0 ? local : rotate(local, -angle, { at: [s / 2, s / 2, 0], axis: [0, 0, 1] });
    });

  /** Whether a bay's panel is its end panel at y = 0, the SB175's end: the BMS bay's the SB175's nose passes through, the pack bay's under it. */
  const isLowEnd = (bp: BayPanel) => bp.tongue.alongX && bp.tongue.centre[1] < D / 2;
  const isSb175Panel = (bay: 0 | 1, bp: BayPanel) => bay === 1 && isLowEnd(bp);
  /** The lettering a bay's panel carries, if any: the pack bay's at the SB175's end the rating plate, the SB175's its marks. */
  const letteringOf = (bay: 0 | 1, bp: BayPanel): Lettered | undefined => (!isLowEnd(bp) ? undefined : bay === 0 ? 'rating' : 'sb175');
  /**
   * A bay's panel, its lips on: `end` across the box's width, else along its side; `low` its end
   * panel at the SB175's end, else the other.
   */
  const panelOf = (bay: 0 | 1, end: boolean, low = false): BayPanel => {
    const bp = bayPanels(bay).find((q) => q.tongue.alongX === end && isLowEnd(q) === low);
    if (!bp) throw new Error('the frame has no panel there');
    return bp;
  };
  /**
   * The notch for the SB175's nose, in its panel's frame (centred on the tongue): the nose's width
   * and `sb175PanelClearance` either side, from over the panel's top edge down past the nose.
   */
  const sb175Notch = (bp: BayPanel): Shape3D => {
    const [cx, , cz] = bp.tongue.centre;
    const [, thick, h] = bp.tongue.size;
    const c = g.sb175PanelClearance;
    const half = g.sb175BodyW / 2 + c;
    return boxBetween(centreX - half - cx, -thick, topZ - g.sb175NoseH - c - cz, centreX + half - cx, thick, h / 2 + 1);
  };
  /** The lettering set in its fonts and checked (./lettering.ts): the fonts must be loaded first. */
  const lettering = (which: Lettered): Lettering => cached(`lettering:${which}`, () => setLettering(plans[which], letteringNames[which]));
  /**
   * The lettering in its panel's frame (centred on the tongue): its face laid on the panel's outer
   * face, read from outside, u across the box and v up it, and run `letteringDepth` in.
   */
  const letteringIn = (which: Lettered, bp: BayPanel): Shape3D =>
    cached(`lettering-in:${which}`, () => {
      // An end panel faces out along y: -y at the SB175's end.
      const outward = isLowEnd(bp) ? -1 : 1;
      // u along x and v up z, the face at y = 0 and its depth toward +y: read from -y. From +y, turned round.
      const upright = rotate(letteringSolid(lettering(which), g.letteringDepth), 90, { axis: [1, 0, 0] });
      const facing = outward < 0 ? upright : rotate(upright, 180, { axis: [0, 0, 1] });
      // The window is centred on the tongue across the box; the plans are centred on the box's middle.
      return translate(facing, [centreX - bp.tongue.centre[0], (outward * bp.tongue.size[1]) / 2, 0]);
    });
  /**
   * A shape from the Bluetooth adapter's holder's frame into the box: turned so its arm runs to -x
   * and its depth into the bay, along -y, then moved to its place on the panel.
   */
  const btPlace = (shape: Shape3D): Shape3D => at(rotate(rotate(shape, 180, { axis: [0, 0, 1] }), 90, { axis: [1, 0, 0] }), btAt);
  /** A BMS bay side panel's hand grab, in the panel's frame (centred on its tongue). */
  const grabOf = (bp: BayPanel) => {
    const inward = inwardOf(bp);
    return grabTools(grab, (-inward * bp.tongue.size[0]) / 2, inward, bp.tongue.centre[2]);
  };
  /**
   * A bay's panel in its own frame, centred on its tongue: the SB175's notched for its nose, the
   * far one the Bluetooth adapter's window and its cup, the BMS bay's side panels with their hand
   * grabs; the two at the SB175's end their lettering's pocket in their outer faces.
   */
  const panelShape = (bay: 0 | 1, bp: BayPanel): ValidSolid =>
    cached(`panel-shape:${bay}:${bp.tongue.centre.join(',')}`, () => {
      const which = letteringOf(bay, bp);
      const pocket = which === undefined ? [] : [letteringIn(which, bp)];
      if (isSb175Panel(bay, bp)) return cutTools(frame.panelPart(bp), [sb175Notch(bp), ...pocket]);
      if (isBtPanel(bay, bp)) {
        const { cup, cuts } = btTools(bt);
        const local = (shape: Shape3D) => translate(btPlace(shape), bp.tongue.centre.map((v) => -v) as [number, number, number]);
        return cutTools(fuseSolids([frame.panelPart(bp), local(cup)]), cuts.map(local));
      }
      if (isGrabPanel(bay, bp)) {
        const { body, pocket: grabPocket } = grabOf(bp);
        return cutTools(fuseSolids([frame.panelPart(bp), ...body]), [grabPocket]);
      }
      return pocket.length > 0 ? cutTools(frame.panelPart(bp), pocket) : frame.panelPart(bp);
    });
  /**
   * A panel as it prints, [run, height, thickness]: the thickness over its lips, the Bluetooth
   * adapter's cup or a hand grab's. `low` as `printedPanel` takes it.
   */
  const printedPanelSize = (bay: 0 | 1, end: boolean, low = false): [number, number, number] => {
    const bp = panelOf(bay, end, low);
    const [x, y, z] = bp.tongue.size;
    const lip = bp.lips?.[0]?.size ?? [0, 0, 0];
    if (end) return [x, z, Math.max(y + lip[1], isBtPanel(bay, bp) ? btLay.back : 0)];
    return [y, z, Math.max(x + lip[0], isGrabPanel(bay, bp) ? grabBack(grab) : 0)];
  };
  /**
   * What lays a panel, or what goes with it, as the panel prints: on its outer face, its run along
   * x and its height along y, so its lips stand up off the bed; the panel's corner at the origin.
   */
  const toPrint = (bay: 0 | 1, end: boolean, low: boolean) =>
    cached(`to-print:${bay}:${end}:${low}`, () => {
      const bp = panelOf(bay, end, low);
      const { centre } = bp.tongue;
      // +1 where the inner face, the lips' side, faces +x or +y.
      const lip = bp.lips?.[0];
      const inward = lip === undefined ? 1 : Math.sign(end ? lip.centre[1] - centre[1] : lip.centre[0] - centre[0]);
      // A side turned to run along x, its inner face then toward y as an end's.
      const lay = (shape: Shape3D) => rotate(end ? shape : rotate(shape, 90, { at: [0, 0, 0], axis: [0, 0, 1] }), 90 * inward, { at: [0, 0, 0], axis: [1, 0, 0] });
      const b = getBounds(lay(panelShape(bay, bp)));
      return <T extends Shape3D>(shape: T): T => translate(lay(shape), [-b.xMin, -b.yMin, -b.zMin]) as T;
    });
  /** A panel as it prints. */
  const printedPanel = (bay: 0 | 1, end: boolean, low = false): ValidSolid =>
    cached(`panel:${bay}:${end}:${low}`, () => toPrint(bay, end, low)(panelShape(bay, panelOf(bay, end, low))));
  /** A lettered panel's lettering as it prints, in its pocket in the panel as the panel prints: the panel's first layers. */
  const printedLettering = (which: Lettered): Shape3D =>
    cached(`lettering:${which}:printed`, () => {
      const bay = which === 'rating' ? 0 : 1;
      return toPrint(bay, true, true)(letteringIn(which, panelOf(bay, true, true)));
    });

  /** The pack, in its own frame: its end plates printed, or aluminium under their caps, as epAluminium has them. */
  const pack = (gap = 0) =>
    packParts(
      g.epAluminium
        ? { endPlate: theAluminiumEndPlate(), cap: theCap(), cassette: theCassette() }
        : { endPlate: theEndPlate(), cassette: theCassette() },
      g,
      pd,
      gap,
    );
  /** The pack seated in the bottom pocket. */
  const seatedPack = (): BatteryBoxPart[] => cached('seated-pack', () => pack().map((part) => ({ ...part, shape: at(part.shape, packAt) })));

  /** The BMS on its brackets on the middle plate (see ./bms.ts), its B- and P- routed as cables. `lift` raises it, to test what it rests on without counting the contact. */
  const theBms = (lift = 0) => cached(`bms:${lift}`, () => at(bmsUnit(bms, false), [centreX, bmsAt[1], bmsFloorZ + lift]));
  /** Each heavy cable on its route: the BMS's B- and P-, the SB175's - and +. */
  const cableNames = { bMinus: 'bms-b-minus', pMinus: 'bms-p-minus', sbMinus: 'sb175-minus', bPlus: 'sb175-plus' } as const;
  const cables = (): BatteryBoxPart[] =>
    (Object.entries(wired.routes) as [keyof typeof cableNames, Cable][]).map(([key, c]) => ({
      name: cableNames[key],
      kind: 'cable',
      shape: cached(`cable:${key}`, () => cableSolid(c)),
    }));
  /** A shape from the fuse's frame into the box, `lift` higher. */
  const fusePlace = (shape: Shape3D, lift = 0): Shape3D => at(shape, [fuseAt[0], fuseAt[1], fuseAt[2] + lift]);
  const theFuseHolder = () => cached('fuse-holder', () => fuseHolder(fuse, fuseRoom));
  const theFuseLid = () => cached('fuse-lid', () => fuseLid(fuse, fuseRoom));
  /** The holder and the lid as they print: the holder on its base, the lid on its underside, as they are fitted. */
  const onBed = (shape: ValidSolid): ValidSolid => {
    const q = getBounds(shape);
    return translate(shape, [-q.xMin, -q.yMin, -q.zMin]);
  };
  /** How far each of the fuse's parts goes up, in gaps, as `fuseParts` spreads them by default: each as it comes off. */
  const fuseOrder = { holder: 1, spacer: 2, bolt: 2, fuse: 3, cable: 4, studNut: 5, lugNut: 5, lid: 6 } as const;
  type FuseLifts = Record<keyof typeof fuseOrder, number>;
  /** In the box as it spreads: the holder and the fuse on the pack, and what comes off with the cable and the middle plate riding with them. */
  const fuseInBox: FuseLifts = { holder: 0, spacer: 0, bolt: 0, fuse: 0, studNut: 0, cable: 2, lugNut: 2, lid: 2 };
  /**
   * The fuse on the pack's positive, in its holder (./fuse.ts): the holder, the spacer on the
   * terminal's pole, the far tab's bolt, the fuse, the nut on the stud and the nut on the bolt over
   * the cable's lug, and the lid. `gap` spreads them up off the cell, each by its `lifts`.
   */
  const fuseParts = (gap = 0, lifts: FuseLifts = fuseOrder): BatteryBoxPart[] => {
    const part = (name: string, kind: BatteryBoxPart['kind'], lift: number, key: string, build: () => Shape3D): BatteryBoxPart => ({
      name,
      kind,
      shape: fusePlace(cached(key, build), lift * gap),
    });
    return [
      part('fuse-holder', 'panel', lifts.holder, 'fuse-holder', theFuseHolder),
      part('fuse-spacer', 'busbar', lifts.spacer, 'fuse-spacer', () => fuseSpacer(fuse, fuseRoom)),
      part('fuse-bolt', 'fastener', lifts.bolt, 'fuse-bolt', () => fuseBolt(fuse, fuseRoom)),
      part('fuse', 'device', lifts.fuse, 'fuse', () => fuseSolid(fuse, fuseRoom)),
      part('terminal-nut-1', 'fastener', lifts.studNut, 'fuse-stud-nut', () => fuseNuts(fuse, fuseRoom).stud),
      part('fuse-nut', 'fastener', lifts.lugNut, 'fuse-bolt-nut', () => fuseNuts(fuse, fuseRoom).bolt),
      part('fuse-lid', 'panel', lifts.lid, 'fuse-lid', theFuseLid),
    ];
  };
  /** The fuse spread as it comes off its terminal, with the cell it is on and the SB175's + cable: each cut off `depth` under the cell's top. */
  const fuseExploded = (gap: number, depth: number): BatteryBoxPart[] => {
    const [cell, plus] = [seatedPack().find((part) => part.name === 'cell-0')!, cables().find((part) => part.name === cableNames.bPlus)!];
    const top = fuseAt[2] - fuseRoom.terminalH;
    const about = boxBetween(0, 0, top - depth, W, D, midZ + g.packPocketDepth);
    return [
      { ...cell, shape: common(cell.shape, about) },
      ...fuseParts(gap),
      { ...plus, shape: at(common(plus.shape, about), [0, 0, fuseOrder.cable * gap]) },
    ];
  };
  /** What bolts the BMS down: each hole's bolt, its head on the bracket, and the nut in its pocket under the plate. */
  const bmsHardware = (): BatteryBoxPart[] =>
    cached('bms-hardware', () => {
      const bolt = capBolt(BMS_BOLT_D, isoScrew(BMS_BOLT_D), g.bmsBoltLength, true);
      // A nut is a short joiner, turned as its pocket is.
      const nut = joiner(BMS_BOLT_D, BMS_NUT.acrossFlats, BMS_NUT.thickness, 0);
      const roof = midZ + g.packPocketDepth + g.bmsNutPocketDepth;
      return bmsBoltHoles.flatMap(({ at: [x, y] }, i): BatteryBoxPart[] => [
        { name: `bms-bolt-${i}`, kind: 'fastener', shape: at(bolt, [x, y, bmsFloorZ + BRACKET_T]) },
        { name: `bms-nut-${i}`, kind: 'fastener', shape: at(nut, [x, y, roof - BMS_NUT.thickness]) },
      ]);
    });
  /** The nut on the pack's negative, over the BMS's B-'s lug. */
  const theNegativeNut = () =>
    cached('negative-nut', () => {
      const [x, y, z] = wired.negative.at;
      return translate(hexNut(g.cellStudD), [x, y, z + wired.routes.bMinus.palm.t]);
    });
  /** The SB175's housing hung under the top plate, its nose out through the BMS bay's end panel. */
  const theSb175 = () => cached('sb175', () => at(sb175Housing(sb175), [centreX, sb175Y, topZ - g.sb175BodyH]));
  /** What bolts it there: each hole's bolt, its head in its counterbore on a washer, and the nut on its washer under the housing's web. */
  const sb175Hardware = (): BatteryBoxPart[] =>
    cached('sb175-hardware', () => {
      const bolt = capBolt(SB175_BOLT_D, isoScrew(SB175_BOLT_D), g.sb175BoltLength, true);
      const washer = cutTools(cylinder(SB175_WASHER.d / 2, SB175_WASHER.t), [cylinder(SB175_BOLT_D / 2, SB175_WASHER.t + 2, { at: [0, 0, -1] })]);
      const nut = rotate(hexNut(SB175_BOLT_D), 180, { axis: [1, 0, 0] });
      const seat = boxHeight - sb175HeadSeat;
      return sb175Holes.flatMap(({ at: [x, y] }, i): BatteryBoxPart[] => [
        { name: `sb175-bolt-${i}`, kind: 'fastener', shape: at(bolt, [x, y, seat]) },
        { name: `sb175-washer-${i}`, kind: 'fastener', shape: at(washer, [x, y, seat - SB175_WASHER.t]) },
        { name: `sb175-nut-${i}`, kind: 'fastener', shape: at(nut, [x, y, topZ - sb175NutSeat(sb175)]) },
      ]);
    });
  /** The Bluetooth adapter and its plug in their cup, its face on the panel; and the cap screwed down onto its back. */
  const theBtAdapter = () => cached('bt-adapter', () => btPlace(btAdapter(bt)));
  const btCapFitted = () => cached('bt-cap-fitted', () => btPlace(btCap(bt)));
  /** The cap, as it prints: on its bottom face, its grip up. */
  const btCapPart = (): ValidSolid =>
    cached('bt-cap', () => {
      const cap = btCap(bt);
      const q = getBounds(cap);
      return translate(cap, [-q.xMin, -q.yMin, -q.zMin]);
    });

  // --- views ----------------------------------------------------------------------------------

  const plate = (name: string, shape: ValidSolid, z: number): BatteryBoxPart => ({ name, kind: 'plate', shape: at(shape, [0, 0, z]) });
  const posts = (bay: 0 | 1, z: number): BatteryBoxPart[] =>
    bayFrames[bay].placePosts(z, bayHeights[bay], bay).map((pl) => ({ name: pl.name, kind: 'post', shape: pl.shape }));
  /** A bay's panels in their grooves, each slid `out` along its wall's normal for an exploded view. */
  /** Where a bay's panel stands, slid `out` along its wall's normal and lifted `lift`. */
  const panelPlace = (bp: BayPanel, lift: number, out: number): [number, number, number] => {
    const [x, y, z] = bp.tongue.centre;
    const dx = bp.tongue.alongX ? 0 : x < W / 2 ? -out : out;
    const dy = bp.tongue.alongX ? (y < D / 2 ? -out : out) : 0;
    return [x + dx, y + dy, z + lift];
  };
  const panels = (bay: 0 | 1, lift = 0, out = 0): BatteryBoxPart[] =>
    bayPanels(bay).map((bp, i) => ({ name: `panel-${bay}-${i}`, kind: 'panel', shape: at(panelShape(bay, bp), panelPlace(bp, lift, out)) }));
  /** A bay's lettering, in its pocket in its panel as `panels` places it; named after its panel. */
  const panelLettering = (bay: 0 | 1, lift = 0, out = 0): BatteryBoxPart[] =>
    bayPanels(bay).flatMap((bp, i): BatteryBoxPart[] => {
      const which = letteringOf(bay, bp);
      if (which === undefined) return [];
      return [{ name: `panel-${bay}-${i}-lettering`, kind: 'lettering', shape: at(letteringIn(which, bp), panelPlace(bp, lift, out)) }];
    });

  /** The frame alone: the three plates and both bays' posts. `gap` spreads the stack apart. */
  const frameAssembly = (gap = 0): BatteryBoxPart[] => [
    plate('bottom-plate', bottomPlate(), 0),
    ...posts(0, t + gap),
    plate('middle-plate', middlePlate(), midZ + 2 * gap),
    ...posts(1, bmsFloorZ + 3 * gap),
    plate('top-plate', topPlate(), topZ + 4 * gap),
  ];
  /** The level of the stack the joiner's middle lands in, as the stack spreads: the pack bay's posts, the middle plate or the BMS bay's posts. */
  const joinerLevel = joinerZ + L / 2 < midZ ? 1 : joinerZ + L / 2 < bmsFloorZ ? 2 : 3;
  /**
   * Each column's two bolts and its joiner (./column.ts), spread `gap` apart with the frame:
   * each bolt home in its plate, its head in its counterbore and its shank on up the column;
   * the joiner riding with what its middle lands in, and its cover, if it has one, on it.
   */
  const columnHardware = (gap = 0): BatteryBoxPart[] => {
    const bolt = (top: boolean) =>
      cached(`column-bolt:${top}`, () =>
        capBolt(p.boltDiameter, isoScrew(p.boltDiameter), top ? g.bmsColumnBoltLength : g.columnBoltLength, top),
      );
    const nut = (turn: number) => cached(`joiner:${turn}`, () => joiner(p.boltDiameter, joinerAf, L, turn));
    const cover = (turn: number) => cached(`joiner-cover:${turn}`, () => joinerCover(coverSpec, turn));
    const part = (name: string, shape: Shape3D, place: [number, number, number]): BatteryBoxPart => ({ name, kind: 'fastener', shape: at(shape, place) });
    return columns.flatMap(({ x, y, turn }, i) => [
      part(`column-bolt-${i}`, bolt(false), [x, y, headSeat]),
      part(`joiner-${i}`, nut(turn), [x, y, joinerZ + joinerLevel * gap]),
      ...(g.joinerCover ? [{ ...part(`joiner-cover-${i}`, cover(turn), [x, y, joinerZ + joinerLevel * gap]), kind: 'panel' as const }] : []),
      part(`bms-column-bolt-${i}`, bolt(true), [x, y, boxHeight - headSeat + 4 * gap]),
    ]);
  };
  /**
   * The Bluetooth adapter in its cup, riding with its panel as it is lifted and slid `out`; and its
   * cap, left `gap` back into the bay, out of the cup.
   */
  const btParts = (lift: number, out: number, gap: number): BatteryBoxPart[] => [
    { name: 'bt-adapter', kind: 'device', shape: at(theBtAdapter(), [0, out, lift]) },
    { name: 'bt-cap', kind: 'panel', shape: at(btCapFitted(), [0, out - gap, lift]) },
  ];
  /**
   * The box with everything in it: the column hardware, the pack seated in its pocket (it stays
   * seated when the stack is spread) with the fuse in its holder on it, the BMS bolted to the middle
   * plate with the heavy cables, and the SB175 bolted under the top plate, each riding with its
   * plate. `panelOut`, when given, adds the panels, each slid that far out, then their lettering
   * with them, and the Bluetooth adapter with its, its cap left a gap back.
   */
  const assembly = (gap = 0, panelOut?: number): BatteryBoxPart[] => [
    ...frameAssembly(gap),
    ...columnHardware(gap),
    ...seatedPack(),
    ...fuseParts(gap, fuseInBox),
    { name: 'terminal-nut-0', kind: 'fastener', shape: at(theNegativeNut(), [0, 0, 2 * gap]) },
    { name: 'bms', kind: 'device', shape: at(theBms(), [0, 0, 2 * gap]) },
    ...bmsHardware().map((part) => ({ ...part, shape: at(part.shape, [0, 0, 2 * gap]) })),
    ...cables().map((part) => ({ ...part, shape: at(part.shape, [0, 0, 2 * gap]) })),
    { name: 'sb175', kind: 'device', shape: at(theSb175(), [0, 0, 4 * gap]) },
    ...sb175Hardware().map((part) => ({ ...part, shape: at(part.shape, [0, 0, 4 * gap]) })),
    ...(panelOut === undefined
      ? []
      : [
          ...panels(0, gap, panelOut),
          ...panels(1, 3 * gap, panelOut),
          ...panelLettering(0, gap, panelOut),
          ...panelLettering(1, 3 * gap, panelOut),
          ...btParts(3 * gap, panelOut, gap),
        ]),
  ];

  // --- the bill of materials ------------------------------------------------------------------

  /**
   * Every printed part, the pack's hardware and the frame's, counted from the layout;
   * every length worked out from the geometry it spans.
   */
  function bom(): BatteryBoxBomRow[] {
    const nCol = frame.fastenerCenters.length;
    const nCorner = frame.placements.filter((pl) => pl.kind === 'corner').length;
    const nEdge = frame.placements.filter((pl) => pl.kind === 'edge').length;
    const nEnd = frame.wallRects.filter((r) => r[2] - r[0] >= r[3] - r[1]).length;
    const nSide = frame.wallRects.length - nEnd;
    const nRod = pd.rodCentres.length;
    const M = `M${p.boltDiameter}`;
    const M6 = `M${g.rodDiameter}`;
    const boltPair = `${mm(columnRun - L + 2 * joinerThread)} to ${mm(columnRun)}`;
    const panelSize = (bay: 0 | 1, end: boolean, sb175Panel = false) => printedPanelSize(bay, end, sb175Panel).map(mm).join(' × ');
    const kg = g.stackCellCount * g.cellWeightKg;
    const [sbPlus, sbMinus] = [wired.routes.bPlus, wired.routes.sbMinus].map(cableLength) as [number, number];
    const preload = rodPreload(g, pd);
    const torque = `${g.cellTerminalTorque} N·m, EVE's most for a terminal`;
    const padFoam = `${mm(g.packPocketPadFoamT)} thick, squeezed to ${mm(g.packPocketPadT)} by the middle plate`;
    return [
      ...(g.epAluminium
        ? [
            {
              part: 'aluminium-end-plate',
              qty: 2,
              note:
                g.epAluminiumThickness === g.epThickness
                  ? `the pack's compression plate, ${mm(g.epAluminiumThickness)} aluminium (6061 or 6082) cut from sheet: its outline, its rod holes and its hand slot, nothing machined across its faces — the better buy`
                  : `the pack's compression plate, machined from ${mm(g.epAluminiumThickness)} aluminium plate (6061 or 6082), milled back to ${mm(g.epThickness)} round its edges for its rods' landings, the pockets and its cap, its middle left thick — stiffer than a flat plate, for the cost of the machining`,
            },
            {
              part: 'end-plate-cap',
              qty: 2,
              note: "over each aluminium end plate's top band, where the pockets and pads take it, its hand slot through it — print it on its top, as modelled",
            },
          ]
        : [
            {
              part: 'end-plate',
              qty: 2,
              note: "the pack's compression plate, ribbed, a pocket round each rod's springs and nut — print it as modelled, ribs up",
            },
          ]),
      {
        part: 'cassette',
        qty: g.stackCellCount,
        note: "holds a cell on the rods: stands it on its floor, holds it down by a lip over each shoulder, keeps it off the rods by a sleeve round each — print it on its end, as modelled",
      },
      { part: 'bottom-plate', qty: 1, note: 'the pack pocket and the posts\' rebates in its top face, the column heads counterbored underneath — print it as modelled, counterbores on the bed' },
      {
        part: 'middle-plate',
        qty: 1,
        note: 'the pack pocket and the pack bay posts\' rebates underneath, a hex hole at each column for its joiner, the BMS mounting holes, each with a hex pocket for its nut, and cable holes — print it as modelled, turned over from how it sits, pocket up',
      },
      { part: 'top-plate', qty: 1, note: "the posts' rebates underneath, the column heads counterbored on top, and the SB175's mounting holes — print it as modelled, turned over from how it sits, counterbores on the bed" },
      { part: 'post', qty: nCorner, note: `rounded corner post of the pack bay, grooved for its panels, ${mm(postLength('corner', 0))} long, its ends seated in the plates' rebates` },
      { part: 'mid-post', qty: nEdge, note: `mid-span post of the pack bay, one each long side, ${mm(postLength('edge', 0))} long` },
      { part: 'bms-post', qty: nCorner, note: `the corner post again, at the BMS bay's height, ${mm(postLength('corner', 1))} long: its top seats in the top plate's rebate, its foot on the middle plate` },
      { part: 'bms-mid-post', qty: nEdge, note: `the mid-span post again, at the BMS bay's height, ${mm(postLength('edge', 1))} long` },
      ...(g.joinerCover
        ? [
            {
              part: 'joiner-cover',
              qty: nCol,
              note: `pushed over each ${mm(joinerAf)} joiner, its cap on the joiner's top end, to fill its column's ${mm(frame.dims.joinerHexAf)} hex channel: the top plate's bolt goes through the hole in its cap — print it as modelled, on its cap, with the slicer's Arachne walls: its wall is one line wide, which classic walls would lay twice over`,
            },
          ]
        : []),
      { part: 'pack-end-panel', qty: nEnd - 1, note: `wall panel across the pack bay's far end, ${panelSize(0, true)}` },
      {
        part: 'pack-rating-panel',
        qty: 1,
        note: `wall panel across the pack bay's end under the SB175, the rating plate's pocket in its outer face, ${panelSize(0, true, true)} — print it with pack-rating-lettering`,
      },
      {
        part: 'pack-rating-lettering',
        qty: 1,
        note: `the rating plate, set in D-DIN: ${mm(g.letteringDepth)} deep, filling its pocket in pack-rating-panel flush — load the two as one object of two parts, and print this in a second colour`,
      },
      {
        part: 'pack-side-panel',
        qty: nSide,
        note: `wall panel along the pack bay's sides, either side of the mid-span posts, ${panelSize(0, false)}`,
      },
      {
        part: 'bms-end-panel',
        qty: nEnd - 1,
        note: `wall panel across the BMS bay's far end, a window through it over the Bluetooth adapter's button and the adapter's threaded cup behind, ${panelSize(1, true)}`,
      },
      {
        part: 'bms-sb175-panel',
        qty: 1,
        note: `wall panel across the BMS bay's end at the BMS's connector end, notched in its top edge for the SB175's nose, the pocket for its marks in its outer face, ${panelSize(1, true, true)} — print it with bms-sb175-lettering`,
      },
      {
        part: 'bms-sb175-lettering',
        qty: 1,
        note: `the SB175's polarity and the output's rating, set in D-DIN: ${mm(g.letteringDepth)} deep, filling their pocket in bms-sb175-panel flush — load the two as one object of two parts, and print this in a second colour`,
      },
      {
        part: 'bms-side-panel',
        qty: nSide,
        note: `wall panel along the BMS bay's sides, either side of the mid-span posts, a hand grab in its middle ribbed up to the top plate, ${panelSize(1, false)}`,
      },
      {
        part: 'bt-cap',
        qty: 1,
        note: "cap screwed into the Bluetooth adapter's cup on the BMS bay's far end panel: drop the adapter in from the bay, its plug down the slot, then screw the cap down onto it, clockwise as seen from the bay, finger-tight — print it on its bottom face, its grip up",
      },
      {
        part: 'fuse-holder',
        qty: 1,
        note: `holds the fuse on the pack's positive: its floor under the far tab's bolt, its walls round the terminal and the fuse, a rebate for its lid — print it as modelled, on its base, in ASA, ABS or polycarbonate, as the fuse runs warm, and bed it on the cell on ${mm(g.fuseTapeT)} double-sided tape`,
      },
      {
        part: 'fuse-lid',
        qty: 1,
        note: "drops into the fuse holder's walls over the fuse, kept on by the middle plate over its hood and peg — print it as modelled, on its underside, in the holder's plastic",
      },
      { part: 'cell', qty: g.stackCellCount, note: `EVE LF280K, ${g.cellVoltage} V ${g.cellCapacityAh} Ah, ${g.cellWeightKg} kg each (${Number(kg.toFixed(2))} kg in all) — bought in` },
      {
        part: 'separator',
        qty: g.stackCellCount + 1,
        note: `${mm(g.stackSeparatorT)} yellow fibreglass sheet, ${mm(g.cellWidth)} × ${mm(g.cellHeightBody)}, between each pair of cells and on both outer faces`,
      },
      ...(pd.takeUp > 0
        ? [
            {
              part: 'shim',
              qty: 2,
              note: `${mm(pd.takeUp)} fibreglass sheet, ${mm(g.cellWidth)} × ${mm(g.cellHeightBody)}, at each end of the stack against the end plate: makes the stack up to ${mm(g.stackLenMax)}, as many separators as it takes`,
            },
          ]
        : []),
      {
        part: 'rod',
        qty: nRod,
        note: `${M6} threaded rod, ${mm(pd.rodLen)}: through the end plates and the cassettes, a washer, disc springs and a nut on each end — the same rod for either end plate`,
        length: pd.rodLen,
      },
      { part: 'rod-nut', qty: 2 * nRod, note: `${M6} hex nut and washer, 2 per rod, one at each end over its disc springs` },
      {
        part: 'disc-spring',
        qty: 2 * nRod * g.rodDiscCount,
        note: `DIN 2093 disc spring ${mm(g.rodDiscD)} × ${mm(g.rodDiscBoreD)} × ${mm(g.rodDiscT)}, ${mm(g.rodDiscHeight)} high unloaded, ${g.rodDiscCount} under each nut, stacked alternately: tighten the nuts evenly until the springs under each stand ${mm(preload.height)}, from ${mm(preload.unloaded)} unloaded, for ${g.stackPreloadKgf} kgf on the stack; they take up ${mm(preload.travel)} more of its growth, to ${Math.round(preload.flatKgf)} kgf flat`,
      },
      {
        part: 'cassette-pad',
        qty: 2 * g.stackCellCount,
        note: `EPDM foam strip, ${mm(cs.lip - cs.flange)} × ${mm(cs.len)}, ${padFoam}: on each cassette's block over each shoulder`,
      },
      {
        part: 'end-plate-pad',
        qty: 2,
        note: `EPDM foam strip, ${mm(pd.epWidth - 2 * g.epCornerRadius)} × ${mm(g.epThickness + g.epCapThickness)}, ${padFoam}: along each end plate's top`,
      },
      {
        part: 'busbar',
        qty: g.stackCellCount - 1,
        note: "flexible (laminated or braided copper), one across each joint, a cell's terminal to the next's in series, the sides alternating, standing up in a loop over the joint — bought in",
      },
      {
        part: 'busbar-nut',
        qty: 2 * (g.stackCellCount - 1),
        note: `M${g.cellStudD} nut and washer, 2 per busbar, on each terminal's stud over it: no tighter than ${torque}`,
      },
      {
        part: 'terminal-nut',
        qty: 2,
        note: `M${g.cellStudD} nut and washer, 1 on the stud of each of the pack's two ends: over the BMS's B-'s lug on the negative, over the fuse's tab on the positive — no tighter than ${torque}`,
      },
      {
        part: 'fuse',
        qty: 1,
        note: `Littelfuse MEGA, 298 series, ${g.fuseRating} A, the version for M6 bolts (${mm(g.fuseHoleD)} holes): it carries ${g.fuseCurrent} A continuously at 65 °C`,
      },
      {
        part: 'fuse-spacer',
        qty: 1,
        note: `copper, ${mm(g.cellPoleD)} across and ${mm(g.fuseSpacerT)} thick, bored ${mm(g.fuseHoleD)}, its faces flat and bright: on the positive terminal's pole under the fuse's tab, it carries the pack's current`,
      },
      {
        part: 'fuse-bolt',
        qty: 1,
        note: `M${g.cellStudD} hex head bolt, ${mm(g.fuseBoltLength)} under the head, threaded all the way, with a nut and washer: up through the fuse's far tab and the SB175's + lug, its head in the fuse holder — Littelfuse's torque, 8 to 14 N·m, done up with a spanner on its head before it goes in the holder`,
        length: g.fuseBoltLength,
      },
      {
        part: 'column-bolt',
        qty: nCol,
        note: `${M} cap screw, ${mm(g.columnBoltLength)} under the head, 1 per column: up through the bottom plate and on up the column into its joiner — it and the top plate's bolt ${boltPair} together`,
        length: g.columnBoltLength,
      },
      {
        part: 'bms-column-bolt',
        qty: nCol,
        note: `${M} cap screw, ${mm(g.bmsColumnBoltLength)} under the head, 1 per column: down through the top plate and on down the column into its joiner — it and the bottom plate's bolt ${boltPair} together`,
        length: g.bmsColumnBoltLength,
      },
      {
        part: 'joiner',
        qty: nCol,
        note: `${M} hex joiner / coupling nut, ${mm(joinerAf)} across the flats, ${mm(L)} long, 1 per column${g.joinerCover ? ', in its joiner-cover' : ''}: its two bolts meet in it, each at least ${mm(joinerThread)} in, wherever it lands up the column`,
      },
      {
        part: 'bms',
        qty: 1,
        note: `Daly smart BMS, LiFePO4 ${g.stackCellCount}S ${g.bmsCurrent} A, 1 A active balance, Bluetooth, no fan — see docs/bms.md before wiring it: its B- and P- turned round on their studs, the B-'s lug on the pack's negative turned ${Number(wired.bMinusLugAngle.toFixed(1))}° off square across the box, towards its far end`,
      },
      {
        part: 'bms-bolt',
        qty: bmsBoltHoles.length,
        note: `M${BMS_BOLT_D} cap screw, ${mm(g.bmsBoltLength)} under the head, and nut: down through the BMS's bracket beside its case and the middle plate, the nut in its hex pocket under the plate — any from ${mm(bmsBoltLen[0])} to ${mm(bmsBoltLen[1])} passes the nut and stops clear of what is under it; done up before the middle plate goes over the pack`,
        length: g.bmsBoltLength,
      },
      {
        part: 'sb175',
        qty: 1,
        note: "Anderson SB175 two-pole housing and its contacts, hung under the top plate, its nose out through the BMS bay's end panel",
      },
      {
        part: 'sb175-bolt',
        qty: sb175Holes.length,
        note: `M${SB175_BOLT_D} cap screw, ${mm(g.sb175BoltLength)} under the head, with a nut and two washers: down through the top plate, its head on a washer in its counterbore, and through the SB175, the nut and a washer under the housing against its web, not in its hex pocket, which the bolt would draw it out of — any from ${mm(sb175BoltLen[0])} to ${mm(sb175BoltLen[1])} passes the nut and stops short of the BMS; done up before the top plate goes on`,
        length: g.sb175BoltLength,
      },
      {
        part: 'sb175-plus-cable',
        qty: 1,
        note: `cable ${mm(g.sb175CableD)} across, an SB175 contact on one end and an M${g.cellStudD} lug on the other, its palm no wider than ${mm(g.sb175LugWidth)}: ${mm(sbPlus)} from the housing's rear to the middle of its lug's hole, and what runs on into the housing — the lug on the fuse's far tab`,
        length: sbPlus,
      },
      {
        part: 'sb175-minus-cable',
        qty: 1,
        note: `cable ${mm(g.sb175CableD)} across, an SB175 contact on one end and a lug on the other, its hole the BMS's P- lug's: ${mm(sbMinus)} from the housing's rear to the middle of its lug's hole, and what runs on into the housing — the lug bolted to the BMS's P- lug, on its top`,
        length: sbMinus,
      },
      {
        part: 'lug-bolt',
        qty: 1,
        note: "bolt, nut and two washers to fit the lugs' holes, through the BMS's P- lug and the SB175's - lug on it, on the BMS's top — insulate the joint, heat-shrink or a boot over both lugs, as it lies on the BMS's case",
      },
    ];
  }

  return {
    params: g,
    frame,
    pack: pd,
    boxHeight,
    packBayHeight,
    bayHeights,
    /** How long a bay's corner or mid-span post is, its rebated ends and all. */
    postLength,
    midZ,
    bmsFloorZ,
    topZ,
    packAt,
    /** The middle plate's pocket in plan: its bounds, its slots for the end plates' top bands and its channel for the cassettes; and the bottom plate's. */
    pocketRect,
    slotRects,
    channelRect,
    bottomPocket,
    postRects,
    bmsAt,
    bmsRect,
    bmsSpec: bms,
    bmsBoltHoles,
    /** The hex pocket under each for its nut, round its corners and across its flats; and the least and the most each bolt may be. */
    bmsNutPockets,
    bmsNutPocketAf,
    bmsBoltLen,
    bmsCableHoles,
    /** The pack's negative, positive and busbars, and the heavy cables' routes (./wiring.ts). */
    wiring: wired,
    sb175Spec: sb175,
    sb175Rect,
    sb175BodyRect,
    sb175Holes,
    /** Their counterbores in the top plate, how far into it each bolt's head seats, and the least and the most each bolt may be. */
    sb175Counterbores,
    sb175HeadSeat,
    sb175BoltLen,
    /** The Bluetooth adapter's holder: its specification and layout, its origin in the box, and its cup in plan and height. */
    btSpec: bt,
    btLayout: btLay,
    btAt,
    btCupRect,
    btCupZ,
    /** The fuse in its holder: its specification, what is round its terminal, its layout, and its frame's origin in the box. */
    fuseSpec: fuse,
    fuseRoom,
    fuseLayout: fuseLay,
    fuseAt,
    /** The hand grabs: one's pocket, cup and ribs in the box's heights, and each one's plan. */
    grab,
    grabRects,
    /** Each column's axis and its hex channel's turn, how far into its plate each bolt's head seats, and where the joiner lands. */
    columns,
    headSeat,
    joinerZ,
    /** The cover over a joiner narrower than the channel: its specification. */
    coverSpec,
    // the parts
    endPlate: theEndPlate,
    aluminiumEndPlate: theAluminiumEndPlate,
    endPlateCap: () => cached('end-plate-cap:printed', () => capPrinted(theCap())),
    cassette: () => cached('cassette:printed', () => cassettePrinted(theCassette())),
    bottomPlate,
    middlePlate: printedMiddlePlate,
    topPlate: printedTopPlate,
    post: () => printedPost('corner', 0),
    midPost: () => printedPost('edge', 0),
    bmsPost: () => printedPost('corner', 1),
    bmsMidPost: () => printedPost('edge', 1),
    /** The joiner's cover, as it prints: turned over, on its cap, its open foot up. */
    joinerCover: () => cached('joiner-cover:printed', () => onBed(rotate(joinerCover(coverSpec, 0), 180, { axis: [1, 0, 0] }))),
    packEndPanel: () => printedPanel(0, true),
    packRatingPanel: () => printedPanel(0, true, true),
    packRatingLettering: () => printedLettering('rating'),
    packSidePanel: () => printedPanel(0, false),
    bmsEndPanel: () => printedPanel(1, true),
    bmsSb175Panel: () => printedPanel(1, true, true),
    bmsSb175Lettering: () => printedLettering('sb175'),
    bmsSidePanel: () => printedPanel(1, false),
    btCap: btCapPart,
    fuseHolder: () => cached('fuse-holder:printed', () => onBed(theFuseHolder())),
    fuseLid: () => cached('fuse-lid:printed', () => onBed(theFuseLid())),
    // what they go with
    packParts: pack,
    seatedPack,
    theBms,
    bmsHardware,
    theSb175,
    sb175Hardware,
    theBtAdapter,
    btCapFitted,
    btPlace,
    fusePlace,
    fuseParts,
    fuseExploded,
    theNegativeNut,
    cables,
    bayPanels,
    printedPanelSize,
    /** The pack's ratings and the lettering's plans; each set in its fonts (which must be loaded first) and checked, and in its panel's frame. */
    ratings,
    plans,
    lettering,
    panelOf,
    letteringIn,
    // views
    frameAssembly,
    columnHardware,
    assembly,
    panels,
    panelLettering,
    bom,
  };
}

export type BatteryBox = ReturnType<typeof design>;

/** Every part's shape as one compound, for the brep CLI. */
export const asCompound = (parts: readonly BatteryBoxPart[]) => compound(parts.map((part) => part.shape));

/** Where a set of parts' bounds start and end. */
export function boundsOf(parts: readonly BatteryBoxPart[]) {
  const b = parts.map((part) => getBounds(part.shape));
  return {
    xMin: Math.min(...b.map((q) => q.xMin)),
    xMax: Math.max(...b.map((q) => q.xMax)),
    yMin: Math.min(...b.map((q) => q.yMin)),
    yMax: Math.max(...b.map((q) => q.yMax)),
    zMin: Math.min(...b.map((q) => q.zMin)),
    zMax: Math.max(...b.map((q) => q.zMax)),
  };
}

/**
 * The battery box as built. Marked pure, so a bundle that takes only the parameters
 * (the viewer's page, in web/) leaves it out, and the geometry with it.
 */
export const batteryBox = /* @__PURE__ */ design();
