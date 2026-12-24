/** The content of the User Manual and the Tutorial is plain data, so the on-screen pages and the PDFs come from one source. */

export type DiagramId =
  "appMap" | "dataModel" | "taskLifecycle" | "tierMap" | "permissions" | "closingRule";

export interface TreeNode {
  /** a yes/no question; leaves have `do` instead */
  ask?: string;
  yes?: TreeNode;
  no?: TreeNode;
  /** what to do (leaf) */
  do?: string;
}
export type Block =
  | { k: "h"; t: string }
  | { k: "p"; t: string }
  | { k: "ul"; items: string[] }
  | { k: "ol"; items: string[] }
  | { k: "note" | "tip" | "warn"; t: string }
  | { k: "fig"; id: string; cap?: string }
  | { k: "table"; head: string[]; rows: string[][]; cap?: string }
  | { k: "steps"; items: { t: string; d?: string; fig?: string }[] }
  | { k: "flow"; cap?: string; steps: { t: string; d?: string; tone?: "start" | "end" | "warn" }[] }
  | { k: "tree"; cap?: string; root: TreeNode }
  | { k: "diagram"; id: DiagramId; cap?: string }
  | { k: "facts"; items: { n: string; l: string }[] };

export interface Chapter {
  id: string;
  title: string;
  summary: string;
  /** who the chapter is for, shown as a badge */
  audience?: string;
  blocks: Block[];
}
export interface Figure {
  id: string;
  file: string;
  alt: string;
  w: number;
  h: number;
  callouts: { n: number; label: string }[];
}
