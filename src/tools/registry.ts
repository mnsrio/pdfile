import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import {
  Combine, Scissors, Trash2, FileOutput, LayoutGrid, Camera, Minimize2, ScanText, Image,
  FileImage, Images, FileText, RotateCw, ListOrdered, Stamp, Crop, PenLine, FormInput,
  Unlock, Lock, Signature, EyeOff, FileInput, GitCompare, Wrench, Archive, FileType2, Sheet, Presentation, FileCode, FileSpreadsheet, FileType, MonitorPlay, Shuffle, Grid2x2, Tag, ShieldCheck, ChartPie, Layers, ScanSearch, TextCursorInput, NotebookText, FilePlus2, BookOpen, Workflow, type LucideIcon,
} from 'lucide-react'

export type ToolGroup = 'pages' | 'convert' | 'edit' | 'security' | 'optimize'

export interface ToolDef {
  id: string
  path: string
  icon: LucideIcon
  component: LazyExoticComponent<ComponentType>
}

export const groups: ToolGroup[] = ['pages', 'convert', 'edit', 'security', 'optimize']

/** Every tool page. Old paths stay here for good: people have links to them. */
export const tools: ToolDef[] = [
  { id: 'merge', path: 'merge', icon: Combine, component: lazy(() => import('./merge/MergeTool')) },
  { id: 'split', path: 'split', icon: Scissors, component: lazy(() => import('./split/SplitTool')) },
  { id: 'alternate', path: 'alternate-mix', icon: Shuffle, component: lazy(() => import('./alternate/AlternateTool')) },
  { id: 'nup', path: 'pages-per-sheet', icon: Grid2x2, component: lazy(() => import('./nup/NupTool')) },
  { id: 'removePages', path: 'remove-pages', icon: Trash2, component: lazy(() => import('./organize/OrganizeTool')) },
  { id: 'extractPages', path: 'extract-pages', icon: FileOutput, component: lazy(() => import('./organize/OrganizeTool')) },
  { id: 'organize', path: 'organize', icon: LayoutGrid, component: lazy(() => import('./organize/OrganizeTool')) },
  { id: 'compress', path: 'compress', icon: Minimize2, component: lazy(() => import('./compress/CompressTool')) },
  { id: 'ocr', path: 'ocr', icon: ScanText, component: lazy(() => import('./ocr/OcrTool')) },
  { id: 'repair', path: 'repair', icon: Wrench, component: lazy(() => import('./repair/RepairTool')) },
  { id: 'pdfa', path: 'pdf-to-pdfa', icon: Archive, component: lazy(() => import('./pdfa/PdfaTool')) },
  { id: 'imageToPdf', path: 'image-to-pdf', icon: Image, component: lazy(() => import('./image-to-pdf/ImageToPdfTool')) },
  { id: 'scan', path: 'scan', icon: Camera, component: lazy(() => import('./scan/ScanTool')) },
  { id: 'createPdf', path: 'create-pdf', icon: FilePlus2, component: lazy(() => import('./create-pdf/CreatePdfTool')) },
  { id: 'fileToPdf', path: 'file-to-pdf', icon: FileInput, component: lazy(() => import('./to-pdf/FileToPdfTool')) },
  { id: 'textToPdf', path: 'text-to-pdf', icon: NotebookText, component: lazy(() => import('./to-pdf/TextToPdfTool')) },
  { id: 'htmlToPdf', path: 'html-to-pdf', icon: FileCode, component: lazy(() => import('./to-pdf/HtmlToPdfTool')) },
  { id: 'wordToPdf', path: 'word-to-pdf', icon: FileType, component: lazy(() => import('./to-pdf/WordToPdfTool')) },
  { id: 'excelToPdf', path: 'excel-to-pdf', icon: FileSpreadsheet, component: lazy(() => import('./to-pdf/ExcelToPdfTool')) },
  { id: 'pptToPdf', path: 'powerpoint-to-pdf', icon: MonitorPlay, component: lazy(() => import('./to-pdf/PptToPdfTool')) },
  { id: 'epubToPdf', path: 'epub-to-pdf', icon: BookOpen, component: lazy(() => import('./to-pdf/EpubToPdfTool')) },
  { id: 'pdfToImage', path: 'pdf-to-image', icon: FileImage, component: lazy(() => import('./pdf-to-image/PdfToImageTool')) },
  { id: 'extractImages', path: 'extract-images', icon: Images, component: lazy(() => import('./extract-images/ExtractImagesTool')) },
  { id: 'pdfToWord', path: 'pdf-to-word', icon: FileType2, component: lazy(() => import('./pdf-to-office/PdfToWordTool')) },
  { id: 'pdfToExcel', path: 'pdf-to-excel', icon: Sheet, component: lazy(() => import('./pdf-to-office/PdfToExcelTool')) },
  { id: 'pdfToPpt', path: 'pdf-to-powerpoint', icon: Presentation, component: lazy(() => import('./pdf-to-office/PdfToPptTool')) },
  { id: 'pdfToHtml', path: 'pdf-to-html', icon: FileCode, component: lazy(() => import('./pdf-to-office/PdfToHtmlTool')) },
  { id: 'pdfToEpub', path: 'pdf-to-epub', icon: BookOpen, component: lazy(() => import('./pdf-to-office/PdfToEpubTool')) },
  { id: 'pdfToCsv', path: 'pdf-to-csv', icon: Sheet, component: lazy(() => import('./pdf-to-office/PdfToCsvTool')) },
  { id: 'pdfToText', path: 'pdf-to-text', icon: FileText, component: lazy(() => import('./pdf-to-text/PdfToTextTool')) },
  { id: 'edit', path: 'edit', icon: PenLine, component: lazy(() => import('./edit/EditTool')) },
  { id: 'rotate', path: 'rotate', icon: RotateCw, component: lazy(() => import('./organize/OrganizeTool')) },
  { id: 'crop', path: 'crop', icon: Crop, component: lazy(() => import('./crop/CropTool')) },
  { id: 'pageNumbers', path: 'page-numbers', icon: ListOrdered, component: lazy(() => import('./page-numbers/PageNumbersTool')) },
  { id: 'watermark', path: 'watermark', icon: Stamp, component: lazy(() => import('./watermark/WatermarkTool')) },
  { id: 'flatten', path: 'flatten', icon: Layers, component: lazy(() => import('./flatten/FlattenTool')) },
  { id: 'forms', path: 'forms', icon: FormInput, component: lazy(() => import('./forms/FormsTool')) },
  { id: 'formCreate', path: 'create-form', icon: TextCursorInput, component: lazy(() => import('./form-create/FormCreateTool')) },
  { id: 'sign', path: 'sign', icon: Signature, component: lazy(() => import('./sign/SignTool')) },
  { id: 'protect', path: 'protect', icon: Lock, component: lazy(() => import('./protect/ProtectTool')) },
  { id: 'unlock', path: 'unlock', icon: Unlock, component: lazy(() => import('./unlock/UnlockTool')) },
  { id: 'redact', path: 'redact', icon: EyeOff, component: lazy(() => import('./redact/RedactTool')) },
  { id: 'redactionCheck', path: 'redaction-check', icon: ScanSearch, component: lazy(() => import('./redaction-check/RedactionCheckTool')) },
  { id: 'privacy', path: 'privacy-check', icon: ShieldCheck, component: lazy(() => import('./privacy/PrivacyTool')) },
  { id: 'metadata', path: 'metadata', icon: Tag, component: lazy(() => import('./metadata/MetadataTool')) },
  { id: 'compare', path: 'compare', icon: GitCompare, component: lazy(() => import('./compare/CompareTool')) },
  { id: 'sizeAnalyzer', path: 'size-analyzer', icon: ChartPie, component: lazy(() => import('./size/SizeTool')) },
  { id: 'workflow', path: 'workflow', icon: Workflow, component: lazy(() => import('./workflow/WorkflowTool')) },
]

