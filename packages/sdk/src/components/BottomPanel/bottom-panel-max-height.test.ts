import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setLocale } from "../../i18n/index.ts";
import BottomPanel from "./BottomPanel.vue";
import {
  bottomPanelMaxHeight,
  PANEL_BOTTOM_DEFAULT_HEIGHT,
  PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT,
  useSettingsStore,
} from "../../stores/settings.ts";

const originalViewport = window.innerHeight;

function setViewport(height: number): void {
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true, writable: true });
}

function panelHeight(wrapper: ReturnType<typeof mount>): { height: number; maxHeight: number } {
  const style = (wrapper.find('[data-testid="bottom-panel"]').element as HTMLElement).style;
  return { height: parseFloat(style.height), maxHeight: parseFloat(style.maxHeight) };
}

async function maximize(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.find('[data-testid="bottom-panel-maximize"]').trigger("click");
  await nextTick();
}

describe("BottomPanel viewport-bound maximum height", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    setLocale("en");
    setViewport(1000);
  });

  afterEach(() => {
    setViewport(originalViewport);
  });

  it("derives the bound from the live viewport, rounding down to whole pixels", () => {
    assert.equal(bottomPanelMaxHeight(900), 450);
    assert.equal(bottomPanelMaxHeight(1080), 540);
    assert.equal(bottomPanelMaxHeight(777), 388);
    assert.equal(bottomPanelMaxHeight(101), 50);
    assert.equal(bottomPanelMaxHeight(PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT), 400);
  });

  it("falls back to a fixed viewport when the measured height is unusable", () => {
    assert.equal(bottomPanelMaxHeight(0), PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT / 2);
    assert.equal(bottomPanelMaxHeight(-10), PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT / 2);
    assert.equal(bottomPanelMaxHeight(Number.NaN), PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT / 2);
    assert.equal(bottomPanelMaxHeight(Number.POSITIVE_INFINITY), PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT / 2);
  });

  it("maximizes to exactly half of the viewport instead of a fixed pixel cap", async () => {
    setViewport(900);
    const wrapper = mount(BottomPanel);
    await maximize(wrapper);
    assert.equal(wrapper.find('[data-testid="bottom-panel"]').attributes("data-maximized"), "true");
    assert.deepEqual(panelHeight(wrapper), { height: 450, maxHeight: 450 });
    wrapper.unmount();
  });

  it("never exceeds half of an odd-height viewport when the stored height is larger", async () => {
    setViewport(777);
    const settings = useSettingsStore();
    settings.update({ panelBottomHeight: 500 });
    const wrapper = mount(BottomPanel);
    assert.equal(panelHeight(wrapper).height, 388);
    await maximize(wrapper);
    assert.deepEqual(panelHeight(wrapper), { height: 388, maxHeight: 388 });
    assert.equal(settings.settings.panelBottomHeight, 500);
    wrapper.unmount();
  });

  it("follows a window resize while maximized", async () => {
    setViewport(1200);
    const wrapper = mount(BottomPanel);
    await maximize(wrapper);
    assert.deepEqual(panelHeight(wrapper), { height: 600, maxHeight: 600 });
    setViewport(640);
    window.dispatchEvent(new Event("resize"));
    await nextTick();
    assert.deepEqual(panelHeight(wrapper), { height: 320, maxHeight: 320 });
    setViewport(433);
    window.dispatchEvent(new Event("resize"));
    await nextTick();
    assert.deepEqual(panelHeight(wrapper), { height: 216, maxHeight: 216 });
    wrapper.unmount();
  });

  it("caps the normal state too, including a viewport shorter than twice the minimum height", async () => {
    setViewport(300);
    const wrapper = mount(BottomPanel);
    assert.equal(panelHeight(wrapper).height, Math.min(150, Math.max(120, PANEL_BOTTOM_DEFAULT_HEIGHT)));
    await maximize(wrapper);
    assert.deepEqual(panelHeight(wrapper), { height: 150, maxHeight: 150 });
    wrapper.unmount();
    setViewport(200);
    const tiny = mount(BottomPanel);
    assert.equal(panelHeight(tiny).height, 100);
    await maximize(tiny);
    assert.deepEqual(panelHeight(tiny), { height: 100, maxHeight: 100 });
    tiny.unmount();
  });
});
