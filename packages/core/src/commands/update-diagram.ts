import type { Command } from "./command.ts";
import type { DatabaseType, Diagram, DiagramTypeOverrides } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";

/**
 * The top level properties of a diagram that the editor can change.
 *
 * They are kept separate from the collections, because they belong to the
 * diagram itself and not to one of its elements.
 */
export interface DiagramProperties {
  title?: string;
  description?: string;
  database?: DatabaseType;
  sqlHeader?: string;
  /** Diagram-owned logical domains (diagram scope layer). */
  domains?: LogicalDomain[];
  /** Diagram-owned family mapping overrides (diagram scope layer). */
  typeOverrides?: DiagramTypeOverrides;
}

/**
 * Changes a top level property of the diagram, for example the title or the
 * database the diagram is written for.
 */
export class UpdateDiagramCommand implements Command {
  private readonly diagram: Diagram;
  private readonly updates: DiagramProperties;
  private previous: DiagramProperties = {};
  private previousPresent = new Set<keyof DiagramProperties>();

  constructor(diagram: Diagram, updates: DiagramProperties) {
    this.diagram = diagram;
    this.updates = updates;
  }

  get description(): string {
    const names = Object.keys(this.updates).join(", ");
    return `Update diagram (${names})`;
  }

  execute(): void {
    this.previous = {};
    this.previousPresent = new Set();
    const target = this.diagram as unknown as Record<string, unknown>;
    for (const key of Object.keys(this.updates) as Array<keyof DiagramProperties>) {
      const value = this.updates[key];
      if (value === undefined) continue;
      if (Object.prototype.hasOwnProperty.call(this.diagram, key)) {
        this.previousPresent.add(key);
      }
      this.previous[key] = this.diagram[key] as never;
      target[key] = value;
    }
  }

  undo(): void {
    const target = this.diagram as unknown as Record<string, unknown>;
    for (const key of Object.keys(this.previous) as Array<keyof DiagramProperties>) {
      if (this.previousPresent.has(key)) {
        target[key] = this.previous[key] as never;
      } else {
        delete target[key];
      }
    }
    this.previous = {};
    this.previousPresent = new Set();
  }
}
