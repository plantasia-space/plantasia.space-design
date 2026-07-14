import { useRef, useState } from 'react';
import { Bell, Brackets, Home, Library, Lock, MoreHorizontal, Play, Plus, Search, Settings, SkipForward, Square, Volume2 } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Avatar,
  AvatarFallback,
  Badge,
  BottomNavBar,
  BottomNavBarItem,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  ButtonGroup,
  CornerButton,
  SliderButton,
  Checkbox,
  CommandGroup,
  CommandItem,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Kbd,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EntitySearchCombobox,
  FilterGroup,
  FilterItem,
  FourCornerCard,
  HeaderShell,
  Input,
  Label,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
  TwoCornerCard,
  // Studio editing primitives (promoted from EW). `Section` is aliased because
  // the playground already has a local layout helper of the same name.
  Section as DsSection,
  Field,
  PropRow,
  ColorControl,
  SwatchRow,
  Panel,
  InspectorPanel,
  InspectorPanelContent,
  PlaybackBar,
  CenterPlayButton,
  ActionButtonGroup,
  useCollapseBelow,
} from '../../src/react/index.ts';
import {
  Knob,
  Param,
  Slider as ArrowSlider,
  Switch as ArrowSwitch,
  SwitchGroup,
  ValueSlider,
} from '../../src/react/arrow/index.ts';
import { NumericKeyboardProvider } from '../../src/react/numeric-keyboard/index.ts';
import { Icon, ICON_NAMES, ICONS } from '../../src/react/icons/index.ts';
import { ThemePanel } from './ThemePanel.jsx';
import { StudioTimelineDemo } from './timeline-demo/StudioTimelineDemo.tsx';
import { Ref, CopyButton, RefChip, buildSectionRef, slugify } from './refs.jsx';

// Developer UI kit — one page, tabbed by area, mirroring the section taxonomy of
// plantasia.space-root /dev/ui-kit (page.tsx + navigation/search showcases) so
// that showcase content ports 1:1 as components move into the package.
// Buttons here are the real package <Button>; remaining placeholders fill in as
// that migration progresses. Layout styling is local; visuals come from the package.

// GLOBAL brand foundation (NOT semantic theme tokens) — edited in the admin Brand Editor.
const BRAND_TOKENS = ['--xplorer-col-1', '--xplorer-col-2'];

const COLOR_TOKENS = [
  '--background',
  '--foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted-foreground',
  '--accent',
  '--destructive',
  '--success',
  '--success-foreground',
  '--warning',
  '--warning-foreground',
  '--border',
  '--border-2',
  '--input',
  '--ring',
];

// One accent per entity type — also part of the GLOBAL brand (Brand Editor), not per-theme.
const ENTITY_TOKENS = [
  '--ps-entity-track',
  '--ps-entity-world',
  '--ps-entity-orbiter',
  '--ps-entity-collection',
  '--ps-entity-clip',
];

const FRAMES = [
  ['user-square-frame', 'xPlorer (circle)'],
  ['track-square-frame', 'Track (square)'],
  ['collection-square-frame', 'Collection (diamond)'],
  ['orbiter-square-frame', 'Orbiter (hexagon)'],
  ['entangled-world-square-frame', 'Entangled World'],
];

// The package <Button>'s full variant set (src/react/button.tsx).
const BUTTON_VARIANTS = [
  'default',
  'outline',
  'outlineAccent',
  'secondary',
  'ghost',
  'destructive',
  'destructiveFilled',
  'success',
  'successOutlined',
  'link',
];