export interface CardDef {
  id: string
  group: ToolGroup
  /** Tool ids. With more than one, the tools' pages show tabs to switch between them. The card opens the first. */
  modes: string[]
  /** Tools whose old path opens a screen that `modes` already covers. */
  aliases?: string[]
  /** Tabs normally hand the loaded files over; not when one mode cannot open the other's files. */
  keepFiles?: false
}

/** Home page cards. Every tool belongs to exactly one. */
export const cards: CardDef[] = [
  { id: 'merge', group: 'pages', modes: ['merge', 'alternate'] },
  { id: 'split', group: 'pages', modes: ['split'] },
  { id: 'organize', group: 'pages', modes: ['organize'], aliases: ['removePages', 'extractPages', 'rotate'] },
  { id: 'crop', group: 'pages', modes: ['crop'] },
  { id: 'nup', group: 'pages', modes: ['nup'] },
  { id: 'fileToPdf', group: 'convert', modes: ['fileToPdf'], aliases: ['wordToPdf', 'excelToPdf', 'pptToPdf', 'htmlToPdf', 'epubToPdf', 'textToPdf'] },
  { id: 'pdfToFile', group: 'convert', modes: ['pdfToWord', 'pdfToExcel', 'pdfToPpt', 'pdfToHtml', 'pdfToEpub', 'pdfToCsv', 'pdfToText'] },
  { id: 'imageToPdf', group: 'convert', modes: ['imageToPdf', 'scan'] },
  { id: 'pdfToImage', group: 'convert', modes: ['pdfToImage', 'extractImages'] },
  { id: 'createPdf', group: 'convert', modes: ['createPdf'] },
  { id: 'pdfa', group: 'convert', modes: ['pdfa'] },
  { id: 'edit', group: 'edit', modes: ['edit'] },
  { id: 'sign', group: 'edit', modes: ['sign'] },
  { id: 'forms', group: 'edit', modes: ['forms', 'formCreate'] },
  { id: 'pageNumbers', group: 'edit', modes: ['pageNumbers'] },
  { id: 'watermark', group: 'edit', modes: ['watermark'] },
  { id: 'password', group: 'security', modes: ['protect', 'unlock'], keepFiles: false },
  { id: 'redact', group: 'security', modes: ['redact', 'redactionCheck'] },
  { id: 'privacy', group: 'security', modes: ['privacy', 'metadata'] },
  { id: 'compress', group: 'optimize', modes: ['compress', 'sizeAnalyzer'] },
  { id: 'ocr', group: 'optimize', modes: ['ocr'] },
  { id: 'repair', group: 'optimize', modes: ['repair'] },
  { id: 'flatten', group: 'optimize', modes: ['flatten'] },
  { id: 'compare', group: 'optimize', modes: ['compare'] },
  { id: 'workflow', group: 'optimize', modes: ['workflow'] },
]

export const toolById = (id: string) => tools.find((t) => t.id === id)!
/** Locale key prefix with a card's title and description. */
export const cardKey = (c: CardDef) => (c.modes.length > 1 ? `cards.${c.id}` : `tools.${c.id}`)
