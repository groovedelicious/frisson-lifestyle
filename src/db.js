import { supabase } from './supabaseClient'

// --- AUTH ---
export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
  if (error) throw error; return data
}
export async function signOut() { const { error } = await supabase.auth.signOut(); if (error) throw error }
export function onAuthStateChange(cb) { return supabase.auth.onAuthStateChange((_e, s) => cb(s)) }
export async function getSession() { const { data: { session } } = await supabase.auth.getSession(); return session }

// --- LOGGED ACTIVITIES ---
export async function fetchActivities(userId) {
  const { data, error } = await supabase.from('logged_activities').select('*').eq('user_id', userId).order('date', { ascending: false })
  if (error) throw error; return data || []
}
export async function logActivity(userId, a) {
  const r = { user_id: userId, name: a.name, frisson: a.frisson, category: a.category || 'Custom', icon: a.icon || '⚡', date: a.date, notes: a.notes || '', library_id: typeof a.id === 'number' ? a.id : null }
  const { data, error } = await supabase.from('logged_activities').insert(r).select().single()
  if (error) throw error; return data
}
export async function removeActivity(id) { const { error } = await supabase.from('logged_activities').delete().eq('id', id); if (error) throw error }

// --- CUSTOM LIBRARY ---
export async function fetchCustomLibrary(userId) {
  const { data, error } = await supabase.from('custom_activities').select('*').eq('user_id', userId).order('created_at', { ascending: true })
  if (error) throw error; return data || []
}
export async function addCustomActivity(userId, a) {
  const r = { user_id: userId, name: a.name, description: a.description || '', frisson: a.frisson, category: a.category, icon: a.icon || '⚡', image_url: a.image_url || null }
  const { data, error } = await supabase.from('custom_activities').insert(r).select().single()
  if (error) throw error; return data
}
export async function updateCustomActivity(id, u) {
  const { data, error } = await supabase.from('custom_activities').update({ name: u.name, description: u.description || '', frisson: u.frisson, category: u.category, icon: u.icon || '⚡', image_url: u.image_url || null }).eq('id', id).select().single()
  if (error) throw error; return data
}
export async function deleteCustomActivity(id) { const { error } = await supabase.from('custom_activities').delete().eq('id', id); if (error) throw error }

// --- IMAGE UPLOAD ---
export async function uploadActivityImage(userId, file) {
  const ext = file.name.split('.').pop()
  const { data, error } = await supabase.storage.from('activity-images').upload(`${userId}/${Date.now()}.${ext}`, file, { cacheControl: '3600', upsert: false })
  if (error) throw error
  return supabase.storage.from('activity-images').getPublicUrl(data.path).data.publicUrl
}

// --- SCHEDULED ACTIVITIES ---
export async function fetchScheduledActivities(userId) {
  const { data, error } = await supabase.from('scheduled_activities').select('*').eq('user_id', userId).order('date', { ascending: true })
  if (error) throw error; return data || []
}
export async function addScheduledActivity(userId, item) {
  const r = { user_id: userId, name: item.name, frisson: item.frisson, category: item.category || 'Custom', icon: item.icon || '⚡', date: item.date, notes: item.notes || '', repeat_type: item.repeat_type || null, repeat_end_date: item.repeat_end_date || null, repeat_days: item.repeat_days || null, series_id: item.series_id || null }
  const { data, error } = await supabase.from('scheduled_activities').insert(r).select().single()
  if (error) throw error; return data
}
export async function removeScheduledActivity(id) { const { error } = await supabase.from('scheduled_activities').delete().eq('id', id); if (error) throw error }
export async function completeScheduledActivity(userId, s) {
  const logged = await logActivity(userId, { name: s.name, frisson: s.frisson, category: s.category, icon: s.icon, date: s.date, notes: s.notes || '' })
  await removeScheduledActivity(s.id); return logged
}

// --- CATEGORIES ---
export async function fetchCustomCategories(userId) {
  const { data, error } = await supabase.from('custom_categories').select('*').eq('user_id', userId).order('created_at', { ascending: true })
  if (error) throw error; return data || []
}
export async function addCustomCategory(userId, c) {
  const { data, error } = await supabase.from('custom_categories').insert({ user_id: userId, name: c.name, colour: c.colour, icon: c.icon || '📌' }).select().single()
  if (error) throw error; return data
}

// --- PREFERENCES (includes targets) ---
export async function fetchPreferences(userId) {
  const { data, error } = await supabase.from('user_preferences').select('*').eq('user_id', userId).single()
  if (error && error.code !== 'PGRST116') throw error; return data
}
export async function upsertPreferences(userId, prefs) {
  const { data, error } = await supabase.from('user_preferences').upsert({ user_id: userId, ...prefs }, { onConflict: 'user_id' }).select().single()
  if (error) throw error; return data
}
