import { RoutingStatesDemo } from './audio-controls-demo/RoutingStatesDemo.tsx';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, Brackets, Orbit, Radius, Home, Library, Lock, MoreHorizontal, Play, Plus, Search, Settings, SkipForward, Square, Volume2 } from 'lucide-react';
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
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
  EntityPreviewRow,
  EntitySearchCombobox,
  FilterGroup,
  FilterItem,
  FourCornerCard,
  HeaderShell,
  Input,
  Textarea,
  Label,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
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
  ChoiceTiles,
  LicenceRights,
  LicenceGuidance,
  LicenceCredits,
  LicenseBadge,
  ChoiceTile,
  TwoCornerCard,
  // Studio editing primitives (promoted from EW). `Section` is aliased because
  // the playground already has a local layout helper of the same name.
  Section as DsSection,
  Field,
  PropRow,
  ColorControl,
  cctColor,
  hsiColor,
  SwatchRow,
  Panel,
  InspectorPanel,
  InspectorPanelContent,
  PlaybackBar,
  CenterPlayButton,
  ActionButtonGroup,
  useCollapseBelow,
  BottomDock,
  BottomDockTrigger,
} from '../../src/react/index.ts';
import {
  AudioSlider,
  Knob,
  LevelMeter,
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
import { EnvelopeDemo, KeysDemo, KnobLooksDemo, ModuleChainAssignDemo, ModuleChainOverviewDemo, ModuleCornersDemo, ModulePanelDemo, ModuleScreenDemo, RoutingShapesDemo, RoutingSystemDemo, MultisliderDemo, RangeDemo } from './audio-controls-demo/AudioControlsDemo.jsx';
import { ChatRailDemo } from './chat-rail-demo/ChatRailDemo.tsx';
import { OrchideaChatDemo } from './orchidea-chat-demo/OrchideaChatDemo.tsx';
import { CreditsDemo } from './credits-demo/CreditsDemo.tsx';
import { PlantLoadersDemo } from './plant-loaders-demo/PlantLoadersDemo.tsx';
import { StepNavDemo } from './step-nav-demo/StepNavDemo.tsx';
import { TutorialDemo } from './tutorial-demo/TutorialDemo.tsx';
import { PianoRollDemo } from './piano-roll-demo/PianoRollDemo.tsx';
import { DataListDemo } from './data-list-demo/DataListDemo.jsx';
import { ImageCropperDemo } from './image-cropper-demo/ImageCropperDemo.jsx';
import { ImageUploaderDemo } from './image-cropper-demo/ImageUploaderDemo.jsx';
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
  '--highlight',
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

// A stand-in for a real analyser: a loop with a hard downbeat and a tail, hot enough now and then
// to light the meter's saturation cap. Level meters look inert against a steady tone, so the demo
// gives them something with transients to actually show.
function demoSignal() {
  const t = performance.now() / 1000;
  const phase = ((t * 104) / 60) % 1;
  return Math.max(0.004, 0.16 + 0.7 * Math.exp(-phase * 5.2) + 0.09 * Math.sin(t * 0.7));
}

function BottomDockDemo() {
  const [size, setSize] = useState(220);
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState('modules');
  return (
    <div
      data-testid="bottom-dock-demo"
      style={{ height: 520, display: 'flex', flexDirection: 'column', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}
    >
      <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', background: 'var(--muted)', color: 'var(--muted-foreground)', fontSize: '0.85rem' }}>
        Stage · dock {open ? `${size}px` : 'collapsed'}
      </div>
      <BottomDock
        size={size}
        onSizeChange={setSize}
        open={open}
        onOpenChange={setOpen}
        minSize={140}
        maxFraction={0.7}
        bar={
          <>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="modules">Modules</TabsTrigger>
                <TabsTrigger value="dimensions">Dimensions</TabsTrigger>
              </TabsList>
            </Tabs>
            <span style={{ flex: 1 }} />
            <BottomDockTrigger asChild>
              <Button variant="ghost" size="sm">Studio</Button>
            </BottomDockTrigger>
          </>
        }
      >
        <div style={{ padding: '0.75rem', fontSize: '0.85rem' }}>
          {tab === 'modules' ? 'Module chain goes here.' : 'Dimension routing goes here.'}
        </div>
      </BottomDock>
    </div>
  );
}

// Search: while there is a query, every tab renders at once and each Section shows itself only when
// it matches (all words of the query, in its title, id, description or keywords) — or when its whole
// tab matched by name. Everything outside a matching Section is hidden by CSS (app.css, .search-group).
const SearchContext = createContext({ query: '', tabMatch: true });

function matchesQuery(query, ...texts) {
  const hay = texts.filter((t) => typeof t === 'string').join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => hay.includes(word));
}

function Section({ title, id, desc, keywords, children }) {
  const sid = id ?? slugify(title);
  const { query, tabMatch } = useContext(SearchContext);
  if (query && !tabMatch && !matchesQuery(query, title, sid, desc, keywords)) return null;
  return (
    <section id={sid} style={{ marginBottom: '3rem', scrollMarginTop: 16 }}>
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
        <Ref component="ButtonGroup" note='tone="nav": places to go, full colour, a soft fill on hover'>
          <ButtonGroup tone="nav" className="flex-col items-stretch">
            <Button className="justify-start">open</Button>
            <Button variant="ghost" className="justify-start">another place</Button>
            <Button variant="ghost" className="justify-start">another place</Button>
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

// The three sample entities from the design file, each with its signature shape.
const CORNER_CARD_SAMPLES = [
  { shape: 'square', entity: 'track', label: 'track', title: 'Signal / Departure', sub: '3:42 · 2 days ago', accent: 'var(--ps-entity-track)' },
  { shape: 'hex', entity: 'orbiter', label: 'orbiter', title: 'Mycelium Array', sub: 'MIDI · 4 sensors', accent: 'var(--ps-entity-orbiter)' },
  { shape: 'diamond', entity: 'collection', label: 'collection', title: 'Around the Fire', sub: '12 tracks · 3 worlds', accent: 'var(--ps-entity-collection)' },
];

function SampleShape({ shape, accent }) {
  const base = { width: 40, height: 40 };
  const style =
    shape === 'square'
      ? { ...base, border: `2px solid ${accent}`, background: 'transparent' }
      : shape === 'diamond'
        ? { ...base, background: accent, opacity: 0.9, clipPath: 'polygon(50% 0,100% 50%,50% 100%,0 50%)' }
        : { width: 42, height: 42, background: accent, opacity: 0.9, clipPath: 'polygon(25% 4%,75% 4%,100% 50%,75% 96%,25% 96%,0 50%)' };
  return <div style={style} />;
}

function CornerCardGrid() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 20 }}>
      {CORNER_CARD_SAMPLES.map((s) => (
        <FourCornerCard key={s.label} entity={s.entity} contentClassName="p-5">
          <SampleShape shape={s.shape} accent={s.accent} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 16 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.accent, display: 'inline-block' }} />
            <span style={{ font: '10.5px var(--font-mono)', textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--muted-foreground)' }}>
              {s.label}
            </span>
          </div>
          <div style={{ fontSize: 15.5, fontWeight: 600, marginTop: 8 }}>{s.title}</div>
          <div style={{ fontSize: 12.5, marginTop: 3, color: 'var(--muted-foreground)' }}>{s.sub}</div>
        </FourCornerCard>
      ))}
    </div>
  );
}

