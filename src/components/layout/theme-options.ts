import { MonitorIcon, MoonIcon, SunIcon } from '@phosphor-icons/react'

export const THEME_OPTIONS = [
  { value: 'light', label: 'Terang', icon: SunIcon },
  { value: 'dark', label: 'Gelap', icon: MoonIcon },
  { value: 'system', label: 'Ikuti Perangkat', icon: MonitorIcon }
] as const
