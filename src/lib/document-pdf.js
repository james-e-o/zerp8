// Shared PDF layout for every ZERP-8 document (RFQ, purchase order, and the ones to come).
//
//   header (first page)   company name (+ logo beside it) and the branch's address / contact / tax ID / bank
//                         on the left, document title + number on the right, then a coloured rule
//   info blocks           up to three columns (supplier, deliver to, dates ...)
//   body                  the page builds it with autoTable using `tableStyles()`
//   footer (EVERY page)   the branch's default document note in small text + "number - Page X of Y"
//
// Branch details are read fresh from the database when the PDF is made, so the PDF never depends on
// which columns the page happened to have loaded.

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import supabase from '@/config/supabaseClient'

// App colour (bg-core). Change here and every document follows.
export const BRAND_RGB = [67, 59, 222]
const CORE_LIGHT_RGB = [237, 236, 251]
const INK = [34, 34, 34]
const MUTED = [110, 110, 110]
const RULE = [200, 200, 200]
const PAGE_W = 210
const PAGE_H = 297
export const MARGIN = 14
export const FOOTER_H = 20
export const CONTENT_BOTTOM = PAGE_H - FOOTER_H - 4

export { jsPDF, autoTable }

export function formatMoney(value, code = '', symbol = '') {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '—'
  const text = Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (symbol) return `${symbol}${text}`
  return code ? `${code} ${text}` : text
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(String(value).length <= 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

async function toDataUrl(url) {
  if (!url || typeof url !== 'string') return null
  if (url.startsWith('data:image/')) return url
  if (!/^https?:\/\//i.test(url)) return null
  const response = await fetch(url)
  if (!response.ok) return null
  const blob = await response.blob()
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(blob)
  })
}

function imageSize(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve({ w: image.naturalWidth || 1, h: image.naturalHeight || 1 })
    image.onerror = () => resolve(null)
    image.src = dataUrl
  })
}

// Everything a document header needs, loaded once. Never throws: a missing piece just stays blank.
export async function loadDocumentContext({ companyId, branchId, createdBy = null }) {
  const context = { companyName: '', branch: {}, logo: null, preparedBy: '' }

  try {
    const { data } = await supabase.from('branches').select('*').eq('id', branchId).maybeSingle()
    if (data) context.branch = data
  } catch (error) {
    console.error('PDF: could not load branch details:', error)
  }

  let company = null
  try {
    const { data } = await supabase.from('companies').select('*').eq('id', companyId).maybeSingle()
    company = data || null
    context.companyName = company?.name || ''
  } catch (error) {
    console.error('PDF: could not load company details:', error)
  }

  // Logo: whichever of these the company record carries, when it is an image URL.
  try {
    const raw = context.branch.logo_url || company?.logo_url || company?.logo || company?.logo_image || company?.image_url
    const dataUrl = await toDataUrl(raw)
    const mime = dataUrl?.match(/^data:image\/(png|jpe?g)/i)
    if (dataUrl && mime) {
      const size = await imageSize(dataUrl)
      if (size) context.logo = { dataUrl, format: mime[1].toLowerCase().startsWith('png') ? 'PNG' : 'JPEG', ...size }
    }
  } catch (error) {
    console.error('PDF: could not load the logo:', error)
  }

  // Prepared by: "Owner" for the owner, the staff member's name otherwise.
  if (createdBy) {
    try {
      if (company?.owner && company.owner === createdBy) {
        context.preparedBy = 'Owner'
      } else {
        const { data } = await supabase
          .from('staff')
          .select('first_name, last_name, email')
          .or(`id.eq.${createdBy},user.eq.${createdBy}`)
          .limit(1)
          .maybeSingle()
        if (data) context.preparedBy = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.email || ''
      }
    } catch (error) {
      console.error('PDF: could not resolve who prepared the document:', error)
    }
  }

  return context
}

function setInk(doc, rgb) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2])
}

