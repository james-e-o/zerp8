"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { useAuth } from "@/components/AuthProvider"

const PREFERENCE_KEY_PREFIX = "zerp8-personal-theme-"
const MAX_BACKGROUND_IMAGE_LENGTH = 1_500_000
const TEXT_VARIABLES = ["--foreground", "--card-foreground", "--popover-foreground", "--muted-foreground"]

export const DEFAULT_THEME_PREFERENCES = {
  backgroundImage: "",
  mainTextTone: "ink",
  supportingTextTone: "slate",
}

export const MAIN_TEXT_COLORS = [
  { id: "ink", label: "Ink", light: "#111827", dark: "#f9fafb" },
  { id: "ocean", label: "Ocean", light: "#1e40af", dark: "#bfdbfe" },
  { id: "forest", label: "Forest", light: "#166534", dark: "#bbf7d0" },
  { id: "violet", label: "Violet", light: "#6b21a8", dark: "#e9d5ff" },
  { id: "amber", label: "Amber", light: "#92400e", dark: "#fde68a" },
  { id: "rose", label: "Rose", light: "#9f1239", dark: "#fecdd3" },
]

export const SUPPORTING_TEXT_COLORS = [
  { id: "slate", label: "Slate", light: "#4b5563", dark: "#d1d5db" },
  { id: "ocean", label: "Ocean", light: "#475569", dark: "#cbd5e1" },
  { id: "teal", label: "Teal", light: "#0f766e", dark: "#99f6e4" },
  { id: "violet", label: "Violet", light: "#5b21b6", dark: "#ddd6fe" },
  { id: "amber", label: "Amber", light: "#854d0e", dark: "#fde68a" },
  { id: "rose", label: "Rose", light: "#9d174d", dark: "#fbcfe8" },
]

const ThemePreferencesContext = createContext(null)

function getUserPreferenceKey(userId) {
  return `${PREFERENCE_KEY_PREFIX}${userId || "guest"}`
}

function sanitizePreferences(value) {
  const validImage =
    typeof value?.backgroundImage === "string" &&
    value.backgroundImage.length <= MAX_BACKGROUND_IMAGE_LENGTH &&
    /^data:image\/(jpeg|png|webp);base64,/.test(value.backgroundImage)

  return {
    backgroundImage: validImage ? value.backgroundImage : "",
    mainTextTone: MAIN_TEXT_COLORS.some((color) => color.id === value?.mainTextTone)
      ? value.mainTextTone
      : DEFAULT_THEME_PREFERENCES.mainTextTone,
    supportingTextTone: SUPPORTING_TEXT_COLORS.some((color) => color.id === value?.supportingTextTone)
      ? value.supportingTextTone
      : DEFAULT_THEME_PREFERENCES.supportingTextTone,
  }
}

function clearBackground() {
  delete document.body.dataset.userThemeBackground
  document.body.style.removeProperty("--user-theme-background-image")
}

function ThemePreferencesProvider({ userId, children }) {
  const { resolvedTheme } = useTheme()
  const preferenceKey = getUserPreferenceKey(userId)
  const [storedPreferences, setStoredPreferences] = useState({
    key: null,
    value: DEFAULT_THEME_PREFERENCES,
  })

  useEffect(() => {
    let preferences = DEFAULT_THEME_PREFERENCES
    try {
      const stored = window.localStorage.getItem(preferenceKey)
      if (stored) preferences = sanitizePreferences(JSON.parse(stored))
    } catch (error) {
      console.error("Could not load personal theme settings.", error)
    }
    setStoredPreferences({ key: preferenceKey, value: preferences })
  }, [preferenceKey])

  const isLoaded = storedPreferences.key === preferenceKey
  const preferences = isLoaded ? storedPreferences.value : DEFAULT_THEME_PREFERENCES

  useEffect(() => {
    const root = document.documentElement
    if (!isLoaded) {
      TEXT_VARIABLES.forEach((name) => root.style.removeProperty(name))
      clearBackground()
      return
    }

    const mode = resolvedTheme === "dark" ? "dark" : "light"
    const main = MAIN_TEXT_COLORS.find((color) => color.id === preferences.mainTextTone)[mode]
    const supporting = SUPPORTING_TEXT_COLORS.find(
      (color) => color.id === preferences.supportingTextTone
    )[mode]
    const values = [main, main, main, supporting]
    TEXT_VARIABLES.forEach((name, index) => root.style.setProperty(name, values[index]))

    if (preferences.backgroundImage) {
      document.body.dataset.userThemeBackground = "true"
      document.body.style.setProperty(
        "--user-theme-background-image",
        `url("${preferences.backgroundImage}")`
      )
    } else {
      clearBackground()
    }
  }, [isLoaded, preferences, resolvedTheme])

  const savePreferences = useCallback((value) => {
    const nextPreferences = sanitizePreferences(value)
    const key = getUserPreferenceKey(userId)
    window.localStorage.setItem(key, JSON.stringify(nextPreferences))
    setStoredPreferences({ key, value: nextPreferences })
  }, [userId])

  const contextValue = useMemo(
    () => ({ preferences, savePreferences }),
    [preferences, savePreferences]
  )

  return (
    <ThemePreferencesContext.Provider value={contextValue}>
      {children}
    </ThemePreferencesContext.Provider>
  )
}

export function useThemePreferences() {
  const context = useContext(ThemePreferencesContext)
  if (!context) {
    throw new Error("useThemePreferences must be used within ThemeProvider")
  }
  return context
}

export default function ThemeProvider({ children }) {
  const { user } = useAuth()
  const themeStorageKey = `zerp8-theme-mode-${user?.id || "guest"}`

  return (
    <NextThemesProvider
      key={themeStorageKey}
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      storageKey={themeStorageKey}
      scriptProps={{
        type: typeof window === "undefined" ? "text/javascript" : "text/plain",
      }}
    >
      <ThemePreferencesProvider userId={user?.id}>
        {children}
      </ThemePreferencesProvider>
    </NextThemesProvider>
  )
}