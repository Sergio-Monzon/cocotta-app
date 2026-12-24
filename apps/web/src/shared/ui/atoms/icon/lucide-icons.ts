// The Lucide icons that the web uses, by their Lucide name (ISC, with part under MIT from Feather:
// G1 § 10). Only these reach the build, so an icon is added here, one line, when a component needs
// it. Importing every Lucide icon by name would put all of them in the JavaScript. The warning
// triangle is imported as `TriangleAlert`, a name that lucide-react keeps as an alias, by decision
// of the PO (M1, T4); a test fails if that name stops being the warning triangle.
import {
  Accessibility,
  ArrowDown,
  ArrowUp,
  Book,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Image,
  Info,
  Lock,
  OctagonX,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  TriangleAlert,
  Unlink,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';

export const LUCIDE_ICONS = {
  // The four states of G1 § 3.4, each with a shape of its own, as G2's board draws them.
  info: Info,
  'circle-check': CircleCheck,
  'triangle-alert': TriangleAlert,
  'octagon-x': OctagonX,
  // After the text of a link that leaves the app, as G2's board draws it (D-EXTERNAL).
  'external-link': ExternalLink,
  // The mark of a checked checkbox and of an on switch (D-CHECK).
  check: Check,
  // The four tabs of the tab bar, as G2's board draws them: Explorar, Buscar, Recetario and Perfil.
  compass: Compass,
  search: Search,
  book: Book,
  user: User,
  // The close button of the sheet, in its header, as G2's board draws it (D-HEADERICON).
  x: X,
  // The header button that opens the accessibility settings sheet of G2 § 14 (D-ACCENTRY).
  accessibility: Accessibility,
  // The button inside a password field, and the same eye crossed out while it shows what is
  // written (D-PASSWORDEYE).
  eye: Eye,
  'eye-off': EyeOff,
  // The recipes (G2 § 16): a new one, one to change or to finish, one that only its author sees, one
  // that anyone can see, and the place of a photo that did not load.
  plus: Plus,
  pencil: Pencil,
  lock: Lock,
  globe: Globe,
  image: Image,
  // Its form: moving a step, taking out a step or an ingredient, one that the list does not know, and
  // the mark of a field that opens a list.
  'arrow-up': ArrowUp,
  'arrow-down': ArrowDown,
  'trash-2': Trash2,
  unlink: Unlink,
  // An ingredient whose label has to be read, because it depends on its brand (D-ALLERGENDOUBT).
  tag: Tag,
  'chevron-down': ChevronDown,
  // The button that opens the filters of the search (b1 of M4).
  'sliders-horizontal': SlidersHorizontal,
  // The collections (c1 and c4 of M4): a row that opens another screen, and keeping a recipe.
  'chevron-right': ChevronRight,
  bookmark: Bookmark,
} satisfies Record<string, LucideIcon>;

export type LucideIconName = keyof typeof LUCIDE_ICONS;
