import { Fragment, useEffect, useMemo, useRef, useState } from "react";

type Project = { id: string; code: string; name: string };
type Lab = { id: string; code: string; name: string };
type PcsSite = { id: string; code: string; name: string };
type FieldSize = { w: number; h: number };

type CountryMappingMeta = {
  code: string;
  name: string;
  partner: string;
};

type MappingValue = {
  angebot: number;
  rechnung: number;
  differenz: number;
};

type MappingRow = {
  id: string;
  team: string;
  efType: string;
  pruefstelle: string;
  auftragsNr: string;
  rechnungsNr: string;
  waehrung: string;
  values: Record<string, MappingValue>;
  sizes?: Record<string, FieldSize>;
};

type MappingColumnWidths = {
  team: number;
  efType: number;
  pruefstelle: number;
  auftragsNr: number;
  rechnungsNr: number;
  waehrung: number;
  aktion: number;
  label: number;
};

type CostItem = {
  id: string;
  year: number;
  projectId: string;
  labId: string;
  pcsId: string;
  amount: number;
  currency: string;
  note: string;
  noteSize?: FieldSize;
};

type Workbook = {
  schemaVersion: 1;
  meta: {
    title: string;
    updatedAt: string;
  };
  projects: Project[];
  labs: Lab[];
  pcsSites: PcsSite[];
  costItems: CostItem[];
  mappingData: Record<string, MappingSheet>;
};

type OpenResult =
  | { canceled: true }
  | {
      canceled: false;
      data: Workbook;
      filePath: string;
      readOnly: boolean;
      lockInfo?: { user?: string; host?: string; openedAt?: string };
    };

type SaveResult =
  | { ok: true; filePath?: string }
  | { error: "read-only" | "no-file" | "locked" | "canceled" };