function Section({ title, id, desc, children }) {
  const sid = id ?? slugify(title);
  return (
    <section style={{ marginBottom: '3rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: '1.25rem', margin: 0 }}>{title}</h2>
        <RefChip>{sid}</RefChip>
        <CopyButton text={buildSectionRef({ id: sid, title })} title="Copy section reference" />
        {desc ? (
          <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{desc}</span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Swatch({ token }) {
  return (
    <div style={{ width: 130 }}>
      <div style={{ height: 56, background: `var(${token})`, border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }} />
      <code style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>{token}</code>
    </div>
  );
}

function Placeholder({ what }) {
  return (
    <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--muted-foreground)', maxWidth: '60ch' }}>
      {what} arrives once the components are extracted from plantasia.space-root. Until then the live source is
      root&apos;s <code>/dev/ui-kit</code>.
    </p>
  );
}

function TokensTab() {
  return (
    <>
      <Section title="Brand" desc="GLOBAL brand foundation — one record for the whole platform, edited in the admin Brand Editor (not per theme).">
        <h3 style={{ fontSize: '0.85rem', margin: '0 0 0.5rem', color: 'var(--muted-foreground)' }}>Brand primitives</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {BRAND_TOKENS.map((t) => (
            <Swatch key={t} token={t} />
          ))}
        </div>
        <h3 style={{ fontSize: '0.85rem', margin: '1.25rem 0 0.5rem', color: 'var(--muted-foreground)' }}>Entity accents</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {ENTITY_TOKENS.map((t) => (
            <Swatch key={t} token={t} />
          ))}
        </div>
      </Section>
      <Section title="Theme Semantic colors" desc="Per-theme tokens — these change with the selected preset (Theme Editor).">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {COLOR_TOKENS.map((t) => (
            <Swatch key={t} token={t} />
          ))}
        </div>
      </Section>
      <Section title="Typography">
        <h1 style={{ fontSize: '2.25rem', lineHeight: 1.2 }}>Title font — display &amp; headings</h1>
        <h2 style={{ fontSize: '1.5rem', lineHeight: 1.25 }}>Sound interacts with the living landscape</h2>
        <p style={{ maxWidth: '60ch', lineHeight: 1.6 }}>
          Body copy. plantasia.space writes in a poetic, philosophical voice: short lines, unhurried pacing, sentence
          case throughout. The brand is always written lowercase, with the dot.
        </p>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.875rem' }}>Mono — code &amp; metadata. 128 BPM · 3-axis · v1.0.9</p>
      </Section>
    </>
  );
}

function ButtonsTab() {
  return (
    <>
      <Section title={`All ${BUTTON_VARIANTS.length} variants — the package <Button>, hover and press`}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
          {BUTTON_VARIANTS.map((v) => (
            <Ref key={v} component="Button" variant={v}>
              <Button variant={v}>{v}</Button>
            </Ref>
          ))}
        </div>
      </Section>
      <Section title="Sizes">
        <Ref component="Button" desc="size prop: sm · default · lg · icon">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <Button size="sm">small</Button>
            <Button>default</Button>
            <Button size="lg">large</Button>
            <Button size="icon" aria-label="icon button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                <circle cx="12" cy="12" r="9" />
              </svg>
            </Button>
          </div>
        </Ref>
      </Section>
      <Section title="ButtonGroup (segmented)">
        <Ref component="ButtonGroup">
          <ButtonGroup>
            <Button>active</Button>
            <Button variant="ghost">inactive</Button>
            <Button variant="ghost">inactive</Button>
          </ButtonGroup>
        </Ref>
      </Section>
      <Section
        id="corner-button"
        title="CornerButton — ghost icon buttons that frame with brackets (dock-style)"
        desc="ported from the EW Studio dock — reusable in Orbiters too"
      >
        <Ref
          component="CornerButton"
          variant="toggle"
          desc="kind=toggle — holds on/off; brackets pin in the active ink when on. Click them."
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', padding: '0.5rem 0' }}>
            <CornerButton kind="toggle" defaultPressed icon={<Lock />} label="Lock" />
            <CornerButton kind="toggle" icon={<Brackets />} label="Segment" />
          </div>
        </Ref>
        <div style={{ height: '1rem' }} />
        <Ref
          component="CornerButton"
          variant="kick"
          desc="kind=kick — momentary; brackets flash on click (like stop / play / skip)"
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', padding: '0.5rem 0' }}>
            <CornerButton kind="kick" icon={<Square />} label="Stop" />
            <CornerButton kind="kick" icon={<Play />} label="Play" />
            <CornerButton kind="kick" icon={<SkipForward />} label="Skip" />
          </div>
        </Ref>
      </Section>
      <Section
        id="slider-button"
        title="SliderButton — corner trigger that drops up a slider (e.g. Volume)"
        desc="ported from the EW dock volume control; trigger pins its brackets while open"
      >
        <Ref component="SliderButton" desc="click to open the drop-up vertical slider">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', padding: '0.5rem 0' }}>
            <SliderButton icon={<Volume2 />} label="Volume" defaultValue={70} aria-label="Volume" />
          </div>
        </Ref>
      </Section>
    </>
  );
}

function ControlsTab() {
  const [filters, setFilters] = useState(['tracks']);
  return (
    <>
      <Section title="Input & search field">
        <Ref component="Input" desc="type: text · search · email (aria-invalid) · disabled">
          <div style={{ display: 'grid', gap: '1rem', maxWidth: 420 }}>
            <Input type="text" placeholder="Enter a track title…" />
            <Input type="search" placeholder="Search the garden…" />
            <Input type="email" placeholder="email@plantasia.space" aria-invalid />
            <Input type="text" placeholder="disabled" disabled />
          </div>
        </Ref>
      </Section>
      <Section title="Tabs — line (default) & segmented">
        <div style={{ display: 'grid', gap: '2rem' }}>
          <Tabs defaultValue="tracks">
            <TabsList>
              <TabsTrigger value="tracks">tracks</TabsTrigger>
              <TabsTrigger value="orbiters">orbiters</TabsTrigger>
              <TabsTrigger value="worlds">worlds</TabsTrigger>
            </TabsList>
            <TabsContent value="tracks" style={{ padding: '1rem 0', fontSize: '0.875rem' }}>
              hairline underline scales in; corner legs anchor it to the track.
            </TabsContent>
            <TabsContent value="orbiters" style={{ padding: '1rem 0', fontSize: '0.875rem' }}>
              orbiters content
            </TabsContent>
            <TabsContent value="worlds" style={{ padding: '1rem 0', fontSize: '0.875rem' }}>
              worlds content
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="player" variant="segmented">
            <TabsList>
              <TabsTrigger value="player">player</TabsTrigger>
              <TabsTrigger value="record">record</TabsTrigger>
              <TabsTrigger value="edit">edit</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </Section>
      <Section title="ToggleGroup — segmented & segmentedOutline">
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <ToggleGroup type="single" defaultValue="day">
            <ToggleGroupItem value="day">day</ToggleGroupItem>
            <ToggleGroupItem value="week">week</ToggleGroupItem>
            <ToggleGroupItem value="month">month</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup type="single" variant="segmentedOutline" defaultValue="grid">
            <ToggleGroupItem value="grid">grid</ToggleGroupItem>
            <ToggleGroupItem value="list">list</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </Section>
      <Section title="FilterGroup — multi-select chips">
        <FilterGroup value={filters} onValueChange={setFilters}>
          <FilterItem value="tracks">tracks</FilterItem>
          <FilterItem value="orbiters">orbiters</FilterItem>
          <FilterItem value="worlds">worlds</FilterItem>
          <FilterItem value="collections">collections</FilterItem>
        </FilterGroup>
        <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 8 }}>
          active: {filters.join(', ') || 'none'}
        </p>
      </Section>
      <Section title="Form controls — Label, Checkbox, Switch, Select">
        <div style={{ display: 'grid', gap: '1.25rem', maxWidth: 420 }}>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <Label htmlFor="pg-name">track title</Label>
            <Input id="pg-name" placeholder="moss garden at dawn" />
          </div>
          <Label>
            <Checkbox /> publish to the community feed
          </Label>
          <Label>
            <Switch /> helix mode
          </Label>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <Label>entity type</Label>
            <Select defaultValue="track">
              <SelectTrigger>
                <SelectValue placeholder="choose…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="track">track</SelectItem>
                <SelectItem value="orbiter">orbiter</SelectItem>
                <SelectItem value="world">entangled world</SelectItem>
                <SelectItem value="collection">collection</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Section>
      <Section title="Dialog">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">open dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>release this track?</DialogTitle>
              <DialogDescription>it joins the living landscape — listeners can entangle it.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost">not yet</Button>
              <Button>release</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>
      <Section title="Badge & Separator">
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <Badge>default</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="destructive">destructive</Badge>
          <Badge variant="outline">outline</Badge>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.75rem' }}>
          <Badge tone="neutral">neutral</Badge>
          <Badge tone="info">info</Badge>
          <Badge tone="positive">positive</Badge>
          <Badge tone="warning">warning</Badge>
        </div>
        <Separator style={{ margin: '1rem 0', maxWidth: 420 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', height: 20, fontSize: '0.8rem' }}>
          tracks <Separator orientation="vertical" /> orbiters <Separator orientation="vertical" /> worlds
        </div>
      </Section>
      <Section title="Cards — FourCornerCard & TwoCornerCard (the brand cards)">
        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <FourCornerCard
            style={{ maxWidth: 320 }}
            contentClassName="p-5"
            header={<span style={{ fontFamily: 'var(--font-title)' }}>Entangled World</span>}
            footer={<Button size="sm">visit</Button>}
          >
            <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
              linked to a real exoplanet — a worldbuilding container.
            </p>
          </FourCornerCard>
          <FourCornerCard
            style={{ maxWidth: 320 }}
            contentClassName="p-5"
            cornerColors={['var(--ps-entity-track)', 'var(--ps-entity-orbiter)', 'var(--ps-entity-world)']}
            connectHorizontal
          >
            <p style={{ fontSize: '0.875rem' }}>per-corner entity colors + horizontal connectors.</p>
          </FourCornerCard>
          <TwoCornerCard className="pl-5" style={{ maxWidth: 320 }}>
            <p style={{ fontSize: '0.875rem' }}>
              TwoCornerCard — a side bracket for list rows, quotes, and grouped detail.
            </p>
          </TwoCornerCard>
        </div>
        <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 12 }}>
          plain shadcn Card is in the package too, but the brand leans on the corner cards.
        </p>
      </Section>
    </>
  );
}

// Mock entity icon — wrappers in real apps pass their SVGR entity icons.
function OrbiterGlyph({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="12" cy="12" r="4" />
      <ellipse cx="12" cy="12" rx="10" ry="4" />
    </svg>
  );
}

const MOCK_ORBITERS = [
  { id: 'o1', title: 'hexa-3', subtitle: 'by @moss', meta: 'OWNER', official: true, badge: 'beta' },
  { id: 'o2', title: 'lyra', subtitle: 'by @fern', meta: 'EDITOR' },
  {
    id: 'o3',
    title: 'tidal bloom',
    subtitle: 'by @kelp',
    meta: 'PUBLIC',
    description: 'A slow-pulse orbiter tuned to coastal hydrophone feeds — two lines of description get clamped right about here, like collection descriptions.',
  },
  { id: 'o4', title: 'spore drift', subtitle: 'by @lichen', meta: 'PUBLIC', imageFallback: 'SD' },
];

const MOCK_ARTISTS = [
  { id: 'a1', title: 'moss', subtitle: '@moss' },
  { id: 'a2', title: 'fern', subtitle: '@fern', official: true },
  { id: 'a3', title: 'kelp', subtitle: '@kelp' },
  { id: 'a4', title: 'lichen', subtitle: '@lichen' },
  { id: 'a5', title: 'bryum', subtitle: '@bryum' },
];

// Mock of an app-side search adapter: ~400ms latency, suggestions on empty
// query, filtered results otherwise. Real wrappers call their API route and
// map the response to EntitySearchResult here.
const mockSearch = (dataset) => (query) =>
  new Promise((resolve) => {
    setTimeout(() => {
      if (!query) {
        resolve({ suggested: dataset.slice(0, 3) });
        return;
      }
      resolve({ results: dataset.filter((e) => e.title.toLowerCase().includes(query.toLowerCase())) });
    }, 400);
  });

function EntitySearchTab() {
  const [orbiter, setOrbiter] = useState(null);
  const [artists, setArtists] = useState([]);
  return (
    <>
      <Section title="Single select — square frame, preview card, official mark, meta line">
        <div style={{ maxWidth: 420 }}>
          <EntitySearchCombobox
            search={mockSearch(MOCK_ORBITERS)}
            icon={OrbiterGlyph}
            imageShape="square"
            value={orbiter}
            onValueChange={setOrbiter}
            labels={{
              trigger: 'Select an orbiter',
              searchPlaceholder: 'Search orbiters…',
              suggestedHeading: 'Search Orbiters',
              resultsHeading: 'Search Results',
            }}
          />
          <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 8 }}>
            selected: {orbiter ? orbiter.title : 'none'}
          </p>
        </div>
      </Section>
      <Section title="Multi select — circle frame, badges, footer action slot">
        <div style={{ maxWidth: 420 }}>
          <EntitySearchCombobox
            multiple
            search={mockSearch(MOCK_ARTISTS)}
            imageShape="circle"
            value={artists}
            onValueChange={setArtists}
            labels={{
              trigger: 'Search for artists…',
              searchPlaceholder: 'Search for artists…',
              suggestedHeading: 'Suggested Artists',
            }}
            footer={
              <CommandGroup>
                <CommandItem onSelect={() => setArtists([])}>＋ register new artist (footer slot)</CommandItem>
              </CommandGroup>
            }
          />
          <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 8 }}>
            selected: {artists.map((a) => a.title).join(', ') || 'none'}
          </p>
        </div>
      </Section>
      <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', maxWidth: '64ch' }}>
        the search function is injected (here a 400ms mock) — real apps wrap this once per entity type with their API
        call, entity icon, and i18n labels. Replaces root&apos;s 7+ duplicated comboboxes with these wrappers.
      </p>
    </>
  );
}