// Draws the first-page header and returns the y to continue from.
export function drawHeader(doc, context, { title, number, status }) {
  const { branch, companyName, logo } = context
  let x = MARGIN
  const top = 16

  if (logo) {
    const maxH = 13
    const maxW = 30
    const ratio = logo.w / logo.h
    let h = maxH
    let w = h * ratio
    if (w > maxW) { w = maxW; h = w / ratio }
    try {
      doc.addImage(logo.dataUrl, logo.format, x, top - 5, w, h)
      x += w + 3
    } catch (error) {
      console.error('PDF: could not place the logo:', error)
    }
  }

  let y = top
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  setInk(doc, BRAND_RGB)
  doc.text(companyName || branch.name || 'Company', x, y)
  y += 5.5

  doc.setFontSize(10)
  setInk(doc, INK)
  if (branch.name && branch.name !== companyName) {
    doc.text(branch.name, x, y)
    y += 4.5
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  setInk(doc, MUTED)
  const lines = []
  const address = [branch.address, branch.city, branch.country].filter(Boolean).join(', ')
  if (address) lines.push(...doc.splitTextToSize(address, 100))
  const contact = [branch.phone, branch.email].filter(Boolean).join('  ·  ')
  if (contact) lines.push(contact)
  if (branch.tax_id) lines.push(`Tax ID: ${branch.tax_id}`)
  const bank = [branch.bank_name, branch.bank_account_name, branch.bank_account_number].filter(Boolean).join('  ·  ')
  if (bank) lines.push(`Bank: ${bank}`)
  lines.forEach((line) => {
    doc.text(line, x, y)
    y += 4
  })

  // right side: the document title
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  setInk(doc, INK)
  doc.text(String(title || '').toUpperCase(), PAGE_W - MARGIN, top, { align: 'right' })
  doc.setFontSize(11)
  doc.text(String(number || ''), PAGE_W - MARGIN, top + 6, { align: 'right' })
  if (status) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    setInk(doc, MUTED)
    doc.text(`Status: ${status}`, PAGE_W - MARGIN, top + 11, { align: 'right' })
  }

  y = Math.max(y, top + 14) + 1
  doc.setDrawColor(...BRAND_RGB)
  doc.setLineWidth(0.2)
  doc.line(MARGIN, y, PAGE_W - MARGIN, y)
  return y + 6
}

// blocks: [{ label, lines: ['bold first line', 'regular...'] }] - up to three columns.
export function drawInfoBlocks(doc, y, blocks) {
  const usable = PAGE_W - MARGIN * 2
  const gap = 6
  const width = (usable - gap * (blocks.length - 1)) / blocks.length
  let bottom = y
  blocks.forEach((block, index) => {
    const x = MARGIN + index * (width + gap)
    let cursor = y
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    setInk(doc, MUTED)
    doc.text(String(block.label || '').toUpperCase(), x, cursor)
    cursor += 4.2
    ;(block.lines || []).filter(Boolean).forEach((line, lineIndex) => {
      const strong = lineIndex === 0 && !block.plain
      doc.setFont('helvetica', strong ? 'bold' : 'normal')
      doc.setFontSize(strong ? 9.5 : 8.5)
      setInk(doc, strong ? INK : MUTED)
      doc.splitTextToSize(String(line), width).forEach((part) => {
        doc.text(part, x, cursor)
        cursor += 4
      })
    })
    bottom = Math.max(bottom, cursor)
  })
  return bottom + 3
}

// Options for every autoTable so documents look the same and never run into the footer.
export function tableStyles(extra = {}) {
  return {
    theme: 'striped',
    margin: { left: MARGIN, right: MARGIN, top: 16, bottom: FOOTER_H + 4 },
    styles: { fontSize: 8.5, cellPadding: 2, textColor: INK, lineColor: [225, 225, 225] },
    headStyles: { fillColor: BRAND_RGB, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 248, 255] },
    footStyles: { fillColor: CORE_LIGHT_RGB, textColor: INK, fontStyle: 'bold' },
    ...extra,
  }
}

// Starts a new page when `needed` mm would run into the footer.
export function ensureSpace(doc, y, needed) {
  if (y + needed > CONTENT_BOTTOM) {
    doc.addPage()
    return 16
  }
  return y
}

export function drawLabelledText(doc, y, label, text) {
  if (!text) return y
  let cursor = ensureSpace(doc, y, 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  setInk(doc, MUTED)
  doc.text(label.toUpperCase(), MARGIN, cursor)
  cursor += 4.2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  setInk(doc, INK)
  doc.splitTextToSize(String(text), PAGE_W - MARGIN * 2).forEach((line) => {
    cursor = ensureSpace(doc, cursor, 5)
    doc.text(line, MARGIN, cursor)
    cursor += 4.2
  })
  return cursor + 2
}

export function drawSignatureLines(doc, y, labels) {
  const cursor = ensureSpace(doc, y + 8, 14)
  const gap = 12
  const width = (PAGE_W - MARGIN * 2 - gap * (labels.length - 1)) / labels.length
  doc.setDrawColor(...RULE)
  doc.setLineWidth(0.3)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  setInk(doc, MUTED)
  labels.forEach((label, index) => {
    const x = MARGIN + index * (width + gap)
    doc.line(x, cursor + 8, x + width, cursor + 8)
    doc.text(label, x, cursor + 12)
  })
  return cursor + 16
}

// Last step: the footer on every page - the branch's default note and "number - Page X of Y".
export function drawFooters(doc, context, number) {
  const note = (context.branch?.document_footer_note || '').trim()
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    const lineY = PAGE_H - FOOTER_H
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.3)
    doc.line(MARGIN, lineY, PAGE_W - MARGIN, lineY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    setInk(doc, MUTED)
    if (note) {
      doc.splitTextToSize(note, 140).slice(0, 4).forEach((line, index) => {
        doc.text(line, MARGIN, lineY + 4 + index * 3)
      })
    }
    doc.text(`${number || ''}  ·  Page ${page} of ${pages}`, PAGE_W - MARGIN, lineY + 4, { align: 'right' })
  }
}

export function newDocument() {
  return new jsPDF({ unit: 'mm', format: 'a4' })
}
