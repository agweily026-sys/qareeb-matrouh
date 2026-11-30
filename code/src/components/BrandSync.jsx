import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLiveShared } from '../lib/useLive'
import { setBrand, useBrand, applyBrandToPage } from '../shared'

// Reads the admin's brand settings once (live) and applies name, color and font app-wide.
// The browser-tab title follows the same name on every screen (and every route).
export default function BrandSync() {
  const { data } = useLiveShared('settings', {})
  const row = (data || []).find((r) => r.id === 'main') || null
  useEffect(() => { if (data) setBrand(row) }, [data, row])
  const brand = useBrand()
  const { pathname } = useLocation()
  useEffect(() => { applyBrandToPage(brand, pathname) }, [brand, pathname])
  return null
}