function FramesTab() {
  return (
    <Section title="Entity frames">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
        {FRAMES.map(([cls, label]) => (
          <figure key={cls} style={{ margin: 0, textAlign: 'center' }}>
            <div
              className={cls}
              style={{ width: 96, height: 96, background: 'linear-gradient(135deg, var(--muted-foreground), var(--background))' }}
            />
            <figcaption style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', marginTop: 6 }}>{label}</figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

// A live tuner: drag opacity + blur over a "world" backdrop to find the transparency you
// want, then read the exact values off the readout to bake into the --surface-* token.
function SurfaceTuner() {
  const [opacity, setOpacity] = useState(30);
  const [blur, setBlur] = useState(12);
  const bg = `rgba(0, 0, 0, ${(opacity / 100).toFixed(2)})`;
  return (
    <div style={{ marginTop: '1.5rem' }}>
      <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', marginBottom: '0.5rem' }}>
        Live tuner — drag to taste over the “world”, then read the value off below (that’s the token).
      </p>
      <div style={{ position: 'relative', height: 240, borderRadius: 'var(--radius-lg)', overflow: 'hidden',
        background: 'radial-gradient(120% 120% at 35% 30%, #6ad7ff 0%, #6f7bff 38%, #b25cff 66%, #ff7ad9 100%)' }}>
        <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '0.9rem 1.1rem', color: '#fff',
          background: bg, backdropFilter: `blur(${blur}px)`, WebkitBackdropFilter: `blur(${blur}px)`,
          borderTop: '1px solid var(--surface-border)' }}>
          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Panel / bar at this transparency</div>
          <div style={{ fontSize: '0.75rem', opacity: 0.85 }}>This is how it reads over the live scene.</div>
        </div>
      </div>
      <div style={{ display: 'grid', gap: '0.6rem', marginTop: '0.75rem', maxWidth: 420 }}>
        <label style={{ display: 'grid', gap: 4, fontSize: '0.75rem' }}>
          Opacity {opacity}%
          <input type="range" min="0" max="100" value={opacity} onChange={(e) => setOpacity(+e.target.value)} />
        </label>
        <label style={{ display: 'grid', gap: 4, fontSize: '0.75rem' }}>
          Blur {blur}px
          <input type="range" min="0" max="24" value={blur} onChange={(e) => setBlur(+e.target.value)} />
        </label>
        <code style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)' }}>
          background: {bg}; &nbsp; backdrop-filter: blur({blur}px);
        </code>
      </div>
    </div>
  );
}

// One reproduction cell: a `surface-glass` panel over a live "scene", wrapped in an
// ancestor carrying a specific backdrop-filter breaker. The lighter `glass` level is used on purpose
// so a lost blur is obvious (the busy scene bleeds through unblurred). `verdict` labels the outcome.
// The scene is a HARD-EDGED stripe pattern, not a smooth gradient: a 4px blur is invisible over a
// smooth gradient (low frequency) but smears crisp stripes obviously, so blurred-vs-sharp reads at a
// glance — that contrast IS the point of the demo.
const SCENE_BG = 'repeating-linear-gradient(45deg, #18d2ff 0 8px, #ff5bd0 8px 16px)';

function GlassCell({ label, note, verdict, ancestorStyle, glassOff }) {
  const color =
    verdict === 'works' ? 'var(--success)' : verdict === 'fallback' ? 'var(--muted-foreground)' : 'var(--destructive)';
  const mark = verdict === 'works' ? 'blurs ✓' : verdict === 'fallback' ? 'solid fallback ✓' : 'blur lost ✗';
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ position: 'relative', height: 116, borderRadius: 'var(--radius)', overflow: 'hidden', background: SCENE_BG }}>
        <div style={{ position: 'absolute', inset: 0, ...ancestorStyle }}>
          <div
            className="surface-glass"
            {...(glassOff ? { 'data-glass-off': '' } : {})}
            style={{ position: 'absolute', inset: 'auto 10px 10px 10px', padding: '0.45rem 0.6rem', borderRadius: 'var(--radius)', fontSize: '0.72rem', color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}
          >
            text over a live scene
          </div>
        </div>
      </div>
      <figcaption style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}>{label}</code>
        <span style={{ fontWeight: 600, fontSize: '0.68rem', color, whiteSpace: 'nowrap' }}>{mark}</span>
      </figcaption>
      {note && <p style={{ margin: '2px 0 0', fontSize: '0.66rem', color: 'var(--muted-foreground)' }}>{note}</p>}
    </figure>
  );
}

// The backdrop-filter breakers, each reproduced live. An ancestor with any of these
// becomes a "backdrop root", so the descendant glass blurs an empty/wrong backdrop = silent failure.
const GLASS_BREAKERS = [
  { label: '(no breaker)', verdict: 'works', note: 'control — the blur applies', ancestorStyle: {} },
  { label: 'transform: translateZ(0)', verdict: 'broken', ancestorStyle: { transform: 'translateZ(0)' } },
  { label: 'filter: saturate(1.2)', verdict: 'broken', ancestorStyle: { filter: 'saturate(1.2)' } },
  { label: 'will-change: transform', verdict: 'broken', ancestorStyle: { willChange: 'transform' } },
  { label: 'contain: paint', verdict: 'broken', ancestorStyle: { contain: 'paint' } },
  { label: 'opacity: 0.99', verdict: 'broken', ancestorStyle: { opacity: 0.99 } },
  { label: 'perspective: 500px', verdict: 'broken', ancestorStyle: { perspective: '500px' } },
  { label: 'transform + data-glass-off', verdict: 'fallback', note: 'the reliable fallback', ancestorStyle: { transform: 'translateZ(0)' }, glassOff: true },
];

function MotionDemo() {
  const [replayKey, setReplayKey] = useState(0);
  const [open, setOpen] = useState(true);
  return (
    <div style={{ display: 'grid', gap: '1.25rem', maxWidth: 460 }}>
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>.animate-fade-in</code>
          <Button variant="ghost" onClick={() => setReplayKey((k) => k + 1)}>replay</Button>
        </div>
        <div key={replayKey} className="animate-fade-in" style={{ padding: '0.6rem 0.8rem', border: '1px solid var(--border-2)', borderRadius: 'var(--radius)', fontSize: '0.8rem' }}>
          fades up 10px over 0.5s ease-out — used for feed / list entry.
        </div>
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>collapsible (Panel)</code>
        <Panel surface="solid" title="collapsible panel" collapsible collapsed={!open} onCollapsedChange={(c) => setOpen(!c)}>
          <p style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>height animates 0 → content over 0.3s ease-out.</p>
        </Panel>
      </div>
      <p style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)', margin: 0 }}>
        Looping cues (orbiter-glow, frame pulse, attention breathe) and these entrances all halt under
        <code style={{ fontFamily: 'var(--font-mono)' }}> prefers-reduced-motion</code>.
      </p>
    </div>
  );
}

