/*
 * A Closer Look (exhibition) — asset manifest.
 * Every specimen is matched to its files by filename, initial letter AND visual content (checked by stitching each
 * family's four slices back together and comparing them with the parent image). Originals keep their own names.
 *
 *   whole   web/whole/X.jpg   web-sized copy of Whole10 (made by tools/prepare-images.sh)
 *   square  web/square/X.jpg  web-sized copy of Whole10_square   -> slices in Whole10_square_closer4 (_01.._04)
 *   zoom    web/zoom/X.jpg    web-sized copy of Whole10_zoom     -> slices in Whole10_zoom_closer4  (_01.._04)
 *   Slice numbers: _01 top left, _02 top right, _03 bottom left, _04 bottom right.
 *
 * A family (one parent + its four slices) is only used by the mosaic and "Take a Closer Look" once all five files
 * have loaded; an incomplete family is left out automatically (js/main.js).
 * Text: from "A Closer Look FINALLLLLL.pdf" / acloserl00k_reference.svg, unchanged.
 */
window.ACL_MANIFEST = (() => {
  const SQ = 'Whole10_square_closer4/', ZM = 'Whole10_zoom_closer4/';
  const four = (base) => [1, 2, 3, 4].map((q) => `${base}_0${q}.jpg`);
  const S = (id, name, subtitle, body, size, files) => ({
    id, name, subtitle, body, size,                         // size: original Whole10 pixel size (aspect ratio)
    whole: `web/whole/${id}${['J', 'S', 'T', 'W'].includes(id) ? '-updated' : ''}.jpg`,
    source: files.whole,                                    // original file in Whole10
    families: {
      square: { parent: `web/square/${id}.jpg`, source: files.square, slices: four(SQ + files.sq4) },
      zoom: { parent: `web/zoom/${id}.jpg`, source: files.zoom, slices: four(ZM + files.zm4) },
    },
  });

  const specimens = [
    S('A', 'Ailanthus Webworm Moth', 'Intricate Wing Scales',
      'The Ailanthus webworm moth features bright orange wings decorated with intricate black and white markings. These distinctive patterns are formed by thousands of tiny overlapping scales, creating a visually striking composition of color and texture that may also help warn predators.',
      [6240, 4160], { whole: 'Whole10/A.jpg', square: 'Whole10_square/A.jpg', sq4: 'A1', zoom: 'Whole10_zoom/A_Background.png', zm4: 'A_Background' }),
    S('B', 'Blistered Pearls', 'Iridescence in Nacre',
      'Unlike free pearls, blister pearls develop while remaining attached to the inner surface of an oyster shell. As successive layers of shell material gradually accumulate, rounded pearl-like formations become an integral part of the shell, creating smooth surfaces and shimmering, iridescent textures.',
      [6240, 3504], { whole: 'Whole10/2nd B.png', square: 'Whole10_square/2nd B.jpg', sq4: '2nd-B', zoom: 'Whole10_zoom/B_Background.png', zm4: 'B_Background' }),
    S('C', 'Chrysocolla', 'Copper-Rich Formations',
      'Chrysocolla is a hydrated copper silicate mineral characterized by its vivid turquoise color. In copper-rich environments, the mineral develops rounded, bubble-like formations with intricate surface textures. Variations in its mineral composition create a rich interplay of color, texture, and form.',
      [6240, 4160], { whole: 'Whole10/C.jpg', square: 'Whole10_square/C.jpg', sq4: 'C1', zoom: 'Whole10_zoom/C_Background.png', zm4: 'C_Background' }),
    S('D', 'Dried Soil', 'Patterns of Surface Tension',
      'Originally a wet soil sample, this specimen dried into intricate, maze-like patterns shaped by surface tension. Captured by Mary Connell using a Macropod imaging system with a petrographic analyzer attachment, the image reveals the unexpected complexity of this natural drying process.',
      [6240, 4160], { whole: 'Whole10/2nd D.png', square: 'Whole10_square/D.jpg', sq4: 'D1', zoom: 'Whole10_zoom/2nd D 1.jpg', zm4: 'D1' }),
    S('J', 'Jewel Beetle', 'Metallic Iridescence',
      'Jewel beetles belong to the family Buprestidae, known for their brilliant, often iridescent colors. Their striking appearance results from a combination of pigments and microscopic structures that interact with light, producing vivid metallic reflections across their patterned outer shells.',
      [4432, 2980], { whole: 'Whole10/J.jpg', square: 'Whole10_square/J.jpg', sq4: 'J1', zoom: 'Whole10_zoom/J_Background.png', zm4: 'images/J_Background' }),
    S('L', 'Lava Balloon', 'Gas-Formed Cavities',
      'The highly porous, irregular surface of this volcanic specimen reveals the effects of trapped gas within molten lava. As the lava gradually cools and solidifies, expanding gas bubbles can leave behind cavities of varying sizes and distinct shapes, creating intricate textures and unusual natural forms.',
      [6603, 3714], { whole: 'Whole10/L.jpg', square: 'Whole10_square/L.jpg', sq4: 'L1', zoom: 'Whole10_zoom/L 拷贝.jpg', zm4: 'L-拷贝' }),
    S('R', 'Rainbow Weevil', 'Structural Coloration',
      'Native to the Philippines, this weevil displays brilliant blue, green, and yellow scales across its dark body. Its vibrant appearance comes from unique structural coloration, where microscopic structures within the individual scales reflect specific wavelengths of light to produce striking and intricate patterns.',
      [6240, 4160], { whole: 'Whole10/R.jpg', square: 'Whole10_square/R.jpg', sq4: 'R1', zoom: 'Whole10_zoom/R 拷贝.jpg', zm4: 'R-拷贝' }),
    S('S', 'Snail Shell', 'The Hidden Architecture of a Shell',
      'Microscopic bumps on snail shells can help water collect and wash away oily substances and dirt. This natural self-cleaning property has inspired the development of silica-based coatings for buildings, demonstrating how tiny biological structures can influence human design and technology.',
      [5374, 4126], { whole: 'Whole10/4th S.jpg', square: 'Whole10_square/4th S.jpg', sq4: 'S1', zoom: 'Whole10_zoom/4th S 拷贝.jpg', zm4: '4th-S-拷贝' }),
    S('T', 'Thanksgiving Cactus', 'Within the Petals',
      'The Thanksgiving cactus is a popular flowering houseplant often mistaken for the Christmas cactus (Schlumbergera × buckleyi). Its brilliant pink flowers feature beautifully layered petals and delicate reproductive structures, revealing intricate natural forms and subtle textures when viewed up close.',
      [6240, 3504], { whole: 'Whole10/T Other.png', square: 'Whole10_square/T Other.jpg', sq4: 'T1', zoom: 'Whole10_zoom/T_Background.png', zm4: 'T_Background' }),
    S('W', 'White M Hairstreak', 'The Brilliance of Blue',
      'Found in Rhode Island, the White M hairstreak butterfly has grayish-brown undersides marked with delicate white lines and small colored spots. When its wings fully open, brilliant metallic blue scales become visible, revealing a particularly striking example of structural coloration in nature.',
      [7046, 5724], { whole: 'Whole10/W.jpg', square: 'Whole10_square/W.jpg', sq4: 'W1', zoom: 'Whole10_zoom/W 拷贝.jpg', zm4: 'W-拷贝' }),
  ];

  // One family per specimen and image set: key "A-square", "A-zoom", …
  const families = [];
  specimens.forEach((s) => ['square', 'zoom'].forEach((set) => {
    const f = s.families[set];
    families.push({ key: `${s.id}-${set}`, specimen: s.id, set, parent: f.parent, slices: f.slices });
  }));

  return {
    specimens,
    families,
    collectionOrder: ['A', 'B', 'C', 'D', 'J', 'L', 'R', 'S', 'T', 'W'],
    slots: { TL: 1, TR: 2, BL: 3, BR: 4 },               // slot -> slice number
  };
})();
