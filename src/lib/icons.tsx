import { useSyncExternalStore, type CSSProperties, type ComponentType } from "react";
import * as Lu from "lucide-react";
import {
  Add20Regular,
  Alert20Regular,
  ArrowCounterclockwise20Regular,
  ArrowDown20Regular,
  ArrowDownload20Regular,
  ArrowLeft20Regular,
  ArrowMove20Regular,
  ArrowRight20Regular,
  ArrowSwap20Regular,
  ArrowTrending20Regular,
  ArrowUp20Regular,
  ArrowUpload20Regular,
  Board20Regular,
  Briefcase20Regular,
  Building20Regular,
  CalendarLtr20Regular,
  CheckboxChecked20Regular,
  Checkmark20Regular,
  CheckmarkCircle20Regular,
  ChevronDown20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  ChevronUp20Regular,
  ChevronUpDown20Regular,
  Circle20Regular,
  Color20Regular,
  Comment20Regular,
  CommentAdd20Regular,
  DataBarVertical20Regular,
  Delete20Regular,
  Desktop20Regular,
  Dismiss20Regular,
  DismissCircle20Regular,
  Document20Regular,
  DocumentAdd20Regular,
  DocumentTable20Regular,
  Edit20Regular,
  Flash20Regular,
  Folder20Regular,
  FolderArrowRight20Regular,
  FullScreenMaximize20Regular,
  FullScreenMinimize20Regular,
  Grid20Regular,
  History20Regular,
  Info20Regular,
  Key20Regular,
  LockClosed20Regular,
  Megaphone20Regular,
  MoreHorizontal20Regular,
  Open20Regular,
  Organization20Regular,
  Options20Regular,
  PanelLeft20Regular,
  PanelLeftContract20Regular,
  PanelLeftExpand20Regular,
  People20Regular,
  Person20Regular,
  ReOrder20Regular,
  ReOrderDotsVertical20Regular,
  Search20Regular,
  Send20Regular,
  Settings20Regular,
  ShieldCheckmark20Regular,
  SignOut20Regular,
  Subtract20Regular,
  TaskListSquareLtr20Regular,
  TextBulletListTree20Regular,
  TextColumnThree20Regular,
  Wallet20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
  Warning20Regular,
} from "@fluentui/react-icons";
import {
  ArrowCounterClockwise as PhArrowCounterClockwise,
  ArrowDown as PhArrowDown,
  ArrowLeft as PhArrowLeft,
  ArrowRight as PhArrowRight,
  ArrowSquareOut as PhArrowSquareOut,
  ArrowUp as PhArrowUp,
  ArrowsLeftRight as PhArrowsLeftRight,
  ArrowsIn as PhArrowsIn,
  ArrowsOut as PhArrowsOut,
  ArrowsOutCardinal as PhArrowsOutCardinal,
  Bell as PhBell,
  Briefcase as PhBriefcase,
  Buildings as PhBuildings,
  CalendarDots as PhCalendarDots,
  CaretDown as PhCaretDown,
  CaretLeft as PhCaretLeft,
  CaretRight as PhCaretRight,
  CaretUp as PhCaretUp,
  CaretUpDown as PhCaretUpDown,
  ChartBar as PhChartBar,
  Chat as PhChat,
  Check as PhCheck,
  CheckCircle as PhCheckCircle,
  CheckSquare as PhCheckSquare,
  Circle as PhCircle,
  ClockCounterClockwise as PhClockCounterClockwise,
  Columns as PhColumns,
  DotsSixVertical as PhDotsSixVertical,
  DotsThree as PhDotsThree,
  DownloadSimple as PhDownloadSimple,
  FilePlus as PhFilePlus,
  FileText as PhFileText,
  FileXls as PhFileXls,
  FolderSimple as PhFolderSimple,
  Gear as PhGear,
  GridFour as PhGridFour,
  Info as PhInfo,
  Kanban as PhKanban,
  Key as PhKey,
  Lightning as PhLightning,
  ListChecks as PhListChecks,
  Lock as PhLock,
  MagnifyingGlass as PhMagnifyingGlass,
  Megaphone as PhMegaphone,
  Minus as PhMinus,
  Monitor as PhMonitor,
  Moon as PhMoon,
  Palette as PhPalette,
  PaperPlaneTilt as PhPaperPlaneTilt,
  PencilSimple as PhPencilSimple,
  Plus as PhPlus,
  Rows as PhRows,
  ShieldCheck as PhShieldCheck,
  SidebarSimple as PhSidebarSimple,
  SignOut as PhSignOut,
  SlidersHorizontal as PhSlidersHorizontal,
  SquaresFour as PhSquaresFour,
  Sun as PhSun,
  Trash as PhTrash,
  TreeStructure as PhTreeStructure,
  TreeView as PhTreeView,
  TrendUp as PhTrendUp,
  UploadSimple as PhUploadSimple,
  User as PhUser,
  Warning as PhWarning,
  Users as PhUsers,
  Wallet as PhWallet,
  X as PhX,
  XCircle as PhXCircle,
} from "@phosphor-icons/react";
import { getAppearance, subscribeAppearance } from "./appearance";
import { DEFAULT_ICON_PACK, iconPackById, type IconPackDef } from "./iconPacks";