/* One grid, on the page's own background. The card follows the theme through its tokens, so use
 * the light/dark toggle at the top of the kit to judge both — there is nothing here to switch. */
function CornerCardsDemo() {
  return (
    <div style={{ padding: '8px 0 4px' }}>
      <div style={{ font: '11px var(--font-mono)', letterSpacing: '.08em', color: 'var(--muted-foreground)', marginBottom: 22 }}>
        hover a card to reveal its corners · flip the kit's light/dark toggle to see both themes
      </div>
      <CornerCardGrid />

      {/* The escape hatch: corners that carry state stay on. The wrapper below is
          pointer-events:none, mirroring the orbiters focus frame — the case the default
          hover reveal can never satisfy, because such a card is never hovered at all. */}
      <div style={{ marginTop: 34, display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 20, maxWidth: 560 }}>
        <div style={{ pointerEvents: 'none' }}>
          <FourCornerCard contentClassName="p-5" cornerColors="var(--ps-entity-orbiter)" alwaysShowCorners>
            <div style={{ fontSize: 13 }}>alwaysShowCorners, inside pointer-events:none</div>
            <div style={{ fontSize: 11.5, marginTop: 4, color: 'var(--muted-foreground)' }}>corners must be visible without hover</div>
          </FourCornerCard>
        </div>
        <div style={{ pointerEvents: 'none' }}>
          <FourCornerCard contentClassName="p-5" cornerColors="var(--ps-entity-orbiter)">
            <div style={{ fontSize: 13 }}>default, inside pointer-events:none</div>
            <div style={{ fontSize: 11.5, marginTop: 4, color: 'var(--muted-foreground)' }}>corners stay hidden — unreachable by hover</div>
          </FourCornerCard>
        </div>
      </div>
    </div>
  );
}