function SurfacesTab() {
  return (
    <>
      <Section title="Glass surface levels" desc="Panel surface levels over a busy backdrop so the transparency is visible. solid = opaque; frosted ≈ heavy blur (dense panels); glass = light see-through (overlays); clear = barely-there (chrome over a live scene).">
        <div
          style={{
            position: 'relative',
            background: 'repeating-linear-gradient(45deg, var(--foreground) 0 12px, var(--background) 12px 24px)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            padding: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {['solid', 'frosted', 'glass', 'clear'].map((s) => (
              <div key={s} style={{ width: 190 }}>
                <Panel surface={s} title={`surface="${s}"`}>
                  <p style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
                    Readable text sitting over the pattern behind it.
                  </p>
                </Panel>
              </div>
            ))}
          </div>
          <p
            className="bg-blur-bg"
            style={{ marginTop: '1rem', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius)', display: 'inline-block', fontSize: '0.75rem' }}
          >
            .bg-blur-bg — legacy glass (≈ surface="frosted")
          </p>
        </div>
        <SurfaceTuner />
      </Section>

      <Section
        title="Glass reliability — what silently breaks the blur"
        desc="backdrop-filter stops blurring when ANY ancestor becomes a backdrop root (transform, filter, opacity<1, will-change, contain, perspective, mix-blend/isolation, mask) or when glass nests inside glass. @supports can't catch this. The fix: remove the ancestor breaker, or mark the glass (or an ancestor) with data-glass-off for a deterministic opaque fallback (last cell)."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '1rem' }}>
          {GLASS_BREAKERS.map((b) => (
            <GlassCell key={b.label} {...b} />
          ))}
        </div>
      </Section>

      <Section title="Motion vocabulary" desc="The full set of brand motions that ship in this package (effects.css + entity-frames.css). No bounce easing; hover transitions are 0.12–0.22s.">
        <MotionDemo />
      </Section>
    </>
  );
}

function StatesTab() {
  return (
    <>
      <Section title="Loading — Skeleton">
        <div style={{ display: 'grid', gap: '0.75rem', maxWidth: 420 }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Skeleton style={{ width: 48, height: 48 }} className="rounded-full" />
            <div style={{ flex: 1, display: 'grid', gap: '0.5rem' }}>
              <Skeleton style={{ height: 14, width: '60%' }} />
              <Skeleton style={{ height: 12, width: '40%' }} />
            </div>
          </div>
          <Skeleton style={{ height: 96 }} />
        </div>
      </Section>
      <Section title="Empty state">
        <FourCornerCard style={{ maxWidth: 420 }} contentClassName="p-8 text-center">
          <div style={{ display: 'grid', gap: '0.75rem', justifyItems: 'center' }}>
            <p style={{ fontFamily: 'var(--font-title)' }}>the garden is quiet — for now.</p>
            <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>no tracks yet. upload one to begin.</p>
            <Button>upload a track</Button>
          </div>
        </FourCornerCard>
      </Section>
      <Section title="Error state">
        <FourCornerCard style={{ maxWidth: 420 }} contentClassName="p-6" cornerColors="var(--destructive)">
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <p style={{ color: 'var(--destructive)', fontWeight: 600 }}>something broke orbit</p>
            <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
              the upload didn't reach the herbarium. your file is safe locally.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Button variant="destructive">retry</Button>
              <Button variant="ghost">cancel</Button>
            </div>
          </div>
        </FourCornerCard>
      </Section>
    </>
  );
}

function DataOverlaysTab() {
  const [progress] = useState(64);
  return (
    <>
      <Section title="Accordion">
        <Accordion type="single" collapsible style={{ maxWidth: 420 }}>
          <AccordionItem value="what">
            <AccordionTrigger>what is regenerative music?</AccordionTrigger>
            <AccordionContent>sound that interacts with the living landscape.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="how">
            <AccordionTrigger>how do orbiters work?</AccordionTrigger>
            <AccordionContent>meta-musical instruments processing audio via sensors and MIDI.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Section>
      <Section title="Alert">
        <div style={{ display: 'grid', gap: '0.75rem', maxWidth: 420 }}>
          <Alert>
            <AlertTitle>heads up</AlertTitle>
            <AlertDescription>your orbiter session is still recording.</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <AlertTitle>upload failed</AlertTitle>
            <AlertDescription>the herbarium did not respond.</AlertDescription>
          </Alert>
        </div>
      </Section>
      <Section title="Avatar, Breadcrumb & Kbd">
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar>
            <AvatarFallback>BR</AvatarFallback>
          </Avatar>
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#">garden</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">worlds</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>kepler-22b</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <span style={{ fontSize: '0.8rem' }}>
            press <Kbd>⌘</Kbd> <Kbd>K</Kbd>
          </span>
        </div>
      </Section>
      <Section title="Progress & Slider (radix — generic)">
        <div style={{ display: 'grid', gap: '1.25rem', maxWidth: 420 }}>
          <Progress value={progress} />
          <Slider defaultValue={[33]} max={100} step={1} />
        </div>
      </Section>
      <Section title="Arrow instrument controls — Knob, Slider, Param (the brand controls for forms & studio)">
        <div style={{ display: 'flex', gap: '2.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <figure style={{ margin: 0, textAlign: 'center' }}>
            <Knob defaultValue={42} min={0} max={100} />
            <figcaption style={{ font: '0.7rem var(--font-mono)', marginTop: 6 }}>Knob</figcaption>
          </figure>
          <figure style={{ margin: 0, flex: '1 1 220px' }}>
            <ArrowSlider defaultValue={64} min={0} max={100} />
            <figcaption style={{ font: '0.7rem var(--font-mono)', marginTop: 6 }}>arrow Slider</figcaption>
          </figure>
          <figure style={{ margin: 0 }}>
            <Param defaultValue={128} min={20} max={300} step={1} />
            <figcaption style={{ font: '0.7rem var(--font-mono)', marginTop: 6 }}>Param</figcaption>
          </figure>
        </div>
        <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 8 }}>
          import from <code>plantasia.space-design/react/arrow</code> — forms use these, not the radix slider.
        </p>
      </Section>
      <Section title="DropdownMenu & Popover">
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">actions</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>edit</DropdownMenuItem>
              <DropdownMenuItem>duplicate</DropdownMenuItem>
              <DropdownMenuItem variant="destructive">archive</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">popover</Button>
            </PopoverTrigger>
            <PopoverContent style={{ fontSize: '0.875rem' }}>anchored floating content.</PopoverContent>
          </Popover>
        </div>
      </Section>
      <Section title="Table">
        <Table style={{ maxWidth: 480 }}>
          <TableHeader>
            <TableRow>
              <TableHead>track</TableHead>
              <TableHead>orbiter</TableHead>
              <TableHead>plays</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>moss garden at dawn</TableCell>
              <TableCell>hexa-3</TableCell>
              <TableCell>128</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>tidal bloom</TableCell>
              <TableCell>lyra</TableCell>
              <TableCell>64</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Section>
      <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)' }}>
        also in the package, showcases coming: calendar, carousel, chart, command palette, drawer, sheet, form,
        hover-card, radio-group, scroll-area, toaster (sonner).
      </p>
    </>
  );
}

function IconsTab() {
  // Flat model: group by tag — a "collection" is just "icons with tag X".
  // One icon can appear under several tags; untagged icons get their own group.
  const groups = {};
  for (const name of ICON_NAMES) {
    const tags = ICONS[name].tags?.length ? ICONS[name].tags : ['untagged'];
    for (const tag of tags) (groups[tag] = groups[tag] || []).push(name);
  }
  const demoColors = [
    ['foreground', 'var(--foreground)'],
    ['primary', 'var(--primary)'],
    ['success', 'var(--success)'],
    ['destructive', 'var(--destructive)'],
  ];
  return (
    <>
      <Section title={`${ICON_NAMES.length} icons — runtime <Icon> from the CDN manifest`}>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--muted-foreground)', maxWidth: '72ch' }}>
          <code>{"import { Icon } from 'plantasia.space-design/icons'"}</code> — SVGs are fetched live from herbarium and
          inlined, so they theme with <code>currentColor</code> and update everywhere when the CDN changes. Empty boxes
          mean the bucket CORS rule isn&apos;t applied yet.
        </p>
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
          {demoColors.map(([label, color]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ color }}>
                <Icon name="track" title={`track in ${label}`} style={{ width: 32, height: 32 }} />
              </span>
              <code style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', opacity: 0.6 }}>{label}</code>
            </div>
          ))}
        </div>
      </Section>
      {Object.entries(groups).map(([tag, names]) => (
        <Section key={tag} title={`${tag} · ${names.length}`}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))', gap: '0.6rem' }}>
            {names.map((n) => (
              <div
                key={n}
                title={n}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem', padding: '0.75rem 0.5rem', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)' }}
              >
                <Icon name={n} title={n} style={{ width: 24, height: 24 }} />
                <code style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', opacity: 0.7, textAlign: 'center', wordBreak: 'break-word' }}>{n}</code>
              </div>
            ))}
          </div>
        </Section>
      ))}
    </>
  );
}

// Demo boxes use transform: translateZ(0) so the shells' fixed positioning
// anchors to the box instead of the viewport.
const navDemoBox = (height) => ({
  position: 'relative',
  transform: 'translateZ(0)',
  height,
  overflow: 'hidden',
  border: '1px solid var(--border-2)',
  borderRadius: 'var(--radius)',
});

