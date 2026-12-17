/*
 * A Closer Look (exhibition) — central layout configuration.
 * Lengths are design pixels of the 1476 px wide desktop reference (acloserl00k_reference.svg), relative to the
 * top-left of their own section. Sections 02–06 are scaled as a whole to fit one viewport (width AND height), never
 * above maxScale. Text baselines are given in design px; font sizes in design px.
 * The map uses its own units: pixels of the reference's map artwork (1580 x 544), shown 1476 design px wide.
 * This file is rewritten by the developer tuning panel's "Apply / Save Final Layout" button
 * (local dev server only). Keep it valid JSON after the "=" sign.
 */
window.ACL_LAYOUT = {
  "page": {
    "width": 1476,
    "bg": "#FDFCF8",
    "text": "#231F20",
    "narrowWidth": 760
  },
  "mosaic": {
    "startDelayMs": 1000,
    "tileMinMs": 600,
    "tileMaxMs": 900,
    "letterShare": 0.5,
    "letterSpreadMs": 520,
    "letterStepMs": 70
  },
  "landing": {
    "logoColor": "#FFFAFA",
    "logoX": 76.2,
    "logoY": 159.1,
    "logoWidth": 1312.3,
    "narrowLogoWidth": 0.86
  },
  "description": {
    "height": 981,
    "maxScale": 1,
    "size": 24.5,
    "lineHeight": 29.55,
    "infoCenterX": 367.6,
    "infoBaseline": 174.6,
    "exploreBaseline": 415.4,
    "logoX": 193,
    "logoY": 710.6,
    "logoWidth": 353.8,
    "headingX": 852,
    "headingY": 90.1,
    "headingWidth": 497.8,
    "bodyX": 852,
    "bodyBaseline": 233.4,
    "bodyWidth": 560,
    "creditsX": 852,
    "creditsBaseline": 757.3,
    "creditsSize": 15.68,
    "creditsLineHeight": 19.15,
    "creditsGroupGap": 15.8
  },
  "collection": {
    "height": 980,
    "maxScale": 1,
    "left": 162,
    "colStep": 255.8,
    "width": 132.8,
    "top": 287.5,
    "rowStep": 291
  },
  "closeLook": {
    "height": 981,
    "maxScale": 1,
    "lineWidth": 1.3,
    "lineOpacity": 0.7,
    "lineColor": "#6E6465",
    "initial": {
      "TL": "A-square",
      "TR": "S-square",
      "BL": "T-square",
      "BR": "W-square"
    },
    "slots": {
      "TL": { "big": { "x": 200, "y": 33.5, "size": 297.35 }, "small": { "x": 563, "y": 328.5, "size": 119.54 } },
      "TR": { "big": { "x": 943, "y": 31.5, "size": 297.35 }, "small": { "x": 760, "y": 330.5, "size": 119.54 } },
      "BL": { "big": { "x": 206, "y": 651.5, "size": 297.35 }, "small": { "x": 566, "y": 531.5, "size": 119.54 } },
      "BR": { "big": { "x": 942, "y": 650.5, "size": 297.35 }, "small": { "x": 758, "y": 530.5, "size": 119.54 } }
    },
    "portrait": {
      "width": 800,
      "height": 1300,
      "slots": {
        "TL": { "big": { "x": 30, "y": 40, "size": 330 }, "small": { "x": 270, "y": 520, "size": 120 } },
        "TR": { "big": { "x": 440, "y": 40, "size": 330 }, "small": { "x": 410, "y": 520, "size": 120 } },
        "BL": { "big": { "x": 30, "y": 930, "size": 330 }, "small": { "x": 270, "y": 660, "size": 120 } },
        "BR": { "big": { "x": 440, "y": 930, "size": 330 }, "small": { "x": 410, "y": 660, "size": 120 } }
      }
    }
  },
  "specimens": {
    "height": 1128.0,
    "maxScale": 1,
    "imageWidth": 810,
    "top": 70,
    "titleSize": 49,
    "titleBaseline": 102,
    "subtitleSize": 34.15,
    "subtitleBaseline": 159.2,
    "bodySize": 24.9,
    "bodyLineHeight": 30,
    "bodyBaseline": 204.8
  },
  "map": {
    "height": 560,
    "maxScale": 1,
    "textSize": 13.66,
    "textLineHeight": 16.5,
    "listSize": 13.7,
    "listLineHeight": 20.6,
    "numberSize": 16,
    "thumb": 56,
    "footer": {
      "size": 15.68,
      "lineHeight": 19.15,
      "marginX": 46.7,
      "marginBottom": 40,
      "logoWidth": 120
    }
  }
};