function ControlsTab() {
  const [filters, setFilters] = useState(['tracks']);
  return (
    <>
      <Section title="Light colour — ColorControl cct / hsi, painted slider tracks">
        <LightColourDemo />
      </Section>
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
      <Section title="Textarea">
        <Ref component="Textarea" desc="rows · aria-invalid · disabled">
          <div style={{ display: 'grid', gap: '1rem', maxWidth: 420 }}>
            <Textarea rows={4} placeholder="What is this Orbiter about?" />
            <Textarea rows={3} placeholder="Too short" aria-invalid />
            <Textarea rows={3} placeholder="disabled" disabled />
          </div>
        </Ref>
      </Section>
      <Section title="Tabs — line (default), vertical & segmented">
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
          <Tabs defaultValue="preferences" orientation="vertical">
            <TabsList>
              <TabsTrigger value="preferences">preferences</TabsTrigger>
              <TabsTrigger value="privacy">privacy</TabsTrigger>
              <TabsTrigger value="subscription">subscription</TabsTrigger>
            </TabsList>
            <TabsContent value="preferences" style={{ fontSize: '0.875rem' }}>
              vertical: the hairline runs down the list's left edge; narrower than list + 24rem, the content wraps under the list.
            </TabsContent>
            <TabsContent value="privacy" style={{ fontSize: '0.875rem' }}>
              privacy content
            </TabsContent>
            <TabsContent value="subscription" style={{ fontSize: '0.875rem' }}>
              subscription content
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="grid" variant="segmented" orientation="vertical" style={{ maxWidth: '12rem' }}>
            <TabsList>
              <TabsTrigger value="grid">grid</TabsTrigger>
              <TabsTrigger value="list">list</TabsTrigger>
            </TabsList>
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
      <Section title="ChoiceTiles — two ways in">
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          {[340, 640].map((w) => (
            <FourCornerCard key={w} className="px-2 py-3" style={{ maxWidth: w }}>
              <ChoiceTiles aria-label="Playground">
                <ChoiceTile asChild icon={<Radius />} title="Find a public jam" hint="Join people now">
                  <a href="#find" />
                </ChoiceTile>
                <ChoiceTile asChild icon={<Orbit />} title="Create a jam" hint="Invite by link">
                  <a href="#create" />
                </ChoiceTile>
              </ChoiceTiles>
            </FourCornerCard>
          ))}
        </div>
      </Section>
      <Section title="Licence — rights box, badge, credits">
        <LicenceDemo />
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
      <Section title="Single select — orbiter frame, preview card, official mark, meta line">
        <div style={{ maxWidth: 420 }}>
          <EntitySearchCombobox
            search={mockSearch(MOCK_ORBITERS)}
            icon={OrbiterGlyph}
            entity="orbiter"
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
      <Section title="EntityPreviewRow — the preview card on its own, with a trailing switch">
        <div style={{ maxWidth: 420 }}>
          {['track', 'orbiter', 'world', 'collection'].map((kind) => (
            <EntityPreviewRow
              key={kind}
              entity={kind}
              imageFallback={<OrbiterGlyph className="h-1/2 w-1/2 text-muted-foreground" />}
              title={`A ${kind}`}
              subtitle="Voice-over · 0:23"
              className="items-center"
              trailing={<Switch defaultChecked />}
            />
          ))}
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
    <>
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
          <TwoCornerCard className="pl-5 py-2" style={{ maxWidth: 360 }}>
            <div style={{ font: '10.5px var(--font-mono)', letterSpacing: '.08em', color: 'var(--muted-foreground)' }}>
              session notes
            </div>
            <p style={{ fontSize: '0.95rem', fontWeight: 600, margin: '6px 0 0' }}>
              Recording the mycelium array
            </p>
            <p style={{ fontSize: '0.825rem', lineHeight: 1.65, margin: '8px 0 0', color: 'var(--muted-foreground)' }}>
              four sensors on the same substrate, sampled at a walking pace. the third one drifts
              about a semitone over an hour — we kept the drift rather than quantising it away, and
              the whole piece leans on it.
            </p>
            <ul style={{ fontSize: '0.8rem', lineHeight: 1.8, margin: '10px 0 0', paddingLeft: 16 }}>
              <li>take 3 · 12:04 · the one with the long tail</li>
              <li>take 5 · 8:31 · sensor two unplugged halfway</li>
              <li>take 6 · 15:47 · kept</li>
            </ul>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <Badge tone="neutral">draft</Badge>
              <Badge tone="info">4 sensors</Badge>
            </div>
          </TwoCornerCard>
        </div>
        <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginTop: 12 }}>
          plain shadcn Card is in the package too, but the brand leans on the corner cards.
        </p>
      </Section>
      <Section
        title="Cards — entity samples on the corner card"
        desc="the card is transparent — it sits on whatever background it lands on, and the four corners are its only mark. they stay hidden until you hover: muted, never a hard line, and nothing else moves, because it's a card and not a button. the entity accent still colours the brackets, just diluted to the theme's corner strength."
      >
        <CornerCardsDemo />
      </Section>
    </>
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
      <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginBottom: '3rem' }}>
        instrument controls (Knob, arrow Slider, Param, AudioSlider, LevelMeter…) live in the{' '}
        <a href="?tab=arrow">arrow (instruments)</a> tab — forms use those, not the radix slider.
      </p>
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
              {/* inline: the rows open under the trigger, inside the menu, never beside it */}
              <DropdownMenuSub inline>
                <DropdownMenuSubTrigger>legal</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem>privacy</DropdownMenuItem>
                  <DropdownMenuItem>terms and conditions</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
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
      <section>
        <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          BottomDock — resizable, collapsible bottom panel
        </h2>
        <p style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', marginBottom: '0.75rem' }}>
          Drag the handle, or focus it and use ↑/↓ (Shift = ×4), Home/End. Tap the handle or press Enter to open or close; drag it well below the minimum to close.
          The trigger in the bar toggles it.
        </p>
        <BottomDockDemo />
      </section>
    </div>
  );
}

// One heading per component family, so every example of a control sits together.
const ARROW_FAMILIES = [
  ['arrow-knob', 'Knob'],
  ['arrow-slider', 'Slider & meters'],
  ['arrow-number', 'Number boxes'],
  ['arrow-switch', 'Switch'],
  ['arrow-keys', 'Keys'],
  ['arrow-range-family', 'Range'],
  ['arrow-multislider', 'Multislider'],
  ['arrow-together', 'Working together'],
];

function Family({ id, title, desc, children }) {
  return (
    <div id={id} style={{ borderTop: '1px solid var(--border)', paddingTop: '1.75rem', marginTop: '1rem', scrollMarginTop: 16 }}>
      <h2 style={{ fontSize: '1.6rem', margin: '0 0 0.35rem' }}>{title}</h2>
      {desc ? <p style={{ color: 'var(--muted-foreground)', margin: '0 0 1.75rem', maxWidth: 680, fontSize: '0.85rem' }}>{desc}</p> : null}
      {children}
    </div>
  );
}

