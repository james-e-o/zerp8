"use client"

import { useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { ImagePlus, Moon, Palette, Sun, Upload, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import {
  DEFAULT_THEME_PREFERENCES,
  MAIN_TEXT_COLORS,
  SUPPORTING_TEXT_COLORS,
  useThemePreferences,
} from "@/components/theme-provider"

const MAX_IMAGE_SIZE = 8 * 1024 * 1024
const MAX_STORED_IMAGE_LENGTH = 1_500_000
const PREVIEW_CARD = "rounded-lg border border-border bg-background/90 shadow-sm"

export function ThemeSettingsMenuItem({ onSelect }) {
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <Palette />
      <span>Theme</span>
    </DropdownMenuItem>
  )
}

function getColor(options, id, mode) {
  const color = options.find((option) => option.id === id) || options[0]
  return color[mode]
}

async function readAndCompressImage(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.")
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Choose an image smaller than 8 MB.")
  }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1800 / bitmap.width, 1400 / bitmap.height)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    throw new Error("This image could not be processed.")
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82))
  if (!blob) throw new Error("This image could not be processed.")

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error || new Error("Could not read the selected image."))
    reader.readAsDataURL(blob)
  })

  if (dataUrl.length > MAX_STORED_IMAGE_LENGTH) {
    throw new Error("This image is too large to save in this browser. Choose a smaller image.")
  }
  return dataUrl
}

