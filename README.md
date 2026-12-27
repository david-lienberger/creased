# creased

Invents invoices and photographs them: folded, crumpled, held at an angle, half in the shade. And because it
made them, it knows what every word says, what it means and where in the photo it is.

For testing and training document readers without anybody's private papers.

[![The name on a sheet of paper that gets crumpled](docs/creased.gif)](docs/creased.mp4)

**[Watch the film](docs/creased.mp4)** (40 seconds, with sound). All the paper in it was made by this program, and the
reading rates in it are measured: [`docs/video`](docs/video).

![A made-up invoice, folded and half in the shade, with every word framed](docs/steps/10-truth.jpg)

    npm install
    node src/cli.ts make out                             # one invoice, everything at random
    node src/cli.ts make examples/striped.json out --jobs 4
    node src/cli.ts photo letter.pdf out --preset train   # or photograph a PDF of your own

Node 22.18 or newer. No model, no graphics card, no network.

## Why creased

- **One thing at a time.** Change the language, the font or the shadow, and not a crease moves. Shake the camera a
  little more, and nothing else is different: Tesseract, just as it comes, reads 91 % of the words right without shake,
  87 % at 4 pixels, 29 % at 8. When does your reader give up?
- **Deterministic.** That works because the same seed gives the same files, byte for byte: photo, PDF and answers.
  Linux, macOS and Windows make the same ones, which is tested with every push. A test that failed yesterday fails
  today, on the same pixel. A bug report is one line: `--seed 42 --preset pocket`.
- **A thousand cost nothing.** It runs on your own computer: no cloud, no bill, no quota.
- **The answers are included.** Every word, what it means and where it is, calculated and not labelled by hand.

