export const T = {
  bg: "#FAFAF7",
  bgCard: "#FFFFFF",
  bgCardHover: "#F5F3EE",
  bgOverlay: "rgba(0,0,0,0.45)",
  bgWarm: "#FAF6F0",

  accent: "#C2703E",
  accentLight: "#D4945E",
  accentDim: "#A65D30",
  accentBg: "#FDF5EE",

  nature: "#3D8B37",
  natureBg: "#EFF7EE",
  adventure: "#6B5DC4",
  adventureBg: "#F2F0FA",

  text: "#2C2416",
  textMuted: "#6B6054",
  textDim: "#9A9084",

  danger: "#C44D3F",
  dangerBg: "#FDF0EE",
  success: "#3D8B37",
  successBg: "#EFF7EE",

  border: "#E8E2D8",
  borderLight: "#F0EBE2",
  borderDark: "#D5CFC4",

  customBg: "#FDF8F2",
  customBorder: "#E8D5C0",

  // Gauge stages
  gaugeRed: "#C44D3F",
  gaugeOrange: "#D4945E",
  gaugeGreen: "#3D8B37",
  gaugeGlow: "#2DB82D",
}

export const defaultCategories = [
  { name: "Nature", colour: "#3D8B37", icon: "🌿" },
  { name: "Challenge", colour: "#C2703E", icon: "🎯" },
  { name: "Adventure", colour: "#6B5DC4", icon: "🧭" },
  { name: "Extreme", colour: "#C44D3F", icon: "🔥" },
  { name: "Social", colour: "#2E8A8A", icon: "🤝" },
  { name: "Creative", colour: "#9B59B6", icon: "🎨" },
]

export const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
export const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export const DEFAULT_TARGETS = { weekly: 15, monthly: 50, yearly: 500 }
export const DEFAULT_THRESHOLDS = { red: 40, orange: 75, green: 100 }