function TextColorOptions({ label, options, value, mode, onChange }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-3 p-1">
        {options.map((option) => {
          const selected = value === option.id
          return (
            <button
              key={option.id}
              type="button"
              title={option.label}
              aria-label={`${label}: ${option.label}`}
              aria-pressed={selected}
              onClick={() => onChange(option.id)}
              className={`size-8 shrink-0 rounded-full border border-border transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-core ${
                selected ? "ring-2 ring-core ring-offset-2" : ""
              }`}
              style={{ backgroundColor: option[mode] }}
            />
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {options.find((option) => option.id === value)?.label || options[0].label}
      </p>
    </fieldset>
  )
}

function DashboardPreview({ preferences, mode }) {
  const mainColor = getColor(MAIN_TEXT_COLORS, preferences.mainTextTone, mode)
  const supportingColor = getColor(SUPPORTING_TEXT_COLORS, preferences.supportingTextTone, mode)

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">Dashboard preview</p>
      <div className="relative isolate overflow-hidden rounded-xl border border-border bg-background p-3 sm:min-h-80 sm:p-5">
        {preferences.backgroundImage && (
          <div
            aria-hidden="true"
            className="theme-preview-backdrop absolute inset-0"
            style={{ backgroundImage: `url("${preferences.backgroundImage}")` }}
          />
        )}
        <div className="relative z-10 space-y-3">
          <div className={`flex items-center justify-between px-4 py-3 ${PREVIEW_CARD}`}>
            <div>
              <p className="text-xs font-semibold" style={{ color: mainColor }}>Good morning, Alex</p>
              <p className="mt-0.5 text-[10px]" style={{ color: supportingColor }}>Your business at a glance</p>
            </div>
            <div className="size-7 rounded-full bg-core/15" />
          </div>
          <div className="hidden grid-cols-3 gap-3 sm:grid">
            {[
              ["Revenue", "$24,580"],
              ["Orders", "184"],
              ["Branches", "6"],
            ].map(([label, value]) => (
              <div key={label} className={`px-3 py-3 ${PREVIEW_CARD}`}>
                <p className="text-[9px]" style={{ color: supportingColor }}>{label}</p>
                <p className="mt-1 text-xs font-semibold" style={{ color: mainColor }}>{value}</p>
              </div>
            ))}
          </div>
          <div className={`hidden px-4 py-3 sm:block ${PREVIEW_CARD}`}>
            <p className="text-[10px] font-semibold" style={{ color: mainColor }}>Recent activity</p>
            <p className="mt-1 text-[9px]" style={{ color: supportingColor }}>Sales report updated · Today</p>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Changes apply to your account in this browser only.
      </p>
    </div>
  )
}

export function ThemeSettingsDialog({ open, onOpenChange }) {
  const { theme, setTheme } = useTheme()
  const { preferences, savePreferences } = useThemePreferences()
  const [draft, setDraft] = useState(DEFAULT_THEME_PREFERENCES)
  const [error, setError] = useState("")
  const [processingImage, setProcessingImage] = useState(false)
  const fileInputRef = useRef(null)
  const themeOnOpenRef = useRef(theme)
  const mode = theme === "dark" ? "dark" : "light"

  useEffect(() => {
    if (!open) return
    setDraft(preferences)
    setError("")
  }, [open, preferences])

  // Remember the mode at opening, so Cancel can restore it
  useEffect(() => {
    if (open) themeOnOpenRef.current = theme
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = () => {
    setTheme(themeOnOpenRef.current)
    onOpenChange(false)
  }

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setError("")
    setProcessingImage(true)
    try {
      const backgroundImage = await readAndCompressImage(file)
      setDraft((current) => ({ ...current, backgroundImage }))
    } catch (imageError) {
      console.error("Could not prepare the selected theme image.", imageError)
      setError(imageError.message || "Could not process this image.")
    } finally {
      setProcessingImage(false)
    }
  }

  const save = () => {
    try {
      savePreferences(draft)
      onOpenChange(false)
      toast.success("Your theme settings were saved on this device.")
    } catch (saveError) {
      console.error("Could not save personal theme settings.", saveError)
      setError("Could not save your settings in this browser. Try a smaller image or remove it.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : cancel())}>
      <DialogContent className="bottom-0 left-0 top-auto flex max-h-[90dvh] max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-b-none rounded-t-2xl p-0 sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-w-4xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" />
        <DialogHeader className="shrink-0 px-5 pb-4 pt-3 text-left sm:px-8 sm:pt-8">
          <DialogTitle>Personalize your theme</DialogTitle>
          <DialogDescription>
            Choose a mode, background image, and text colors. These settings stay in this browser.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 content-start gap-7 overflow-y-auto px-5 pb-6 pt-1 sm:grid-cols-[300px_minmax(0,1fr)] sm:gap-10 sm:px-8">
          <div className="space-y-6">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Appearance</legend>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1">
                {[
                  ["light", "Light", Sun],
                  ["dark", "Dark", Moon],
                ].map(([id, label, Icon]) => (
                  <Button
                    key={id}
                    type="button"
                    variant="ghost"
                    className={mode === id ? "bg-card shadow-sm hover:bg-card" : ""}
                    aria-pressed={mode === id}
                    onClick={() => setTheme(id)}
                  >
                    <Icon className="mr-2 size-4" />
                    {label}
                  </Button>
                ))}
              </div>
            </fieldset>

            <section className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">Background image</h3>
              <div className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleImageChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 border-dashed"
                  disabled={processingImage}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {draft.backgroundImage ? <ImagePlus className="mr-2 size-4" /> : <Upload className="mr-2 size-4" />}
                  {processingImage ? "Preparing image..." : draft.backgroundImage ? "Change image" : "Upload image"}
                </Button>
                {draft.backgroundImage && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    onClick={() => setDraft((current) => ({ ...current, backgroundImage: "" }))}
                  >
                    <X className="mr-2 size-4" />
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, or WebP up to 8 MB. The image is resized and saved in this browser.
              </p>
            </section>

            <TextColorOptions
              label="Main text"
              options={MAIN_TEXT_COLORS}
              value={draft.mainTextTone}
              mode={mode}
              onChange={(mainTextTone) => setDraft((current) => ({ ...current, mainTextTone }))}
            />
            <TextColorOptions
              label="Supporting text"
              options={SUPPORTING_TEXT_COLORS}
              value={draft.supportingTextTone}
              mode={mode}
              onChange={(supportingTextTone) => setDraft((current) => ({ ...current, supportingTextTone }))}
            />
          </div>

          <DashboardPreview preferences={draft} mode={mode} />
        </div>

        {error && (
          <p role="alert" className="shrink-0 px-5 py-2 text-sm text-destructive sm:px-8">{error}</p>
        )}

        <div className="flex shrink-0 justify-end gap-3 border-t border-border px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-8 sm:pb-5">
          <Button type="button" variant="outline" onClick={cancel}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={processingImage}>
            Save settings
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}