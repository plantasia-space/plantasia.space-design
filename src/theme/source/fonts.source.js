// AUTHORING SOURCE for the font catalog. Relocated verbatim (logic unchanged) from the
// backend (ps-be .../config/design/fonts.js). Edit fonts HERE, then `npm run theme:generate`.
//
// `importUrl` is null for every family, deliberately and permanently. It used to hand out a
// third-party font-host stylesheet, and each consumer app turned that into a <link> — so every
// visitor's IP reached that host before they interacted with anything, on every app at once.
// This package now SHIPS the bytes: `src/styles/fonts.css` declares every family from woff2
// files in `src/styles/fonts/`, and an app that imports it needs no font request at all.
//
// The field stays in the shape because the endpoint contract and every consumer's normalizer
// still read it; null simply means "nothing to fetch". Adding a family means adding it here AND
// regenerating the stylesheet (`npm run fonts:generate`) — a family with no local face would
// silently fall back to a system font, which is exactly the failure this replaced. Add its
// copyright line to FONT-LICENSES.md in the same pass: every font here is OFL-1.1, which allows
// this redistribution precisely on condition that the notice ships with the files.
export function buildFontsConfig({
  latestVersion = "1.1"
} = {}) {

  const buildFonts = (version = "1.0") => {
    const items = [
      {
        id: "orbit",
        family: "'Orbit', sans-serif",
        label: "Orbit",
        description: "Friendly, futuristic accent headings.",
        category: "display",
        weights: ["400"],
        importUrl: null
      },
      {
        id: "inter",
        family: "'Inter', sans-serif",
        label: "Inter",
        description: "Ultra-legible, perfect base UI font.",
        category: "sans",
        weights: ["600"],
        importUrl: null
      },
      {
        id: "jetBrainsMono",
        family: "'JetBrains Mono', monospace",
        label: "JetBrains Mono",
        description: "Techy monospace for code/data readouts.",
        category: "mono",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "lato",
        family: "'Lato', sans-serif",
        label: "Lato",
        description: "Neutral but warm sans; great for menus and labels.",
        category: "sans",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "ibmPlexSans",
        family: "'IBM Plex Sans', sans-serif",
        label: "IBM Plex Sans",
        description: "Professional, highly legible — feels slightly technical.",
        category: "sans",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "chakraPetch",
        family: "'Chakra Petch', sans-serif",
        label: "Chakra Petch",
        description: "Keeps a light futuristic flavor without losing readability.",
        category: "display",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "exo2",
        family: "'Exo 2', sans-serif",
        label: "Exo 2",
        description: "Futuristic but still usable for body & UI.",
        category: "sans",
        weights: ["400","600"],
        importUrl: null
      },
      {
        id: "sourceSerif4",
        family: "'Source Serif 4', serif",
        label: "Source Serif 4",
        description: "Elegant serif for long text or narrative panels.",
        category: "serif",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "spaceMono",
        family: "'Space Mono', monospace",
        label: "Space Mono",
        description: "Clean monospace with subtle retro space vibe.",
        category: "mono",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "merriweather",
        family: "'Merriweather', serif",
        label: "Merriweather",
        description: "Classic, comfortable serif; readable on screens.",
        category: "serif",
        weights: ["400","700"],
        importUrl: null
      },
      {
        id: "orbitron",
        family: "'Orbitron', sans-serif",
        label: "Orbitron",
        description: "Geometric, futuristic headlines and UI accents.",
        category: "display",
        weights: ["400","700"],
        importUrl: null
      }
    ];

    if (version === "1.1") {
      items.push(
        {
          id: "pinyonScript",
          family: "'Pinyon Script', cursive",
          label: "Pinyon Script",
          description: "Calligraphic script for ornate headings and flourishes.",
          category: "display",
          weights: ["400"],
          importUrl: null
        },
        {
          id: "cormorantGaramond",
          family: "'Cormorant Garamond', serif",
          label: "Cormorant Garamond",
          description: "Refined editorial serif with a classic literary feel.",
          category: "serif",
          weights: ["400","600","700"],
          importUrl: null
        },
        {
          id: "tangerine",
          family: "'Tangerine', cursive",
          label: "Tangerine",
          description: "Elegant script for romantic titles and decorative accents.",
          category: "display",
          weights: ["400","700"],
          importUrl: null
        },
        {
          id: "plusJakartaSans",
          family: "'Plus Jakarta Sans', sans-serif",
          label: "Plus Jakarta Sans",
          description: "Modern geometric sans that stays friendly and clear.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: null
        },
        {
          id: "nunitoSans",
          family: "'Nunito Sans', sans-serif",
          label: "Nunito Sans",
          description: "Soft rounded sans with strong readability for playful themes.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: null
        },
        {
          id: "outfit",
          family: "'Outfit', sans-serif",
          label: "Outfit",
          description: "Contemporary geometric sans for clean futuristic UI.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: null
        },
        {
          id: "dmSerifDisplay",
          family: "'DM Serif Display', serif",
          label: "DM Serif Display",
          description: "High-contrast display serif for elegant, dramatic titles.",
          category: "display",
          weights: ["400"],
          importUrl: null
        },
        {
          id: "hankenGrotesk",
          family: "'Hanken Grotesk', sans-serif",
          label: "Hanken Grotesk",
          description: "Light, open grotesk for calm titles and text.",
          category: "sans",
          weights: ["300","400","600"],
          importUrl: null
        },
        {
          id: "fraunces",
          family: "'Fraunces', serif",
          label: "Fraunces",
          description: "Sharp, high-contrast serif with organic curves; adjusts its shapes from small text to big titles.",
          category: "serif",
          weights: ["300","400","600","700"],
          importUrl: null
        }
      );
    }

    return {
      package: "UI Fonts",
      items
    };
  };

  const versions = {
    "1.0": {
      version: "1.0",
      orbiterFonts: buildFonts("1.0")
    },
    "1.1": {
      version: "1.1",
      orbiterFonts: buildFonts("1.1")
    }
  };

  const latest = versions[latestVersion] ? latestVersion : "1.1";

  return {
    group: "orbiter-fonts",
    latestVersion: latest,
    version: latest,
    versions,
    lastUpdated: "2026-03-16T00:00:00Z"
  };
};
