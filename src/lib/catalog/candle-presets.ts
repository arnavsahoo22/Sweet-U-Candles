// Built-in candle color sets. Each product references one by key: the 3D candle takes its wax color,
// and the admin's cost breakdown drawing uses the rest. Admins choose one per product, and may
// additionally upload a photograph.

export interface CandlePreset {
  key: string;
  label: string;
  wax: string; // wax surface color
  waxShadow: string;
  glass: string; // vessel tint
  label_: string; // label paper color
  ink: string; // label ink
  accent: string; // sprig / detail color
}

export const CANDLE_PRESETS: CandlePreset[] = [
  { key: "lavender", label: "Lavender", wax: "#EFE7F1", waxShadow: "#D9CBE0", glass: "#7E5A78", label_: "#FAF7F2", ink: "#4A2F45", accent: "#A991C9" },
  { key: "cream", label: "Cream", wax: "#F6EEDF", waxShadow: "#E6D6BB", glass: "#8A6A4A", label_: "#FFFDF8", ink: "#4B3A2A", accent: "#C79A63" },
  { key: "cedar", label: "Cedar", wax: "#EFE6DA", waxShadow: "#D8C6AE", glass: "#5C4636", label_: "#F4EEE6", ink: "#3A2B22", accent: "#8C6A4F" },
  { key: "citrus", label: "Citrus", wax: "#FBF3DC", waxShadow: "#EEDDAE", glass: "#B7893A", label_: "#FFFDF6", ink: "#5B4316", accent: "#D9A13B" },
  { key: "sea", label: "Sea glass", wax: "#EEF4F3", waxShadow: "#D2E2E1", glass: "#557A7C", label_: "#FAFBFA", ink: "#24484B", accent: "#5E9A9A" },
  { key: "rose", label: "Rose", wax: "#F8E9EE", waxShadow: "#EBCFD9", glass: "#8E4D67", label_: "#FFF9FA", ink: "#5A2A40", accent: "#D98BA7" },
  { key: "amber", label: "Amber", wax: "#F5E6D0", waxShadow: "#E5C9A2", glass: "#9A5B22", label_: "#FFF8EE", ink: "#4E2D12", accent: "#C8843A" },
  { key: "fig", label: "Fig", wax: "#F1E9EE", waxShadow: "#DCCCD7", glass: "#5E4560", label_: "#FAF6F8", ink: "#3E2A40", accent: "#8E6B8F" },
  { key: "spice", label: "Spice", wax: "#F6E9DA", waxShadow: "#E6CFB3", glass: "#7A4A2E", label_: "#FFF8F0", ink: "#47281A", accent: "#B98A62" },
  { key: "evergreen", label: "Evergreen", wax: "#EDF0E8", waxShadow: "#D3DACB", glass: "#3F5647", label_: "#F7F8F4", ink: "#25352B", accent: "#6F7A4F" },
  { key: "jasmine", label: "Jasmine", wax: "#FBF6E8", waxShadow: "#EFE4C6", glass: "#8B7444", label_: "#FFFDF7", ink: "#4D3F22", accent: "#C9A85A" },
  { key: "dusk", label: "Dusk", wax: "#F1E6DE", waxShadow: "#DECAB9", glass: "#4C2F3E", label_: "#F8F1F4", ink: "#2B2230", accent: "#C79A63" },
  { key: "moss", label: "Moss", wax: "#ECEFE6", waxShadow: "#D1D8C5", glass: "#4D5A3C", label_: "#F7F8F3", ink: "#2C3522", accent: "#7D8A5A" },
  { key: "signature", label: "Signature (custom blends)", wax: "#F3EAF1", waxShadow: "#DFCBDB", glass: "#78506F", label_: "#FAF7F2", ink: "#2B2230", accent: "#C79A63" },
];

export function getPreset(key: string | null | undefined): CandlePreset {
  return CANDLE_PRESETS.find((preset) => preset.key === key) ?? CANDLE_PRESETS[CANDLE_PRESETS.length - 1];
}
