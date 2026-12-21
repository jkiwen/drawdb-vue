import assert from "node:assert/strict";
import { test } from "node:test";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { nextTick } from "vue";
import Canvas from "./Canvas.vue";
import { useDiagramStore } from "../../stores/diagram.ts";
import { naive } from "../../../../../scripts/naive-ui-mock.mjs";

test("culls the canvas against the size the browser gives the svg", async () => {
  const originalResizeObserver = globalThis.ResizeObserver;
  const resize = { notify: null as (() => void) | null };

  class MockResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resize.notify = () => callback([], this as unknown as ResizeObserver);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }

  globalThis.ResizeObserver =
    MockResizeObserver as unknown as typeof ResizeObserver;

  const pinia = createPinia();
  setActivePinia(pinia);
  const diagram = useDiagramStore(pinia);
  for (const [id, x, y] of [
    ["inside-right", 1220, 40],
    ["outside-right", 1650, 40],
    ["inside-bottom", 40, 900],
    ["outside-bottom", 40, 1050],
  ] as const) {
    diagram.addTable({
      id,
      name: id,
      x,
      y,
      logical: { id: `l_${id}`, name: id, attributes: [] },
      fields: [],
    });
  }

  const wrapper = mount(Canvas, {
    props: { width: 1200, height: 800 },
    global: { plugins: [pinia, naive] },
  });

  try {
    // Before a measurement the props are the fallback viewport.
    assert.equal(
      wrapper.find('[data-testid="table-inside-right"]').exists(),
      false,
    );
    assert.equal(
      wrapper.find('[data-testid="table-inside-bottom"]').exists(),
      false,
    );

    const svg = wrapper.get('[data-testid="canvas"]')
      .element as SVGSVGElement;
    let width = 1600;
    let height = 1000;
    svg.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        width,
        height,
        right: width,
        bottom: height,
        toJSON: () => ({}),
      }) as DOMRect;

    // The CSS makes the svg wider and taller than the 1200x800 fallback.
    resize.notify?.();
    await nextTick();
    assert.equal(
      wrapper.find('[data-testid="table-inside-right"]').exists(),
      true,
    );
    assert.equal(
      wrapper.find('[data-testid="table-inside-bottom"]').exists(),
      true,
    );
    assert.equal(
      wrapper.find('[data-testid="table-outside-right"]').exists(),
      false,
    );
    assert.equal(
      wrapper.find('[data-testid="table-outside-bottom"]').exists(),
      false,
    );

    // Shrinking the canvas culls the elements that are no longer visible.
    width = 1200;
    height = 800;
    resize.notify?.();
    await nextTick();
    assert.equal(
      wrapper.find('[data-testid="table-inside-right"]').exists(),
      false,
    );
    assert.equal(
      wrapper.find('[data-testid="table-inside-bottom"]').exists(),
      false,
    );
  } finally {
    wrapper.unmount();
    if (originalResizeObserver === undefined) {
      delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    } else {
      globalThis.ResizeObserver = originalResizeObserver;
    }
  }
});
