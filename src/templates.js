/**
 * Aquarelle — Coloring Book Templates Module
 *
 * Hand-crafted vector ink illustrations (Unicorn, Ribbon Bows, Teacup Kitty,
 * Botanical Wildflowers, Cottage Mushrooms) plus Blank Sheet.
 * Rendered onto an offscreen ink mask that stays waterproof beneath
 * transparent watercolor washes and exports cleanly to PNG.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const CATEGORIES = [
    { id: 'all', label: 'All Sheets' },
    { id: 'fantasy', label: 'Fantasy' },
    { id: 'cute', label: 'Cute' },
    { id: 'nature', label: 'Nature' },
    { id: 'scenery', label: 'Scenery' },
  ];

  const TEMPLATES = [
    {
      id: 'blank',
      name: 'Blank Sheet',
      subtitle: 'Pure cotton rag paper',
      tag: 'Free Paint',
      category: 'all',
    },
    {
      id: 'castle',
      name: 'Fairytale Castle',
      subtitle: 'Turrets, arched gate & moon',
      tag: 'Fantasy',
      category: 'fantasy',
    },
    {
      id: 'unicorn',
      name: 'Cute Unicorn',
      subtitle: 'Flowing mane, cloud & stars',
      tag: 'Fantasy',
      category: 'fantasy',
    },
    {
      id: 'bows',
      name: 'Ribbon Bows',
      subtitle: 'Tied silk bows & pearls',
      tag: 'Cute',
      category: 'cute',
    },
    {
      id: 'kitty',
      name: 'Teacup Kitty',
      subtitle: 'Cozy kitten & floral saucer',
      tag: 'Cute',
      category: 'cute',
    },
    {
      id: 'fox',
      name: 'Sleeping Fox',
      subtitle: 'Curled woodland fox & leaves',
      tag: 'Cute',
      category: 'cute',
    },
    {
      id: 'florals',
      name: 'Wildflowers',
      subtitle: 'Botanical stems & blooms',
      tag: 'Nature',
      category: 'nature',
    },
    {
      id: 'tulips',
      name: 'Spring Tulips',
      subtitle: 'Cupped blooms, buds & leaves',
      tag: 'Nature',
      category: 'nature',
    },
    {
      id: 'lilies',
      name: 'Botanical Lilies',
      subtitle: 'Trumpet petals, stamens & buds',
      tag: 'Nature',
      category: 'nature',
    },
    {
      id: 'mushrooms',
      name: 'Cottage Toadstools',
      subtitle: 'Forest mushrooms & butterfly',
      tag: 'Nature',
      category: 'nature',
    },
    {
      id: 'butterfly',
      name: 'Swallowtail Garden',
      subtitle: 'Ornate butterfly & botanicals',
      tag: 'Nature',
      category: 'nature',
    },
    {
      id: 'balloon',
      name: 'Hot Air Balloon',
      subtitle: 'Striped balloon in the clouds',
      tag: 'Scenery',
      category: 'scenery',
    },
    {
      id: 'lighthouse',
      name: 'Coastal Lighthouse',
      subtitle: 'Cliffside tower & ocean waves',
      tag: 'Scenery',
      category: 'scenery',
    },
    {
      id: 'sailboat',
      name: 'Sailboat at Sea',
      subtitle: 'Calm swells & setting sun',
      tag: 'Scenery',
      category: 'scenery',
    },
  ];

  const TEMPLATE_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

  function drawStar(ctx, cx, cy, rOuter, rInner) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawHeart(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.42);
    ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.18, cx - s * 0.55, cy - s * 0.95, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.55, cy - s * 0.95, cx + s * 1.1, cy - s * 0.18, cx, cy + s * 0.42);
    ctx.closePath();
    ctx.stroke();
  }

  function drawSingleBow(ctx, cx, cy, scale, tilt = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    // Left loop
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.bezierCurveTo(-115, -88, -165, -24, -145, 28);
    ctx.bezierCurveTo(-125, 72, -62, 52, -18, 12);
    ctx.stroke();

    // Left inner fold crease
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.quadraticCurveTo(-82, -16, -108, 8);
    ctx.stroke();

    // Right loop
    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.bezierCurveTo(115, -88, 165, -24, 145, 28);
    ctx.bezierCurveTo(125, 72, 62, 52, 18, 12);
    ctx.stroke();

    // Right inner fold crease
    ctx.beginPath();
    ctx.moveTo(24, 2);
    ctx.quadraticCurveTo(82, -16, 108, 8);
    ctx.stroke();

    // Left ribbon tail with notched V-tip
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.bezierCurveTo(-48, 72, -78, 118, -104, 154);
    ctx.lineTo(-76, 142);
    ctx.lineTo(-64, 168);
    ctx.bezierCurveTo(-42, 118, -22, 72, -4, 20);
    ctx.stroke();

    // Right ribbon tail with notched V-tip
    ctx.beginPath();
    ctx.moveTo(14, 16);
    ctx.bezierCurveTo(48, 72, 78, 118, 104, 154);
    ctx.lineTo(76, 142);
    ctx.lineTo(64, 168);
    ctx.bezierCurveTo(42, 118, 22, 72, 4, 20);
    ctx.stroke();

    // Center knot
    ctx.beginPath();
    ctx.roundRect(-24, -20, 48, 42, 18);
    ctx.stroke();

    // Knot tuck crease
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(0, 0, 12, -8);
    ctx.stroke();

    ctx.restore();
  }

  function drawUnicorn(ctx) {
    ctx.lineWidth = 4.2;

    // Fluffy cloud under unicorn
    ctx.beginPath();
    ctx.moveTo(210, 795);
    ctx.bezierCurveTo(155, 795, 145, 725, 205, 712);
    ctx.bezierCurveTo(218, 665, 290, 658, 326, 692);
    ctx.bezierCurveTo(368, 656, 460, 660, 495, 695);
    ctx.bezierCurveTo(548, 662, 635, 672, 658, 712);
    ctx.bezierCurveTo(724, 678, 796, 716, 774, 770);
    ctx.bezierCurveTo(816, 798, 782, 848, 720, 845);
    ctx.lineTo(255, 845);
    ctx.bezierCurveTo(205, 848, 175, 818, 210, 795);
    ctx.stroke();

    // Body (plump sitting pony silhouette)
    ctx.beginPath();
    ctx.moveTo(418, 498);
    ctx.bezierCurveTo(545, 482, 668, 526, 682, 635);
    ctx.bezierCurveTo(688, 682, 662, 728, 616, 742);
    ctx.stroke();

    // Back leg tucked
    ctx.beginPath();
    ctx.moveTo(575, 628);
    ctx.bezierCurveTo(632, 638, 654, 706, 614, 742);
    ctx.bezierCurveTo(575, 756, 522, 752, 504, 726);
    ctx.bezierCurveTo(494, 708, 514, 686, 548, 692);
    ctx.stroke();

    // Hoof line on back leg
    ctx.beginPath();
    ctx.moveTo(516, 700);
    ctx.quadraticCurveTo(532, 714, 528, 742);
    ctx.stroke();

    // Belly & chest
    ctx.beginPath();
    ctx.moveTo(318, 520);
    ctx.bezierCurveTo(298, 598, 322, 682, 368, 714);
    ctx.stroke();

    // Front left leg
    ctx.beginPath();
    ctx.moveTo(356, 608);
    ctx.bezierCurveTo(342, 666, 336, 724, 344, 756);
    ctx.bezierCurveTo(352, 772, 396, 772, 402, 754);
    ctx.bezierCurveTo(408, 718, 404, 664, 412, 622);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(343, 726);
    ctx.quadraticCurveTo(372, 736, 404, 726);
    ctx.stroke();

    // Front right leg (gently raised)
    ctx.beginPath();
    ctx.moveTo(418, 612);
    ctx.bezierCurveTo(445, 654, 468, 686, 456, 724);
    ctx.bezierCurveTo(448, 740, 414, 740, 406, 720);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(412, 702);
    ctx.quadraticCurveTo(436, 712, 458, 702);
    ctx.stroke();

    // Cute heart mark on hip
    ctx.lineWidth = 3.2;
    drawHeart(ctx, 596, 592, 22);
    ctx.lineWidth = 4.2;

    // Flowing tail
    ctx.beginPath();
    ctx.moveTo(676, 582);
    ctx.bezierCurveTo(762, 545, 838, 608, 804, 686);
    ctx.bezierCurveTo(784, 732, 718, 732, 706, 695);
    ctx.bezierCurveTo(735, 696, 760, 672, 748, 646);
    ctx.bezierCurveTo(736, 622, 698, 632, 680, 620);
    ctx.stroke();
    // Tail inner swirl
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(715, 594);
    ctx.bezierCurveTo(765, 592, 788, 642, 758, 686);
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Head & sweet muzzle
    ctx.beginPath();
    ctx.moveTo(318, 286);
    ctx.bezierCurveTo(255, 315, 226, 382, 232, 434);
    ctx.bezierCurveTo(212, 456, 206, 494, 238, 514);
    ctx.bezierCurveTo(274, 536, 338, 526, 376, 496);
    ctx.bezierCurveTo(426, 476, 456, 422, 444, 355);
    ctx.stroke();

    // Cute ear
    ctx.beginPath();
    ctx.moveTo(395, 286);
    ctx.bezierCurveTo(426, 214, 468, 204, 465, 265);
    ctx.bezierCurveTo(462, 304, 442, 334, 422, 344);
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(412, 294);
    ctx.bezierCurveTo(428, 250, 448, 244, 446, 282);
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Unicorn Horn with spiral lines
    ctx.beginPath();
    ctx.moveTo(298, 286);
    ctx.lineTo(246, 146);
    ctx.quadraticCurveTo(244, 134, 256, 142);
    ctx.lineTo(342, 268);
    ctx.stroke();
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(265, 192);
    ctx.quadraticCurveTo(286, 198, 296, 186);
    ctx.moveTo(278, 224);
    ctx.quadraticCurveTo(304, 232, 316, 216);
    ctx.moveTo(292, 256);
    ctx.quadraticCurveTo(320, 264, 332, 248);
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Fluffy curled forelock & layered mane
    ctx.beginPath();
    ctx.moveTo(342, 268);
    ctx.bezierCurveTo(305, 226, 240, 254, 262, 312);
    ctx.bezierCurveTo(288, 306, 326, 324, 338, 348);
    ctx.bezierCurveTo(368, 312, 396, 304, 412, 298);
    ctx.stroke();

    // Flowing neck mane curls
    ctx.beginPath();
    ctx.moveTo(444, 355);
    ctx.bezierCurveTo(516, 362, 542, 428, 502, 464);
    ctx.bezierCurveTo(548, 472, 558, 526, 505, 552);
    ctx.bezierCurveTo(476, 565, 440, 542, 434, 505);
    ctx.stroke();

    // Happy closed eye with cute lashes + blush + smile
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(328, 405, 26, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Lashes
    ctx.beginPath();
    ctx.moveTo(352, 395);
    ctx.lineTo(366, 384);
    ctx.moveTo(355, 405);
    ctx.lineTo(372, 400);
    ctx.stroke();

    // Cheek blush oval
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(358, 444, 18, 10, -0.2, 0, Math.PI * 2);
    ctx.stroke();

    // Nostril & gentle smile
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(246, 466, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(240, 496);
    ctx.quadraticCurveTo(266, 504, 282, 488);
    ctx.stroke();

    // Decorative stars & sparkles around the unicorn
    ctx.lineWidth = 3.0;
    drawStar(ctx, 175, 230, 26, 9);
    drawStar(ctx, 415, 165, 20, 7);
    drawStar(ctx, 645, 295, 24, 8);
    drawStar(ctx, 760, 440, 18, 6);
    drawStar(ctx, 165, 585, 18, 6);
  }

  function drawBows(ctx) {
    ctx.lineWidth = 4.0;

    // Large center hero bow
    drawSingleBow(ctx, 500, 415, 1.55, -0.04);

    // Top-left dainty double bow
    drawSingleBow(ctx, 255, 205, 0.72, -0.22);

    // Top-right dainty bow
    drawSingleBow(ctx, 755, 215, 0.74, 0.2);

    // Bottom garland ribbon swoop with little hearts & sparkles
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(155, 745);
    ctx.bezierCurveTo(310, 845, 690, 845, 845, 745);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(155, 765);
    ctx.bezierCurveTo(310, 865, 690, 865, 845, 765);
    ctx.stroke();

    // Mini bow on bottom garland
    drawSingleBow(ctx, 500, 818, 0.56, 0);

    // Pearls, hearts & stars accents
    ctx.lineWidth = 3.0;
    drawHeart(ctx, 210, 495, 24);
    drawHeart(ctx, 792, 505, 24);
    drawStar(ctx, 500, 165, 24, 8);
    drawStar(ctx, 182, 345, 17, 6);
    drawStar(ctx, 818, 355, 17, 6);

    for (const [px, py, pr] of [
      [350, 250, 9],
      [650, 250, 9],
      [275, 665, 10],
      [725, 665, 10],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawKitty(ctx) {
    ctx.lineWidth = 4.2;

    // Saucer below teacup
    ctx.beginPath();
    ctx.ellipse(500, 775, 285, 56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.ellipse(500, 775, 220, 34, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Teacup handle (right)
    ctx.beginPath();
    ctx.moveTo(705, 535);
    ctx.bezierCurveTo(815, 520, 820, 675, 682, 682);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(702, 566);
    ctx.bezierCurveTo(774, 560, 775, 646, 692, 650);
    ctx.stroke();

    // Teacup body
    ctx.beginPath();
    ctx.moveTo(278, 498);
    ctx.bezierCurveTo(282, 695, 378, 776, 500, 776);
    ctx.bezierCurveTo(622, 776, 718, 695, 722, 498);
    ctx.stroke();

    // Teacup rim ellipse
    ctx.beginPath();
    ctx.ellipse(500, 498, 222, 40, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cute chamomile blossom & leaf motif on teacup
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = 500 + Math.cos(a) * 34;
      const py = 655 + Math.sin(a) * 34;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(500, 655, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Kitty head peeking out of cup
    ctx.beginPath();
    // Left cheek -> left ear
    ctx.moveTo(352, 492);
    ctx.bezierCurveTo(334, 428, 346, 365, 376, 326);
    ctx.lineTo(372, 226);
    ctx.quadraticCurveTo(374, 206, 392, 218);
    ctx.lineTo(448, 276);
    // Forehead
    ctx.quadraticCurveTo(500, 262, 552, 276);
    // Right ear
    ctx.lineTo(608, 218);
    ctx.quadraticCurveTo(626, 206, 628, 226);
    ctx.lineTo(624, 326);
    // Right cheek
    ctx.bezierCurveTo(654, 365, 666, 428, 648, 492);
    ctx.stroke();

    // Inner ear triangles
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(392, 304);
    ctx.lineTo(392, 250);
    ctx.lineTo(432, 288);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(608, 304);
    ctx.lineTo(608, 250);
    ctx.lineTo(568, 288);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 4.2;

    // Little paws resting on cup rim
    ctx.beginPath();
    ctx.ellipse(396, 514, 34, 22, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(604, 514, 34, 22, -0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(388, 524);
    ctx.lineTo(388, 535);
    ctx.moveTo(404, 524);
    ctx.lineTo(404, 535);
    ctx.moveTo(596, 524);
    ctx.lineTo(596, 535);
    ctx.moveTo(612, 524);
    ctx.lineTo(612, 535);
    ctx.stroke();

    // Kitty eyes, nose, :3 mouth & whiskers
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(440, 388, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(560, 388, 16, 0, Math.PI * 2);
    ctx.stroke();

    // Eye shine circles
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(435, 382, 5, 0, Math.PI * 2);
    ctx.arc(555, 382, 5, 0, Math.PI * 2);
    ctx.stroke();

    // Cute nose & :3 mouth
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(490, 412);
    ctx.lineTo(510, 412);
    ctx.lineTo(500, 424);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(500, 424);
    ctx.quadraticCurveTo(486, 444, 470, 434);
    ctx.moveTo(500, 424);
    ctx.quadraticCurveTo(514, 444, 530, 434);
    ctx.stroke();

    // Whiskers
    ctx.beginPath();
    ctx.moveTo(376, 405);
    ctx.lineTo(318, 392);
    ctx.moveTo(376, 424);
    ctx.lineTo(314, 428);
    ctx.moveTo(624, 405);
    ctx.lineTo(682, 392);
    ctx.moveTo(624, 424);
    ctx.lineTo(686, 428);
    ctx.stroke();

    // Warm steam heart & sparkles above
    ctx.lineWidth = 3.0;
    drawHeart(ctx, 500, 168, 26);
    drawStar(ctx, 258, 286, 20, 7);
    drawStar(ctx, 748, 294, 22, 8);
  }

  function drawTulipHead(ctx, cx, cy, scale, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Front-center cupped petal
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-46, -28, -48, -134, 0, -172);
    ctx.bezierCurveTo(48, -134, 46, -28, 0, 0);
    ctx.stroke();

    // Left outer cupped petal (meets front-center petal at (-22.9, -142.2))
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.bezierCurveTo(-76, -18, -84, -116, -38, -162);
    ctx.quadraticCurveTo(-28, -155, -22.9, -142.2);
    ctx.stroke();

    // Right outer cupped petal (meets front-center petal at (22.9, -142.2))
    ctx.beginPath();
    ctx.moveTo(3, -2);
    ctx.bezierCurveTo(76, -18, 84, -116, 38, -162);
    ctx.quadraticCurveTo(28, -155, 22.9, -142.2);
    ctx.stroke();

    // Back petal peaks nestled in upper clefts
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-36, -159);
    ctx.quadraticCurveTo(-24, -179, -15.1, -155.6);
    ctx.moveTo(36, -159);
    ctx.quadraticCurveTo(24, -179, 15.1, -155.6);
    ctx.stroke();

    // Subtle botanical petal contour veins
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(0, -82, 0, -134);
    ctx.moveTo(-14, -18);
    ctx.quadraticCurveTo(-48, -68, -40, -124);
    ctx.moveTo(14, -18);
    ctx.quadraticCurveTo(48, -68, 40, -124);
    ctx.stroke();

    ctx.restore();
  }

  function drawTulipBud(ctx, cx, cy, scale, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-36, -18, -36, -96, -2, -134);
    ctx.bezierCurveTo(28, -96, 26, -18, 0, 0);
    ctx.stroke();

    // Overlapping outer bud petal edge
    ctx.beginPath();
    ctx.moveTo(3, -4);
    ctx.bezierCurveTo(38, -24, 42, -92, 10, -124);
    ctx.quadraticCurveTo(7, -116, 5, -106);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.quadraticCurveTo(-6, -68, -2, -104);
    ctx.stroke();

    ctx.restore();
  }

  function drawTulips(ctx) {
    // Graceful stems curving down into leaf cluster
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    // Center tall stem
    ctx.moveTo(500, 322);
    ctx.quadraticCurveTo(486, 595, 502, 870);
    // Left tulip stem
    ctx.moveTo(290, 392);
    ctx.bezierCurveTo(328, 542, 412, 692, 464, 870);
    // Right tulip stem
    ctx.moveTo(700, 376);
    ctx.bezierCurveTo(664, 530, 580, 686, 540, 870);
    // Lower-right bud stem
    ctx.moveTo(786, 546);
    ctx.bezierCurveTo(738, 650, 640, 754, 574, 870);
    ctx.stroke();

    // Sweeping broad tulip leaves framing the stems
    ctx.lineWidth = 3.8;
    // Far-left tall arching leaf (broad S-curved belly)
    ctx.beginPath();
    ctx.moveTo(426, 870);
    ctx.bezierCurveTo(265, 768, 178, 610, 176, 462);
    ctx.bezierCurveTo(254, 540, 344, 684, 456, 870);
    ctx.stroke();
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(438, 860);
    ctx.bezierCurveTo(312, 738, 224, 598, 188, 488);
    ctx.stroke();

    // Inner-left folded upright leaf
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(468, 870);
    ctx.bezierCurveTo(400, 750, 368, 622, 386, 504);
    ctx.bezierCurveTo(436, 598, 468, 728, 492, 870);
    ctx.stroke();

    // Inner-right folded upright leaf
    ctx.beginPath();
    ctx.moveTo(516, 870);
    ctx.bezierCurveTo(536, 740, 572, 620, 614, 518);
    ctx.bezierCurveTo(618, 646, 584, 760, 548, 870);
    ctx.stroke();

    // Far-right broad arching leaf (sweeping outward & curling)
    ctx.beginPath();
    ctx.moveTo(580, 870);
    ctx.bezierCurveTo(682, 795, 774, 720, 858, 612);
    ctx.bezierCurveTo(824, 718, 725, 808, 614, 870);
    ctx.stroke();
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(596, 864);
    ctx.bezierCurveTo(698, 794, 784, 724, 844, 632);
    ctx.stroke();

    // Soft mossy earth base curve
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(325, 874);
    ctx.quadraticCurveTo(505, 852, 685, 874);
    ctx.stroke();

    // Tulip blooms & bud
    drawTulipHead(ctx, 500, 326, 1.18, -0.04);
    drawTulipHead(ctx, 290, 394, 1.0, -0.26);
    drawTulipHead(ctx, 700, 378, 1.02, 0.22);
    drawTulipBud(ctx, 786, 548, 0.88, 0.36);
  }

  function drawFrontLily(ctx, cx, cy, scale, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // 3 outer back petals peeking cleanly between the 3 inner front petals
    ctx.lineWidth = 3.8;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 3;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-48.6, -65.0);
      ctx.bezierCurveTo(-52, -118, -22, -152, 0, -172);
      ctx.bezierCurveTo(22, -152, 52, -118, 48.6, -65.0);
      ctx.stroke();

      // Midrib crease & delicate lily speckles
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.quadraticCurveTo(0, -118, 0, -150);
      ctx.stroke();
      for (const [fx, fy] of [[-12, -78], [12, -84]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.lineWidth = 3.8;
      ctx.restore();
    }

    // 3 inner front petals
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(-46, -52, -42, -130, 0, -176);
      ctx.bezierCurveTo(42, -130, 46, -52, 0, -16);
      ctx.stroke();

      // Midrib crease & delicate speckles
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(0, -96, 0, -152);
      ctx.stroke();
      for (const [fx, fy] of [[-12, -58], [13, -64], [-7, -80]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.lineWidth = 3.8;
      ctx.restore();
    }

    // Signature arching stamens & anthers
    ctx.lineWidth = 2.5;
    for (const [ang, len, antherAng] of [
      [-1.08, 66, -0.3],
      [-0.36, 78, 0.2],
      [0.44, 72, -0.2],
      [1.18, 64, 0.35],
      [2.24, 62, 0.15],
      [3.28, 64, -0.25],
    ]) {
      const ex = Math.sin(ang) * len;
      const ey = -Math.cos(ang) * len;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(ex * 0.45 + 6, ey * 0.55 - 8, ex, ey);
      ctx.stroke();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang + antherAng);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Central pistil & stigma
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, -42, 8, -88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -91, 4.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawTrumpetLily(ctx, cx, cy, scale, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Tapered trumpet throat & flared lily petals (side-profile)
    ctx.lineWidth = 3.6;
    // Left flared petal lip curving down to funnel neck
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -45, -42, -90, -88, -124);
    ctx.bezierCurveTo(-52, -134, -24, -112, -16, -86);
    ctx.stroke();

    // Right flared petal lip curving down to funnel neck
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(22, -42, 54, -84, 102, -104);
    ctx.bezierCurveTo(72, -124, 38, -110, 22, -84);
    ctx.stroke();

    // Center upper cupped petal emerging out of trumpet throat
    ctx.beginPath();
    ctx.moveTo(-16, -86);
    ctx.bezierCurveTo(-24, -128, -4, -162, 14, -172);
    ctx.bezierCurveTo(32, -152, 34, -116, 22, -84);
    ctx.stroke();

    // Delicate midribs
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.quadraticCurveTo(-30, -76, -68, -112);
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(38, -68, 80, -96);
    ctx.moveTo(2, -90);
    ctx.quadraticCurveTo(8, -128, 12, -156);
    ctx.stroke();

    // Protruding stamens
    ctx.lineWidth = 2.4;
    for (const [cx1, cy1, tx, ty] of [
      [-14, -74, -36, -152],
      [18, -76, 48, -142],
      [2, -80, 6, -162],
    ]) {
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(cx1, cy1, tx, ty);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(tx, ty, 6.8, 3.0, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawLilyBud(ctx, cx, cy, scale, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-24, -28, -22, -92, 4, -132);
    ctx.bezierCurveTo(24, -88, 22, -26, 0, 0);
    ctx.stroke();

    // Rib seam down bud
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.bezierCurveTo(-8, -48, -4, -88, 4, -126);
    ctx.stroke();

    ctx.restore();
  }

  function drawLilies(ctx) {
    // Arching main botanical stalk & non-overlapping branch pedicels
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    // Main stalk up to upper-right trumpet lily base (656, 336)
    ctx.moveTo(494, 882);
    ctx.bezierCurveTo(510, 735, 558, 565, 656, 336);
    // Branch pedicel curving cleanly up-left to connect behind front lily cleft
    ctx.moveTo(540, 646);
    ctx.quadraticCurveTo(476, 552, 408, 454);
    // Upper-center lily bud pedicel rising cleanly from main stalk (581, 527)
    ctx.moveTo(581, 527);
    ctx.bezierCurveTo(552, 405, 514, 298, 468, 206);
    // Right lower bud pedicel connected at main stalk (552, 608)
    ctx.moveTo(552, 608);
    ctx.quadraticCurveTo(676, 572, 786, 516);
    ctx.stroke();

    // Graceful narrow lance-shaped lily leaves placed cleanly below flowers
    for (const [lx, ly, ang, len, wid] of [
      [505, 818, -1.16, 178, 28],
      [509, 804, 1.12, 168, 26],
      [518, 742, -0.96, 192, 30],
      [525, 718, 1.02, 184, 28],
      [611, 444, 1.16, 134, 22],
    ]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.35, -wid * 0.65, -len * 0.78, 0, -len);
      ctx.bezierCurveTo(wid * 0.65, -len * 0.78, wid, -len * 0.35, 0, 0);
      ctx.stroke();
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -len * 0.84);
      ctx.stroke();
      ctx.restore();
    }

    // Blooms & buds
    drawFrontLily(ctx, 338, 374, 1.06, -0.22);
    drawTrumpetLily(ctx, 656, 336, 1.06, 0.38);
    drawLilyBud(ctx, 468, 206, 0.9, -0.32);
    drawLilyBud(ctx, 786, 516, 0.86, 0.92);
  }

  function drawFlorals(ctx) {
    ctx.lineWidth = 3.8;

    // Main center bloom (cosmos / daisy)
    const cx = 500;
    const cy = 355;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(-32, -96, -34, -158, 0, -166);
      ctx.bezierCurveTo(34, -158, 32, -96, 0, -34);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Stems gathering toward ribbon tie
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(500, 520);
    ctx.quadraticCurveTo(498, 665, 500, 845);
    ctx.moveTo(315, 425);
    ctx.bezierCurveTo(365, 560, 445, 650, 520, 835);
    ctx.moveTo(685, 415);
    ctx.bezierCurveTo(635, 555, 555, 650, 480, 835);
    ctx.stroke();

    // Left side tulip / peony bud
    ctx.save();
    ctx.translate(300, 385);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.bezierCurveTo(-55, 30, -64, -55, -18, -76);
    ctx.quadraticCurveTo(0, -38, 0, -82);
    ctx.quadraticCurveTo(0, -38, 18, -76);
    ctx.bezierCurveTo(64, -55, 55, 30, 0, 44);
    ctx.stroke();
    ctx.restore();

    // Right side bellflower / rosebud
    ctx.save();
    ctx.translate(700, 380);
    ctx.rotate(0.32);
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.bezierCurveTo(-52, 26, -58, -50, -14, -72);
    ctx.quadraticCurveTo(0, -32, 14, -72);
    ctx.bezierCurveTo(58, -50, 52, 26, 0, 42);
    ctx.stroke();
    ctx.restore();

    // Leaves along stems
    for (const [lx, ly, ang, sc] of [
      [395, 575, -0.75, 1.0],
      [615, 565, 0.72, 1.0],
      [410, 695, -0.9, 0.82],
      [590, 685, 0.85, 0.82],
    ]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-36, -34, -36, -98, 0, -124);
      ctx.bezierCurveTo(36, -98, 36, -34, 0, 0);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, -102);
      ctx.stroke();
      ctx.lineWidth = 3.8;
      ctx.restore();
    }

    // Small bow tying bouquet
    drawSingleBow(ctx, 500, 745, 0.58, 0);
  }

  function drawMushrooms(ctx) {
    ctx.lineWidth = 4.0;

    // Mossy ground curve
    ctx.beginPath();
    ctx.moveTo(155, 785);
    ctx.bezierCurveTo(320, 745, 680, 745, 845, 785);
    ctx.stroke();

    // Tall central mushroom stem
    ctx.beginPath();
    ctx.moveTo(455, 495);
    ctx.bezierCurveTo(445, 585, 425, 685, 430, 762);
    ctx.quadraticCurveTo(500, 774, 568, 762);
    ctx.bezierCurveTo(572, 685, 550, 585, 542, 495);
    ctx.stroke();

    // Tall mushroom cap
    ctx.beginPath();
    ctx.moveTo(315, 488);
    ctx.bezierCurveTo(310, 270, 690, 270, 685, 488);
    ctx.bezierCurveTo(615, 522, 385, 522, 315, 488);
    ctx.stroke();

    // Gills under cap
    ctx.lineWidth = 2.8;
    for (let x = 355; x <= 645; x += 28) {
      if (x > 445 && x < 555) continue;
      ctx.beginPath();
      ctx.moveTo(x, 504);
      ctx.lineTo(500 + (x - 500) * 0.45, 478);
      ctx.stroke();
    }

    // Toadstool spots on large cap
    ctx.lineWidth = 3.4;
    for (const [sx, sy, sr] of [
      [420, 392, 30],
      [535, 362, 36],
      [615, 435, 24],
      [372, 446, 20],
      [488, 438, 22],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Left small companion mushroom
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(276, 610);
    ctx.quadraticCurveTo(266, 695, 272, 766);
    ctx.moveTo(324, 610);
    ctx.quadraticCurveTo(334, 695, 326, 762);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(208, 608);
    ctx.bezierCurveTo(214, 505, 386, 505, 392, 608);
    ctx.quadraticCurveTo(300, 628, 208, 608);
    ctx.stroke();
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(276, 566, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(335, 578, 14, 0, Math.PI * 2);
    ctx.stroke();

    // Right small companion mushroom
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(676, 624);
    ctx.quadraticCurveTo(670, 695, 675, 762);
    ctx.moveTo(722, 624);
    ctx.quadraticCurveTo(728, 695, 722, 766);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(622, 622);
    ctx.bezierCurveTo(628, 535, 774, 535, 780, 622);
    ctx.quadraticCurveTo(700, 640, 622, 622);
    ctx.stroke();

    // Cute butterfly above
    ctx.save();
    ctx.translate(690, 245);
    ctx.rotate(-0.25);
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.bezierCurveTo(-55, -52, -72, 6, -8, 4);
    ctx.bezierCurveTo(-58, 18, -42, 54, -6, 16);
    ctx.moveTo(6, -12);
    ctx.bezierCurveTo(55, -52, 72, 6, 8, 4);
    ctx.bezierCurveTo(58, 18, 42, 54, 6, 16);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-3, -24);
    ctx.quadraticCurveTo(-18, -46, -26, -42);
    ctx.moveTo(3, -24);
    ctx.quadraticCurveTo(18, -46, 26, -42);
    ctx.stroke();
    ctx.restore();

    // Little grass blades & sparkles
    ctx.lineWidth = 3.0;
    for (const gx of [215, 395, 600, 775]) {
      ctx.beginPath();
      ctx.moveTo(gx, 765);
      ctx.quadraticCurveTo(gx - 12, 732, gx - 20, 722);
      ctx.moveTo(gx + 8, 765);
      ctx.quadraticCurveTo(gx + 16, 728, gx + 24, 718);
      ctx.stroke();
    }
    drawStar(ctx, 255, 255, 18, 6);
    drawStar(ctx, 515, 180, 16, 5);
  }

  function drawCastle(ctx) {
    ctx.lineWidth = 4.0;

    // Rolling hillside base
    ctx.beginPath();
    ctx.moveTo(140, 815);
    ctx.bezierCurveTo(320, 765, 680, 765, 860, 815);
    ctx.stroke();

    // Main central keep wall with battlements
    ctx.beginPath();
    ctx.moveTo(355, 785);
    ctx.lineTo(355, 455);
    ctx.lineTo(385, 455);
    ctx.lineTo(385, 480);
    ctx.lineTo(425, 480);
    ctx.lineTo(425, 455);
    ctx.lineTo(465, 455);
    ctx.lineTo(465, 480);
    ctx.lineTo(535, 480);
    ctx.lineTo(535, 455);
    ctx.lineTo(575, 455);
    ctx.lineTo(575, 480);
    ctx.lineTo(615, 480);
    ctx.lineTo(615, 455);
    ctx.lineTo(645, 455);
    ctx.lineTo(645, 785);
    ctx.stroke();

    // Tall central spire behind keep
    ctx.beginPath();
    ctx.moveTo(445, 455);
    ctx.lineTo(445, 315);
    ctx.lineTo(555, 315);
    ctx.lineTo(555, 455);
    ctx.stroke();
    // Pointed central roof + flag
    ctx.beginPath();
    ctx.moveTo(432, 315);
    ctx.lineTo(500, 155);
    ctx.lineTo(568, 315);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(500, 155);
    ctx.lineTo(500, 108);
    ctx.lineTo(552, 124);
    ctx.lineTo(500, 140);
    ctx.stroke();

    // Left turret tower
    ctx.beginPath();
    ctx.moveTo(235, 795);
    ctx.lineTo(235, 405);
    ctx.lineTo(335, 405);
    ctx.lineTo(335, 785);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(220, 405);
    ctx.lineTo(285, 255);
    ctx.lineTo(350, 405);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(285, 255);
    ctx.lineTo(285, 215);
    ctx.lineTo(324, 228);
    ctx.lineTo(285, 242);
    ctx.stroke();

    // Right turret tower
    ctx.beginPath();
    ctx.moveTo(665, 785);
    ctx.lineTo(665, 405);
    ctx.lineTo(765, 405);
    ctx.lineTo(765, 795);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(650, 405);
    ctx.lineTo(715, 255);
    ctx.lineTo(780, 405);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(715, 255);
    ctx.lineTo(715, 215);
    ctx.lineTo(754, 228);
    ctx.lineTo(715, 242);
    ctx.stroke();

    // Grand arched wooden gate
    ctx.beginPath();
    ctx.moveTo(435, 780);
    ctx.lineTo(435, 650);
    ctx.bezierCurveTo(435, 575, 565, 575, 565, 650);
    ctx.lineTo(565, 780);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(500, 594);
    ctx.lineTo(500, 778);
    ctx.moveTo(468, 610);
    ctx.lineTo(468, 778);
    ctx.moveTo(532, 610);
    ctx.lineTo(532, 778);
    ctx.stroke();

    // Arched windows
    ctx.lineWidth = 3.2;
    for (const [wx, wy, ww, wh] of [
      [500, 388, 22, 42],
      [285, 495, 20, 38],
      [285, 605, 20, 38],
      [715, 495, 20, 38],
      [715, 605, 20, 38],
    ]) {
      ctx.beginPath();
      ctx.moveTo(wx - ww, wy + wh);
      ctx.lineTo(wx - ww, wy);
      ctx.arc(wx, wy, ww, Math.PI, 0);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.stroke();
    }

    // Crescent moon & stars in sky
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(195, 205, 36, 0.55, Math.PI * 1.65);
    ctx.bezierCurveTo(182, 198, 190, 232, 226, 224);
    ctx.stroke();

    drawStar(ctx, 795, 175, 20, 7);
    drawStar(ctx, 640, 170, 14, 5);
    drawStar(ctx, 370, 195, 15, 5);

    // Soft clouds behind towers
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(145, 345);
    ctx.bezierCurveTo(135, 315, 175, 305, 195, 322);
    ctx.bezierCurveTo(212, 302, 245, 315, 238, 345);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(758, 330);
    ctx.bezierCurveTo(752, 300, 792, 290, 812, 308);
    ctx.bezierCurveTo(834, 292, 868, 306, 858, 334);
    ctx.closePath();
    ctx.stroke();
  }

  function drawBalloon(ctx) {
    ctx.lineWidth = 4.0;

    // Balloon envelope
    ctx.beginPath();
    ctx.moveTo(435, 560);
    ctx.bezierCurveTo(335, 465, 295, 355, 305, 275);
    ctx.bezierCurveTo(320, 155, 420, 115, 500, 115);
    ctx.bezierCurveTo(580, 115, 680, 155, 695, 275);
    ctx.bezierCurveTo(705, 355, 665, 465, 565, 560);
    ctx.closePath();
    ctx.stroke();

    // Vertical panel ribs
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(500, 115);
    ctx.lineTo(500, 560);
    ctx.moveTo(500, 115);
    ctx.bezierCurveTo(405, 160, 385, 350, 462, 560);
    ctx.moveTo(500, 115);
    ctx.bezierCurveTo(595, 160, 615, 350, 538, 560);
    ctx.stroke();

    // Decorative horizontal scallop band
    ctx.beginPath();
    ctx.moveTo(316, 338);
    for (let x = 316; x < 684; x += 46) {
      ctx.quadraticCurveTo(x + 23, 362, Math.min(684, x + 46), 338);
    }
    ctx.stroke();

    // Ropes down to woven basket
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(445, 560);
    ctx.lineTo(458, 650);
    ctx.moveTo(555, 560);
    ctx.lineTo(542, 650);
    ctx.moveTo(475, 560);
    ctx.lineTo(480, 650);
    ctx.moveTo(525, 560);
    ctx.lineTo(520, 650);
    ctx.stroke();

    // Basket
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.roundRect(448, 650, 104, 86, 12);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(448, 676);
    ctx.lineTo(552, 676);
    ctx.moveTo(448, 706);
    ctx.lineTo(552, 706);
    ctx.stroke();

    // Puffy clouds & distant birds
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(155, 505);
    ctx.bezierCurveTo(125, 480, 152, 436, 192, 448);
    ctx.bezierCurveTo(212, 412, 272, 418, 282, 456);
    ctx.bezierCurveTo(318, 452, 335, 494, 300, 512);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(695, 610);
    ctx.bezierCurveTo(672, 586, 700, 545, 738, 558);
    ctx.bezierCurveTo(758, 526, 814, 534, 822, 568);
    ctx.bezierCurveTo(855, 568, 868, 608, 835, 618);
    ctx.closePath();
    ctx.stroke();

    // Tiny birds
    ctx.lineWidth = 2.8;
    for (const [bx, by] of [[210, 215], [260, 185], [785, 240]]) {
      ctx.beginPath();
      ctx.moveTo(bx - 18, by + 4);
      ctx.quadraticCurveTo(bx - 8, by - 10, bx, by + 2);
      ctx.quadraticCurveTo(bx + 8, by - 10, bx + 18, by + 4);
      ctx.stroke();
    }
  }

  function drawLighthouse(ctx) {
    ctx.lineWidth = 4.0;

    // Horizon & gentle ocean waves
    ctx.beginPath();
    ctx.moveTo(130, 725);
    ctx.bezierCurveTo(240, 700, 340, 745, 460, 720);
    ctx.bezierCurveTo(580, 695, 710, 745, 870, 718);
    ctx.stroke();

    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(150, 785);
    ctx.bezierCurveTo(280, 760, 410, 810, 540, 782);
    ctx.bezierCurveTo(660, 758, 760, 804, 855, 780);
    ctx.stroke();

    // Rocky headland cliff
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(220, 722);
    ctx.bezierCurveTo(255, 645, 315, 620, 385, 622);
    ctx.lineTo(615, 622);
    ctx.bezierCurveTo(675, 625, 725, 665, 755, 722);
    ctx.stroke();

    // Lighthouse tapered tower
    ctx.beginPath();
    ctx.moveTo(430, 622);
    ctx.lineTo(456, 275);
    ctx.lineTo(544, 275);
    ctx.lineTo(570, 622);
    ctx.stroke();

    // Stripes along tower
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(448, 390);
    ctx.lineTo(552, 390);
    ctx.moveTo(440, 505);
    ctx.lineTo(560, 505);
    ctx.stroke();

    // Balcony gallery
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.roundRect(440, 255, 120, 20, 6);
    ctx.stroke();

    // Lantern room + dome roof
    ctx.beginPath();
    ctx.rect(462, 185, 76, 70);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(452, 185);
    ctx.bezierCurveTo(465, 130, 535, 130, 548, 185);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(500, 144);
    ctx.lineTo(500, 118);
    ctx.stroke();

    // Light rays + warm sun
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(445, 212);
    ctx.lineTo(295, 182);
    ctx.moveTo(445, 226);
    ctx.lineTo(315, 258);
    ctx.moveTo(555, 212);
    ctx.lineTo(705, 182);
    ctx.moveTo(555, 226);
    ctx.lineTo(685, 258);
    ctx.stroke();

    // Arched door at base
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(482, 622);
    ctx.lineTo(482, 565);
    ctx.arc(500, 565, 18, Math.PI, 0);
    ctx.lineTo(518, 622);
    ctx.stroke();

    // Sun & seagulls
    ctx.beginPath();
    ctx.arc(765, 295, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    for (const [bx, by] of [[240, 325], [295, 295], [690, 385]]) {
      ctx.beginPath();
      ctx.moveTo(bx - 16, by + 4);
      ctx.quadraticCurveTo(bx - 7, by - 9, bx, by + 2);
      ctx.quadraticCurveTo(bx + 7, by - 9, bx + 16, by + 4);
      ctx.stroke();
    }
  }

  function drawFox(ctx) {
    ctx.lineWidth = 4.2;

    // Cozy sleeping curled body
    ctx.beginPath();
    ctx.moveTo(315, 580);
    ctx.bezierCurveTo(275, 410, 445, 325, 610, 385);
    ctx.bezierCurveTo(735, 430, 755, 585, 650, 665);
    ctx.bezierCurveTo(560, 735, 380, 730, 305, 650);
    ctx.stroke();

    // Fluffy curled tail wrapping across the front
    ctx.beginPath();
    ctx.moveTo(645, 645);
    ctx.bezierCurveTo(740, 690, 745, 775, 615, 782);
    ctx.bezierCurveTo(495, 788, 395, 745, 335, 695);
    ctx.bezierCurveTo(375, 660, 445, 662, 488, 692);
    ctx.stroke();

    // Fluffy white tail-tip zigzag
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(368, 676);
    ctx.lineTo(394, 704);
    ctx.lineTo(378, 725);
    ctx.stroke();

    // Fox head resting on paws
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(335, 530);
    ctx.bezierCurveTo(265, 515, 225, 575, 255, 622);
    ctx.bezierCurveTo(285, 668, 375, 675, 445, 635);
    ctx.bezierCurveTo(510, 598, 515, 515, 455, 485);
    ctx.stroke();

    // Pointy ears
    ctx.beginPath();
    ctx.moveTo(328, 520);
    ctx.lineTo(295, 422);
    ctx.quadraticCurveTo(298, 405, 315, 415);
    ctx.lineTo(378, 476);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(418, 475);
    ctx.lineTo(445, 392);
    ctx.quadraticCurveTo(458, 380, 466, 398);
    ctx.lineTo(476, 495);
    ctx.stroke();

    // Inner ear accents
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(324, 494);
    ctx.lineTo(312, 442);
    ctx.lineTo(354, 478);
    ctx.stroke();

    // Cheek fur & closed peaceful eyes & button nose
    ctx.beginPath();
    ctx.moveTo(270, 610);
    ctx.quadraticCurveTo(325, 590, 395, 625);
    ctx.stroke();

    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(335, 560, 18, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(418, 558, 18, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(260, 608, 10, 0, Math.PI * 2);
    ctx.stroke();

    // Autumn leaves & stars around sleeping fox
    ctx.lineWidth = 3.0;
    for (const [lx, ly, rot] of [[195, 325, -0.5], [765, 345, 0.6], [790, 560, -0.3]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(-24, -14, -24, 18, 0, 34);
      ctx.bezierCurveTo(24, 18, 24, -14, 0, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 44);
      ctx.stroke();
      ctx.restore();
    }
    drawStar(ctx, 575, 235, 18, 6);
    drawStar(ctx, 215, 735, 16, 5);
  }

  function drawButterfly(ctx) {
    ctx.lineWidth = 4.0;

    // Body
    ctx.beginPath();
    ctx.ellipse(500, 495, 18, 128, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(500, 355, 22, 0, Math.PI * 2);
    ctx.stroke();

    // Antennae
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(492, 336);
    ctx.bezierCurveTo(465, 265, 425, 235, 395, 245);
    ctx.moveTo(508, 336);
    ctx.bezierCurveTo(535, 265, 575, 235, 605, 245);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(392, 247, 7, 0, Math.PI * 2);
    ctx.arc(608, 247, 7, 0, Math.PI * 2);
    ctx.stroke();

    // Symmetrical upper & lower wings
    ctx.lineWidth = 4.0;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(500, 460);
      ctx.scale(dir, 1);

      // Upper wing
      ctx.beginPath();
      ctx.moveTo(16, -35);
      ctx.bezierCurveTo(115, -195, 325, -210, 345, -75);
      ctx.bezierCurveTo(355, 15, 235, 65, 18, 25);
      ctx.stroke();

      // Lower swallowtail wing
      ctx.beginPath();
      ctx.moveTo(18, 25);
      ctx.bezierCurveTo(195, 45, 265, 175, 205, 245);
      ctx.bezierCurveTo(172, 282, 152, 340, 128, 355);
      ctx.bezierCurveTo(106, 315, 92, 265, 58, 242);
      ctx.bezierCurveTo(28, 220, 14, 150, 16, 75);
      ctx.stroke();

      // Wing decorative stained-glass panels
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(175, -75, 82, 46, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(265, -45, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(125, 145, 52, 34, 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(178, 205, 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4.0;
      ctx.restore();
    }

    // Little botanical leaves framing bottom corners
    ctx.lineWidth = 3.2;
    for (const [bx, by, rot] of [[210, 775, 0.4], [790, 775, -0.4]]) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 60);
      ctx.bezierCurveTo(-34, 15, -34, -45, 0, -75);
      ctx.bezierCurveTo(34, -45, 34, 15, 0, 60);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSailboat(ctx) {
    ctx.lineWidth = 4.0;

    // Warm sun above horizon
    ctx.beginPath();
    ctx.arc(735, 255, 62, 0, Math.PI * 2);
    ctx.stroke();

    // Horizon line
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(130, 645);
    ctx.lineTo(870, 645);
    ctx.stroke();

    // Layered watercolor wave arcs
    for (const [y0, amp] of [[705, 22], [768, 20], [826, 16]]) {
      ctx.beginPath();
      ctx.moveTo(130, y0);
      for (let x = 130; x < 870; x += 148) {
        ctx.quadraticCurveTo(x + 37, y0 - amp, x + 74, y0);
        ctx.quadraticCurveTo(x + 111, y0 + amp, Math.min(870, x + 148), y0);
      }
      ctx.stroke();
    }

    // Boat hull
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(275, 590);
    ctx.lineTo(725, 590);
    ctx.bezierCurveTo(695, 665, 635, 695, 500, 695);
    ctx.bezierCurveTo(365, 695, 305, 665, 275, 590);
    ctx.closePath();
    ctx.stroke();

    // Hull stripe
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(295, 632);
    ctx.lineTo(705, 632);
    ctx.stroke();

    // Mast & boom
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(495, 590);
    ctx.lineTo(495, 165);
    ctx.moveTo(495, 530);
    ctx.lineTo(705, 530);
    ctx.stroke();

    // Mainsail
    ctx.beginPath();
    ctx.moveTo(495, 185);
    ctx.bezierCurveTo(605, 295, 675, 425, 700, 524);
    ctx.lineTo(495, 524);
    ctx.closePath();
    ctx.stroke();

    // Jib foresail
    ctx.beginPath();
    ctx.moveTo(475, 220);
    ctx.bezierCurveTo(395, 335, 335, 435, 305, 540);
    ctx.lineTo(475, 540);
    ctx.closePath();
    ctx.stroke();

    // Top pennant flag
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(495, 165);
    ctx.lineTo(445, 180);
    ctx.lineTo(495, 195);
    ctx.stroke();

    // Soft sky clouds
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(175, 285);
    ctx.bezierCurveTo(155, 255, 195, 225, 232, 240);
    ctx.bezierCurveTo(255, 212, 312, 220, 318, 255);
    ctx.bezierCurveTo(348, 258, 355, 292, 320, 298);
    ctx.closePath();
    ctx.stroke();
  }

  const DRAWERS = {
    unicorn: drawUnicorn,
    bows: drawBows,
    kitty: drawKitty,
    florals: drawFlorals,
    tulips: drawTulips,
    lilies: drawLilies,
    mushrooms: drawMushrooms,
    castle: drawCastle,
    balloon: drawBalloon,
    lighthouse: drawLighthouse,
    fox: drawFox,
    butterfly: drawButterfly,
    sailboat: drawSailboat,
  };

  /**
   * Draw a template centered & aspect-fitted onto any Canvas2D context (width x height).
   */
  function drawTemplate(ctx, templateId, width, height, strokeColor = '#2e2925') {
    ctx.clearRect(0, 0, width, height);
    const drawer = DRAWERS[templateId];
    if (!drawer) return false;

    const minDim = Math.min(width, height);
    const scale = (minDim * 0.86) / 1000;
    const offsetX = (width - 1000 * scale) * 0.5;
    const offsetY = (height - 1000 * scale) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = 'transparent';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawer(ctx);
    ctx.restore();
    return true;
  }

  /**
   * Generate an RGBA alpha/ink canvas at exact simulation dimensions.
   */
  function createInkCanvas(templateId, width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    drawTemplate(ctx, templateId, width, height, '#2e2925');
    return c;
  }

  Aquarelle.Templates = {
    CATEGORIES,
    LIST: TEMPLATES,
    BY_ID: TEMPLATE_BY_ID,
    drawTemplate,
    createInkCanvas,
  };
})(window);