// Colorful pills make the glass translucency/blur actually visible — plain
// dim text on the black page bg reads as opaque under the dark glass token.
const NAV_FILLER_COLORS = ['--ps-entity-track', '--ps-entity-world', '--ps-entity-orbiter', '--primary', '--success'];

const navFiller = (
  <div style={{ padding: '1rem', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
    {Array.from({ length: 14 }, (_, i) => (
      <p key={i} style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: 48 + (i % 5) * 28,
            height: 12,
            borderRadius: 6,
            background: `var(${NAV_FILLER_COLORS[i % NAV_FILLER_COLORS.length]})`,
            flexShrink: 0,
          }}
        />
        page content row {i + 1} — scrolls under the glass surface
      </p>
    ))}
  </div>
);

function NavigationTab() {
  const [orientation, setOrientation] = useState('bottom');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const barItems = (
    <>
      <BottomNavBarItem icon={Home} label="home" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <BottomNavBarItem icon={Plus} label="create" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side={orientation === 'rail' ? 'right' : 'top'} sideOffset={9} align="center">
          <DropdownMenuItem>new track</DropdownMenuItem>
          <DropdownMenuItem>new orbiter</DropdownMenuItem>
          <DropdownMenuItem>new world</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <BottomNavBarItem icon={Library} label="library" />
      <BottomNavBarItem label="you">
        <Avatar className="mb-1 rounded-full" style={{ width: 20, height: 20 }}>
          <AvatarFallback>m</AvatarFallback>
        </Avatar>
      </BottomNavBarItem>
    </>
  );

  return (
    <>
      <Section title="Header shell">
        <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', maxWidth: '64ch', marginBottom: '1rem' }}>
          three-column anatomy: left actions / centered brand / right actions. surface
          <code> glass</code> (default) or <code>solid</code>; the app fills the slots.
        </p>
        <div style={{ ...navDemoBox(200), overflowY: 'auto' }}>
          <HeaderShell
            left={
              <Button variant="ghost" size="icon" aria-label="search">
                <Search className="h-5 w-5" />
              </Button>
            }
            brand={<span style={{ fontWeight: 600, letterSpacing: '0.04em' }}>plantasia.space</span>}
            right={
              <>
                <Button variant="ghost" size="icon" aria-label="notifications">
                  <Bell className="h-5 w-5" />
                </Button>
                <Button variant="ghost" size="sm">
                  login
                </Button>
              </>
            }
          />
          {navFiller}
        </div>
        <div style={{ marginTop: '1rem', ...navDemoBox(80) }}>
          <HeaderShell
            surface="solid"
            brand={<span style={{ fontWeight: 600 }}>solid surface</span>}
            left={<Badge variant="outline">left slot</Badge>}
            right={<Badge variant="outline">right slot</Badge>}
          />
        </div>
      </Section>

      <Section title="Bottom bar / rail">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <Label htmlFor="nav-orientation">landscape rail</Label>
          <Switch
            id="nav-orientation"
            checked={orientation === 'rail'}
            onCheckedChange={(checked) => setOrientation(checked ? 'rail' : 'bottom')}
          />
        </div>
        <div style={navDemoBox(340)}>
          {navFiller}
          <BottomNavBar orientation={orientation}>{barItems}</BottomNavBar>
        </div>
      </Section>

      <Section title="Sidebar">
        <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', maxWidth: '64ch', marginBottom: '1rem' }}>
          the full primitives kit (provider, groups, menus, badges, actions, sub-menus). collapsed
          icon mode shows tooltips on hover. apps drive open state from their own store.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <Label htmlFor="nav-sidebar-open">expanded</Label>
          <Switch id="nav-sidebar-open" checked={sidebarOpen} onCheckedChange={setSidebarOpen} />
        </div>
        <div style={navDemoBox(420)}>
          <SidebarProvider open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <Sidebar collapsible="icon" className="h-full">
              <SidebarHeader>
                <span
                  style={{
                    padding: '0.25rem 0.5rem',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    textAlign: sidebarOpen ? 'left' : 'center',
                  }}
                >
                  {sidebarOpen ? 'plantasia.space' : 'p'}
                </span>
              </SidebarHeader>
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupLabel>explore</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton isActive tooltip="home">
                          <Home />
                          <span>home</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                      <SidebarMenuItem>
                        <SidebarMenuButton tooltip="search">
                          <Search />
                          <span>search</span>
                        </SidebarMenuButton>
                        <SidebarMenuBadge>3</SidebarMenuBadge>
                      </SidebarMenuItem>
                      <SidebarMenuItem>
                        <SidebarMenuButton tooltip="library">
                          <Library />
                          <span>library</span>
                        </SidebarMenuButton>
                        <SidebarMenuAction showOnHover aria-label="more">
                          <MoreHorizontal />
                        </SidebarMenuAction>
                        <SidebarMenuSub>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton>
                              <span>collections</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton isActive>
                              <span>tracks</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        </SidebarMenuSub>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
              <SidebarFooter>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="settings">
                      <Settings />
                      <span>settings</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarFooter>
            </Sidebar>
          </SidebarProvider>
        </div>
      </Section>

      <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)' }}>
        live consumers in plantasia.space-root: SiteHeader (HeaderShell), MobileNavBar (BottomNavBar),
        ui/sidebar.tsx (store-bound SidebarProvider wrapper).
      </p>
    </>
  );
}

// Studio editing primitives promoted from Entangled Worlds: Section, Field/
// PropRow, ColorControl, SwatchRow, Panel, InspectorPanel — the shared edit-panel/inspector set
// for EW + orbiters.
const DEMO_SWATCHES = ['#7aa2f7', '#bb9af7', '#9ece6a', '#e0af68', '#f7768e', '#ffffff'];

