import type { DiagramId } from "./types";

/* Diagrams are drawn with the app's own colour tokens, so they follow the theme on screen and print cleanly. */
const C = {
  ink: "var(--navy)",
  mute: "var(--slate)",
  line: "color-mix(in srgb, var(--navy) 38%, transparent)",
  card: "var(--card)",
  soft: "var(--soft-blue)",
  brand: "#8a1c4a",
  teal: "#1f8a8a",
  blue: "#4388d6",
  green: "#26966f",
  amber: "#d99a35",
  red: "#d9534f",
  grey: "#8792a2",
};

function Box({
  x,
  y,
  w,
  h,
  title,
  sub,
  fill = C.card,
  stroke = C.line,
  accent,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  fill?: string;
  stroke?: string;
  accent?: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.5}
      />
      {accent && <rect x={x} y={y} width={6} height={h} rx={3} fill={accent} />}
      <text
        x={x + w / 2}
        y={y + (sub ? h / 2 - 3 : h / 2 + 5)}
        textAnchor="middle"
        fontSize={14}
        fontWeight={600}
        fill={C.ink}
      >
        {title}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fontSize={11} fill={C.mute}>
          {sub}
        </text>
      )}
    </g>
  );
}
function Arrow({
  d,
  label,
  lx,
  ly,
  color = C.line,
}: {
  d: string;
  label?: string;
  lx?: number;
  ly?: number;
  color?: string;
}) {
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} markerEnd="url(#arr)" />
      {label && (
        <text x={lx} y={ly} fontSize={10.5} fill={C.mute} textAnchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}
const Defs = () => (
  <defs>
    <marker
      id="arr"
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      orient="auto-start-reverse"
    >
      <path d="M0 0 L10 5 L0 10 z" fill={C.line} />
    </marker>
  </defs>
);
const Svg = ({
  w,
  h,
  label,
  children,
}: {
  w: number;
  h: number;
  label: string;
  children: React.ReactNode;
}) => (
  <svg
    viewBox={`0 0 ${w} ${h}`}
    role="img"
    aria-label={label}
    className="h-auto w-full"
    style={{ fontFamily: "inherit" }}
  >
    <Defs />
    {children}
  </svg>
);

/* ---- the whole app on one page -------------------------------------------------------- */
function AppMap() {
  const groups: { title: string; color: string; items: string[] }[] = [
    {
      title: "Work",
      color: C.blue,
      items: [
        "Dashboard",
        "My Projects / Tasks",
        "Planner & Checks",
        "All Tasks",
        "Repeating tasks",
        "Voice",
        "Categories",
      ],
    },
    {
      title: "Companies and projects",
      color: C.green,
      items: ["Companies", "Projects", "Quarantine", "Work Tree"],
    },
    {
      title: "Team and follow up",
      color: C.teal,
      items: [
        "Management reviews",
        "Team",
        "Attendance",
        "Evaluations",
        "Activity History",
        "Reports",
        "Written reports",
      ],
    },
    {
      title: "Settings",
      color: C.brand,
      items: [
        "Appearance",
        "Setup",
        "Access Control",
        "Data Import",
        "Audit Log",
        "Voice & AI",
        "Version & Build",
        "User Manual",
        "Tutorial",
      ],
    },
    {
      title: "Windows",
      color: C.amber,
      items: ["New Task window", "Task details", "Edit task", "Quick Add"],
    },
  ];
  let y = 16;
  const rows = groups.map((g) => {
    const perRow = 4;
    const lines = Math.ceil(g.items.length / perRow);
    const h = 44 + lines * 44;
    const r = { g, y, h };
    y += h + 14;
    return r;
  });
  const H = y;
  return (
    <Svg w={940} h={H} label="Map of every page in Nexus">
      <Box
        x={14}
        y={H / 2 - 36}
        w={130}
        h={72}
        title="Nexus"
        sub="navigation panel"
        fill={C.soft}
        accent={C.brand}
      />
      {rows.map(({ g, y: gy, h }) => (
        <g key={g.title}>
          <Arrow d={`M144 ${H / 2} C 180 ${H / 2}, 170 ${gy + h / 2}, 206 ${gy + h / 2}`} />
          <rect
            x={208}
            y={gy}
            width={716}
            height={h}
            rx={12}
            fill={C.card}
            stroke={C.line}
            strokeWidth={1.2}
          />
          <rect x={208} y={gy} width={8} height={h} rx={4} fill={g.color} />
          <text x={228} y={gy + 22} fontSize={13} fontWeight={700} fill={C.ink}>
            {g.title}
          </text>
          {g.items.map((it, i) => {
            const col = i % 4;
            const line = Math.floor(i / 4);
            return (
              <g key={it}>
                <rect
                  x={228 + col * 172}
                  y={gy + 34 + line * 44}
                  width={162}
                  height={34}
                  rx={8}
                  fill={C.soft}
                  stroke={g.color}
                  strokeWidth={1.2}
                />
                <text
                  x={228 + col * 172 + 81}
                  y={gy + 34 + line * 44 + 22}
                  textAnchor="middle"
                  fontSize={12.5}
                  fontWeight={500}
                  fill={C.ink}
                >
                  {it}
                </text>
              </g>
            );
          })}
        </g>
      ))}
    </Svg>
  );
}

/* ---- how the records relate ------------------------------------------------------------ */
function DataModel() {
  return (
    <Svg w={940} h={400} label="How companies, projects, tasks, subtasks and team members relate">
      <Box
        x={20}
        y={30}
        w={170}
        h={64}
        title="Company"
        sub="exactly one is the default"
        accent={C.blue}
      />
      <Box
        x={290}
        y={30}
        w={170}
        h={64}
        title="Project"
        sub="belongs to one company"
        accent={C.teal}
      />
      <Box
        x={560}
        y={30}
        w={170}
        h={64}
        title="Task"
        sub="has a Task ID, e.g. T-014"
        fill={C.soft}
        accent={C.brand}
      />
      <Box
        x={560}
        y={190}
        w={170}
        h={64}
        title="Subtask"
        sub="any number per task"
        accent={C.amber}
      />
      <Box
        x={290}
        y={190}
        w={170}
        h={64}
        title="Team member"
        sub="job role + access role"
        accent={C.green}
      />
      <Box
        x={20}
        y={190}
        w={170}
        h={64}
        title="Responsible To"
        sub="another team member"
        accent={C.grey}
      />
      <Box x={790} y={20} w={130} h={44} title="Category" accent={C.grey} />
      <Box x={790} y={76} w={130} h={44} title="Priority" accent={C.grey} />
      <Box x={790} y={132} w={130} h={44} title="Status" accent={C.grey} />
      <Arrow d="M190 62 L290 62" label="has many" lx={240} ly={52} />
      <Arrow d="M460 62 L560 62" label="has many" lx={510} ly={52} />
      <Arrow d="M645 94 L645 190" label="has many" lx={683} ly={146} />
      <Arrow
        d="M105 30 C 105 8, 645 8, 645 30"
        label="a task takes its project's company"
        lx={375}
        ly={11}
        color={C.teal}
      />
      <Arrow d="M460 222 L560 222" label="assigned to" lx={510} ly={212} />
      <Arrow d="M375 190 L375 94" label="project lead" lx={412} ly={146} />
      <Arrow
        d="M375 254 C 375 330, 560 330, 645 254"
        label="assigned to (task owner)"
        lx={510}
        ly={346}
      />
      <Arrow d="M290 222 L190 222" label="reports to" lx={240} ly={212} />
      <Arrow d="M730 62 L790 98" />
      <Arrow d="M730 62 L790 42" />
      <Arrow d="M730 62 L790 154" />
      <text x={20} y={380} fontSize={11.5} fill={C.mute}>
        Arrows read "…has / is linked to…". A task can exist without a project; a subtask always
        belongs to one task.
      </text>
    </Svg>
  );
}

/* ---- statuses ------------------------------------------------------------------------- */
function TaskLifecycle() {
  const Pill = ({ x, y, w, t, c }: { x: number; y: number; w: number; t: string; c: string }) => (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={36}
        rx={18}
        fill={c + "26"}
        stroke={c}
        strokeWidth={1.5}
      />
      <text
        x={x + w / 2}
        y={y + 23}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill={C.ink}
      >
        {t}
      </text>
    </g>
  );
  return (
    <Svg w={940} h={300} label="The life of a task: statuses from Not Started to Completed">
      <Pill x={20} y={110} w={130} t="Not Started" c={C.grey} />
      <Pill x={220} y={110} w={130} t="In Progress" c={C.blue} />
      <Pill x={430} y={30} w={110} t="Pending" c={C.amber} />
      <Pill x={430} y={110} w={150} t="Waiting on Others" c={C.amber} />
      <Pill x={430} y={190} w={110} t="On Hold" c={C.grey} />
      <Pill x={700} y={30} w={130} t="Completed" c={C.green} />
      <Pill x={700} y={110} w={150} t="Shifted to MJT" c={C.grey} />
      <Pill x={700} y={190} w={130} t="Cancelled" c={C.grey} />
      <Arrow d="M150 128 L220 128" />
      <Arrow d="M350 120 C 390 90, 400 60, 430 50" />
      <Arrow d="M350 128 L430 128" />
      <Arrow d="M350 136 C 390 170, 400 200, 430 208" />
      <Arrow d="M540 48 C 600 48, 640 48, 700 48" />
      <Arrow d="M580 128 L700 128" />
      <Arrow d="M540 208 L700 208" />
      <Arrow d="M770 66 C 770 80, 770 90, 770 110" color="transparent" />
      <rect
        x={690}
        y={14}
        width={170}
        height={236}
        rx={14}
        fill="none"
        stroke={C.green}
        strokeDasharray="6 5"
        strokeWidth={1.4}
      />
      <text x={775} y={268} textAnchor="middle" fontSize={11.5} fill={C.mute}>
        closed statuses (stop the ageing clock)
      </text>
      <Arrow
        d="M700 250 C 560 290, 300 290, 285 150"
        label="Reopen returns a task to In Progress"
        lx={470}
        ly={285}
        color={C.blue}
      />
    </Svg>
  );
}

/* ---- who closes a task with subtasks -------------------------------------------------- */
function ClosingRule() {
  return (
    <Svg
      w={940}
      h={300}
      label="A task with subtasks is closed only by the person it is assigned to"
    >
      <Box
        x={330}
        y={14}
        w={280}
        h={64}
        title="Task T-021"
        sub="assigned to Ann (the owner)"
        fill={C.soft}
        accent={C.brand}
      />
      <Box
        x={40}
        y={150}
        w={190}
        h={60}
        title="Subtask 1 · Bob"
        sub="Bob marks it done"
        accent={C.amber}
      />
      <Box
        x={375}
        y={150}
        w={190}
        h={60}
        title="Subtask 2 · Cy"
        sub="Cy marks it done"
        accent={C.amber}
      />
      <Box
        x={710}
        y={150}
        w={190}
        h={60}
        title="Subtask 3 · Eve"
        sub="added by Bob"
        accent={C.amber}
      />
      <Arrow d="M470 78 L135 150" label="Ann adds" lx={280} ly={104} />
      <Arrow d="M470 78 L470 150" label="Ann adds" lx={510} ly={118} />
      <Arrow
        d="M230 180 C 330 250, 620 250, 710 190"
        label="Bob (a subtask assignee) adds one for Eve"
        lx={470}
        ly={262}
        color={C.teal}
      />
      <Arrow d="M470 150 C 470 120, 470 110, 470 84" color="transparent" />
      <rect
        x={620}
        y={20}
        width={300}
        height={56}
        rx={10}
        fill={C.green + "22"}
        stroke={C.green}
        strokeWidth={1.5}
      />
      <text x={770} y={44} textAnchor="middle" fontSize={13} fontWeight={700} fill={C.ink}>
        Only Ann (or an admin) closes T-021
      </text>
      <text x={770} y={62} textAnchor="middle" fontSize={11} fill={C.mute}>
        Everyone else works on their own part
      </text>
    </Svg>
  );
}

/* ---- roles ---------------------------------------------------------------------------- */
const TIER_COL: Record<string, string> = {
  Admin: C.brand,
  Manager: C.blue,
  User: C.teal,
  Guest: C.grey,
};
function TierMap() {
  const funcs = [
    "CEO",
    "COO",
    "Managing Director",
    "Director",
    "Manager",
    "Executive",
    "Assistant Manager",
    "Intern",
    "User",
  ];
  const tierOf = (access: string, f: string) =>
    access === "Super User" || access === "Admin"
      ? "Admin"
      : access === "Guest"
        ? "Guest"
        : ["Intern", "User"].includes(f)
          ? "User"
          : "Manager";
  const rows = ["Super User", "Admin", "Member", "Guest"];
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[760px] border-collapse text-[12.5px] print:min-w-0 print:text-[10px]"
        aria-label="Permission level by role"
      >
        <thead>
          <tr>
            <th className="p-1.5 text-left font-semibold text-slate">
              App Control role ↓ / Functional role →
            </th>
            {funcs.map((f) => (
              <th
                key={f}
                className="p-1.5 text-center text-[11.5px] font-semibold text-slate print:p-0.5 print:text-[9px]"
              >
                {f}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a} className="border-t">
              <th scope="row" className="p-1.5 text-left font-semibold">
                {a}
              </th>
              {funcs.map((f) => {
                const t = tierOf(a, f);
                return (
                  <td key={f} className="p-1 text-center print:p-0.5">
                    <span
                      className="inline-block min-w-[64px] rounded-full px-2 py-1 text-[11.5px] font-semibold print:min-w-0 print:px-1 print:text-[9px]"
                      style={{
                        background: TIER_COL[t] + "26",
                        color: "var(--navy)",
                        border: `1.5px solid ${TIER_COL[t]}`,
                      }}
                    >
                      {t}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Permissions() {
  const cols = ["Admin", "Manager", "User", "Guest"] as const;
  const rows: [string, ("yes" | "no" | "own")[]][] = [
    ["See every task", ["yes", "yes", "own", "own"]],
    ["Create tasks, Quick Add", ["yes", "yes", "no", "no"]],
    ["Assign and reassign tasks", ["yes", "yes", "no", "no"]],
    ["Change status, priority, due date", ["yes", "yes", "own", "no"]],
    ["Add progress notes", ["yes", "yes", "own", "no"]],
    ["Add subtasks", ["yes", "yes", "own", "no"]],
    ["Close a task that has subtasks", ["yes", "own", "own", "no"]],
    ["Delete tasks, bulk delete", ["yes", "no", "no", "no"]],
    ["Move tasks to a category in bulk", ["yes", "yes", "no", "no"]],
    ["Send voice messages, log time, write reports", ["yes", "yes", "yes", "no"]],
    ["Make tasks from voice, repeating tasks", ["yes", "yes", "no", "no"]],
    ["Mark attendance, quarantine a task", ["yes", "no", "no", "no"]],
    ["Evaluate people", ["yes", "own", "no", "no"]],
    ["Settings: rest of Setup, Access, Import, Audit", ["yes", "no", "no", "no"]],
    ["Appearance, Credentials, Voice & AI (view), Version", ["yes", "yes", "yes", "yes"]],
  ];
  const mark = (v: string) =>
    v === "yes" ? (
      <span className="font-bold" style={{ color: C.green }} aria-label="yes">
        ✔
      </span>
    ) : v === "own" ? (
      <span className="text-[11px] font-semibold" style={{ color: C.amber }}>
        own only
      </span>
    ) : (
      <span className="text-muted-foreground" aria-label="no">
        —
      </span>
    );
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[520px] border-collapse text-[13px]"
        aria-label="What each permission level can do"
      >
        <thead>
          <tr>
            <th className="p-2 text-left font-semibold text-slate">What you can do</th>
            {cols.map((c) => (
              <th key={c} className="p-2 text-center font-semibold" style={{ color: TIER_COL[c] }}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, vals]) => (
            <tr key={label} className="border-t">
              <th scope="row" className="p-2 text-left font-medium">
                {label}
              </th>
              {vals.map((v, i) => (
                <td key={i} className="p-2 text-center">
                  {mark(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  switch (id) {
    case "appMap":
      return <AppMap />;
    case "dataModel":
      return <DataModel />;
    case "taskLifecycle":
      return <TaskLifecycle />;
    case "closingRule":
      return <ClosingRule />;
    case "tierMap":
      return <TierMap />;
    case "permissions":
      return <Permissions />;
  }
}
