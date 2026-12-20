import type { Component } from "vue";
import type {
  CustomType,
  ImportFormat,
  DatabaseType,
  Diagram,
  MetadataSchema,
  Plugin,
  PluginContext,
  StorageAdapter,
} from "@drawdb/core";
import type { DiagramStore } from "../stores/diagram.ts";
import type { UIStore } from "../stores/ui.ts";
import type { HistoryStore } from "../stores/history.ts";

/** How the diagram is drawn: as it is stored, or only the logical relations. */
export type ViewMode = "physical" | "logical";

/** The theme of the editor. */
export type EditorTheme = "light" | "dark";

/** What changed in the diagram. */
export interface ChangeInfo {
  /** The kind of the change: `update`, `add`, `remove`, `undo`, `redo` or `reset`. */
  type: string;
  /** The description of the command that caused the change, when there was one. */
  command?: string;
  /** The moment of the change, as an ISO string. */
  at: string;
}

/**
 * The context a plugin receives when the editor activates it.
 *
 * It extends the framework agnostic context of the core with the stores of the
 * SDK, so that a plugin can change the diagram and read the state of the
 * editor.
 */
export interface SDKPluginContext extends PluginContext {
  /** The store that owns the diagram. */
  readonly diagramStore: DiagramStore;
  /** The store that owns the selection and the viewport. */
  readonly ui: UIStore;
  /** The store that owns the undo and the redo. */
  readonly history: HistoryStore;
  /** Contribute a component that the editor renders. */
  registerSlot(slotName: string, component: Component): void;
  /** Contribute a command that the host application can trigger. */
  registerCommand(key: string, handler: () => void): void;
  /** Contribute a metadata schema. */
  registerMetadata(schema: MetadataSchema): void;
}

/** A plugin of the Vue SDK. */
export interface SDKPlugin extends Omit<Plugin, "activate"> {
  /** Called once when the editor activates the plugin. */
  activate(context: SDKPluginContext): void | Promise<void>;
}

/** What the user selected in the editor. */
export interface EditorSelection {
  /** The ids of the selected tables. */
  tables: string[];
  /** The ids of the selected relationships. */
  relationships: string[];
  /** The ids of the selected notes. */
  notes: string[];
  /** The ids of the selected areas. */
  areas: string[];
  /** The selected fields, with the table they belong to. */
  fields: Array<{ tableId: string; fieldId: string }>;
}

/** A group of the canvas toolbar. */
export type ToolbarGroupId =
  | "create"
  | "displayMode"
  | "viewToggles"
  | "layout"
  | "align"
  | "viewLayer"
  | "zoom"
  | "canvasView"
  | "undoRedo"
  | "file"
  | "config";

/**
 * Which parts of the editor chrome the host shows (ruling Q13 of the UI
 * document). Everything defaults to shown; the host turns parts off to
 * embed the editor into a page that owns that chrome itself.
 */
export interface EditorChromeOptions {
  /** The outline tree on the left. Defaults to true. */
  outline?: boolean;
  /** The unified edit panel on the right. Defaults to true. */
  editPanel?: boolean;
  /** The bottom panel with the alerts and the history. Defaults to true. */
  bottomPanel?: boolean;
  /**
   * The canvas toolbar: `false` hides it entirely, an object picks the
   * groups it keeps. Defaults to true (all groups).
   */
  toolbar?: boolean | { groups?: ToolbarGroupId[] };
  /**
   * Opens the type system management of the host. Reserved for the DSM
   * entry of the toolbar, which lands with P6.
   */
  onOpenDsm?: () => void;
  /**
   * Enables the developer-mode surface, currently the Trace tab of the
   * bottom panel (ruling Q14). Defaults to false.
   */
  devMode?: boolean;
}

/** The options of the `DrawDBEditor` component. */
export interface DrawDBEditorOptions {
  /** The diagram of the editor. The component is controlled while it is set. */
  modelValue?: Diagram;
  /** The diagram the editor starts with. It is only read once. */
  initialValue?: Diagram;
  /** The database the diagram is written for. */
  database?: DatabaseType;
  /** How the diagram is drawn. */
  viewMode?: ViewMode;
  /** Whether the diagram can be changed. */
  readonly?: boolean;
  /** The language of the user interface. */
  locale?: string;
  /** The theme of the editor. */
  theme?: EditorTheme;
  /** The plugins the editor activates. */
  plugins?: SDKPlugin[];
  /** A metadata schema the editor registers. */
  metadataSchema?: MetadataSchema;
  /** Custom types the diagram uses. */
  customTypes?: CustomType[];
  /** Where the diagrams are stored. */
  storage?: StorageAdapter;
  /** Whether the editor saves the diagram by itself. */
  autoSave?: boolean;
  /** The delay between two automatic saves, in milliseconds. */
  autoSaveInterval?: number;
  /** Which parts of the editor chrome are shown (Q13). */
  chrome?: EditorChromeOptions;
  /**
   * Whether the host takes the import entries over (P8 task 8).
   *
   * Returning `true` keeps the wizard closed and leaves the import to the host,
   * which is how a page with its own import flow opts out.
   */
  onImport?: (format: ImportFormat) => boolean;
}
