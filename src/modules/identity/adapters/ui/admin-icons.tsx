import {
  ClipboardList,
  FileText,
  Folder,
  Globe,
  Handshake,
  History,
  House,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Layers,
  List,
  Palette,
  Percent,
  Settings,
  Share2,
  Shirt,
  Star,
  Trophy,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  shirt: Shirt,
  folder: Folder,
  layers: Layers,
  palette: Palette,
  percent: Percent,
  home: House,
  handshake: Handshake,
  star: Star,
  trophy: Trophy,
  file: FileText,
  list: List,
  image: ImageIcon,
  globe: Globe,
  share: Share2,
  clipboard: ClipboardList,
  inbox: Inbox,
  truck: Truck,
  settings: Settings,
  users: Users,
  history: History,
};

export function AdminIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? LayoutDashboard;
  return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
}