const createId = () => {
  if ("randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
};

const defaultCountries: CountryMappingMeta[] = [
  { code: "AU", name: "Australien", partner: "C-Tick / RCM" },
  { code: "AR", name: "Argentinien", partner: "IRAM" },
  { code: "BR", name: "Brasilien", partner: "INMETRO" },
  { code: "CN", name: "China", partner: "CCC" },
  { code: "CL", name: "Chile", partner: "IRAM" },
  { code: "KW", name: "Kuwait", partner: "KUCAS" },
  { code: "KR", name: "Korea", partner: "KTL" },
  { code: "MY", name: "Malaysia", partner: "SIRIM" },
  { code: "MX", name: "Mexiko", partner: "ANCE" },
  { code: "RU", name: "Russland", partner: "GOST" },
];

const DEFAULT_COST_ROWS = 30;
const DEFAULT_MAPPING_ROWS = 30;
const DEFAULT_PROJECT_ROWS = 30;

type MappingSheet = {
  countries: CountryMappingMeta[];
  rows: MappingRow[];
  colWidths: MappingColumnWidths;
};

const tabLabels = [
  "Gesamtübersicht",
  "Eurofins_CH",
  "VDE",
  "KEMA/DEKRA",
  "CSA",
  "UL",
  "Intertek",
  "Länderumsetzung",
] as const;
type TabKey = (typeof tabLabels)[number];
const mappingTabs: TabKey[] = [
  "Eurofins_CH",
  "VDE",
  "KEMA/DEKRA",
  "CSA",
  "UL",
  "Intertek",
  "Länderumsetzung",
];
const DISPLAY_YEAR = 2026;

const createMappingValue = (): MappingValue => ({
  angebot: 0,
  rechnung: 0,
  differenz: 0,
});

const createProject = (): Project => ({
  id: createId(),
  code: "",
  name: "",
});

const createCostItem = (): CostItem => ({
  id: createId(),
  year: new Date().getFullYear(),
  projectId: "",
  labId: "",
  pcsId: "",
  amount: 0,
  currency: "CHF",
  note: "",
});

const createMappingRow = (
  countries: CountryMappingMeta[]
): MappingRow => ({
  id: createId(),
  team: "",
  efType: "",
  pruefstelle: "",
  auftragsNr: "",
  rechnungsNr: "",
  waehrung: "CHF",
  values: Object.fromEntries(
    countries.map((country) => [country.code, createMappingValue()])
  ),
  sizes: {},
});

const createMappingSheet = (): MappingSheet => ({
  countries: defaultCountries,
  rows: Array.from({ length: DEFAULT_MAPPING_ROWS }, () =>
    createMappingRow(defaultCountries)
  ),
  colWidths: {
    team: 90,
    efType: 90,
    pruefstelle: 140,
    auftragsNr: 120,
    rechnungsNr: 130,
    waehrung: 90,
    aktion: 90,
    label: 110,
  },
});

const cloneMappingSheet = (sheet: MappingSheet): MappingSheet => ({
  countries: sheet.countries.map((country) => ({ ...country })),
  rows: sheet.rows.map((row) => ({
    ...row,
    values: Object.fromEntries(
      Object.entries(row.values).map(([key, value]) => [
        key,
        { ...value },
      ])
    ),
  })),
});

const createWorkbook = (): Workbook => ({
  schemaVersion: 1,
  meta: {
    title: "PCS Workbook",
    updatedAt: new Date().toISOString(),
  },
  projects: Array.from({ length: DEFAULT_PROJECT_ROWS }, () => createProject()),
  labs: [
    { id: createId(), code: "Eurofins CH", name: "Eurofins CH" },
    { id: createId(), code: "VDE", name: "VDE" },
    { id: createId(), code: "KEMA/DEKRA", name: "KEMA/DEKRA" },
    { id: createId(), code: "TÜV Brasilien", name: "TÜV Brasilien" },
    { id: createId(), code: "TÜV Taiwan", name: "TÜV Taiwan" },
    { id: createId(), code: "TÜV Russland", name: "TÜV Russland" },
    { id: createId(), code: "TÜV-R Shanghai", name: "TÜV-R Shanghai" },
    { id: createId(), code: "CSA", name: "CSA" },
    { id: createId(), code: "UL", name: "UL" },
    { id: createId(), code: "NSF", name: "NSF" },
    { id: createId(), code: "Intertek", name: "Intertek" },
    { id: createId(), code: "SVGW", name: "SVGW" },
    { id: createId(), code: "Ellbrook Engineering", name: "Ellbrook Engineering" },
    { id: createId(), code: "Quality Partnerships", name: "Quality Partnerships" },
    { id: createId(), code: "IRAM", name: "IRAM" },
    { id: createId(), code: "ESTI", name: "ESTI" }
  ],
  pcsSites: [
    { id: createId(), code: "PCS1", name: "PCS1" },
    { id: createId(), code: "PCS2", name: "PCS2" },
  ],
  costItems: Array.from({ length: DEFAULT_COST_ROWS }, () => createCostItem()),
  mappingData: Object.fromEntries(
    mappingTabs.map((tab) => [tab, createMappingSheet()])
  ),
});

const pickDefaultYear = (items: CostItem[]) => {
  const years = items.map((item) => item.year).filter((year) => Boolean(year));
  if (years.length === 0) return new Date().getFullYear();
  return Math.max(...years);
};

const normalizeWorkbook = (data: Workbook & { countryMappings?: MappingSheet }): Workbook => {
  const base = createWorkbook();
  const mappingData =
    data.mappingData ??
    (data.countryMappings
      ? Object.fromEntries(
          mappingTabs.map((tab) => [
            tab,
            cloneMappingSheet(data.countryMappings as MappingSheet),
          ])
        )
      : base.mappingData);

  const shouldReplaceLabs =
    !data.labs ||
    data.labs.length === 0 ||
    (data.labs.length <= 2 &&
      data.labs.every((lab) =>
        ["NSF", "SVGW"].includes((lab.code || lab.name || "").toUpperCase())
      ));

  const normalizedLabs = (shouldReplaceLabs ? base.labs : data.labs ?? base.labs).filter(
    (lab) => (lab.code || lab.name || "").toLowerCase() !== "diverse"
  );

  return {
    ...base,
    ...data,
    projects: data.projects ?? base.projects,
    labs: normalizedLabs,
    pcsSites: data.pcsSites ?? base.pcsSites,
    costItems: data.costItems ?? base.costItems,
    mappingData: mappingTabs.reduce<Record<string, MappingSheet>>(
      (acc, tab) => {
        const sheet = mappingData[tab] ? cloneMappingSheet(mappingData[tab]) : createMappingSheet();
        sheet.colWidths = sheet.colWidths ?? createMappingSheet().colWidths;
        acc[tab] = sheet;
        return acc;
      },
      {}
    ),
  };
};

const displayNumber = (value: number) => (value === 0 ? "" : String(value));
const isNegative = (value: number) => value < 0;

const parseNumber = (value: string) => {
  if (!value.trim()) return 0;
  const normalized = value.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const calcDifferenz = (angebot: number, rechnung: number) => angebot - rechnung;

const readTextareaSize = (el: HTMLTextAreaElement): FieldSize => ({
  w: Math.round(el.offsetWidth),
  h: Math.round(el.offsetHeight),
});

const sizeStyle = (size?: FieldSize) =>
  size ? { width: `${size.w}px`, height: `${size.h}px` } : undefined;

const MIN_FIELD_WIDTH = 80;
const MIN_FIELD_HEIGHT = 22;
type ResizeDirection = "left" | "right" | "bottom" | "corner";

export default function App() {
  const [workbook, setWorkbook] = useState<Workbook>(() => createWorkbook());
  const [filePath, setFilePath] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [lockInfo, setLockInfo] = useState<{
    user?: string;
    host?: string;
    openedAt?: string;
  } | null>(null);
  const [openTeamMenuId, setOpenTeamMenuId] = useState<string | null>(null);
  const [overviewTheme, setOverviewTheme] = useState<"day" | "night">("night");
  const resizeRef = useRef<{
    tab: TabKey;
    key: keyof MappingColumnWidths;
    startX: number;
    startWidth: number;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<TabKey>("Gesamtübersicht");
  const autosaveTimer = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    if (!window.workbookApi) return;
    window.workbookApi
      .initWorkbook({ data: createWorkbook() })
      .then((result) => {
        if (!active) return;
        if ("canceled" in (result as OpenResult) && (result as OpenResult).canceled) {
          return;
        }
        const payload = result as {
          data: Workbook;
          filePath: string;
          readOnly: boolean;
          lockInfo?: { user?: string; host?: string; openedAt?: string };
        };
        const normalized = normalizeWorkbook(payload.data);
        setWorkbook(normalized);
        setFilePath(payload.filePath);
        setReadOnly(payload.readOnly);
        setLockInfo(payload.lockInfo ?? null);
        setDirty(false);
        setSelectedYear(pickDefaultYear(normalized.costItems));
      })
      .catch(() => {
        // ignore init errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => setOpenTeamMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  const beginColumnResize = (
    event: React.MouseEvent,
    tabKey: TabKey,
    key: keyof MappingColumnWidths,
    startWidth: number
  ) => {
    event.preventDefault();
    event.stopPropagation();
    resizeRef.current = {
      tab: tabKey,
      key,
      startX: event.clientX,
      startWidth,
    };
  };

  useEffect(() => {
    const handleMove = (event: MouseEvent) => {
      if (!resizeRef.current) return;
      const { tab, key, startX, startWidth } = resizeRef.current;
      const nextWidth = startWidth + (event.clientX - startX);
      updateMappingColumnWidth(tab, key, nextWidth);
    };

    const handleUp = () => {
      resizeRef.current = null;
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [workbook.mappingData]);

  const years = useMemo(() => {
    const ys = new Set<number>();
    for (const item of workbook.costItems) {
      if (item.year) ys.add(item.year);
    }
    return Array.from(ys).sort((a, b) => a - b);
  }, [workbook.costItems]);

  const activeMapping = useMemo(() => {
    if (!mappingTabs.includes(tab)) return null;
    return workbook.mappingData[tab] ?? null;
  }, [tab, workbook.mappingData]);

  const stickyLefts = useMemo(() => {
    if (!activeMapping) return [];
    const widths = [
      activeMapping.colWidths.team,
      activeMapping.colWidths.efType,
      activeMapping.colWidths.pruefstelle,
      activeMapping.colWidths.auftragsNr,
      activeMapping.colWidths.rechnungsNr,
      activeMapping.colWidths.waehrung,
      activeMapping.colWidths.aktion,
    ];
    const lefts: number[] = [];
    let sum = 0;
    for (const w of widths) {
      lefts.push(sum);
      sum += w;
    }
    return lefts;
  }, [activeMapping]);

  const [selectedYear, setSelectedYear] = useState<number>(
    pickDefaultYear(workbook.costItems)
  );

  const overview = useMemo(() => {
    const pcsSites = workbook.pcsSites;
    const labs = workbook.labs;
    const totals: Record<string, Record<string, number>> = {};
    const totalsByPcs: Record<string, number> = {};
    const totalsByLab: Record<string, number> = {};

    for (const lab of labs) {
      totals[lab.id] = {};
      totalsByLab[lab.id] = 0;
      for (const pcs of pcsSites) {
        totals[lab.id][pcs.id] = 0;
      }
    }
    for (const pcs of pcsSites) {
      totalsByPcs[pcs.id] = 0;
    }

    for (const item of workbook.costItems) {
      if (item.year !== selectedYear) continue;
      if (!totals[item.labId] || !(item.pcsId in totals[item.labId])) continue;
      totals[item.labId][item.pcsId] += item.amount;
      totalsByPcs[item.pcsId] += item.amount;
      totalsByLab[item.labId] += item.amount;
    }

    return { totals, totalsByPcs, totalsByLab };
  }, [workbook, selectedYear]);

  const pcsIdByCode = useMemo(() => {
    const map: Record<string, string> = {};
    for (const pcs of workbook.pcsSites) {
      if (pcs.code) map[pcs.code] = pcs.id;
    }
    return map;
  }, [workbook.pcsSites]);

  const csaBrazilSum = useMemo(() => {
    const sheet = workbook.mappingData["CSA"];
    if (!sheet) return 0;
    return sheet.rows.reduce((sum, row) => {
      const value = row.values?.BR;
      if (!value) return sum;
      const diff = calcDifferenz(value.angebot, value.rechnung);
      return sum + value.angebot + value.rechnung + diff;
    }, 0);
  }, [workbook.mappingData]);

  const handleNew = () => {
    setWorkbook(createWorkbook());
    setFilePath(null);
    setReadOnly(false);
    setDirty(false);
    setTab("Gesamtübersicht");
    setSelectedYear(pickDefaultYear([]));
  };

  const handleOpen = async () => {
    if (!window.workbookApi) return;
    const result = (await window.workbookApi.openWorkbook()) as OpenResult;
    if ("canceled" in result && result.canceled) return;
    const normalized = normalizeWorkbook(result.data);
    setWorkbook(normalized);
    setFilePath(result.filePath);
    setReadOnly(result.readOnly);
    setLockInfo(result.lockInfo ?? null);
    setDirty(false);
    setSelectedYear(pickDefaultYear(normalized.costItems));
  };

  const savePayload = (data: Workbook) => ({
    data: { ...data, meta: { ...data.meta, updatedAt: new Date().toISOString() } },
  });

  const handleSave = async () => {
    if (!window.workbookApi) return;
    const result = (await window.workbookApi.saveWorkbook(
      savePayload(workbook)
    )) as SaveResult;
    if ("ok" in result && result.ok) {
      setDirty(false);
      return;
    }
    if ("error" in result && result.error === "read-only") {
      window.alert("Datei ist gesperrt. Speichern ist nicht moeglich.");
      return;
    }
    if ("error" in result && result.error === "no-file") {
      await handleSaveAs();
    }
  };

  const handleSaveAs = async () => {
    if (!window.workbookApi) return;
    const result = (await window.workbookApi.saveWorkbookAs(
      savePayload(workbook)
    )) as SaveResult;
    if ("ok" in result && result.ok) {
      if (result.filePath) setFilePath(result.filePath);
      setDirty(false);
    setReadOnly(false);
    setLockInfo(null);
    }
  };

  const updateWorkbook = (next: Workbook) => {
    setWorkbook(next);
    setDirty(true);
  };

  useEffect(() => {
    if (!dirty || readOnly || !filePath || !window.workbookApi) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(async () => {
      const result = (await window.workbookApi.saveWorkbook(
        savePayload(workbook)
      )) as SaveResult;
      if ("ok" in result && result.ok) {
        setDirty(false);
      }
    }, 1200);

    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [dirty, readOnly, filePath, workbook]);

  const updateCostItem = (id: string, patch: Partial<CostItem>) => {
    updateWorkbook({
      ...workbook,
      costItems: workbook.costItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const updateProject = (id: string, patch: Partial<Project>) => {
    updateWorkbook({
      ...workbook,
      projects: workbook.projects.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const updateLab = (id: string, patch: Partial<Lab>) => {
    updateWorkbook({
      ...workbook,
      labs: workbook.labs.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const updatePcs = (id: string, patch: Partial<PcsSite>) => {
    updateWorkbook({
      ...workbook,
      pcsSites: workbook.pcsSites.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const addCostItem = () => {
    const next = createCostItem();
    updateWorkbook({ ...workbook, costItems: [...workbook.costItems, next] });
  };

  const removeCostItem = (id: string) => {
    updateWorkbook({
      ...workbook,
      costItems: workbook.costItems.filter((item) => item.id !== id),
    });
  };

  const addProject = () => {
    updateWorkbook({
      ...workbook,
      projects: [...workbook.projects, createProject()],
    });
  };

  const addLab = () => {
    updateWorkbook({
      ...workbook,
      labs: [...workbook.labs, { id: createId(), code: "", name: "" }],
    });
  };

  const addPcs = () => {
    updateWorkbook({
      ...workbook,
      pcsSites: [...workbook.pcsSites, { id: createId(), code: "", name: "" }],
    });
  };

  const removeProject = (id: string) => {
    updateWorkbook({
      ...workbook,
      projects: workbook.projects.filter((item) => item.id !== id),
    });
  };

  const removeLab = (id: string) => {
    updateWorkbook({
      ...workbook,
      labs: workbook.labs.filter((item) => item.id !== id),
    });
  };

  const removePcs = (id: string) => {
    updateWorkbook({
      ...workbook,
      pcsSites: workbook.pcsSites.filter((item) => item.id !== id),
    });
  };

  const updateMappingRow = (
    tabKey: TabKey,
    id: string,
    patch: Partial<MappingRow>
  ) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    updateWorkbook({
      ...workbook,
      mappingData: {
        ...workbook.mappingData,
        [tabKey]: {
          ...sheet,
          rows: sheet.rows.map((row) =>
            row.id === id ? { ...row, ...patch } : row
          ),
        },
      },
    });
  };

  const updateCostItemSize = (id: string, size: FieldSize) => {
    const item = workbook.costItems.find((entry) => entry.id === id);
    if (!item) return;
    if (item.noteSize && item.noteSize.w === size.w && item.noteSize.h === size.h) {
      return;
    }
    updateCostItem(id, { noteSize: size });
  };

  const updateMappingSize = (
    tabKey: TabKey,
    rowId: string,
    field: string,
    size: FieldSize
  ) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    const row = sheet.rows.find((entry) => entry.id === rowId);
    if (!row) return;
    const current = row.sizes?.[field];
    if (current && current.w === size.w && current.h === size.h) return;
    updateMappingRow(tabKey, rowId, {
      sizes: { ...row.sizes, [field]: size },
    });
  };

  const updateMappingValue = (
    tabKey: TabKey,
    rowId: string,
    countryCode: string,
    kind: keyof MappingValue,
    value: number
  ) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    updateWorkbook({
      ...workbook,
      mappingData: {
        ...workbook.mappingData,
        [tabKey]: {
          ...sheet,
          rows: sheet.rows.map((row) => {
            if (row.id !== rowId) return row;
            const current = row.values[countryCode] ?? createMappingValue();
            return {
              ...row,
              values: {
                ...row.values,
                [countryCode]: { ...current, [kind]: value },
              },
            };
          }),
        },
      },
    });
  };

  const addMappingRow = (tabKey: TabKey) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    updateWorkbook({
      ...workbook,
      mappingData: {
        ...workbook.mappingData,
        [tabKey]: {
          ...sheet,
          rows: [...sheet.rows, createMappingRow(sheet.countries)],
        },
      },
    });
  };

  const updateMappingColumnWidth = (
    tabKey: TabKey,
    key: keyof MappingColumnWidths,
    width: number
  ) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    updateWorkbook({
      ...workbook,
      mappingData: {
        ...workbook.mappingData,
        [tabKey]: {
          ...sheet,
          colWidths: {
            ...sheet.colWidths,
            [key]: Math.max(70, Math.round(width)),
          },
        },
      },
    });
  };

  const removeMappingRow = (tabKey: TabKey, id: string) => {
    const sheet = workbook.mappingData[tabKey];
    if (!sheet) return;
    updateWorkbook({
      ...workbook,
      mappingData: {
        ...workbook.mappingData,
        [tabKey]: {
          ...sheet,
          rows: sheet.rows.filter((row) => row.id !== id),
        },
      },
    });
  };

  return (
    <div
      className={`${overviewTheme === "night" ? "app-night" : ""}`}
    >
      <div className={`toolbar${overviewTheme === "night" ? " toolbar-night" : ""}`}>
        <div className="actions">
          <button onClick={handleNew}>Neu</button>
          <button
            type="button"
            onClick={() =>
              setOverviewTheme((prev) => (prev === "day" ? "night" : "day"))
            }
          >
            {overviewTheme === "day" ? "Night" : "Day"}
          </button>
          <button onClick={handleOpen}>Öffnen</button>
          <button onClick={handleSave} disabled={readOnly}>
            Speichern
          </button>
          <button onClick={handleSaveAs}>Speichern unter</button>
        </div>
        {readOnly && (
          <div className="notice compact corner">
            Datei gesperrt (Nur Lesen)
            {lockInfo?.user && lockInfo?.host && (
              <span className="lock-detail">
                {lockInfo.user}@{lockInfo.host}
              </span>
            )}
          </div>
        )}
      </div>

      <nav className="tabs">
        {tabLabels.map((label) => (
          <button
            key={label}
            className={tab === label ? "active" : ""}
            onClick={() => setTab(label)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="content">
        <div className="year-banner">{DISPLAY_YEAR}</div>
        {tab === "Gesamtübersicht" && (
          <section className={`panel overview theme-${overviewTheme}`}>
            <div className="overview-head">
              <div className="overview-title">
                <h2>Gesamtübersicht</h2>
              </div>
              <div className="overview-year">
                <select
                  value={selectedYear}
                  onChange={(event) =>
                    setSelectedYear(Number(event.target.value))
                  }
                >
                  {years.length === 0 && (
                    <option value={selectedYear}>{selectedYear}</option>
                  )}
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="brand-glow-center">Eugster Frismag AG</div>

            <div className="overview-grid">
              <div className="overview-row header">
                <div className="overview-label-head">Prüfstelle:</div>
                {[
                  { key: "rechnung", label: "Rechnung:" },
                  { key: "pcs7", label: "PCS7" },
                  { key: "pcs1", label: "PCS1:" },
                  { key: "pcs2", label: "PCS2:" },
                  { key: "pcs", label: "PCS" },
                ].map((col) => (
                  <div key={col.key} className="overview-col-head">
                    {col.label}
                  </div>
                ))}
              </div>
              {workbook.labs.map((lab) => {
                const pcs1Id = pcsIdByCode["PCS1"];
                const pcs2Id = pcsIdByCode["PCS2"];
                const pcs1 = pcs1Id ? overview.totals[lab.id]?.[pcs1Id] ?? 0 : 0;
                const pcs2 = pcs2Id ? overview.totals[lab.id]?.[pcs2Id] ?? 0 : 0;
                const pcsSum = pcs1 + pcs2;
                const pcs7Value =
                  (lab.code || lab.name) === "UL" ? csaBrazilSum : 0;
                return (
                  <div key={lab.id} className="overview-row">
                    <div className="overview-label-cell">{lab.code || lab.name}</div>
                    <div className="overview-cell">
                      <span className="currency">CHF</span>
                      <span className="value">
                        {displayNumber(overview.totalsByLab[lab.id] ?? 0)}
                      </span>
                    </div>
                    <div className="overview-cell">
                      <span className="currency">CHF</span>
                      <span className="value">{displayNumber(pcs7Value)}</span>
                    </div>
                    <div className="overview-cell">
                      <span className="currency">CHF</span>
                      <span className="value">{displayNumber(pcs1)}</span>
                    </div>
                    <div className="overview-cell">
                      <span className="currency">CHF</span>
                      <span className="value">{displayNumber(pcs2)}</span>
                    </div>
                    <div className="overview-cell">
                      <span className="currency">CHF</span>
                      <span className="value">{displayNumber(pcsSum)}</span>
                    </div>
                  </div>
                );
              })}
              <div className="overview-row total">
                <div className="overview-label-total">Total:</div>
                <div className="overview-cell total">
                  <span className="currency">CHF</span>
                  <span className="value">
                    {displayNumber(
                      Object.values(overview.totalsByPcs).reduce(
                        (acc, value) => acc + value,
                        0
                      )
                    )}
                  </span>
                </div>
                <div className="overview-cell total">
                  <span className="currency">CHF</span>
                  <span className="value"></span>
                </div>
                <div className="overview-cell total">
                  <span className="currency">CHF</span>
                  <span className="value">
                    {displayNumber(
                      pcsIdByCode["PCS1"]
                        ? overview.totalsByPcs[pcsIdByCode["PCS1"]] ?? 0
                        : 0
                    )}
                  </span>
                </div>
                <div className="overview-cell total">
                  <span className="currency">CHF</span>
                  <span className="value">
                    {displayNumber(
                      pcsIdByCode["PCS2"]
                        ? overview.totalsByPcs[pcsIdByCode["PCS2"]] ?? 0
                        : 0
                    )}
                  </span>
                </div>
                <div className="overview-cell total">
                  <span className="currency">CHF</span>
                  <span className="value">
                    {displayNumber(
                      Object.values(overview.totalsByPcs).reduce(
                        (acc, value) => acc + value,
                        0
                      )
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="overview-meta">
              <div className="meta-left">
                <div className="meta-title">Preise ohne MWST</div>
                <div className="meta-sub">MWST 8.1 %</div>
              </div>
              <div className="meta-right">
                <div>Anzeige Team PCS1: JA</div>
                <div>Anzeige Team PCS2: JA</div>
              </div>
            </div>
          </section>
        )}

        {tab === "Eingabe" && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Kostenpositionen</h2>
                <p>Direkte Eingabe der Positionen und Beträge.</p>
              </div>
              <button onClick={addCostItem} disabled={readOnly}>
                + Zeile hinzufügen
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Jahr</th>
                    <th>Projekt</th>
                    <th>Prüfstelle</th>
                    <th>PCS</th>
                    <th>Betrag</th>
                    <th>Währung</th>
                    <th>Notiz</th>
                    <th className="country-head spacer-head"></th>
                  </tr>
                </thead>
                <tbody>
                  {workbook.costItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="number"
                          value={item.year}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              year: Number(event.target.value),
                            })
                          }
                          disabled={readOnly}
                        />
                      </td>
                      <td>
                        <select
                          value={item.projectId}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              projectId: event.target.value,
                            })
                          }
                          disabled={readOnly}
                        >
                          <option value="">—</option>
                          {workbook.projects.map((project) => (
                            <option key={project.id} value={project.id}>
                              {project.code || project.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={item.labId}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              labId: event.target.value,
                            })
                          }
                          disabled={readOnly}
                        >
                          <option value="">—</option>
                          {workbook.labs.map((lab) => (
                            <option key={lab.id} value={lab.id}>
                              {lab.code || lab.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={item.pcsId}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              pcsId: event.target.value,
                            })
                          }
                          disabled={readOnly}
                        >
                          <option value="">—</option>
                          {workbook.pcsSites.map((pcs) => (
                            <option key={pcs.id} value={pcs.id}>
                              {pcs.code || pcs.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          inputMode="decimal"
                          value={displayNumber(item.amount)}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              amount: parseNumber(event.target.value),
                            })
                          }
                          disabled={readOnly}
                        />
                      </td>
                      <td>
                        <input
                          value={item.currency}
                          onChange={(event) =>
                            updateCostItem(item.id, {
                              currency: event.target.value,
                            })
                          }
                          disabled={readOnly}
                        />
                      </td>
                      <td>
                        <ResizableTextarea
                          value={item.note}
                          size={item.noteSize}
                          readOnly={readOnly}
                          onChange={(value) =>
                            updateCostItem(item.id, { note: value })
                          }
                          onSizeChange={(size) => updateCostItemSize(item.id, size)}
                        />
                      </td>
                      <td>
                        <button
                          className="ghost"
                          onClick={() => removeCostItem(item.id)}
                          disabled={readOnly}
                        >
                          Löschen
                        </button>
                      </td>
                    </tr>
                  ))}
                  {workbook.costItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className="empty">
                        Noch keine Positionen. Klicke auf „Zeile hinzufügen“.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "Stammdaten" && (
          <section className="panel">
            <div className="split">
              <div>
                <div className="panel-head">
                  <div>
                    <h2>Projekte</h2>
                    <p>Projektcode und Projektname.</p>
                  </div>
                  <button onClick={addProject} disabled={readOnly}>
                    + Projekt
                  </button>
                </div>
                <MasterTable
                  items={workbook.projects}
                  onUpdate={updateProject}
                  onRemove={removeProject}
                  readOnly={readOnly}
                />
              </div>
              <div>
                <div className="panel-head">
                  <div>
                    <h2>Prüfstellen</h2>
                    <p>Codes wie NSF, SVGW, TUV, ...</p>
                  </div>
                  <button onClick={addLab} disabled={readOnly}>
                    + Prüfstelle
                  </button>
                </div>
                <MasterTable
                  items={workbook.labs}
                  onUpdate={updateLab}
                  onRemove={removeLab}
                  readOnly={readOnly}
                />
              </div>
            </div>

            <div className="panel-head">
              <div>
                <h2>PCS</h2>
                <p>Standardwerte PCS1/PCS2 können angepasst werden.</p>
              </div>
              <button onClick={addPcs} disabled={readOnly}>
                + PCS
              </button>
            </div>
            <MasterTable
              items={workbook.pcsSites}
              onUpdate={updatePcs}
              onRemove={removePcs}
              readOnly={readOnly}
            />
          </section>
        )}

        {mappingTabs.includes(tab) && activeMapping && (
          <section className="panel mapping">
            <div className="panel-head">
              <div>
                <h2>{tab}</h2>
                <p>Pro Team und Prüfstelle die Werte je Land pflegen.</p>
              </div>
              <button onClick={() => addMappingRow(tab)} disabled={readOnly}>
                + Zeile hinzufügen
              </button>
            </div>
            <div className="table-wrap mapping-table">
              <table>
                <colgroup>
                  <col style={{ width: `${activeMapping.colWidths.team}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.efType}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.pruefstelle}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.auftragsNr}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.rechnungsNr}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.waehrung}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.aktion}px` }} />
                  <col style={{ width: `${activeMapping.colWidths.label}px` }} />
                  {activeMapping.countries.map((country) => (
                    <col key={country.code} style={{ width: "120px" }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[0] }}>
                      Team
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(event, tab, "team", activeMapping.colWidths.team)
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[1] }}>
                      EF Type
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(event, tab, "efType", activeMapping.colWidths.efType)
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[2] }}>
                      Prüfstelle
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(
                            event,
                            tab,
                            "pruefstelle",
                            activeMapping.colWidths.pruefstelle
                          )
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[3] }}>
                      Auftr.-Nr.
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(
                            event,
                            tab,
                            "auftragsNr",
                            activeMapping.colWidths.auftragsNr
                          )
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[4] }}>
                      Rechnungs-Nr.
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(
                            event,
                            tab,
                            "rechnungsNr",
                            activeMapping.colWidths.rechnungsNr
                          )
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[5] }}>
                      Währung
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(
                            event,
                            tab,
                            "waehrung",
                            activeMapping.colWidths.waehrung
                          )
                        }
                      />
                    </th>
                    <th className="sticky-col resizable-col" style={{ left: stickyLefts[6] }}>
                      Aktion
                      <span
                        className="col-resize"
                        onMouseDown={(event) =>
                          beginColumnResize(
                            event,
                            tab,
                            "aktion",
                            activeMapping.colWidths.aktion
                          )
                        }
                      />
                    </th>
                    <th></th>
                    {activeMapping.countries.map((country) => (
                      <th key={country.code} className="country-head">
                        <div>{country.name}</div>
                        <div className="partner">{country.partner}</div>
                        <div className="mwst">OHNE MWST</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeMapping.rows.map((row) => (
                    <Fragment key={row.id}>
                      <tr>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[0] }}>
                          {readOnly ? (
                            <div className="team-display">{row.team}</div>
                          ) : (
                            <div className="team-buttons">
                              {["PCS1", "PCS2"].map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  className={row.team === value ? "active" : ""}
                                  onClick={() =>
                                    updateMappingRow(tab, row.id, {
                                      team: value,
                                    })
                                  }
                                >
                                  {value}
                                </button>
                              ))}
                              <button
                                type="button"
                                className="ghost"
                                onClick={() => {
                                  const next = window.prompt(
                                    "Team eingeben",
                                    row.team
                                  );
                                  if (next !== null) {
                                    updateMappingRow(tab, row.id, { team: next });
                                  }
                                }}
                              >
                                …
                              </button>
                            </div>
                          )}
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[1] }}>
                          <ResizableTextarea
                            value={row.efType}
                            size={row.sizes?.efType}
                            readOnly={readOnly}
                            onChange={(value) =>
                              updateMappingRow(tab, row.id, {
                                efType: value,
                              })
                            }
                            onSizeChange={(size) =>
                              updateMappingSize(tab, row.id, "efType", size)
                            }
                          />
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[2] }}>
                          <ResizableTextarea
                            value={row.pruefstelle}
                            size={row.sizes?.pruefstelle}
                            readOnly={readOnly}
                            onChange={(value) =>
                              updateMappingRow(tab, row.id, {
                                pruefstelle: value,
                              })
                            }
                            onSizeChange={(size) =>
                              updateMappingSize(tab, row.id, "pruefstelle", size)
                            }
                          />
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[3] }}>
                          <ResizableTextarea
                            value={row.auftragsNr}
                            size={row.sizes?.auftragsNr}
                            readOnly={readOnly}
                            onChange={(value) =>
                              updateMappingRow(tab, row.id, {
                                auftragsNr: value,
                              })
                            }
                            onSizeChange={(size) =>
                              updateMappingSize(tab, row.id, "auftragsNr", size)
                            }
                          />
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[4] }}>
                          <ResizableTextarea
                            value={row.rechnungsNr}
                            size={row.sizes?.rechnungsNr}
                            readOnly={readOnly}
                            onChange={(value) =>
                              updateMappingRow(tab, row.id, {
                                rechnungsNr: value,
                              })
                            }
                            onSizeChange={(size) =>
                              updateMappingSize(tab, row.id, "rechnungsNr", size)
                            }
                          />
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[5] }}>
                          <ResizableTextarea
                            value={row.waehrung}
                            size={row.sizes?.waehrung}
                            readOnly={readOnly}
                            onChange={(value) =>
                              updateMappingRow(tab, row.id, {
                                waehrung: value,
                              })
                            }
                            onSizeChange={(size) =>
                              updateMappingSize(tab, row.id, "waehrung", size)
                            }
                          />
                        </td>
                        <td rowSpan={3} className="sticky-col" style={{ left: stickyLefts[6] }}>
                          <button
                            className="ghost"
                            onClick={() => removeMappingRow(tab, row.id)}
                            disabled={readOnly}
                          >
                            Löschen
                          </button>
                        </td>
                        <td className="mapping-label angebot">Angebot</td>
                        {activeMapping.countries.map((country) => (
                          <td key={country.code} className="mapping-cell angebot">
                            <input
                              inputMode="decimal"
                              value={displayNumber(
                                row.values[country.code]?.angebot ?? 0
                              )}
                              onChange={(event) =>
                                updateMappingValue(
                                  tab,
                                  row.id,
                                  country.code,
                                  "angebot",
                                  parseNumber(event.target.value)
                                )
                              }
                              disabled={readOnly}
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="mapping-label rechnung">Rechnung</td>
                        {activeMapping.countries.map((country) => (
                          <td key={country.code} className="mapping-cell rechnung">
                            <input
                              inputMode="decimal"
                              value={displayNumber(
                                row.values[country.code]?.rechnung ?? 0
                              )}
                              onChange={(event) =>
                                updateMappingValue(
                                  tab,
                                  row.id,
                                  country.code,
                                  "rechnung",
                                  parseNumber(event.target.value)
                                )
                              }
                              disabled={readOnly}
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="mapping-label differenz">Differenz</td>
                        {activeMapping.countries.map((country) => (
                          <td key={country.code} className="mapping-cell differenz">
                            {(() => {
                              const diff = calcDifferenz(
                                row.values[country.code]?.angebot ?? 0,
                                row.values[country.code]?.rechnung ?? 0
                              );
                              return (
                                <input
                                  inputMode="decimal"
                                  className={isNegative(diff) ? "neg" : ""}
                                  value={displayNumber(diff)}
                                  readOnly
                                />
                              );
                            })()}
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  ))}
                  {activeMapping.rows.length === 0 && (
                    <tr>
                      <td colSpan={8 + activeMapping.countries.length} className="empty">
                        Noch keine Zeilen vorhanden.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function MasterTable<T extends { id: string; code: string; name: string }>({
  items,
  onUpdate,
  onRemove,
  readOnly,
}: {
  items: T[];
  onUpdate: (id: string, patch: Partial<T>) => void;
  onRemove: (id: string) => void;
  readOnly: boolean;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <input
                  value={item.code}
                  onChange={(event) =>
                    onUpdate(item.id, { code: event.target.value } as Partial<T>)
                  }
                  disabled={readOnly}
                />
              </td>
              <td>
                <input
                  value={item.name}
                  onChange={(event) =>
                    onUpdate(item.id, { name: event.target.value } as Partial<T>)
                  }
                  disabled={readOnly}
                />
              </td>
              <td>
                <button
                  className="ghost"
                  onClick={() => onRemove(item.id)}
                  disabled={readOnly}
                >
                  Löschen
                </button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={3} className="empty">
                Keine Einträge vorhanden.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function ResizableTextarea({
  value,
  onChange,
  readOnly,
  size,
  onSizeChange,
}: {
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  size?: FieldSize;
  onSizeChange: (size: FieldSize) => void;
}) {
  const [draftSize, setDraftSize] = useState<FieldSize | undefined>(size);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    direction: ResizeDirection;
  } | null>(null);

  useEffect(() => {
    setDraftSize(size);
  }, [size?.w, size?.h]);

  const handleMouseDown = (direction: ResizeDirection) => (event: React.MouseEvent) => {
    if (readOnly) return;
    const target = event.currentTarget.closest(".resizable");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startW: rect.width,
      startH: rect.height,
      direction,
    };
    event.preventDefault();
  };

  useEffect(() => {
    const handleMove = (event: MouseEvent) => {
      if (!dragRef.current) return;
      const { startX, startY, startW, startH, direction } = dragRef.current;
      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      let nextW = startW;
      let nextH = startH;
      if (direction === "right" || direction === "corner") {
        nextW = Math.max(MIN_FIELD_WIDTH, startW + deltaX);
      }
      if (direction === "left") {
        nextW = Math.max(MIN_FIELD_WIDTH, startW - deltaX);
      }
      if (direction === "bottom" || direction === "corner") {
        nextH = Math.max(MIN_FIELD_HEIGHT, startH + deltaY);
      }
      setDraftSize({ w: Math.round(nextW), h: Math.round(nextH) });
    };

    const handleUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      if (draftSize) onSizeChange(draftSize);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [draftSize, onSizeChange]);

  return (
    <div className="resizable" style={sizeStyle(draftSize)}>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={readOnly}
      />
      {!readOnly && (
        <>
          <span className="resize-handle left" onMouseDown={handleMouseDown("left")} />
          <span className="resize-handle right" onMouseDown={handleMouseDown("right")} />
          <span className="resize-handle bottom" onMouseDown={handleMouseDown("bottom")} />
          <span className="resize-handle corner" onMouseDown={handleMouseDown("corner")} />
        </>
      )}
    </div>
  );
}