export { ICON_PACKS, DEFAULT_ICON_PACK, iconPackById } from "./iconPacks";

/**
 * Every icon in the app goes through this module, so an icon pack (Settings > Appearance) restyles the whole app.
 * Packs use open-licensed sets only: Fluent System Icons (the Windows 11 icon style), Phosphor, and Lucide.
 * No operating-system artwork or brand logos are bundled; the macOS, Glass, Linux, Fedora and CentOS packs are
 * style-inspired (weight, fill and accent) rather than copies of those vendors' icons.
 */
export interface IconProps {
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
  "aria-hidden"?: boolean | "true" | "false";
  "aria-label"?: string;
  onClick?: () => void;
}
export type IconComponent = ComponentType<IconProps>;
export type LucideIcon = IconComponent;

interface Glyphs {
  l: ComponentType<Record<string, unknown>>;
  f: ComponentType<Record<string, unknown>>;
  p: ComponentType<Record<string, unknown>>;
}
const REG: Record<string, Glyphs> = {};
function make(g: Glyphs, name: string): IconComponent {
  REG[name] = g;
  function Icon({ strokeWidth, ...rest }: IconProps) {
    const id = useSyncExternalStore(
      subscribeAppearance,
      () => getAppearance().icons,
      () => DEFAULT_ICON_PACK,
    );
    const pack = iconPackById(id);
    if (pack.set === "fluent") return <g.f {...rest} />;
    if (pack.set === "phosphor") return <g.p weight={pack.weight} {...rest} />;
    return <g.l strokeWidth={pack.stroke ?? strokeWidth} {...rest} />;
  }
  Icon.displayName = name;
  return Icon;
}
const G = (l: unknown, f: unknown, p: unknown): Glyphs => ({
  l: l as Glyphs["l"],
  f: f as Glyphs["f"],
  p: p as Glyphs["p"],
});
export const ArrowDown = make(G(Lu.ArrowDown, ArrowDown20Regular, PhArrowDown), "ArrowDown");
export const ArrowLeft = make(G(Lu.ArrowLeft, ArrowLeft20Regular, PhArrowLeft), "ArrowLeft");
export const ArrowRight = make(G(Lu.ArrowRight, ArrowRight20Regular, PhArrowRight), "ArrowRight");
export const ArrowUp = make(G(Lu.ArrowUp, ArrowUp20Regular, PhArrowUp), "ArrowUp");
export const ArrowRightLeft = make(
  G(Lu.ArrowRightLeft, ArrowSwap20Regular, PhArrowsLeftRight),
  "ArrowRightLeft",
);
export const BarChart3 = make(G(Lu.BarChart3, DataBarVertical20Regular, PhChartBar), "BarChart3");
export const Bell = make(G(Lu.Bell, Alert20Regular, PhBell), "Bell");
export const Briefcase = make(G(Lu.Briefcase, Briefcase20Regular, PhBriefcase), "Briefcase");
export const CalendarDays = make(
  G(Lu.CalendarDays, CalendarLtr20Regular, PhCalendarDots),
  "CalendarDays",
);
export const Check = make(G(Lu.Check, Checkmark20Regular, PhCheck), "Check");
export const CheckCircle2 = make(
  G(Lu.CheckCircle2, CheckmarkCircle20Regular, PhCheckCircle),
  "CheckCircle2",
);
export const CheckSquare = make(
  G(Lu.CheckSquare, CheckboxChecked20Regular, PhCheckSquare),
  "CheckSquare",
);
export const ChevronDown = make(
  G(Lu.ChevronDown, ChevronDown20Regular, PhCaretDown),
  "ChevronDown",
);
export const ChevronLeft = make(
  G(Lu.ChevronLeft, ChevronLeft20Regular, PhCaretLeft),
  "ChevronLeft",
);
export const ChevronRight = make(
  G(Lu.ChevronRight, ChevronRight20Regular, PhCaretRight),
  "ChevronRight",
);
export const ChevronUp = make(G(Lu.ChevronUp, ChevronUp20Regular, PhCaretUp), "ChevronUp");
export const ChevronsUpDown = make(
  G(Lu.ChevronsUpDown, ChevronUpDown20Regular, PhCaretUpDown),
  "ChevronsUpDown",
);
export const Circle = make(G(Lu.Circle, Circle20Regular, PhCircle), "Circle");
export const Columns3 = make(G(Lu.Columns3, TextColumnThree20Regular, PhColumns), "Columns3");
export const Download = make(G(Lu.Download, ArrowDownload20Regular, PhDownloadSimple), "Download");
export const ExternalLink = make(
  G(Lu.ExternalLink, Open20Regular, PhArrowSquareOut),
  "ExternalLink",
);
export const FilePlus2 = make(G(Lu.FilePlus2, DocumentAdd20Regular, PhFilePlus), "FilePlus2");
export const FileSpreadsheet = make(
  G(Lu.FileSpreadsheet, DocumentTable20Regular, PhFileXls),
  "FileSpreadsheet",
);
export const FileText = make(G(Lu.FileText, Document20Regular, PhFileText), "FileText");
export const FolderKanban = make(G(Lu.FolderKanban, Folder20Regular, PhKanban), "FolderKanban");
export const GripVertical = make(
  G(Lu.GripVertical, ReOrderDotsVertical20Regular, PhDotsSixVertical),
  "GripVertical",
);
export const History = make(G(Lu.History, History20Regular, PhClockCounterClockwise), "History");
export const LayoutDashboard = make(
  G(Lu.LayoutDashboard, Board20Regular, PhSquaresFour),
  "LayoutDashboard",
);
export const LayoutGrid = make(G(Lu.LayoutGrid, Grid20Regular, PhGridFour), "LayoutGrid");
export const ListChecks = make(
  G(Lu.ListChecks, TaskListSquareLtr20Regular, PhListChecks),
  "ListChecks",
);
export const LogOut = make(G(Lu.LogOut, SignOut20Regular, PhSignOut), "LogOut");
export const Minimize2 = make(
  G(Lu.Minimize2, FullScreenMinimize20Regular, PhArrowsIn),
  "Minimize2",
);
export const Maximize2 = make(
  G(Lu.Maximize2, FullScreenMaximize20Regular, PhArrowsOut),
  "Maximize2",
);
export const Megaphone = make(G(Lu.Megaphone, Megaphone20Regular, PhMegaphone), "Megaphone");
export const MessageSquare = make(G(Lu.MessageSquare, Comment20Regular, PhChat), "MessageSquare");
export const MessageSquarePlus = make(
  G(Lu.MessageSquarePlus, CommentAdd20Regular, PhChat),
  "MessageSquarePlus",
);
export const Minus = make(G(Lu.Minus, Subtract20Regular, PhMinus), "Minus");
export const Monitor = make(G(Lu.Monitor, Desktop20Regular, PhMonitor), "Monitor");
export const Moon = make(G(Lu.Moon, WeatherMoon20Regular, PhMoon), "Moon");
export const MoreHorizontal = make(
  G(Lu.MoreHorizontal, MoreHorizontal20Regular, PhDotsThree),
  "MoreHorizontal",
);
export const PanelLeft = make(G(Lu.PanelLeft, PanelLeft20Regular, PhSidebarSimple), "PanelLeft");
export const PanelLeftClose = make(
  G(Lu.PanelLeftClose, PanelLeftContract20Regular, PhSidebarSimple),
  "PanelLeftClose",
);
export const PanelLeftOpen = make(
  G(Lu.PanelLeftOpen, PanelLeftExpand20Regular, PhSidebarSimple),
  "PanelLeftOpen",
);
export const Pencil = make(G(Lu.Pencil, Edit20Regular, PhPencilSimple), "Pencil");
export const Plus = make(G(Lu.Plus, Add20Regular, PhPlus), "Plus");
export const RotateCcw = make(
  G(Lu.RotateCcw, ArrowCounterclockwise20Regular, PhArrowCounterClockwise),
  "RotateCcw",
);
export const Rows3 = make(G(Lu.Rows3, ReOrder20Regular, PhRows), "Rows3");
export const Search = make(G(Lu.Search, Search20Regular, PhMagnifyingGlass), "Search");
export const Send = make(G(Lu.Send, Send20Regular, PhPaperPlaneTilt), "Send");
export const Settings = make(G(Lu.Settings, Settings20Regular, PhGear), "Settings");
export const SlidersHorizontal = make(
  G(Lu.SlidersHorizontal, Options20Regular, PhSlidersHorizontal),
  "SlidersHorizontal",
);
export const Sun = make(G(Lu.Sun, WeatherSunny20Regular, PhSun), "Sun");
export const Trash2 = make(G(Lu.Trash2, Delete20Regular, PhTrash), "Trash2");
export const TrendingUp = make(G(Lu.TrendingUp, ArrowTrending20Regular, PhTrendUp), "TrendingUp");
export const Upload = make(G(Lu.Upload, ArrowUpload20Regular, PhUploadSimple), "Upload");
export const Users = make(G(Lu.Users, People20Regular, PhUsers), "Users");
export const Wallet = make(G(Lu.Wallet, Wallet20Regular, PhWallet), "Wallet");
export const XCircle = make(G(Lu.XCircle, DismissCircle20Regular, PhXCircle), "XCircle");
export const Zap = make(G(Lu.Zap, Flash20Regular, PhLightning), "Zap");
export const X = make(G(Lu.X, Dismiss20Regular, PhX), "X");
export const Palette = make(G(Lu.Palette, Color20Regular, PhPalette), "Palette");
export const AlertTriangle = make(
  G(Lu.TriangleAlert, Warning20Regular, PhWarning),
  "AlertTriangle",
);
export const Info = make(G(Lu.Info, Info20Regular, PhInfo), "Info");
export const ShieldCheck = make(
  G(Lu.ShieldCheck, ShieldCheckmark20Regular, PhShieldCheck),
  "ShieldCheck",
);
export const Move = make(G(Lu.Move, ArrowMove20Regular, PhArrowsOutCardinal), "Move");
export const Lock = make(G(Lu.Lock, LockClosed20Regular, PhLock), "Lock");
export const FolderInput = make(
  G(Lu.FolderInput, FolderArrowRight20Regular, PhFolderSimple),
  "FolderInput",
);
export const Key = make(G(Lu.Key, Key20Regular, PhKey), "Key");
export const User = make(G(Lu.User, Person20Regular, PhUser), "User");
export const Building2 = make(G(Lu.Building2, Building20Regular, PhBuildings), "Building2");
export const Network = make(G(Lu.Network, Organization20Regular, PhTreeStructure), "Network");
export const ListTree = make(G(Lu.ListTree, TextBulletListTree20Regular, PhTreeView), "ListTree");
// aliases used by the UI kit
export const ChevronDownIcon = ChevronDown;
export const ChevronLeftIcon = ChevronLeft;
export const ChevronRightIcon = ChevronRight;
export const SettingsIcon = Settings;
export const CheckIcon = Check;
export const XIcon = X;
export const CircleIcon = Circle;
export const MinusIcon = Minus;
export const SearchIcon = Search;
export const PanelLeftIcon = PanelLeft;
export const ChevronUpIcon = ChevronUp;
export const MoreHorizontalIcon = MoreHorizontal;
export const GripVerticalIcon = GripVertical;
export const ArrowLeftIcon = ArrowLeft;
export const ArrowRightIcon = ArrowRight;

/** Draw one icon in a specific pack (used by the pack previews in Settings). */
export function PackGlyph({
  name,
  pack,
  className,
}: {
  name: string;
  pack: IconPackDef;
  className?: string;
}) {
  const g = REG[name];
  if (!g) return null;
  if (pack.set === "fluent") return <g.f className={className} aria-hidden />;
  if (pack.set === "phosphor")
    return <g.p weight={pack.weight} className={className} aria-hidden />;
  return <g.l strokeWidth={pack.stroke} className={className} aria-hidden />;
}
