/**
 * The shape of the menu bar of the editor.
 *
 * The menu bar is data driven, so that the host application can add, remove
 * or rename entries without replacing the component.
 *
 * `label` holds an i18n key and not the printed text, so that an entry follows
 * the language of the editor; the menu bar translates it with the shared
 * instance. A host application that passes its own text gets it back
 * unchanged, because a key that no locale defines is its own translation.
 *
 * The entries are declared as types and not as interfaces, because the menu
 * of Naive UI accepts an index signature and an interface does not have one.
 */
export type MenuBarItem = {
  key: string;
  /** i18n key of the entry, resolved by the menu bar. */
  label: string;
  disabled?: boolean;
};

export type MenuBarGroup = {
  key: string;
  /** i18n key of the group, resolved by the menu bar. */
  label: string;
  items: MenuBarItem[];
};

export const DEFAULT_MENU_GROUPS: MenuBarGroup[] = [
  {
    key: "file",
    label: "file",
    items: [
      { key: "new", label: "file_new" },
      { key: "open", label: "open" },
      { key: "save", label: "save" },
      { key: "import-sql", label: "import_sql" },
      { key: "import-dbml", label: "import_dbml" },
      { key: "import-json", label: "import_json" },
      { key: "import-erwin", label: "import_erwin_xml" },
      { key: "compare-erwin", label: "erwin_compare_title" },
      { key: "export-sql", label: "export_source" },
      { key: "export-dbml", label: "export_dbml" },
      { key: "export-json", label: "export_json" },
      { key: "export-png", label: "export_png" },
      { key: "toggle-fullscreen", label: "fullscreen" },
    ],
  },
  {
    key: "edit",
    label: "edit",
    items: [
      { key: "add-table", label: "add_table" },
      { key: "add-relationship", label: "add_relationship" },
      { key: "add-note", label: "add_note" },
      { key: "add-area", label: "add_area" },
      { key: "auto-layout", label: "auto_layout" },
      { key: "auto-relationships", label: "auto_create_relationships" },
      { key: "delete", label: "delete_selection" },
    ],
  },
  {
    key: "view",
    label: "view",
    items: [
      { key: "zoom-in", label: "zoom_in" },
      { key: "zoom-out", label: "zoom_out" },
      { key: "reset-view", label: "reset_view" },
      { key: "toggle-grid", label: "toggle_grid" },
      { key: "toggle-sidebar", label: "toggle_side_panel" },
      { key: "toggle-view-mode", label: "toggle_view_mode" },
      { key: "validate", label: "validate_diagram" },
    ],
  },
  {
    key: "help",
    label: "help",
    items: [
      { key: "documentation", label: "documentation" },
      { key: "about", label: "about_drawdb" },
    ],
  },
];
