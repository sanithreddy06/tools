import {
  Archive, ArrowUpDown, AlignLeft, AudioLines, BookOpen, Bookmark, Box, Braces, Brush, Cake, Calculator, Calendar,
  CaseSensitive, ChartColumn, ChartLine, CircleCheck, Circle, Clipboard, Clock, Code, Coins, Columns2, Contrast, Copy,
  Crop, Database, Diff, Dice5, Droplet, Droplets, Eraser, Eye, FileArchive, FileCheck, FileCode, FileOutput, FilePlus,
  FileSearch, FileText, Files, Filter, Fingerprint, Flame, FlipHorizontal2, Folder, FormInput, Fuel, Gauge, GitCompare,
  Globe, Grid3x3, HardDrive, Hash, HeartPulse, Highlighter, Hourglass, Image, ImagePlus, Images, IndianRupee, Info, Key,
  Keyboard, Landmark, Languages, Layers, LayoutGrid, Link, List, ListOrdered, Lock, LockOpen, Maximize2, Merge, Mic,
  Minimize2, Music, Network, NotebookPen, Package, PaintBucket, Palette, PenLine, Percent, Pilcrow, Pipette, Play, Plug,
  Presentation, QrCode, Radio, RadioTower, Receipt, Regex, Repeat, Replace, Rewind, RotateCw, Ruler, Scale, ScanSearch,
  ScanText, Scissors, Search, Send, Share2, Sheet, Shield, Shuffle, Sigma, SlidersHorizontal, Split, Square, SquareCheck,
  Star, Sun, Table, Tags, Target, Terminal, Text, Thermometer, Timer, Trash2, Type, Undo2, User, Volume1, Volume2, Watch,
  Wind, Wrench, Binary, ArrowDownUp, Blend, Zap, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/data/types";

export const ICONS: Record<IconName, LucideIcon> = {
  "file-text": FileText, files: Files, scissors: Scissors, minimize: Minimize2, image: Image, images: Images,
  rotate: RotateCw, "list-ordered": ListOrdered, trash: Trash2, "file-output": FileOutput, hash: Hash, droplet: Droplet,
  lock: Lock, unlock: LockOpen, tags: Tags, ruler: Ruler, eye: Eye, highlighter: Highlighter, type: Type,
  "image-plus": ImagePlus, pen: PenLine, brush: Brush, form: FormInput, search: Search, "git-compare": GitCompare,
  layers: Layers, crop: Crop, "file-plus": FilePlus, copy: Copy, wrench: Wrench, scan: ScanText, "bar-chart": ChartColumn,
  repeat: Repeat, zap: Zap, maximize: Maximize2, flip: FlipHorizontal2, info: Info, pipette: Pipette,
  "file-search": FileSearch, columns: Columns2, square: Square, circle: Circle, paint: PaintBucket, blur: Droplets,
  grid: Grid3x3, sun: Sun, contrast: Contrast, palette: Palette, sliders: SlidersHorizontal, binary: Binary, split: Split,
  "layout-grid": LayoutGrid, star: Star, share: Share2, music: Music, volume: Volume1, gauge: Gauge,
  "audio-lines": AudioLines, mic: Mic, radio: Radio, play: Play, rewind: Rewind, braces: Braces,
  "check-circle": CircleCheck, code: Code, link: Link, fingerprint: Fingerprint, key: Key, regex: Regex, clock: Clock,
  calendar: Calendar, terminal: Terminal, diff: Diff, database: Database, globe: Globe, shield: Shield, qr: QrCode,
  send: Send, book: BookOpen, text: Text, case: CaseSensitive, list: List, align: AlignLeft, "arrow-up-down": ArrowUpDown,
  undo: Undo2, table: Table, sheet: Sheet, presentation: Presentation, replace: Replace, eraser: Eraser,
  "volume-2": Volume2, calculator: Calculator, percent: Percent, cake: Cake, hourglass: Hourglass, timer: Timer,
  scale: Scale, thermometer: Thermometer, wind: Wind, box: Box, "hard-drive": HardDrive, "indian-rupee": IndianRupee,
  receipt: Receipt, landmark: Landmark, "heart-pulse": HeartPulse, fuel: Fuel, plug: Plug, coins: Coins, dice: Dice5,
  shuffle: Shuffle, watch: Watch, archive: Archive, folder: Folder, package: Package, "file-archive": FileArchive,
  filter: Filter, sort: ArrowDownUp, merge: Merge, chart: ChartLine, network: Network, "file-code": FileCode,
  "scan-search": ScanSearch, "file-check": FileCheck, notebook: NotebookPen, "check-square": SquareCheck,
  clipboard: Clipboard, bookmark: Bookmark, target: Target, flame: Flame, keyboard: Keyboard, user: User,
  "radio-tower": RadioTower, languages: Languages, pilcrow: Pilcrow, sigma: Sigma, "shuffle-2": Blend,
};

export function ToolIcon({ name, className }: { name: IconName; className?: string }) {
  const I = ICONS[name] ?? FileText;
  return <I className={className} aria-hidden="true" strokeWidth={1.75} />;
}
