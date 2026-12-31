# El Fergel · Portraits and battle sprites

Open [index.html](index.html) locally to compare portraits, preview the animations or inspect individual frames. Use 1× at 100% browser zoom for native sizing. The preview uses whole-number scaling and pixelated rendering.

The portraits have transparent backgrounds. Each 128 × 128 Aseprite document separates the eyes and mouth from the rest of the painting. The portrait sheet is arranged in three columns, with warrior, archer and mage above pirate, thief and lancer.

Both sprite sizes were drawn on their own grids. Each Aseprite file includes an idle loop and a right-facing attack. The matching lossless WebP strips run from left to right with no padding. The first frame of an attack matches the starting idle pose. Timing lives in the Aseprite files and the preview.

| Size | Idle durations in ms | Attack durations in ms |
| --- | --- | --- |
| 32 × 32 | 480, 180, 90, 250 | 140, 90, 150, 90, 110, 140 |
| 16 × 16 | 480, 320 | 140, 160, 110, 150 |

The artwork is isolated from the game. The two preview sizes share one display scale in the GIF. The HTML preview lets you change scale and playback speed independently.

## Portrait production

Built-in image generation produced the portrait painting from the previous character sheet and the original game portraits. Aseprite handled native 128-pixel export, palette reduction, facial layers and transparency. The animation drawings use separate native pixel grids in Aseprite. Codixel produced the preview sheets and GIF.

### Portrait prompt

```text
Create one transparent El Fergel RPG dialogue portrait atlas by repainting reference image 1 in the distinctive hand-painted pixel style of reference image 2. Image 1 is the edit target with all six characters in the correct arrangement. Image 2 shows the ORIGINAL five portraits painted by the game artist and is the master style and personality reference. Keep all six identities and class costume colors from image 1, but use the organic silhouettes, expressive hat angles, whimsical proportions, warm weathered shading and light of image 2. Make them feel fully dimensional, quiet, charming and lovingly painted at the scale of a tiny 128 pixel RPG portrait. Rich clusters of short painterly pixel brush marks and stepped pixels, half-tones, directional highlights with soft bounce light and strong colored cast shadows on smooth cream faces from hats. Deep sculptural shading and overlapping simple folds in fabric. No black contour around everything. NO thick cartoon ink, NO flat cel-shaded regions, no glossy vector finish. Very simple clothing and minimal decoration.
Landscape 3:2 sheet. EXACTLY 6 isolated square portrait sprites in a regular 3-column by 2-row grid with absolutely transparent background. No grid lines, no borders or captions. Leave a small clear gutter between sprites horizontally and vertically. Each bust is large within its square and has a flat cropped base near the bottom of its cell, hat fully visible, upper torso only. No ovals or badges. Characters are solid cream-colored, round, neckless, bean-shaped people, like the references. Tiny pin-dot dark eyes and a tiny dash mouth. NO nose or ears, hair, human anatomy, floating effects, spirits, flames, supernatural effects or sheet drapery. All face slightly left like originals.
Top L warrior wearing weathered olive round steel helmet and soft vermilion scarf; top center archer in tall simple golden pointed hat with purple band and broad drooping unbroken brim over half-lidded eyes, ochre coat and quiver; top right mage with huge soft curled ochre wizard hat, its folded tip curls over itself like image 2, two pinprick golden eyes in deep shade beneath brim, raised blue-black collar trimmed red. Bottom L quiet buccaneer whose plain angular red hat slants low over one eye, plain red suit with a simple ivory collar as image 2, no Victorian details; bottom center sly thief with orange knotted headscarf trailing right, squinting, high mustard collar and red trim; bottom right lancer with blue steel helmet, short flowing turquoise crest above, dark teal scarf with spear point visible at his right. No holes in hats, no elaborate costumes or trim. Preserve empty background alpha.
```