function ModuleComponentsTab() {
  return (
    <>
      <Family id="module-components-module-screen" title="Module screen" desc="The small display strip inside an audio module: what the module does to the sound, drawn from the module's own curves. Markers are a second view of a parameter that also has a knob.">
        <Section id="module-screen" title="Module screen — signal and response plots" desc="Drag the clip line or the cutoff; double-click resets. Knobs and the screen share one value.">
          <ModuleScreenDemo />
        </Section>
      </Family>

      <Family id="module-components-module-panel" title="Module panel" desc="One module in a chain: header, screen, and its parameter groups as mode buttons over knobs.">
        <Section id="module-panel" title="Module panel — in the drawer" desc="One layout on desktop and phone. The drawer sets one height for every module (240–400 px): header and controls keep their size, the screen takes what is left and hides under 40 px of plot, then the controls stretch to the bottom. Each module is as wide as its controls, at least 240 px. Each parameter gets the control that fits it — knob, stepped knob, number box, small knob, sliders. Power dims the controls; bypassing the sound is the host's job.">
          <ModulePanelDemo />
        </Section>
        <Section id="module-chain-assign" title="Module chain — header drag, meter between modules, assign overlay" desc="The whole header is the drag surface (headerDrag): no handle, its own buttons keep their presses; reordering is the host's job. While dragged, a module lifts and follows the pointer (dragging) and the place it would land is marked (dropMark). A ModuleMeter sits between two modules as a stage of its own: two bars (left, right) and the held peak. While the host assigns controls, ModuleControlBadge covers each control: free (dashed accent), held by the letter being assigned (letter on the accent, press to release), held by another (padlocked letter, takes no press). Integer parameters use the stepped knob.">
          <ModuleChainAssignDemo />
        </Section>
        <Section id="module-corners" title="Module corners — theme corner and cap" desc="The module rounds with the theme's --radius up to --module-radius-max; everything inside takes half. All in px.">
          <ModuleCornersDemo />
        </Section>
        <Section id="module-chain-overview" title="Module chain — overview strip" desc="overview swaps the native sideways scrollbar for a strip under the chain: a block per stage at its share of the width, and a window for the part in view. Drag the window (or anywhere on the strip) to scroll, click a block to bring that stage into view, roll the wheel over the strip to scroll sideways, or focus it and use ← / → / Home / End. Shown only while the stages overflow; onScrollbarHeight reports its height so the host can take it off the modules'.">
          <ModuleChainOverviewDemo />
        </Section>
      </Family>

      <Family id="module-components-envelope" title="Envelope" desc="Attack, decay, sustain, release. Each stage has its own time scale, so dragging one point never moves the others.">
        <Section id="envelope" title="Envelope — ADSR with per-segment curves" desc="Square points: peak = attack, corner = decay (↔) + sustain (↕), end = release. Round handles bend attack, decay or release on their own. Double-click resets.">
          <EnvelopeDemo />
        </Section>
      </Family>
    </>
  );
}