function StudioTab() {
  const [color, setColor] = useState('#7aa2f7');
  const [alpha, setAlpha] = useState(1);
  const [swatch, setSwatch] = useState('#9ece6a');
  const [radius, setRadius] = useState(12);
  const [glow, setGlow] = useState(true);
  const [inspectorTab, setInspectorTab] = useState('scene');
  const [playing, setPlaying] = useState(false);
  const [playT, setPlayT] = useState(42);
  const [vol, setVol] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [fs, setFs] = useState(false);
  const playDuration = 180;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          Section + Field / PropRow
        </h2>
        <div style={{ maxWidth: 360, border: '1px solid var(--border)', borderRadius: 12, padding: '0 0.75rem' }}>
          <DsSection title="Geometry">
            <PropRow label="Glow">
              <Switch checked={glow} onCheckedChange={setGlow} />
            </PropRow>
            <Field label="Radius" hint="Sphere radius in scene units">
              <ArrowSlider min={0} max={64} step={1} value={radius} onValueChange={setRadius} />
            </Field>
            <Field label="World name">
              <Input placeholder="moss garden at dawn" />
            </Field>
          </DsSection>
          <DsSection title="Appearance" defaultOpen={false}>
            <PropRow label="Theme">
              <Select defaultValue="aurora">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="aurora">Aurora</SelectItem>
                  <SelectItem value="tidal">Tidal</SelectItem>
                </SelectContent>
              </Select>
            </PropRow>
          </DsSection>
        </div>
      </section>

      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          ColorControl &amp; SwatchRow
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', alignItems: 'flex-start' }}>
          <div style={{ width: 280 }}>
            <ColorControl
              label="Glow rim"
              value={color}
              alpha={alpha}
              alphaEnabled
              onColorInput={(p) => setColor(p.color)}
              onColorChange={(p) => setColor(p.color)}
              onAlphaInput={(p) => setAlpha(p.alpha)}
              onAlphaChange={(p) => setAlpha(p.alpha)}
            />
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: 8 }}>
              {color} · α {Math.round(alpha * 100)}%
            </p>
          </div>
          <div style={{ width: 280 }}>
            <Field label="Palette">
              <SwatchRow swatches={DEMO_SWATCHES} value={swatch} allowReset onChange={setSwatch} onReset={() => setSwatch(null)} />
            </Field>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: 8 }}>
              selected: {swatch ?? '(none)'}
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>Panel</h2>
        <div style={{ maxWidth: 360 }}>
          <Panel title="Sphere Parameters" collapsible actions={<Badge variant="secondary">edit</Badge>}>
            <PropRow label="Width segments">
              <div style={{ width: 140 }}><ArrowSlider min={3} max={48} step={1} defaultValue={48} /></div>
            </PropRow>
            <PropRow label="Clouds">
              <Switch defaultChecked />
            </PropRow>
          </Panel>
        </div>
      </section>

      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          InspectorPanel (tab set injected by consumer)
        </h2>
        <InspectorPanel
          tabs={[{ value: 'scene', label: 'Scene' }, { value: 'element', label: 'Element' }]}
          value={inspectorTab}
          onValueChange={setInspectorTab}
          title="Inspector"
        >
          <InspectorPanelContent value="scene">
            <DsSection title="Lighting">
              <Field label="Ambient"><ArrowSlider min={0} max={5} step={0.01} defaultValue={0.6} /></Field>
              <Field label="Diffuse"><ArrowSlider min={0} max={5} step={0.01} defaultValue={1} /></Field>
            </DsSection>
          </InspectorPanelContent>
          <InspectorPanelContent value="element">
            <DsSection title="Text">
              <Field label="Content"><Input placeholder="Title" /></Field>
            </DsSection>
          </InspectorPanelContent>
        </InspectorPanel>
      </section>

      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          PlaybackBar — one pill, swappable buttons (player vs studio preview)
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* simulated "over media" surfaces so the glass pill reads correctly */}
          <div>
            <p style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginBottom: 6 }}>player mode — overlay: big center play + bottom pill (mute · volume · fullscreen · share)</p>
            {/* A "media surface": relative container with the center play button and the pill. */}
            <div style={{ position: 'relative', height: 220, background: 'linear-gradient(120deg,#1a2330,#3a2740)', borderRadius: 16, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                <CenterPlayButton playing={playing} onClick={() => setPlaying((p) => !p)} />
              </div>
              <div style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)' }}>
                <PlaybackBar
                  playing={playing}
                  currentTime={playT}
                  duration={playDuration}
                  onPlayPause={() => setPlaying((p) => !p)}
                  onStop={() => { setPlaying(false); setPlayT(0); }}
                  onSeek={(s) => setPlayT(s)}
                  muted={muted}
                  onToggleMute={() => setMuted((m) => !m)}
                  volume={vol}
                  onVolumeChange={setVol}
                  fullscreen={fs}
                  onFullscreenToggle={() => setFs((v) => !v)}
                  onShare={() => {}}
                />
              </div>
            </div>
          </div>
          <div>
            <p style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginBottom: 6 }}>studio preview — volume · fullscreen · close, no mute/share</p>
            <div style={{ background: 'linear-gradient(120deg,#102018,#1a2e22)', borderRadius: 16, padding: '2.5rem 1rem 1.25rem', display: 'flex', justifyContent: 'center' }}>
              <PlaybackBar
                playing={playing}
                currentTime={playT}
                duration={playDuration}
                onPlayPause={() => setPlaying((p) => !p)}
                onStop={() => { setPlaying(false); setPlayT(0); }}
                onSeek={(s) => setPlayT(s)}
                volume={vol}
                onVolumeChange={setVol}
                fullscreen={fs}
                onFullscreenToggle={() => setFs((v) => !v)}
                onClose={() => {}}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ArrowTab() {
  const [log, setLog] = useState([]);
  const push = (msg) => setLog((l) => [msg, ...l].slice(0, 8));

  const [vslider, setVslider] = useState(40);
  const [radio, setRadio] = useState('mix');
  const [seq, setSeq] = useState(1);
  const [toggleOn, setToggleOn] = useState(0);

  // Bidirectional linking: one shared value, many controls. This is exactly the
  // controlled-component contract the orbiters ParameterManager will drive.
  const [linkA, setLinkA] = useState(50);   // continuous: param ⇄ slider ⇄ knob ⇄ buttons
  const [linkB, setLinkB] = useState(2);    // discrete: sequential switch ⇄ param ⇄ knob

  const cell = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: 90 };
  const cap = { font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', textAlign: 'center' };
  const row = { display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' };

  return (
    <div>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem', maxWidth: 620 }}>
        The brand instrument controls — the WAC look, ported to pure controlled React
        (<code>plantasia.space-design/react/arrow</code>). Library = presentation + interaction
        (live <code>onValueChange</code> / release <code>onValueCommit</code>); the orbiters seam owns
        ParameterManager + MIDI.
      </p>

      <Section id="switch-kinds" title="Switch — kind: toggle / kick / radio / sequential">
        <div style={row}>
          <div style={cell}>
            <ArrowSwitch
              kind="toggle"
              value={toggleOn}
              onValueChange={(v) => { setToggleOn(v); push(`toggle → ${v}`); }}
            />
            <span style={cap}>toggle (hexagon)</span>
          </div>
          <div style={cell}>
            <ArrowSwitch kind="toggle" shape="square" defaultValue={1} onValueChange={(v) => push(`square toggle → ${v}`)} />
            <span style={cap}>toggle · square</span>
          </div>
          <div style={cell}>
            <ArrowSwitch kind="kick" direction="up" onTrigger={() => push('kick! (momentary)')} />
            <span style={cap}>kick ▲ (trigger)</span>
          </div>
          <div style={cell}>
            <ArrowSwitch kind="kick" direction="right" onTrigger={() => push('kick ▶ (momentary)')} />
            <span style={cap}>kick ▶</span>
          </div>
          <div style={cell}>
            <ArrowSwitch
              kind="sequential"
              min={1}
              max={5}
              value={seq}
              onValueChange={(v) => { setSeq(v); push(`sequential → ${v}`); }}
            />
            <span style={cap}>sequential 1–5 (wheel/keys)</span>
          </div>
        </div>
      </Section>

      <Section id="switch-radio-group" title="Switch — radio group (exclusivity + wheel-nav across the group)">
        <SwitchGroup value={radio} onValueChange={(v) => { setRadio(v); push(`radio group → ${v}`); }}>
          <div style={row}>
            {['mix', 'send', 'mute'].map((id) => (
              <div style={cell} key={id}>
                <ArrowSwitch kind="radio" radioValue={id} />
                <span style={cap}>{id}{radio === id ? ' ●' : ''}</span>
              </div>
            ))}
          </div>
        </SwitchGroup>
        <p style={cap}>active: <strong>{radio}</strong> — scroll the wheel over any one to step the group.</p>
      </Section>

      <Section title="Knob / Slider / Param — live vs commit (onValueChange / onValueCommit)">
        <div style={row}>
          <div style={cell}>
            <Knob
              defaultValue={42}
              min={0}
              max={100}
              onValueChange={(v) => push(`knob live ${v.toFixed(0)}`)}
              onValueCommit={(v) => push(`knob COMMIT ${v.toFixed(0)}`)}
            />
            <span style={cap}>Knob</span>
          </div>
          <div style={{ ...cell, width: 200 }}>
            <ArrowSlider
              defaultValue={64}
              min={0}
              max={100}
              onValueChange={(v) => push(`slider live ${v.toFixed(0)}`)}
              onValueCommit={(v) => push(`slider COMMIT ${v.toFixed(0)}`)}
            />
            <span style={cap}>Slider</span>
          </div>
          <div style={cell}>
            <Param
              defaultValue={128}
              min={0}
              max={300}
              step={0.01}
              precision={2}
              onValueChange={(v) => push(`param live ${v}`)}
              onValueCommit={(v) => push(`param COMMIT ${v}`)}
            />
            <span style={cap}>Param — drag ↕ (left=ints / right=decimals) · Shift=fine · click=type</span>
          </div>
        </div>
      </Section>

      <Section title="ValueSlider — the pre-wired Slider + Param pair (+ shared numeric keypad)">
        <p style={{ ...cap, textAlign: 'left', maxWidth: 620, marginBottom: 16 }}>
          One control cluster bound to one value: drag either half (live → commit on release),
          wheel/arrow-keys commit debounced, and a tap/click on the value box opens the shared
          on-screen keypad (<code>NumericKeyboardProvider</code> — desktop and mobile alike).
        </p>
        <NumericKeyboardProvider>
          <div style={{ width: 340, maxWidth: '100%' }}>
            <ValueSlider
              label="Opacity"
              value={vslider}
              min={0}
              max={100}
              step={1}
              onValueChange={(v) => { setVslider(v); push(`value-slider live ${v.toFixed(0)}`); }}
              onValueCommit={(v) => { setVslider(v); push(`value-slider COMMIT ${v.toFixed(0)}`); }}
            />
          </div>
        </NumericKeyboardProvider>
      </Section>

      <Section title="Linked controls — bidirectional (one value, many controls)">
        <p style={{ ...cap, textAlign: 'left', maxWidth: 620, marginBottom: 16 }}>
          Every arrow control is pure + controlled, so wiring them together is just a shared value
          (here React state; in orbiters it's the ParameterManager). Move any one — the others follow.
        </p>
        <div style={{ ...row, alignItems: 'center' }}>
          <div style={{ ...cell, width: 110 }}>
            <Knob value={linkA} min={0} max={100} onValueChange={setLinkA} />
            <span style={cap}>Knob</span>
          </div>
          <div style={{ ...cell, width: 220 }}>
            <ArrowSlider value={linkA} min={0} max={100} onValueChange={setLinkA} />
            <span style={cap}>Slider</span>
          </div>
          <div style={cell}>
            <Param value={linkA} min={0} max={100} step={0.01} precision={2} onValueChange={setLinkA} />
            <span style={cap}>Param</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: 200 }}>
            {[0, 25, 50, 75, 100].map((v) => (
              <Button key={v} variant={linkA === v ? 'default' : 'outline'} size="sm" onClick={() => setLinkA(v)}>
                {v}
              </Button>
            ))}
            <div style={cap}>buttons set the same value</div>
          </div>
        </div>
        <p style={{ ...cap, textAlign: 'left', marginTop: 20, marginBottom: 8 }}>
          Discrete — a sequential switch ⇄ param ⇄ knob (all share an integer 1–5):
        </p>
        <div style={{ ...row, alignItems: 'center' }}>
          <div style={cell}>
            <ArrowSwitch kind="sequential" min={1} max={5} value={linkB} onValueChange={setLinkB} />
            <span style={cap}>sequential switch</span>
          </div>
          <div style={cell}>
            <Param value={linkB} min={1} max={5} step={1} precision={0} onValueChange={setLinkB} />
            <span style={cap}>Param</span>
          </div>
          <div style={{ ...cell, width: 110 }}>
            <Knob value={linkB} min={1} max={5} step={1} onValueChange={setLinkB} />
            <span style={cap}>Knob</span>
          </div>
        </div>
      </Section>

      <Section title="Precision · ranges · sensitivity (all per-element props)">
        <div style={row}>
          <div style={cell}>
            <Knob defaultValue={0.5} min={0} max={1} step={0.0001} precision={4}
              onValueChange={(v) => push(`hi-res ${v.toFixed(4)}`)} />
            <span style={cap}>precision=4 · step=0.0001</span>
          </div>
          <div style={cell}>
            <Knob defaultValue={20} min={20} max={20000} step={1} log precision={0}
              onValueChange={(v) => push(`freq ${v.toFixed(0)}Hz`)} />
            <span style={cap}>log 20–20k · precision=0</span>
          </div>
          <div style={cell}>
            <Knob defaultValue={50} min={0} max={100} sensitivity={0.25} />
            <span style={cap}>low sensitivity 0.25</span>
          </div>
          <div style={cell}>
            <Knob defaultValue={50} min={0} max={100} sensitivity={2} />
            <span style={cap}>high sensitivity 2.0</span>
          </div>
          <div style={{ ...cell, width: 200 }}>
            <ArrowSlider defaultValue={0.5} min={-1} max={1} step={0.001} precision={3} tooltip
              onValueChange={(v) => push(`bipolar ${v.toFixed(3)}`)} />
            <span style={cap}>range −1…1 · precision=3</span>
          </div>
          <div style={{ ...cell, width: 200 }}>
            <ArrowSlider defaultValue={440} min={20} max={20000} step={1} log precision={0} tooltip
              onValueChange={(v) => push(`log slider ${v.toFixed(0)}Hz`)} />
            <span style={cap}>log slider 20–20k (const. feel)</span>
          </div>
        </div>
        <p style={cap}>
          drag with <strong>Shift</strong> = fine · <strong>Alt/⌘</strong> = finer · double-click = reset to nominal.
          Log controls move at a constant feel; the numbers scale logarithmically.
        </p>
      </Section>

      <Section title="Volume fader (dBFS reference) — −∞…+6 dB, nominal 0 dB">
        {(() => {
          const dB = (v) => (v <= -72 ? '-∞' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`);
          return (
            <div style={row}>
              <div style={{ ...cell, height: 200 }}>
                <ArrowSlider
                  direction="vert" min={-72} max={6} step={0.1} defaultValue={0}
                  precision={1} tooltip format={dB}
                  onValueChange={(v) => push(`vol ${dB(v)} dB`)}
                  onValueCommit={(v) => push(`vol COMMIT ${dB(v)} dB`)}
                />
                <span style={cap}>vertical · double-click → 0 dB</span>
              </div>
              <div style={cell}>
                <Knob min={-72} max={6} step={0.1} defaultValue={0} precision={1} tooltip format={dB}
                  onValueChange={(v) => push(`vol knob ${dB(v)} dB`)} />
                <span style={cap}>same as a knob</span>
              </div>
              <div style={{ alignSelf: 'center', maxWidth: 280, ...cap, textAlign: 'left' }}>
                Value <em>is</em> dB (linear across the fader → amplitude changes logarithmically).
                −72 dB shows <strong>−∞</strong>; 0 dB = unity (nominal). Matches the orbiters master volume.
              </div>
            </div>
          );
        })()}
      </Section>

      <Section title="Gated states — readOnly (monitor) · disabled · locked (padlock)">
        <div style={row}>
          <div style={cell}><Knob value={70} min={0} max={100} readOnly /><span style={cap}>Knob readOnly</span></div>
          <div style={cell}><Knob value={30} min={0} max={100} locked /><span style={cap}>Knob locked 🔒</span></div>
          <div style={cell}><Knob value={50} min={0} max={100} disabled /><span style={cap}>Knob disabled</span></div>
          <div style={{ ...cell, width: 160 }}><ArrowSlider value={40} min={0} max={100} readOnly /><span style={cap}>Slider readOnly</span></div>
          <div style={{ ...cell, width: 160 }}><ArrowSlider value={80} min={0} max={100} locked /><span style={cap}>Slider locked 🔒</span></div>
          <div style={cell}><Param value={261} min={20} max={300} readOnly /><span style={cap}>Param monitor</span></div>
          <div style={cell}><Param value={147} min={20} max={300} locked /><span style={cap}>Param locked 🔒</span></div>
          <div style={cell}><ArrowSwitch kind="toggle" value={1} locked /><span style={cap}>Switch locked 🔒</span></div>
        </div>
      </Section>

      <Section title="event log">
        <pre style={{
          font: '0.72rem var(--font-mono)', background: 'var(--muted)', color: 'var(--foreground)',
          padding: '0.75rem 1rem', borderRadius: 6, minHeight: 120, margin: 0, whiteSpace: 'pre-wrap',
        }}>
          {log.length ? log.join('\n') : 'interact with the controls above…'}
        </pre>
      </Section>
    </div>
  );
}

// ActionButtonGroup — the orbiters "corner" button-group promoted to the library. One
// component, two variants (cycle / expandable), controlled value + collapse, press-drag-release.
const abgIcon = (name) => <Icon name={name} />;

const INFO_OPTIONS = [
  { value: 'monitor', label: 'Engine Monitor', icon: abgIcon('control-monitor') },
  { value: 'track', label: 'Track', icon: abgIcon('track') },
  { value: 'entangled-world', label: 'Entangled World', icon: abgIcon('entangled-world') },
  { value: 'orbiter', label: 'Orbiter', icon: abgIcon('orbiter') },
];
// "more" is a MIXED menu: toggles (midi-learn, tooltips, fullscreen) + one momentary action (share).
const moreOptions = (on) => [
  { value: 'midi', label: 'MIDI Learn', icon: abgIcon('midi'), kind: 'toggle', checked: on.midi },
  { value: 'tooltips', label: 'Tooltips', icon: abgIcon('tooltip'), kind: 'toggle', checked: on.tooltips },
  { value: 'fullscreen', label: 'Fullscreen', icon: abgIcon('fullscreen'), kind: 'toggle', checked: on.fullscreen },
  { value: 'share', label: 'Share', icon: abgIcon('share'), kind: 'action' },
];
const INTERACTION_OPTIONS = [
  { value: 'jamming', label: 'Jamming', icon: abgIcon('plantasia-space-logo') },
  { value: 'midi', label: 'MIDI', icon: abgIcon('midi') },
  { value: 'sensors', label: 'Sensors', icon: abgIcon('motion-sensor') },
  { value: 'cosmic-lfo', label: 'Cosmic LFO', icon: abgIcon('cosmic-lfo') },
  { value: 'playback', label: 'Playback', icon: abgIcon('playback') },
];

function CornerHarness({ title, hint, children }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.6rem',
        alignItems: 'flex-start',
        padding: '1rem',
        border: '1px solid var(--border-2)',
        borderRadius: 8,
        minWidth: 220,
      }}
    >
      <code style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>{title}</code>
      {children}
      {hint ? (
        <span style={{ fontSize: '0.65rem', color: 'var(--muted-foreground)' }}>{hint}</span>
      ) : null}
    </div>
  );
}

function ActionGroupTab() {
  const [collapsed, setCollapsed] = useState(false);
  const [info, setInfo] = useState('monitor');
  const [interaction, setInteraction] = useState('jamming');

  // "more" toggle states (each independent on/off) + last momentary action fired.
  const [moreOn, setMoreOn] = useState({ midi: false, tooltips: true, fullscreen: false });
  const [lastAction, setLastAction] = useState('—');
  const onMore = (value, checked) => setMoreOn((s) => ({ ...s, [value]: checked }));

  // Transport: dynamic play↔pause icon is just the parent swapping the option's icon node.
  const [playing, setPlaying] = useState(false);
  const [transport, setTransport] = useState('stop');
  const transportOptions = [
    {
      value: 'play-toggle',
      label: playing ? 'Pause' : 'Play',
      icon: abgIcon(playing ? 'pause-circle' : 'play-circle'),
    },
    { value: 'stop', label: 'Stop', icon: abgIcon('stop-circle') },
    { value: 'record', label: 'Record', icon: abgIcon('rec-circle') },
  ];
  const onTransport = (v) => {
    setTransport(v);
    if (v === 'play-toggle') setPlaying((p) => !p);
    else if (v === 'stop') setPlaying(false);
  };

  // useCollapseBelow auto-demo — drag the box's right edge below 360px to auto-collapse.
  const autoRef = useRef(null);
  const autoCollapsed = useCollapseBelow(autoRef, 360);

  return (
    <>
      <Section title="ActionButtonGroup — orbiters corner control, promoted to the library">
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--muted-foreground)', maxWidth: '74ch' }}>
          One component, two variants. <strong>Cycle</strong> (top corners) is always a single button +
          menu. <strong>Expandable</strong> (bottom corners) is an action-stack when expanded, the same
          button + menu when collapsed. Library = presentation; the app passes <code>options</code> +
          <code>onChange</code>/<code>onTrigger</code> and owns the wiring. Try the{' '}
          <strong>press-drag-release</strong> gesture: press a collapsed/cycle button, drag onto an
          option, release to pick.
        </p>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem' }}>
          <Checkbox checked={collapsed} onCheckedChange={(v) => setCollapsed(!!v)} />
          <span style={{ fontSize: '0.85rem' }}>collapse the expandable corners</span>
        </label>
      </Section>

      <Section title="Cycle / menu-only — top corners (never an action stack)">
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <CornerHarness title='info · drop-down, align="start"' hint={`selected: ${info}`}>
            <ActionButtonGroup
              options={INFO_OPTIONS}
              value={info}
              onChange={setInfo}
              placement="bottom"
              align="start"
              aria-label="Information"
            />
          </CornerHarness>
          <CornerHarness
            title='more · toggles + action, fixed triggerIcon'
            hint={`on: ${Object.entries(moreOn).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'} · action: ${lastAction}`}
          >
            <ActionButtonGroup
              options={moreOptions(moreOn)}
              onToggle={onMore}
              onTrigger={(v) => setLastAction(`${v} @${Math.round(performance.now())}`)}
              placement="bottom"
              align="end"
              triggerIcon={abgIcon('more')}
              showSelectedAsIcon={false}
              aria-label="More"
            />
          </CornerHarness>
        </div>
      </Section>

      <Section title="Expandable — bottom corners (action stack ↔ collapsed menu)">
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <CornerHarness
            title='transport · drop-up, align="center", dynamic play/pause'
            hint={`${transport}${playing ? ' · playing' : ''}`}
          >
            <ActionButtonGroup
              expandable
              collapsed={collapsed}
              options={transportOptions}
              value={transport}
              onTrigger={onTransport}
              placement="top"
              align="center"
              aria-label="Transport"
            />
          </CornerHarness>
          <CornerHarness title='interaction · drop-up, align="end"' hint={`selected: ${interaction}`}>
            <ActionButtonGroup
              expandable
              collapsed={collapsed}
              options={INTERACTION_OPTIONS}
              value={interaction}
              onChange={setInteraction}
              placement="top"
              align="end"
              aria-label="Interaction panels"
            />
          </CornerHarness>
        </div>
      </Section>

      <Section title="Toggles in the action stack — internal buttons hold on/off state">
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--muted-foreground)', maxWidth: '70ch' }}>
          The same toggle/action kinds work in the expanded stack: a <code>toggle</code> button keeps
          the highlight + underline while it&apos;s on (independent of the others); <code>action</code>{' '}
          (share) is momentary.
        </p>
        <div style={{ marginTop: '0.75rem' }}>
          <CornerHarness
            title="expandable stack with toggles + action"
            hint={`on: ${Object.entries(moreOn).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'} · action: ${lastAction}`}
          >
            <ActionButtonGroup
              expandable
              options={moreOptions(moreOn)}
              onToggle={onMore}
              onTrigger={(v) => setLastAction(`${v} @${Math.round(performance.now())}`)}
              aria-label="More (as a stack)"
            />
          </CornerHarness>
        </div>
      </Section>

      <Section title="useCollapseBelow — optional auto-collapse (drag the box edge under 360px)">
        <div
          ref={autoRef}
          style={{
            resize: 'horizontal',
            overflow: 'auto',
            width: 480,
            minWidth: 160,
            maxWidth: '100%',
            padding: '1rem',
            border: '1px dashed var(--border-2)',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <ActionButtonGroup
            expandable
            collapsed={autoCollapsed}
            options={INTERACTION_OPTIONS}
            defaultValue="jamming"
            placement="bottom"
            align="start"
            aria-label="Auto-collapsing interaction panels"
          />
          <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>
            {autoCollapsed ? 'collapsed (menu)' : 'expanded (stack)'}
          </span>
        </div>
      </Section>
    </>
  );
}

function TimelineTab() {
  return <StudioTimelineDemo />;
}

const TABS = [
  ['timeline', 'studio timeline', TimelineTab],
  ['tokens', 'tokens & type', TokensTab],
  ['arrow', 'arrow (instruments)', ArrowTab],
  ['action-group', 'action group', ActionGroupTab],
  ['buttons', 'buttons', ButtonsTab],
  ['icons', 'icons', IconsTab],
  ['controls', 'inputs & controls', ControlsTab],
  ['data', 'data & overlays', DataOverlaysTab],
  ['entity-search', 'entity search', EntitySearchTab],
  ['states', 'states', StatesTab],
  ['navigation', 'navigation', NavigationTab],
  ['frames', 'entity frames', FramesTab],
  ['surfaces', 'surfaces & motion', SurfacesTab],
  ['studio', 'studio (EW)', StudioTab],
];

// Deep-link the active tab via `?tab=<id>` (e.g. ?tab=surfaces) so a tab is shareable / linkable.
function initialTab() {
  const id = new URLSearchParams(window.location.search).get('tab');
  return TABS.some(([t]) => t === id) ? id : 'tokens';
}

export function App() {
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState(initialTab);

  const toggleDark = () => {
    document.documentElement.classList.toggle('dark', !dark);
    setDark(!dark);
  };

  const ActiveTab = TABS.find(([id]) => id === tab)[2];

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '2rem 1.5rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottom: '1px solid var(--border-2)',
          paddingBottom: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>plantasia.space-design</h1>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
            developer UI kit — live themes from the design-config API
          </p>
        </div>
        <Button variant="outline" onClick={toggleDark}>
          {dark ? 'light' : 'dark'} mode
        </Button>
      </header>

      <ThemePanel dark={dark} />

      <nav style={{ marginBottom: '2.5rem' }}>
        <ButtonGroup style={{ flexWrap: 'wrap' }}>
          {TABS.map(([id, label]) => (
            <Button key={id} variant={tab === id ? 'default' : 'ghost'} onClick={() => setTab(id)}>
              {label}
            </Button>
          ))}
        </ButtonGroup>
      </nav>

      <ActiveTab />
    </main>
  );
}