Photos of your own are real, but somebody has to take them and type in what they say. Do keep a few for the final
test: these here are calculated, not taken. And [image generators](#why-not-an-image-generator)?

## What comes out

For every invoice, as chosen in `output`:

| file          | what                                                                        |
| ------------- | --------------------------------------------------------------------------- |
| `demo-1.pdf`  | the invoice                                                                 |
| `…-p1.png`    | page 1 as it left the computer                                              |
| `…-p1.jpg`    | page 1 as a phone photo                                                     |
| `demo-1.json` | the truth: every setting, the invoice as data, every word with four corners |

A word in the truth file:

    { "text": "12.95", "field": "lines.1.amount", "corners": [[1565.1, 1012.9], [1646.9, 1014.7], [1646.4, 1040.4], [1564.5, 1038.6]] }

Amounts are whole hundredths, so there is nothing to round: `1295`.

## Recipes

A recipe is a JSON file. Whatever it does not mention is drawn at random. A value can be fixed, a
choice, or a range:

    {
      "seed": "demo",
      "count": 100,
      "output": ["photo", "truth"],
      "invoice": {
        "language": { "oneOf": ["de", "fr"] },
        "lines": { "from": 5, "to": 12, "step": 1 },
        "mistake": "sum"
      },
      "photo": { "preset": "train", "camera": { "roll": 4 } }
    }

- **Invoice:** language (de, en, fr, it), trade, your own `goods`, currency, number of lines,
  columns and their order, number and date format, VAT, discount, rounding, font, size, table style.
  All of it with its defaults: [`src/invoice.ts`](src/invoice.ts).
- **Mistakes on purpose:** a wrong line, a wrong sum, a line charged twice. The truth file says
  where and what would be right.
- **Photo:** a preset from kind to nasty (`desk`, `kitchen`, `pocket`, `train`, `storm`), and any value of the
  scene on top of it: [`src/types.ts`](src/types.ts).

The same recipe gives the same files. Every value has random numbers of its own, so if you fix the
currency, everything else stays as it was. That lets you change one thing and see what it does to
your reader. A misspelt setting is an error, not ignored.

All businesses, people, goods and prices are invented, and every page says that it is a sample.

## How a photo comes about

It does not distort a picture until it looks used. It follows the page through the steps that spoil
it. Left the whole picture, right the framed part. `npm run docs` draws these again.

### 1. The page

The invoice as a PDF, drawn at 300 dpi. From here on the position of every word is known in
millimetres.

![](docs/steps/1-page.jpg)

### 2. The printer &nbsp; [`print.ts`](src/print.ts)

A laser printer has no grey. It prints a lattice of black dots at 45°. To a reader, dots between
letters look like parts of letters. This is why shaded rows are hard.

![](docs/steps/2-print.jpg)

### 3. The paper &nbsp; [`paper.ts`](src/paper.ts)

The sheet becomes a surface in space, with creases and a curl. Paper bends but does not stretch, so
lengths along the paper stay the same. Shown from the side here, only to make the fold visible.

![](docs/steps/3-fold.jpg)

Squeezed paper ([`crumple.ts`](src/crumple.ts), preset `pocket`) is made of flat facets that meet in
sharp ridges, large at the edges and small where the hand was. Its strength follows photos of real
crumpled sheets. Lines of print no longer run straight, and that is what readers stumble over.

![](docs/steps/3b-crumple.jpg)

### 4. The camera &nbsp; [`paper.ts`](src/paper.ts), [`photograph.ts`](src/photograph.ts)

The phone looks at that surface from above, never quite straight. Every slope catches the light
differently, and the print of the next page shines through, mirrored.

![](docs/steps/4-camera.jpg)

### 5. The shadow

An arm, a phone, a window frame. Light and dark meet in a soft edge.

![](docs/steps/5-shadow.jpg)

### 6. The focus

Never perfect, and not the same everywhere on the sheet. The dots begin to melt into grey.

![](docs/steps/6-focus.jpg)

### 7. The shake

The hand moves while the picture is taken. Lines across the movement get wider, lines along it do
not.

![](docs/steps/7-shake.jpg)

### 8. The noise

Little light, much noise.

![](docs/steps/8-noise.jpg)

### 9. The phone

The phone smooths the noise away and sharpens what is left, which gives letters a pale rim. Then
JPEG.

![](docs/steps/9-phone.jpg)

### 10. The truth

Every word went through the same geometry as the paper, so its four corners are calculated and not
guessed. Red: amounts.

![](docs/steps/10-truth.jpg)

## Why not an image generator?

They make pictures with more variety: hands, coffee cups, any table in the world. But a test needs
the right answer, and a generated picture comes without one. You would have to read it to find out
what it says, and reading is what you wanted to test.

|                            | creased         | image generator          |
| -------------------------- | --------------- | ------------------------ |
| knows every word and place | yes, calculated | no                       |
| same input, same picture   | yes             | rarely guaranteed        |
| change one thing only      | yes             | hardly                   |
| cost of 1,000 photos       | nothing         | a fee or a graphics card |
| variety of scenes          | small           | large                    |

They go well together: a generated background behind a calculated sheet would be a good next step.

## How close to real?

Closer than a flat picture with some blur and noise on it, but still a simulation, and probably
kinder than reality. Use it to compare readers, to find out what breaks them and to catch
regressions. **Good results here do not replace a test with real photos.** Known differences:

- Real toner is thinner and paler, creases are more abrupt, and paper also warps across its width.
- The photo is black and white with a warm tone. No colour, no hands, no objects on the sheet.
- A4 invoices only so far. No till receipts, no handwriting, no stamps.

## Related

- [Augraphy](https://github.com/sparkfish/augraphy): many effects of printing, scanning and faxing
  on a flat picture. Python.
- [Sim2Real Docs](https://arxiv.org/abs/2112.09220): documents in 3D scenes, rendered with Blender.
  More realistic light, much heavier.
- [Genalog](https://github.com/microsoft/genalog): text to degraded scans, with aligned text.

## In your own code

`src/index.ts` needs neither Node nor a browser: grey pixels in, grey pixels out.

    import { photograph, print, scene, seeded } from './src/index.ts';

    const s = scene('train', 'seed');
    const printed = print(page, s.printer, pixelsPerMillimetre, seeded('seed'));
    const { image, sheet, words } = photograph(printed, s, 'seed', wordsInMillimetres);

`src/recipe.ts` (`readRecipe`, `make`, `truthOf`) does what the command line does. The code runs from
source; there is no npm package yet.

## Licence

[MIT](LICENSE). What you make with it, invoices, photos and truth files, is yours to use for anything.