function ArrowTab() {
  const [log, setLog] = useState([]);
  const push = (msg) => setLog((l) => [msg, ...l].slice(0, 8));
  const [logOpen, setLogOpen] = useState(true);

  const [vslider, setVslider] = useState(40);
  const [radio, setRadio] = useState('mix');
  const [seq, setSeq] = useState(1);
  const [toggleOn, setToggleOn] = useState(0);
  const [outputDb, setOutputDb] = useState(-6);

  // Bidirectional linking: one shared value, many controls. This is exactly the
  // controlled-component contract the orbiters ParameterManager will drive.
  const [linkA, setLinkA] = useState(50);   // continuous: param ⇄ slider ⇄ knob ⇄ buttons
  const [linkB, setLinkB] = useState(2);    // discrete: sequential switch ⇄ param ⇄ knob

  const cell = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: 90 };
  const cap = { font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', textAlign: 'center' };
  const row = { display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' };
  const dB = (v) => (v <= -72 ? '-∞' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`);

  return (
    <div>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1rem', maxWidth: 620 }}>
        The brand instrument controls — the WAC look, ported to pure controlled React
        (<code>plantasia.space-design/react/arrow</code>). Library = presentation + interaction
        (live <code>onValueChange</code> / release <code>onValueCommit</code>, gates <code>readOnly</code> ·{' '}
        <code>disabled</code> · <code>locked</code>); the orbiters seam owns ParameterManager + MIDI.
      </p>
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: '1.5rem' }}>
        {ARROW_FAMILIES.map(([id, label]) => (
          <Button key={id} asChild variant="outline" size="sm"><a href={`#${id}`}>{label}</a></Button>
        ))}
      </nav>

      <Family id="arrow-knob" title="Knob" desc="Rotary control. The navigation knob keeps the compass rose (X / Y / Z axes); module knobs drop it. Drag ↕, wheel, arrow keys; Shift = fine, Alt/⌘ = finer, double-click = reset.">
        <Section id="knob-live" title="Knob — live vs commit" desc="onValueChange fires on every step; onValueCommit once on release. Watch the event log.">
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
          </div>
        </Section>
        <Section id="knob-module" title="Knob — navigation and module looks" desc="rose={false} gives the module knob. sweep, origin, steps (dots), stepLabels and exponent are opt-in.">
          <KnobLooksDemo />
        </Section>
        <Section id="knob-precision" title="Knob — precision, curves, sensitivity">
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
            <div style={cell}>
              <Knob min={-72} max={6} step={0.1} defaultValue={0} precision={1} tooltip format={dB}
                onValueChange={(v) => push(`vol knob ${dB(v)} dB`)} />
              <span style={cap}>dB −∞…+6 · tooltip</span>
            </div>
          </div>
        </Section>
        <Section id="knob-gated" title="Knob — gated">
          <div style={row}>
            <div style={cell}><Knob value={70} min={0} max={100} readOnly /><span style={cap}>readOnly</span></div>
            <div style={cell}><Knob value={30} min={0} max={100} locked /><span style={cap}>locked 🔒</span></div>
            <div style={cell}><Knob value={50} min={0} max={100} disabled /><span style={cap}>disabled</span></div>
          </div>
        </Section>
      </Family>

      <Family id="arrow-slider" title="Slider & meters" desc="The triangle-thumb slider, horizontal or vertical, and its audio-channel versions with live metering on the track.">
        <Section id="slider-live" title="Slider — live vs commit">
          <div style={{ ...cell, width: 260 }}>
            <ArrowSlider
              defaultValue={64}
              min={0}
              max={100}
              onValueChange={(v) => push(`slider live ${v.toFixed(0)}`)}
              onValueCommit={(v) => push(`slider COMMIT ${v.toFixed(0)}`)}
            />
            <span style={cap}>Slider</span>
          </div>
        </Section>
        <Section id="slider-curves" title="Slider — ranges and curves">
          <div style={row}>
            <div style={{ ...cell, width: 220 }}>
              <ArrowSlider defaultValue={0.5} min={-1} max={1} step={0.001} precision={3} tooltip
                onValueChange={(v) => push(`bipolar ${v.toFixed(3)}`)} />
              <span style={cap}>range −1…1 · precision=3</span>
            </div>
            <div style={{ ...cell, width: 220 }}>
              <ArrowSlider defaultValue={440} min={20} max={20000} step={1} log precision={0} tooltip
                onValueChange={(v) => push(`log slider ${v.toFixed(0)}Hz`)} />
              <span style={cap}>log 20–20k (constant feel)</span>
            </div>
          </div>
        </Section>
        <Section id="slider-fader" title="Slider — volume fader (dBFS) −∞…+6 dB, nominal 0 dB">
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
            <div style={{ alignSelf: 'center', maxWidth: 280, ...cap, textAlign: 'left' }}>
              Value <em>is</em> dB (linear across the fader → amplitude changes logarithmically).
              −72 dB shows <strong>−∞</strong>; 0 dB = unity (nominal). Matches the orbiters master volume.
            </div>
          </div>
        </Section>
        <Section
          id="audio-slider"
          title="AudioSlider & LevelMeter"
          desc="AudioSlider is the arrow Slider with the channel's live level metered on its track — one scale for what you set and what you get. LevelMeter is the metering on its own. Driven by a fake signal here; in an app, source reads an analyser."
        >
          <div style={{ display: 'flex', gap: '2.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ ...cell, height: 200, width: 110 }}>
              <AudioSlider direction="vert" min={-48} max={6} step={0.1} value={outputDb} onValueChange={setOutputDb} source={demoSignal} aria-label="Output gain" />
              <span style={cap}>vertical · {outputDb.toFixed(1)} dB</span>
            </div>
            <div style={{ ...cell, width: 260 }}>
              <AudioSlider min={-48} max={6} step={0.1} defaultValue={-6} source={demoSignal} aria-label="Bus gain" />
              <span style={cap}>horizontal</span>
            </div>
            <div style={{ ...cell, height: 200 }}>
              <LevelMeter source={demoSignal} length="180px" />
              <span style={cap}>LevelMeter</span>
            </div>
            <div style={{ ...cell, width: 220 }}>
              <LevelMeter source={demoSignal} orientation="horizontal" width="6px" />
              <span style={cap}>LevelMeter horizontal</span>
            </div>
          </div>
        </Section>
        <Section id="slider-gated" title="Slider — gated">
          <div style={row}>
            <div style={{ ...cell, width: 160 }}><ArrowSlider value={40} min={0} max={100} readOnly /><span style={cap}>readOnly</span></div>
            <div style={{ ...cell, width: 160 }}><ArrowSlider value={80} min={0} max={100} locked /><span style={cap}>locked 🔒</span></div>
            <div style={{ ...cell, width: 160 }}><ArrowSlider value={60} min={0} max={100} disabled /><span style={cap}>disabled</span></div>
          </div>
        </Section>
      </Family>

      <Family id="arrow-number" title="Number boxes" desc="Param is the number box: drag ↕ (left half = integers, right half = decimals), Shift = fine, click to type. ValueSlider pairs it with a Slider.">
        <Section id="param-live" title="Param — live vs commit">
          <div style={{ ...cell, width: 260 }}>
            <Param
              defaultValue={128}
              min={0}
              max={300}
              step={0.01}
              precision={2}
              onValueChange={(v) => push(`param live ${v}`)}
              onValueCommit={(v) => push(`param COMMIT ${v}`)}
            />
            <span style={cap}>drag ↕ · Shift = fine · click = type</span>
          </div>
        </Section>
        <Section id="value-slider" title="ValueSlider — Slider + Param pair (+ shared numeric keypad)" desc="Drag either half; wheel / arrow keys commit debounced; tapping the box opens the shared on-screen keypad (NumericKeyboardProvider).">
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
        <Section id="param-gated" title="Param — gated">
          <div style={row}>
            <div style={cell}><Param value={261} min={20} max={300} readOnly /><span style={cap}>monitor</span></div>
            <div style={cell}><Param value={147} min={20} max={300} locked /><span style={cap}>locked 🔒</span></div>
            <div style={cell}><Param value={90} min={20} max={300} disabled /><span style={cap}>disabled</span></div>
          </div>
        </Section>
      </Family>

      <Family id="arrow-switch" title="Switch" desc="Toggle, kick (momentary trigger), radio and sequential kinds, in hexagon / square / triangle / circle shapes.">
        <Section id="switch-kinds" title="Switch — kinds">
          <div style={row}>
            <div style={cell}>
              <ArrowSwitch kind="toggle" value={toggleOn} onValueChange={(v) => { setToggleOn(v); push(`toggle → ${v}`); }} />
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
              <ArrowSwitch kind="sequential" min={1} max={5} value={seq} onValueChange={(v) => { setSeq(v); push(`sequential → ${v}`); }} />
              <span style={cap}>sequential 1–5 (wheel/keys)</span>
            </div>
          </div>
        </Section>
        <Section id="switch-radio-group" title="Switch — radio group" desc="Exclusive within the group; the wheel over any one steps the whole group.">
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
        </Section>
        <Section id="switch-gated" title="Switch — gated">
          <div style={row}>
            <div style={cell}><ArrowSwitch kind="toggle" value={1} readOnly /><span style={cap}>readOnly</span></div>
            <div style={cell}><ArrowSwitch kind="toggle" value={1} locked /><span style={cap}>locked 🔒</span></div>
            <div style={cell}><ArrowSwitch kind="toggle" value={0} disabled /><span style={cap}>disabled</span></div>
          </div>
        </Section>
      </Family>

      <Family id="arrow-keys" title="Keys" desc="On-screen MIDI keyboard. Every input is opt-in; an off feature mounts nothing (no key listener, no MIDI request). Velocity follows where you press. Computer keys: A W S E D F T G Y H U J K O L P ; ' · Z / X octave · C / V velocity.">
        <Section id="keys" title="Keys — inputs, sizes and gates">
          <KeysDemo />
        </Section>
      </Family>

      <Family id="arrow-piano-roll" title="Piano roll" desc="A note editor in the Timeline's time language: notes in beats, the clip loop, a velocity / release / chance lane, and an Envelopes tab whose automation lanes stand alone. Draw (B) adds, Select drags a marquee; drag moves, drag the right edge for length, Alt-drag duplicates, double-click deletes; Cmd / Ctrl places freely.">
        <Section id="piano-roll" title="PianoRoll — notes, loop, envelopes" desc="The bar above is a stand-in host: transport, a live input for Rec, the gate states and a phone width.">
          <PianoRollDemo />
        </Section>
      </Family>

      <Family id="arrow-range-family" title="Range" desc="Axis mapping min · equilibrium · max. Values may sit in any order (inverse, fold).">
        <Section id="arrow-range" title="ArrowRange — draw, move, expand" desc="Press the empty track and drag to draw; drag the bar to move it all, Alt-drag to expand / shrink; double-click a handle resets it; Shift = 0.25×.">
          <RangeDemo />
        </Section>
      </Family>

      <Family id="arrow-multislider" title="Multislider" desc="A row of values you draw: velocities, pitch offsets, probabilities per step.">
        <Section id="multislider" title="Multislider — bar, bipolar, vertical" desc="Sweep across the bars. Shift-click draws a line from the last bar; Alt-click resets a bar.">
          <MultisliderDemo />
        </Section>
      </Family>



      <Family id="arrow-together" title="Working together" desc="Every arrow control is pure + controlled, so wiring them together is just a shared value (here React state; in orbiters the ParameterManager). Move any one — the others follow.">
        <Section id="linked-continuous" title="Linked controls — continuous">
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
        </Section>
        <Section id="linked-discrete" title="Linked controls — discrete" desc="A sequential switch ⇄ param ⇄ knob, all sharing an integer 1–5.">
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
      </Family>

      {/* Pinned so the log stays next to whichever control you are trying. */}
      <aside
        style={{
          position: 'fixed', right: 16, bottom: 16, zIndex: 30, width: 260,
          background: 'var(--background)', border: '1px solid var(--border)', boxShadow: '0 6px 24px rgba(0,0,0,0.25)',
        }}
      >
        <button
          type="button"
          onClick={() => setLogOpen((o) => !o)}
          style={{ ...cap, display: 'flex', width: '100%', justifyContent: 'space-between', padding: '6px 10px', background: 'none', border: 0, cursor: 'pointer' }}
        >
          <span>event log</span><span>{logOpen ? '−' : '+'}</span>
        </button>
        {logOpen && (
          <pre style={{ font: '0.7rem var(--font-mono)', color: 'var(--foreground)', padding: '0 10px 8px', margin: 0, minHeight: 64, whiteSpace: 'pre-wrap' }}>
            {log.length ? log.join('\n') : 'interact with a control…'}
          </pre>
        )}
      </aside>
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

function StepsTab() {
  return (
    <>
      <Section title="StepNav — studio step header (full, compact, blocked, disabled)">
        <StepNavDemo />
      </Section>
      <Section title="TutorialRunner — guided tutorial over the real UI (attention breathe, Your turn steps, phone sheet)">
        <TutorialDemo />
      </Section>
    </>
  );
}

function TimelineTab() {
  return <StudioTimelineDemo />;
}

function ChatRailTab() {
  return <ChatRailDemo />;
}

function OrchideaChatTab() {
  return <OrchideaChatDemo />;
}

function CreditsTab() {
  return <CreditsDemo />;
}

function PlantLoadersTab() {
  return <PlantLoadersDemo />;
}

function DataListTab() {
  return <DataListDemo />;
}

function ImageCropperTab() {
  return (
    <>
    <Section
      title="Image cropper"
      desc="Crop any image to a fixed output format, with zoom, rotation, flips and kaleidoscope mirroring. The source picker (KingdomSelector) appears inside the cropper next to Regenerate and outside it here — one selection drives both."
    >
      <ImageCropperDemo />
    </Section>
    <Section
      id="image-uploader"
      title="Image uploader + name generator"
      desc="The image field entity forms use: pick, drop or regenerate — every image is cropped first — then the app uploads it. Beside it, the name generator row drawing from the same kingdoms."
    >
      <ImageUploaderDemo />
    </Section>
    </>
  );
}

function RoutingDiagramTab() {
  return (
    <>
      <Family id="routing-diagram-family" title="Routing diagram" desc="How a body's parts are wired: stages play one after another; the parts in a stage play side by side on the same input and are summed. Layout only — the host decides which shapes are legal.">
        <Section id="routing-diagram" title="One body in the drawer — parts, diagram, shapes" desc="As the Studio drawer lays it out at each of its heights: the parts’ cards (press to select, switch on the next one / off the last), the diagram fitted to the room left (width and height; rings grow with the height, 14–26 px radius, the tag only from 24), and the common shapes the body may take (RoutingPreset). The host decides what is legal; here the World keeps its instrument part first.">
          <RoutingShapesDemo />
        </Section>
        <Section id="routing-system" title="All bodies and Overview — fitted to the drawer" desc="SystemDiagram: the source and main bodies full height at the sides, the aux body centred and 36 px shorter; the dry path runs under it. OrbitOverview: the same system as an orbit, placed by the box’s width and height. Press a body to open it.">
          <RoutingSystemDemo />
        </Section>
        <Section id="routing-states" title="States — sends, entries, Solo, a silent or absent Moon" desc="What the host feeds in: per-part sends (a World ring's box, a Moon ring's entry), channel captions, Solo marks and the direct line, silenced and off rings, the main mixer's levels, a Moon that is absent (its sends kept, silent) and the Overview's send count.">
          <RoutingStatesDemo />
        </Section>
      </Family>
    </>
  );
}

// Tabs in five groups. `sectioned: false` = the tab is one demo with no Sections inside, so search
// matches it by its name and keywords. Sectioned tabs are found through their Sections' own words.
const TAB_GROUPS = [
  {
    label: 'Foundations',
    tabs: [
      { id: 'tokens', label: 'tokens & type', Comp: TokensTab },
      { id: 'icons', label: 'icons', Comp: IconsTab },
      { id: 'surfaces', label: 'surfaces & motion', Comp: SurfacesTab },
      { id: 'loaders', label: 'loaders & orbs', Comp: PlantLoadersTab, sectioned: false, keywords: 'plant loader PlantLoader loading orbs Orchidea orbs spinner' },
    ],
  },
  {
    label: 'Components',
    tabs: [
      { id: 'buttons', label: 'buttons', Comp: ButtonsTab },
      { id: 'controls', label: 'inputs & controls', Comp: ControlsTab },
      { id: 'data', label: 'data & overlays', Comp: DataOverlaysTab },
      { id: 'states', label: 'states', Comp: StatesTab },
      { id: 'navigation', label: 'navigation', Comp: NavigationTab },
      { id: 'steps', label: 'steps & tutorials', Comp: StepsTab },
      { id: 'action-group', label: 'action group', Comp: ActionGroupTab },
    ],
  },
  {
    label: 'Entities & media',
    tabs: [
      { id: 'frames', label: 'frames & cards', Comp: FramesTab },
      { id: 'entity-search', label: 'entity search', Comp: EntitySearchTab },
      { id: 'data-list', label: 'data list', Comp: DataListTab, sectioned: false, keywords: 'DataList list rows table' },
      { id: 'cropper', label: 'image cropper', Comp: ImageCropperTab },
      { id: 'credits', label: 'credits', Comp: CreditsTab, sectioned: false, keywords: 'CreditUsageCard CreditUsageMenu credits model picker ModelPicker' },
    ],
  },
  {
    label: 'Studio',
    tabs: [
      { id: 'module-components', label: 'module components', Comp: ModuleComponentsTab },
      { id: 'arrow', label: 'arrow (instruments)', Comp: ArrowTab },
      { id: 'routing', label: 'routing diagram', Comp: RoutingDiagramTab },
      { id: 'timeline', label: 'studio timeline', Comp: TimelineTab, sectioned: false, keywords: 'timeline clips tracks playhead transport piano roll' },
      { id: 'studio', label: 'studio (EW)', Comp: StudioTab, sectioned: false, keywords: 'Entangled Worlds studio inspector' },
    ],
  },
  {
    label: 'Orchidea',
    tabs: [
      { id: 'chat-rail', label: 'chat rail', Comp: ChatRailTab, sectioned: false, keywords: 'ChatRail chat assistant Orchidea' },
      { id: 'orchidea-chat', label: 'orchidea chat', Comp: OrchideaChatTab, sectioned: false, keywords: 'OrchideaChat chat assistant messages' },
    ],
  },
];
const TABS = TAB_GROUPS.flatMap((g) => g.tabs.map((t) => ({ ...t, group: g.label })));

// Deep links: `?tab=<id>` opens a tab, `?q=<words>` opens a search.
function initialTab() {
  const id = new URLSearchParams(window.location.search).get('tab');
  return TABS.some((t) => t.id === id) ? id : 'tokens';
}
function initialQuery() {
  return new URLSearchParams(window.location.search).get('q') ?? '';
}
function syncUrl(tab, query) {
  const params = new URLSearchParams(window.location.search);
  params.set('tab', tab);
  if (query) params.set('q', query);
  else params.delete('q');
  window.history.replaceState(null, '', `?${params}`);
}

function SearchResults({ query, onOpen }) {
  const ref = useRef(null);
  const [count, setCount] = useState(0);
  useLayoutEffect(() => {
    setCount(ref.current ? ref.current.querySelectorAll('.search-group section').length : 0);
  });
  return (
    <div ref={ref} className="search-results">
      <p style={{ font: '0.75rem var(--font-mono)', color: 'var(--muted-foreground)', margin: '0 0 1.5rem' }}>
        {count ? `${count === 1 ? '1 section matches' : `${count} sections match`} “${query}”` : `nothing matches “${query}”`}
      </p>
      {TABS.map((tab) => {
        // A tab's name shows all of it; keywords stand in for Sections only in single-demo tabs.
        const tabMatch = tab.sectioned === false
          ? matchesQuery(query, tab.label, tab.id, tab.keywords, tab.group)
          : matchesQuery(query, tab.label, tab.id, tab.group);
        if (tab.sectioned === false && !tabMatch) return null;
        const Comp = tab.Comp;
        return (
          <div key={tab.id} className="search-group">
            <div className="search-group-head">
              <span>{tab.group} · {tab.label}</span>
              <Button size="sm" variant="ghost" onClick={() => onOpen(tab.id)}>open tab</Button>
            </div>
            <SearchContext.Provider value={{ query, tabMatch }}>
              {tab.sectioned === false ? <section><Comp /></section> : <Comp />}
            </SearchContext.Provider>
          </div>
        );
      })}
    </div>
  );
}

/** The left rail: search, then every tab under its group. On a phone it is the library's sheet. */
function PlaygroundNav({ tab, query, setQuery, searching, openTab, searchRef }) {
  const { isMobile, setOpenMobile } = useSidebar();

  // "/" jumps to the search box from anywhere that isn't a text field (opening the sheet on a phone).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      if (isMobile) {
        setOpenMobile(true);
        setTimeout(() => searchRef.current?.focus(), 150);
      } else {
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMobile, setOpenMobile, searchRef]);

  const go = (id) => {
    openTab(id);
    if (isMobile) setOpenMobile(false);
  };
  return (
    <Sidebar>
      <SidebarHeader>
        <div style={{ padding: '0.25rem 0.5rem 0.5rem' }}>
          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>plantasia.space-design</div>
          <div style={{ font: '0.68rem var(--font-mono)', color: 'var(--muted-foreground)' }}>developer UI kit</div>
        </div>
        <div className="playground-search">
          <Search aria-hidden="true" />
          <SidebarInput
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('');
              if (e.key === 'Enter' && isMobile) setOpenMobile(false);
            }}
            placeholder="Search  ( / )"
            aria-label="Search the playground"
          />
        </div>
      </SidebarHeader>
      <SidebarContent>
        {TAB_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.tabs.map((t) => (
                  <SidebarMenuItem key={t.id}>
                    <SidebarMenuButton
                      isActive={!searching && tab === t.id}
                      aria-current={!searching && tab === t.id ? 'page' : undefined}
                      onClick={() => go(t.id)}
                    >
                      <span>{t.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}

export function App() {
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const searchRef = useRef(null);
  // A search renders every tab's matching Sections at once, so it waits for two letters and a short
  // pause in typing.
  const [settled, setSettled] = useState(() => initialQuery().trim());
  useEffect(() => {
    const id = setTimeout(() => setSettled(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query]);
  const searching = settled.length >= 2;

  useEffect(() => syncUrl(tab, settled), [tab, settled]);

  const toggleDark = () => {
    // Light is now an EXPLICIT `light` class, not the absence of `dark` — tokens.css defaults bare
    // `:root` to dark. Toggling only `dark` would leave this switch stuck on dark forever.
    document.documentElement.classList.toggle('dark', !dark);
    document.documentElement.classList.toggle('light', dark);
    setDark(!dark);
  };

  const openTab = (id) => {
    setTab(id);
    setQuery('');
    setSettled('');
    window.scrollTo(0, 0);
  };
  const active = TABS.find((t) => t.id === tab);
  const ActiveTab = active.Comp;

  return (
    // The provider leaves layout to the app: sidebar and content side by side, full height.
    <SidebarProvider style={{ display: 'flex', minHeight: '100svh', width: '100%' }}>
      <PlaygroundNav
        tab={tab}
        query={query}
        setQuery={setQuery}
        searching={searching}
        openTab={openTab}
        searchRef={searchRef}
      />
      <SidebarInset style={{ minWidth: 0 }}>
        <header className="playground-header">
          <SidebarTrigger />
          <div className="playground-crumb">
            {searching ? (
              <span>search</span>
            ) : (
              <>
                <span className="playground-crumb-group">{active.group}</span>
                <span aria-hidden="true">/</span>
                <span>{active.label}</span>
              </>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={toggleDark} style={{ marginLeft: 'auto' }}>
            {dark ? 'light' : 'dark'} mode
          </Button>
        </header>
        <main style={{ maxWidth: 1080, width: '100%', margin: '0 auto', padding: '1.5rem' }}>
          <ThemePanel dark={dark} />
          {searching ? <SearchResults query={settled} onOpen={openTab} /> : <ActiveTab />}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function LicenceDemo() {
  const [nc, setNc] = useState(false)
  return (
    <div style={{ display: 'grid', gap: '1.5rem', maxWidth: 640 }}>
      <LicenceRights noncommercial={nc} onNoncommercialChange={setNc} help={<LicenceGuidance sharingHref="#sharing" labels={{ sharingRuleTitle: 'Public audio can use private or shared Worlds, Orbiters, and Collections.', sharingGuideLink: 'Learn more about sharing rules' }} />} />
      <LicenceRights noncommercial={false} lockedNoncommercial />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <LicenseBadge code="CC-BY-4.0" />
        <LicenseBadge licenseDetails={{ type: 'creative-commons', ccNoncommercial: true }} />
        <LicenseBadge whenNone="hide" />
        <LicenseBadge />
      </div>
      <LicenceCredits
        title="Credits"
        credits={[
          { name: 'Ana', role: 'Entangled World', licenceCode: 'CC-BY-4.0' },
          { name: 'Bo', role: 'Music', licenceCode: 'CC-BY-NC-4.0', href: '#bo' },
        ]}
      />
    </div>
  )
}

// A light's colour: temperature and hue/saturation pickers, plus painted slider tracks.
function LightColourDemo() {
  const [cct, setCct] = useState({ kelvin: 5600, gm: 0 })
  const [hsi, setHsi] = useState({ hue: 200, saturation: 80 })
  const [mix, setMix] = useState(30)
  const [level, setLevel] = useState(72)
  const cabin = cctColor(cct)
  const windowColour = hsiColor(hsi)
  return (
    <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
      <div style={{ width: 280 }}>
        <ColorControl mode="cct" label="Cabin" kelvin={cct.kelvin} gm={cct.gm} onValueChange={setCct} onValueCommit={setCct} />
      </div>
      <div style={{ width: 280 }}>
        <ColorControl mode="hsi" label="Window" hue={hsi.hue} saturation={hsi.saturation} onValueChange={setHsi} onValueCommit={setHsi} />
      </div>
      <div style={{ width: 280, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Field label="Mix, cabin to window">
          <ArrowSlider min={0} max={100} value={mix} trackColors={[cabin, windowColour]} onValueChange={setMix} />
        </Field>
        <Field label="Level, in the light's colour">
          <ArrowSlider min={0} max={100} value={level} gradient colors={`${cabin};var(--input);var(--primary);var(--primary);var(--input)`} onValueChange={setLevel} />
        </Field>
        <Field label="Radix slider, painted">
          <Slider defaultValue={[40]} trackColors={[cabin, windowColour]} />
        </Field>
      </div>
    </div>
  )
}
