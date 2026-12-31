import { createFileRoute } from "@tanstack/react-router";
import { Download, FileText } from "@/lib/icons";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Combobox, DateField, EmptyState, FilterGrid } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
import { DashboardGrid, EditBar } from "@/components/app/DashboardGrid";
import { GroupTabs } from "@/components/pms/GroupTabs";
import { chartPng, exportReportsPdf, exportReportsXlsx, type ReportTable } from "@/lib/export";
import { fmtDate } from "@/lib/dates";
import { useReport } from "@/lib/hooks";
import type { ReportFilters } from "@/lib/queries";
import { DEFAULT_STYLE, isStyle, mergeLayout, REPORT_CARDS } from "@/lib/dashboardLayout";
import { useLookups, usePrefs } from "@/lib/session";
import { BANDS } from "@/lib/types";

export const Route = createFileRoute("/reports")({
  validateSearch: (s: Record<string, unknown>): { edit?: boolean } => ({
    // move-and-resize mode, entered from Settings, Appearance
    edit: s.edit === true || s.edit === "true" || s.edit === 1 ? true : undefined,
  }),
  head: () => ({ meta: [{ title: "Reports — The NSGC Nexus" }] }),
  component: Reports,
});

const BLUE = "#4388d6",
  GREEN = "#26966f",
  RED = "#d9534f",
  AMBER = "#d99a35",
  GREY = "#8792a2";
const SERIES_NAME: Record<string, string> = {
  open: "Open",
  closed: "Closed",
  overdue: "Overdue",
  closedInPeriod: "Closed in period",
  raised: "Raised",
};
const TOOLTIP = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--navy)",
};
const axis = { fontSize: 12, fill: "currentColor" };

