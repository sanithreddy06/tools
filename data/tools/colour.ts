import { defineCategory } from "./helpers";

const t = defineCategory("colour", { inputs: ["Colour"], outputs: ["HEX", "RGB", "HSL", "CSS"] });
type P = Parameters<typeof t>[0];
const cv = (slug: string, name: string, from: string, to: string, keywords: string[]) =>
  t({ slug, name, icon: "repeat", engine: "colour-convert", config: { from, to }, keywords,
    description: `Convert ${from.toUpperCase()} colours to ${to.toUpperCase()} instantly, with a live swatch and every other format alongside.` });
const harmony = (slug: string, name: string, mode: string, icon: P["icon"], description: string, keywords: string[], extra: Partial<P> = {}) =>
  t({ slug, name, icon, engine: "colour-harmony", config: { mode }, description, keywords, ...extra });

export const colourTools = [
  cv("hex-to-rgb", "HEX to RGB", "hex", "rgb", ["hex rgb", "convert hex"]),
  cv("rgb-to-hex", "RGB to HEX", "rgb", "hex", ["rgb hex"]),
  cv("rgb-to-hsl", "RGB to HSL", "rgb", "hsl", ["rgb hsl"]),
  cv("hsl-to-rgb", "HSL to RGB", "hsl", "rgb", ["hsl rgb"]),
  cv("hex-to-hsl", "HEX to HSL", "hex", "hsl", ["hex hsl"]),
  t({ slug: "colour-picker", name: "Colour picker", icon: "pipette", engine: "colour-picker", popular: true,
    description: "Pick colours visually, use the screen eyedropper where supported, and copy any format.", keywords: ["color picker", "colour selector", "eyedropper", "hex picker"] }),
  harmony("palette-generator", "Colour palette generator", "palette", "palette", "Generate harmonious five-colour palettes, lock the ones you like and regenerate the rest.", ["color palette", "colour scheme", "coolors"], { popular: true }),
  t({ slug: "gradient-generator", name: "Gradient generator", icon: "sliders", engine: "colour-harmony", config: { mode: "scale" },
    description: "Interpolate colour steps between two or more colours in sRGB, OKLCH or HSL.", keywords: ["colour scale", "colour steps", "interpolate colours", "oklch gradient"] }),
  t({ slug: "colour-blindness-simulator", name: "Colour blindness simulator", icon: "eye", engine: "colour-blind", inputs: ["Colour", "Image"],
    description: "Preview colours or images as seen with protanopia, deuteranopia, tritanopia and achromatopsia.", keywords: ["color blind", "daltonism", "cvd simulator"] }),
  harmony("complementary-colours", "Complementary colour finder", "complementary", "circle", "Find the colour directly opposite on the colour wheel, plus split-complementaries.", ["opposite colour", "complement"]),
  harmony("analogous-colours", "Analogous colour finder", "analogous", "circle", "Find neighbouring colours on the wheel for calm, cohesive palettes.", ["adjacent colours"]),
  harmony("triadic-colours", "Triadic colour generator", "triadic", "circle", "Generate three evenly spaced colours, and tetradic variants.", ["triad", "tetradic"]),
  harmony("colour-shades", "Colour shade generator", "shades", "layers", "Generate darker shades of a colour by mixing with black.", ["darker colours", "shades"]),
  harmony("colour-tints", "Colour tint generator", "tints", "layers", "Generate lighter tints of a colour by mixing with white.", ["lighter colours", "tints", "pastel"]),
  t({ slug: "colour-name-finder", name: "Colour name finder", icon: "tags", engine: "colour-name",
    description: "Find the nearest CSS named colour to any value, using perceptual distance.", keywords: ["what colour is this", "color name", "css named colors"] }),
  harmony("random-colour", "Random colour generator", "random", "shuffle", "Generate random colours or palettes with cryptographically secure randomness.", ["random color", "random hex"]),
  t({ slug: "css-colour-exporter", name: "CSS colour exporter", icon: "file-code", engine: "colour-export", outputs: ["CSS", "SCSS", "JSON", "Tailwind"],
    description: "Turn a list of colours into CSS variables, SCSS, JSON or a Tailwind theme snippet.", keywords: ["css variables", "design tokens", "export palette"] }),
  t({ slug: "image-colour-extractor", name: "Image colour extractor", icon: "palette", engine: "image-colours", processing: "canvas", inputs: ["Image"], alsoIn: ["image"],
    description: "Extract the dominant colour palette from any image using k-means clustering.", keywords: ["palette from image", "dominant colours", "extract colors"] }),
];
