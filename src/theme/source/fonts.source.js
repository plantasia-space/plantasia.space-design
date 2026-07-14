// AUTHORING SOURCE for the font catalog. Relocated verbatim (logic unchanged) from the
// backend (ps-be .../config/design/fonts.js). Edit fonts HERE, then `npm run theme:generate`.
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
        importUrl: "https://fonts.googleapis.com/css2?family=Orbit&display=swap"
      },
      {
        id: "inter",
        family: "'Inter', sans-serif",
        label: "Inter",
        description: "Ultra-legible, perfect base UI font.",
        category: "sans",
        weights: ["600"],
        importUrl: "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap"
      },
      {
        id: "jetBrainsMono",
        family: "'JetBrains Mono', monospace",
        label: "JetBrains Mono",
        description: "Techy monospace for code/data readouts.",
        category: "mono",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
      },
      {
        id: "lato",
        family: "'Lato', sans-serif",
        label: "Lato",
        description: "Neutral but warm sans; great for menus and labels.",
        category: "sans",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap"
      },
      {
        id: "ibmPlexSans",
        family: "'IBM Plex Sans', sans-serif",
        label: "IBM Plex Sans",
        description: "Professional, highly legible — feels slightly technical.",
        category: "sans",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;700&display=swap"
      },
      {
        id: "chakraPetch",
        family: "'Chakra Petch', sans-serif",
        label: "Chakra Petch",
        description: "Keeps a light futuristic flavor without losing readability.",
        category: "display",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;700&display=swap"
      },
      {
        id: "exo2",
        family: "'Exo 2', sans-serif",
        label: "Exo 2",
        description: "Futuristic but still usable for body & UI.",
        category: "sans",
        weights: ["400","600"],
        importUrl: "https://fonts.googleapis.com/css2?family=Exo+2:wght@400;600&display=swap"
      },
      {
        id: "sourceSerif4",
        family: "'Source Serif 4', serif",
        label: "Source Serif 4",
        description: "Elegant serif for long text or narrative panels.",
        category: "serif",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@400;700&display=swap"
      },
      {
        id: "spaceMono",
        family: "'Space Mono', monospace",
        label: "Space Mono",
        description: "Clean monospace with subtle retro space vibe.",
        category: "mono",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap"
      },
      {
        id: "merriweather",
        family: "'Merriweather', serif",
        label: "Merriweather",
        description: "Classic, comfortable serif; readable on screens.",
        category: "serif",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap"
      },
      {
        id: "orbitron",
        family: "'Orbitron', sans-serif",
        label: "Orbitron",
        description: "Geometric, futuristic headlines and UI accents.",
        category: "display",
        weights: ["400","700"],
        importUrl: "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap"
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
          importUrl: "https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap"
        },
        {
          id: "cormorantGaramond",
          family: "'Cormorant Garamond', serif",
          label: "Cormorant Garamond",
          description: "Refined editorial serif with a classic literary feel.",
          category: "serif",
          weights: ["400","600","700"],
          importUrl: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&display=swap"
        },
        {
          id: "tangerine",
          family: "'Tangerine', cursive",
          label: "Tangerine",
          description: "Elegant script for romantic titles and decorative accents.",
          category: "display",
          weights: ["400","700"],
          importUrl: "https://fonts.googleapis.com/css2?family=Tangerine:wght@400;700&display=swap"
        },
        {
          id: "plusJakartaSans",
          family: "'Plus Jakarta Sans', sans-serif",
          label: "Plus Jakarta Sans",
          description: "Modern geometric sans that stays friendly and clear.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700&display=swap"
        },
        {
          id: "nunitoSans",
          family: "'Nunito Sans', sans-serif",
          label: "Nunito Sans",
          description: "Soft rounded sans with strong readability for playful themes.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: "https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700&display=swap"
        },
        {
          id: "outfit",
          family: "'Outfit', sans-serif",
          label: "Outfit",
          description: "Contemporary geometric sans for clean futuristic UI.",
          category: "sans",
          weights: ["400","600","700"],
          importUrl: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&display=swap"
        },
        {
          id: "dmSerifDisplay",
          family: "'DM Serif Display', serif",
          label: "DM Serif Display",
          description: "High-contrast display serif for elegant, dramatic titles.",
          category: "display",
          weights: ["400"],
          importUrl: "https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&display=swap"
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