function Card({
  id,
  title,
  chart,
  table,
  chartRef,
}: {
  id: string;
  title: string;
  chart: ReactNode;
  table: ReportTable;
  chartRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 p-4" data-report={id}>
      <h2 id={id} className="section-title mb-3">
        {title}
      </h2>
      {chart && (
        <div ref={chartRef} className="mb-4 text-slate">
          {chart}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-[13px]">
          <thead>
            <tr className="border-b text-left text-[12px] text-slate">
              {table.head.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`py-1.5 pr-3 font-medium ${i > 0 ? "text-right" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.body.length ? (
              table.body.map((r, i) => (
                <tr key={i} className="border-b last:border-0">
                  {r.map((c, j) => (
                    <td key={j} className={`py-1.5 pr-3 tnum ${j > 0 ? "text-right" : ""}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={table.head.length} className="py-4 text-center text-muted-foreground">
                  No data for these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
const Bars = ({
  data,
  keys,
  colors,
  height,
  horizontal,
}: {
  data: object[];
  keys: string[];
  colors: string[];
  height: number;
  horizontal?: boolean;
}) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart
      data={data}
      layout={horizontal ? "vertical" : "horizontal"}
      margin={{ left: horizontal ? 8 : 0, right: 28, top: 8, bottom: 4 }}
    >
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.14}
        horizontal={!horizontal}
        vertical={!!horizontal}
      />
      {/* Recharts only reads axes that are direct children of the chart (not inside a fragment) */}
      {horizontal && <XAxis type="number" tick={axis} allowDecimals={false} />}
      {horizontal && <YAxis type="category" dataKey="name" tick={axis} width={150} />}
      {!horizontal && (
        <XAxis
          dataKey="label"
          tick={{ ...axis, fontSize: 11 }}
          interval={0}
          angle={-35}
          textAnchor="end"
          height={52}
          tickFormatter={(v: string) => String(v).replace(/-20(\d\d)$/, "-$1")}
        />
      )}
      {!horizontal && <YAxis tick={axis} allowDecimals={false} />}
      <Tooltip
        cursor={{ fill: "currentColor", fillOpacity: 0.08 }}
        contentStyle={TOOLTIP}
        labelStyle={{ color: "var(--navy)" }}
        itemStyle={{ color: "var(--navy)" }}
      />
      <Legend wrapperStyle={{ fontSize: 12 }} />
      {keys.map((k, i) => (
        <Bar
          key={k}
          dataKey={k}
          name={SERIES_NAME[k] ?? k}
          fill={colors[i]}
          radius={3}
          isAnimationActive={false}
        >
          <LabelList
            dataKey={k}
            position={horizontal ? "right" : "top"}
            style={{ fontSize: 11, fill: "currentColor" }}
            formatter={(v: number) => (v ? v : "")}
          />
        </Bar>
      ))}
    </BarChart>
  </ResponsiveContainer>
);
const Donut = ({ data }: { data: { name: string; value: number; color: string }[] }) => (
  <ResponsiveContainer width="100%" height={236}>
    <PieChart margin={{ top: 18, bottom: 18 }}>
      <Pie
        data={data}
        dataKey="value"
        nameKey="name"
        innerRadius={55}
        outerRadius={85}
        paddingAngle={2}
        isAnimationActive={false}
        label={({ name, value }) => `${name}: ${value}`}
        labelLine={false}
      >
        {data.map((d) => (
          <Cell key={d.name} fill={d.color} />
        ))}
      </Pie>
      <Tooltip
        contentStyle={TOOLTIP}
        labelStyle={{ color: "var(--navy)" }}
        itemStyle={{ color: "var(--navy)" }}
      />
    </PieChart>
  </ResponsiveContainer>
);

function Reports() {
  const lk = useLookups();
  const editing = !!Route.useSearch().edit;
  const nav = Route.useNavigate();
  const [prefs, setPrefs] = usePrefs();
  const layout = useMemo(() => mergeLayout(prefs.reportLayout, REPORT_CARDS), [prefs.reportLayout]);
  const [f, setF] = useState<ReportFilters>({ dateField: "raised" });
  const q = useReport(f);
  const d = q.data;
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const set = (p: Partial<ReportFilters>) => setF((x) => ({ ...x, ...p }));
  const filterLines = [
    `Date: ${f.from || f.to ? `${f.dateField ?? "raised"} ${fmtDate(f.from)} to ${fmtDate(f.to)}` : "all dates"}`,
    `Category: ${lk.allCategories.find((c) => c.id === f.categoryId)?.name ?? "All"}`,
    `Company: ${lk.allCompanies.find((c) => c.id === f.companyId)?.name ?? "All"}`,
    `Assigned To: ${lk.allMembers.find((c) => c.id === f.assigneeId)?.full_name ?? "Anyone"}`,
  ];

  const tables: ReportTable[] = d
    ? [
        {
          id: "r1",
          title: "Open vs Closed",
          head: ["State", "Tasks"],
          body: [
            ["Open", d.open],
            ["Closed", d.closed],
            ["Total", d.total],
          ],
        },
        {
          id: "r2",
          title: "Category-wise distribution",
          head: ["Category", "Open", "Closed", "Total"],
          legend: [
            { name: "Open", color: BLUE },
            { name: "Closed", color: GREEN },
          ],
          body: d.byCategory.map((r) => [r.name, r.open, r.closed, r.open + r.closed]),
        },
        {
          id: "r3",
          title: "Assignee-wise workload",
          head: ["Assigned To", "Open", "Overdue", "Closed in period"],
          legend: [
            { name: "Open", color: BLUE },
            { name: "Overdue", color: RED },
            { name: "Closed in period", color: GREEN },
          ],
          body: d.byAssignee.map((r) => [r.name, r.open, r.overdue, r.closedInPeriod]),
        },
        {
          id: "r4",
          title: "Priority-wise distribution",
          head: ["Priority", "Tasks"],
          body: d.byPriority.map((r) => [r.name, r.value]),
        },
        {
          id: "r5",
          title: "Overdue report",
          head: ["Task ID", "Task", "Assigned To", "Due Date", "Days overdue"],
          body: d.overdue.map((t) => [
            t.task_code,
            t.title,
            t.assignee_name,
            fmtDate(t.due_date),
            daysOver(t.due_date!),
          ]),
        },
        {
          id: "r6",
          title: "Ageing report",
          head: ["Task ID", "Task", "Assigned To", "Responsible To", "Raised", "Days open", "Band"],
          body: d.ageingDetail.map((t) => [
            t.task_code,
            t.title,
            t.assignee_name,
            t.responsible_to_name ?? "—",
            fmtDate(t.raised_date),
            t.days_open,
            t.ageing_band?.replace("-", "–") ?? "",
          ]),
        },
        {
          id: "r7",
          title: "Monthly closure report (last 12 months)",
          head: ["Month", "Raised", "Closed"],
          legend: [
            { name: "Raised", color: BLUE },
            { name: "Closed", color: GREEN },
          ],
          body: d.months.map((m) => [m.label, m.raised, m.closed]),
        },
        {
          id: "r8",
          title: "Company-wise distribution",
          head: ["Company", "Open", "Closed", "Total"],
          legend: [
            { name: "Open", color: BLUE },
            { name: "Closed", color: GREEN },
          ],
          body: d.byCompany.map((r) => [r.name, r.open, r.closed, r.open + r.closed]),
        },
      ]
    : [];
  const ageingTable: ReportTable = {
    id: "r6m",
    title: "Ageing matrix",
    head: ["Responsible To", ...BANDS.map((b) => b.label), "Total"],
    body: (d?.ageing ?? []).map((r) => [r.group, ...BANDS.map((b) => r.bands[b.key]), r.total]),
  };

  const xlsx = () => {
    if (!d) return;
    exportReportsXlsx(
      [...tables.slice(0, 5), ageingTable, ...tables.slice(5)],
      filterLines,
      "nexus-reports.xlsx",
    );
    toast.success("Excel report downloaded");
  };
  const pdf = async () => {
    if (!d) return;
    const items = [];
    for (const t of [...tables.slice(0, 5), ageingTable, ...tables.slice(5)])
      items.push({
        table: t,
        chart: await chartPng(refs.current[t.id === "r6m" ? "r6" : t.id] ?? null),
      });
    exportReportsPdf(items, filterLines, "nexus-reports.pdf");
    toast.success("PDF report downloaded");
  };
  const ref = (id: string) => (el: HTMLDivElement | null) => {
    refs.current[id] = el;
  };

  return (
    <>
      <PageHeader
        title="Reports"
        actions={
          <>
            <Button variant="outline" onClick={xlsx} disabled={!d}>
              <Download />
              Excel
            </Button>
            <Button variant="outline" onClick={() => void pdf()} disabled={!d}>
              <FileText />
              PDF
            </Button>
          </>
        }
      />
      <PageBody>
        <GroupTabs />
        <FilterGrid
          cols={6}
          active={[f.from, f.to, f.categoryId, f.companyId, f.assigneeId].filter(Boolean).length}
        >
          <div className="min-w-0">
            <Combobox
              ariaLabel="Date field"
              value={f.dateField ?? "raised"}
              onChange={(v) => set({ dateField: v as ReportFilters["dateField"] })}
              options={[
                { value: "raised", label: "Raised" },
                { value: "due", label: "Due" },
                { value: "closed", label: "Closed" },
              ]}
            />
          </div>
          <div className="min-w-0">
            <DateField
              ariaLabel="From date"
              placeholder="From"
              value={f.from}
              onChange={(v) => set({ from: v ?? undefined })}
            />
          </div>
          <div className="min-w-0">
            <DateField
              ariaLabel="To date"
              placeholder="To"
              value={f.to}
              onChange={(v) => set({ to: v ?? undefined })}
            />
          </div>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Category"
              allowClear
              placeholder="All categories"
              value={f.categoryId}
              onChange={(v) => set({ categoryId: v || undefined })}
              options={lk.allCategories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Company"
              allowClear
              placeholder="All companies"
              value={f.companyId}
              onChange={(v) => set({ companyId: v || undefined })}
              options={lk.allCompanies.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Assigned To"
              allowClear
              placeholder="Anyone"
              value={f.assigneeId}
              onChange={(v) => set({ assigneeId: v || undefined })}
              options={lk.allMembers.map((c) => ({ value: c.id, label: c.full_name }))}
            />
          </div>
        </FilterGrid>
        {editing && (
          <EditBar
            onReset={() => setPrefs({ reportLayout: undefined, reportStyle: undefined })}
            onDone={() => void nav({ search: {}, replace: true })}
          />
        )}
        {!d ? (
          <Skeleton className="h-96 w-full rounded-[10px]" />
        ) : d.total === 0 && d.months.every((m) => !m.raised && !m.closed) ? (
          <div className="card-surface">
            <EmptyState text="No tasks match these filters." />
          </div>
        ) : (
          <DashboardGrid
            label="Report cards"
            className="report-grid"
            layout={layout}
            onLayout={(l) => setPrefs({ reportLayout: l })}
            styleId={isStyle(prefs.reportStyle) ? prefs.reportStyle : DEFAULT_STYLE}
            editing={editing}
            cards={[
              {
                id: "rep:r1",
                title: "Open vs Closed",
                accent: GREEN,
                content: (
                  <Card
                    id="r1"
                    title="Open vs Closed"
                    table={tables[0]!}
                    chartRef={ref("r1")}
                    chart={
                      <Donut
                        data={[
                          { name: "Open", value: d.open, color: BLUE },
                          { name: "Closed", value: d.closed, color: GREEN },
                        ].filter((x) => x.value > 0)}
                      />
                    }
                  />
                ),
              },
              {
                id: "rep:r2",
                title: "Category-wise distribution",
                accent: BLUE,
                content: (
                  <Card
                    id="r2"
                    title="Category-wise distribution"
                    table={tables[1]!}
                    chartRef={ref("r2")}
                    chart={
                      <Bars
                        horizontal
                        data={d.byCategory}
                        keys={["open", "closed"]}
                        colors={[BLUE, GREEN]}
                        height={Math.max(180, d.byCategory.length * 44 + 40)}
                      />
                    }
                  />
                ),
              },
              {
                id: "rep:r3",
                title: "Assignee-wise workload",
                accent: AMBER,
                content: (
                  <Card
                    id="r3"
                    title="Assignee-wise workload"
                    table={tables[2]!}
                    chartRef={ref("r3")}
                    chart={
                      <Bars
                        horizontal
                        data={d.byAssignee}
                        keys={["open", "overdue", "closedInPeriod"]}
                        colors={[BLUE, RED, GREEN]}
                        height={Math.max(180, d.byAssignee.length * 60 + 40)}
                      />
                    }
                  />
                ),
              },
              {
                id: "rep:r4",
                title: "Priority-wise distribution",
                accent: RED,
                content: (
                  <Card
                    id="r4"
                    title="Priority-wise distribution"
                    table={tables[3]!}
                    chartRef={ref("r4")}
                    chart={
                      <Donut
                        data={d.byPriority.map((p) => ({
                          name: p.name,
                          value: p.value,
                          color: p.color,
                        }))}
                      />
                    }
                  />
                ),
              },
              {
                id: "rep:r5",
                title: "Overdue report",
                accent: RED,
                content: (
                  <Card
                    id="r5"
                    title="Overdue report"
                    table={tables[4]!}
                    chartRef={ref("r5")}
                    chart={null}
                  />
                ),
              },
              {
                id: "rep:r6",
                title: "Ageing report",
                accent: GREY,
                content: (
                  <section className="min-w-0 p-4" data-report="r6">
                    <h2 className="section-title mb-3">Ageing report</h2>
                    <div className="overflow-x-auto mb-4">
                      <table className="w-full min-w-[420px] border-collapse text-[13px]">
                        <thead>
                          <tr className="border-b text-[12px] text-slate">
                            {ageingTable.head.map((h, i) => (
                              <th
                                key={h}
                                className={`py-1.5 pr-3 font-medium ${i ? "text-right" : "text-left"}`}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {ageingTable.body.map((r, i) => (
                            <tr key={i} className="border-b last:border-0">
                              {r.map((c, j) => (
                                <td key={j} className={`py-1.5 pr-3 tnum ${j ? "text-right" : ""}`}>
                                  {c}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] border-collapse text-[13px]">
                        <thead>
                          <tr className="border-b text-left text-[12px] text-slate">
                            {tables[5]!.head.map((h) => (
                              <th key={h} className="py-1.5 pr-3 font-medium">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tables[5]!.body.slice(0, 50).map((r, i) => (
                            <tr key={i} className="border-b last:border-0">
                              {r.map((c, j) => (
                                <td key={j} className="py-1.5 pr-3 tnum">
                                  {c}
                                </td>
                              ))}
                            </tr>
                          ))}
                          {!tables[5]!.body.length && (
                            <tr>
                              <td colSpan={7} className="py-4 text-center text-muted-foreground">
                                No open tasks.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                      {tables[5]!.body.length > 50 && (
                        <p className="meta mt-2">
                          Showing 50 of {tables[5]!.body.length}. The export includes all.
                        </p>
                      )}
                    </div>
                  </section>
                ),
              },
              {
                id: "rep:r7",
                title: "Monthly closure report",
                accent: BLUE,
                content: (
                  <Card
                    id="r7"
                    title="Monthly closure report"
                    table={tables[6]!}
                    chartRef={ref("r7")}
                    chart={
                      <Bars
                        data={d.months}
                        keys={["raised", "closed"]}
                        colors={[BLUE, GREEN]}
                        height={260}
                      />
                    }
                  />
                ),
              },
              {
                id: "rep:r8",
                title: "Company-wise distribution",
                accent: GREEN,
                content: (
                  <Card
                    id="r8"
                    title="Company-wise distribution"
                    table={tables[7]!}
                    chartRef={ref("r8")}
                    chart={
                      <Bars
                        data={d.byCompany.map((c) => ({ ...c, label: c.name }))}
                        keys={["open", "closed"]}
                        colors={[BLUE, GREEN]}
                        height={240}
                      />
                    }
                  />
                ),
              },
            ]}
          />
        )}
      </PageBody>
    </>
  );
}
import { diffDays, todayPK } from "@/lib/dates";
const daysOver = (due: string) => Math.max(0, diffDays(todayPK(), due));
