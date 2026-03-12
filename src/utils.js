export function getWeekKey(date = new Date()) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d.toISOString().split("T")[0]
}

export function getWeekDates(weekKey) {
  const start = new Date(weekKey + "T00:00:00")
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

export function getDayIndex(date) {
  const dow = new Date(date + "T00:00:00").getDay()
  return dow === 0 ? 6 : dow - 1
}
