# El Fergel · Clay portrait recipe

## Reusable request

> Paint [name] in the El Fergel v2 matte clay portrait style. Use my sketch for the design and the [v2 portraits](../v2/portraits/portrait-atlas.png) for the rendering. Sculpt a round, neckless cream body with tiny eyes and a minimal mouth. Use warm upper-left light, soft colored shadows, broad fabric folds and small clusters of visible pixel brushwork. Preserve [distinctive features]. Give me [states] in exactly the same pose and framing. Export transparent 128 × 128 dialogue busts with a clean flat bottom edge, lossless WebP and editable Aseprite layers. Keep the files separate and show a preview at game size.

For a new chat, attach the sketch and the [v2 portrait sheet](../v2/portraits/portrait-atlas.png). In this workspace you can refer to `worldTest/assets/fergel-review/v2/portraits/portrait-atlas.png`. The [story sheet](story-atlas.png) provides examples of expressions, fire and transformations.

## Details that matter

- Give the body rounded volume with a bright warm plane, a soft transition and a deeper colored shadow. Save the sharpest dark accents for eyes, overlaps and clasps.
- Keep the surface matte. Use small clusters of stepped brush marks, restrained texture and broad shapes that read at 128 pixels. Avoid heavy outlines, shiny plastic, airbrushed gradients and intricate trim.
- Follow the sketch's silhouette, face and costume. The regular characters have smooth, solid bodies, without human anatomy, sheet-like drapery or floating effects. Let the individual design specify any exceptions.
- For a transformation, give the eye count, scar side as seen by the viewer, clothing colors and the exact features that stay fixed. For fire, specify whether the body itself changes or a flame is separate.
- Keep the crown of the head and the outside silhouette inside the frame. Crop the upper torso along the bottom of the square. Check the edges on light and dark backgrounds and use whole-number zoom.

## These characters

The [preview](index.html) lets you switch Dorin between two and four eyes, Galahad between his normal and fire forms, and Guiscard between his unscarred and scarred portraits. Named frames in each Aseprite file contain the alternate dialogue states.

- Dorin has a slightly wicked smile and a smooth, bare body. The second pair of eyes echoes Ashlesh's hollow rings. Ashlesh is a tangle of smiling faces, including the upside-down one.
- Sir Guillerm and San Jorge wear nasal helmets. A length of rope pinches each cloth sack into two rounded compartments.
- Galahad's eyebrows pinch together in anger. Only Galahad takes a fire form. Guiscard's scar crosses the eye on the viewer's left.
- Cyprian's peaked helmet closes over his face. Aldous's forms an open diamond. Iay has a diagonal fringed wrap, Stella tilts her head above a knotted sash and Razy wears a wide rolled hat and large beads.

The colors are proposals based on the v2 palette. The sketches supplied the silhouettes. I used warm bronze and cool steel to distinguish the knights, red for Galahad's cloak, moss green for Guiscard, indigo and saffron for Iay, dusty rose for Stella, and ochre and plum for Razy.

The transparent [atlas](story-atlas.png) has seven columns and two rows of 128 × 128 cells. The [JSON coordinates](story-atlas.json) use the top-left corner as the origin. Lossless WebP files are in `portraits`, PNGs in `png` and editable documents in `aseprite`.

The built-in image generator painted the source sheets. Aseprite handled framing, palette reduction, facial layers and exports. Codixel produced the labelled preview. The [generation notes](generation-prompts.md) contain the production prompts.
